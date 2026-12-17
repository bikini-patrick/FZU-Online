"""Audit the eight Blender sources, including seekable Zstandard files.

--check is read only. --apply stages validated replacements and keeps private
originals under tools/local33/work/sanitize; never package that directory.
Only known UI strings and image path fields are rewritten, using each file's
own DNA schema. No scene save or version upgrade is involved.
"""
import argparse
import hashlib
from pathlib import Path
import re
import shutil
import struct

import zstandard

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'tools/local33/work/sanitize'
MODEL = 'model/output/Qishan-V8.1.blend'
FILES = ['tools/bake29/旗山四地标-烘焙场景.blend',
         'tools/bake30/east.blend', 'tools/bake30/west.blend',
         *(f'tools/bake33/scenes/{x}.blend' for x in ('canteen', 'dial', 'dorm', 'library')),
         MODEL]
MAGIC = b'\x28\xb5\x2f\xfd'


def require(ok, detail):
    if not ok:
        raise ValueError(detail)


def decode(raw):
    if not raw.startswith(MAGIC):
        return raw
    with zstandard.ZstdDecompressor().stream_reader(raw, read_across_frames=True) as stream:
        return stream.read()


def encode(raw, original, updated):
    if not raw.startswith(MAGIC):
        return updated
    # Retain the frame boundaries, and preserve untouched frames byte for byte.
    n, flag, magic = struct.unpack_from('<IBI', raw, len(raw) - 9)
    require(flag == 0 and magic == 0x8F92EAB1, 'Unsupported seek table')
    end = len(raw) - 17 - 8 * n
    require(end > 0 and struct.unpack_from('<II', raw, end) == (0x184D2A5E, 8 * n + 9),
            'Invalid seek table')
    compressor = zstandard.ZstdCompressor(level=3)
    data, index = bytearray(), bytearray()
    i = j = 0
    for packed, size in struct.iter_unpack('<II', raw[end + 8:-9]):
        frame = raw[i:i + packed]
        part = updated[j:j + size]
        if part != original[j:j + size]:
            frame = compressor.compress(part)
        data.extend(frame)
        index.extend(struct.pack('<II', len(frame), size))
        i += packed
        j += size
    require(i == end and j == len(updated) == len(original), 'Frame sizes differ')
    return data + raw[end:end + 8] + index + raw[-9:]


def blocks(data):
    require(data[:9] == b'BLENDER-v', 'Expected 64-bit little-endian .blend')
    pos = 12
    while pos < len(data):
        code, length, _, sdna, count = struct.unpack_from('<4sIQII', data, pos)
        pos += 24
        require(pos + length <= len(data), 'Truncated block')
        yield pos, code, sdna, length, count
        pos += length
        if code == b'ENDB':
            require(pos == len(data), 'Trailing data')
            return
    raise ValueError('Missing ENDB')


def schema(data):
    start, size = next((p, length) for p, code, _, length, _ in blocks(data) if code == b'DNA1')
    dna = data[start:start + size]
    require(dna[:4] == b'SDNA', 'Missing SDNA')

    def strings(pos, tag):
        require(dna[pos:pos + 4] == tag, 'Missing DNA table')
        count, = struct.unpack_from('<I', dna, pos + 4)
        pos += 8
        result = []
        for _ in range(count):
            end = dna.index(0, pos)
            result.append(dna[pos:end].decode())
            pos = end + 1
        return result, (pos + 3) & ~3

    names, pos = strings(4, b'NAME')
    types, pos = strings(pos, b'TYPE')
    require(dna[pos:pos + 4] == b'TLEN', 'Missing TLEN')
    sizes = struct.unpack_from(f'<{len(types)}H', dna, pos + 4)
    pos = (pos + 4 + len(types) * 2 + 3) & ~3
    require(dna[pos:pos + 4] == b'STRC', 'Missing STRC')
    count, = struct.unpack_from('<I', dna, pos + 4)
    pos += 8
    specs = []
    for _ in range(count):
        t, fields = struct.unpack_from('<HH', dna, pos)
        pos += 4
        offset = 0
        char_arrays = {}
        for _ in range(fields):
            u, v = struct.unpack_from('<HH', dna, pos)
            pos += 4
            name = names[v]
            size = 8 if '*' in name else sizes[u]
            for extent in re.findall(r'\[(\d+)\]', name):
                size *= int(extent)
            if types[u] == 'char' and '*' not in name and '[' in name:
                char_arrays[name.split('[')[0]] = offset, size
            offset += size
        specs.append((types[t], sizes[t], offset, char_arrays))
    return specs


def clean(data, filepath):
    specs = schema(data)
    changes = 0
    result = bytearray(data)
    textures = {'Image': set(), 'ImagePackedFile': set()}
    for pos, _, ix, length, count in blocks(data):
        kind, size, total, fields = specs[ix]
        if kind not in ('FileSelectParams', 'Editing', 'Image', 'ImagePackedFile'):
            continue
        require(size == total == length and count == 1, 'Unexpected DNA layout for ' + kind)
        if kind == 'FileSelectParams':
            targets = {'dir': b'//', 'file': b'', 'renamefile': b'', 'filter_search': b''}
        elif kind == 'Editing':
            targets = {'act_imagedir': b'//', 'act_sounddir': b''}
        else:
            key = 'name' if kind == 'Image' else 'filepath'
            offset, width = fields[key]
            old = data[pos + offset:pos + offset + width].split(b'\0')[0]
            if not old:
                continue
            base = old.replace(b'\\', b'/').split(b'/')[-1]
            require(filepath == ROOT / MODEL and re.fullmatch(rb'((road|grass|wall|pave)N?\.jpg|sky\.hdr)', base),
                    'Unknown image reference, inspect source')
            ref = b'//../data/' + base
            path = (filepath.parent / ref[2:].decode()).resolve()
            require(path.is_relative_to(ROOT) and path.is_file(), 'Missing model texture')
            textures[kind].add(base)
            targets = {key: ref}

        for name, text in targets.items():
            offset, width = fields[name]
            require(len(text) < width and offset + width <= size, 'Invalid metadata field')
            start = pos + offset
            # Clear the whole buffer; Blender can retain stale text after the first NUL.
            value = text.ljust(width, b'\0')
            if data[start:start + width] != value:
                result[start:start + width] = value
                changes += 1

    if filepath == ROOT / MODEL:
        require(len(textures['Image']) == 9 and textures['Image'] == textures['ImagePackedFile'],
                'Expected nine model textures paired with nine packed images')
    require(len(data) == len(result), 'Changed payload length')
    for needle in (b'/Users/', b'\\Users\\', b'/home/', b'/root/', b'/hy-tmp/', b'/Desktop/',
                   b'\\Desktop\\', b'\\Documents\\', b'/Documents/'):
        require(needle not in result, 'Unrecognized private path in ' + filepath.name)
    # Check Windows volume paths too, ignoring isolated binary coincidences in geometry.
    for marker in (b':\\', b':/'):
        at = result.find(marker)
        while at >= 0:
            if at and result[at - 1:at].isalpha() and not result[at - 2:at - 1].isalpha():
                text = result[at + 2:at + 1026].split(b'\0')[0]
                require(len(text) < 3 or re.search(rb'[<>:"|?*]', text) or
                        not text.decode('utf8', 'replace').replace('\ufffd', '\0').isprintable(),
                        f'Possible absolute path in {filepath.name} at {at - 1}')
            at = result.find(marker, at + 2)
    return result, changes


def prepare(name, apply):
    path = ROOT / name
    require(path.resolve() == path and path.is_file(), 'Unexpected input path ' + name)
    raw = path.read_bytes()
    data = decode(raw)
    updated, changed = clean(data, path)
    if not changed:
        print('PASS', name, len(data), 'decoded bytes')
        return None
    require(apply, 'Needs sanitization ' + name)
    backup = WORK / 'original' / name
    stage = WORK / 'clean' / name
    for candidate in (backup, stage):
        require(candidate.resolve() == candidate and candidate.is_relative_to(ROOT), 'Unexpected working path')
        candidate.parent.mkdir(parents=True, exist_ok=True)
    if not backup.exists():
        shutil.copy2(path, backup)
    require(backup.read_bytes() == raw, 'Retained backup differs, review before proceeding')
    stage.write_bytes(encode(raw, data, updated))
    require(decode(stage.read_bytes()) == updated, 'Staged data differs ' + name)
    print('STAGED', name, changed, 'fields')
    return path, stage, backup, hashlib.sha256(raw).digest()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    mode = cli.add_mutually_exclusive_group(required=True)
    mode.add_argument('--apply', action='store_true')
    mode.add_argument('--check', action='store_true')
    args = cli.parse_args()
    pending = [record for name in FILES if (record := prepare(name, args.apply))]
    done = []
    try:
        for path, stage, backup, digest in pending:
            require(hashlib.sha256(path.read_bytes()).digest() == digest, 'Input changed ' + path.name)
            stage.replace(path)
            done.append((path, backup))
    except BaseException:
        for path, backup in reversed(done):
            shutil.copy2(backup, path)
        raise
    print(f'PASS {len(FILES)} Blender files, {len(done)} replaced')


if __name__ == '__main__':
    main()

