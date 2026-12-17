"""Construct a standalone daylight colour table in an isolated rights-review copy.

Run python -B tools/rights33/tone.py --check in the converted copy to verify
all samples or --rebuild to regenerate the file. No external packages, source
profiles, Blender transforms or precomputed samples are inputs.
"""
from pathlib import Path
import argparse
import hashlib
import os
import tempfile

SOURCE = Path(__file__).resolve().parents[2]
TARGET = 'public/assets/daylight33.bin'


def table():
    # The existing shader places 33 samples uniformly along log2(1+64*x).
    # Compress highlights independently per channel. A small toe gradually
    # suppresses the effect of noise in near-black areas.
    levels = [(2 ** (i * 10 / 32) - 1) / 64 for i in range(33)]
    mapped = [x*x / (x*x + 0.8*(x + 0.015)) for x in levels]

    def encode(x):
        srgb = 12.92*x if x <= 0.0031308 else 1.055*x**(1/2.4) - 0.055
        return round(255*srgb)

    out = bytearray()
    for b in mapped:
        for g in mapped:
            for r in mapped:
                # Gently soften chroma in bright areas, before display encoding.
                y = 0.2126*r + 0.7152*g + 0.0722*b
                mix = 0.08 * max(r, g, b)**2
                out.extend(encode(c+(y-c)*mix) for c in (r,g,b))
    return bytes(out)


def _path(root, name):
    p = root / name
    if p.resolve() != p or p.is_symlink() or not p.resolve().is_relative_to(root):
        raise ValueError(f'Expected a regular path in an isolated copy: {p}')
    if p.exists() and (not p.is_file() or p.stat().st_nlink != 1):
        raise ValueError(f'Refusing a shared or non-file path: {p}')
    return p


def _write(p, data):
    with tempfile.NamedTemporaryFile(dir=p.parent, delete=False) as f:
        f.write(data)
    os.replace(f.name, p)


def apply(root: Path):
    """Convert a staged source or runtime tree only. Keep historical metrics."""
    root = Path(root).resolve(strict=True)
    if root == SOURCE or root.name.casefold() == 'fzu-online-v3.3':
        raise ValueError('Refusing to convert the original project')
    target = _path(root, TARGET)
    old = [_path(root, name) for name in ('public/assets/agx.bin','tools/agx23.py')]
    changes = {}
    for name in ('public/world.mjs','public/landscape.mjs','public/client.mjs',
                 'test/lighting23.test.mjs','checks/scenery_render.mjs'):
        p = _path(root, name)
        if not p.exists() and not name.startswith('public/'):
            continue
        src = p.read_bytes().decode('utf-8')
        if name.startswith('test/'):
            if "read('daylight33.bin')" in src:
                continue
            start = src.index("test('AgX ")
            end = src.index("test('", start + 6)
            if "read('agx.bin')" not in src[start:end]:
                raise ValueError('Unrecognized lighting test')
            test = """test('日光色彩表覆盖整个 RGB 立方体，黑场、中灰和高光遵循独立曲线',()=>{
  const lut=read('daylight33.bin')
  assert.equal(lut.length,33**3*3)
  const levels=Array.from({length:33},(_,i)=>{
    const x=(Math.pow(1024,i/32)-1)/64
    return x*x/(x*x+.8*x+.012)
  })
  let n=0
  for(const b of levels)for(const g of levels)for(const r of levels){
    const grey=.2126*r+.7152*g+.0722*b
    const t=.08*Math.max(r,g,b)**2
    for(const value of [r,g,b]){
      const x=(1-t)*value+t*grey
      const encoded=x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055
      assert.ok(Math.abs(lut[n++]-255*encoded)<=.500001)
    }
  }
  assert.equal(lut[0],0)
  assert.ok(lut.at(-1)>240)
})
"""
            dst = src[:start] + test.replace('\n','\r\n' if '\r\n' in src else '\n') + src[end:]
        elif name.startswith('checks/'):
            dst = src.replace("'assets/agx.bin'", "old?'assets/agx.bin':'assets/daylight33.bin'") if 'daylight33.bin' not in src else src
        else:
            dst = (src.replace('agx','daylight33').replace('Blender 4.5 OCIO transform','analytic daylight curve').replace('AgX 室外色彩','日光室外色彩')
                   .replace('The sampled OCIO transform','The daylight curve'))
        if 'daylight33' not in dst and '日光室外色彩' not in dst:
            raise ValueError(f'Unexpected shader interface: {p}')
        if dst != src:
            changes[p] = dst.encode('utf-8')
    data = table()
    if target.exists() and target.read_bytes() != data:
        raise ValueError('Unexpected preexisting colour table')
    _write(target, data)
    for p, data in changes.items():
        _write(p, data)
    for p in old:
        p.unlink(missing_ok=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--check', action='store_true')
    group.add_argument('--rebuild', action='store_true')
    args = parser.parse_args()
    target = _path(SOURCE, TARGET)
    if 'daylight33.bin' not in (SOURCE/'public/world.mjs').read_text('utf-8'):
        raise SystemExit('Run in a converted review copy')
    lut = table()
    if args.rebuild:
        _write(target, lut)
    if target.read_bytes() != lut:
        raise SystemExit('Unexpected daylight colour table')
    print('daylight33 RGB8', len(lut), hashlib.sha256(lut).hexdigest())
