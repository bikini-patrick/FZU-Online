"""Build an overlay for 4.0.0 and the original 4.0.1 game ZIPs after running npm run verify."""
from pathlib import Path
import hashlib
import os
import sys
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED

from release33 import ARCHIVES, DIST, ROOT, TAG

BASE = '5f218ba05fd864ec1be8ae51c92d482b00d1b22a3ffc818d1850590e42ded37c'


ORIGINAL = '6d5d0e67296494ac384b1ab2fa9a7f238a21a779332d835085181f0208ffa2bb'


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def main():
    if TAG != 'v4.0.1' or not __debug__:
        raise SystemExit('Use this tool for v4.0.1 only, without -O')
    sys.path.insert(0, str(ROOT / 'checks'))
    from delivery33 import verify_player

    old = DIST / 'FZU-Online-v4.0.0-game.zip'
    original = DIST / 'original-401' / ARCHIVES['game']
    assert digest(original) == ORIGINAL, 'Place the pre-voice game ZIP in dist/original-401/'
    game = DIST / ARCHIVES['game']
    patch = DIST / 'FZU-Online-v4.0.1-patch.zip'
    assert digest(old) == BASE, 'Place the original v4.0.0 game ZIP in dist/'
    assert digest(game) + '  ' + game.name == game.with_suffix('.zip.sha256').read_text().strip()
    env = {k: v for k, v in os.environ.items()
           if not k.startswith('FZU_') and k not in ('NODE_OPTIONS', 'NODE_PATH')}
    with tempfile.TemporaryDirectory(prefix='fzu-overlay-') as temp, ZipFile(old) as base, ZipFile(game) as full:
        work = Path(temp) / '福大 Online'
        with ZipFile(original) as initial:
            assert set(initial.namelist()) <= set(full.namelist())
            additional = {name for name in initial.namelist() if initial.read(name) != full.read(name)}
        previous = set(base.namelist())
        assert previous <= set(full.namelist()), 'Overlay cannot remove old files'
        base.extractall(work)
        save = work / 'local-data' / 'campus.json'
        save.parent.mkdir()
        save.write_bytes(b'[]')
        candidate = Path(temp) / patch.name
        with ZipFile(candidate, 'w', ZIP_DEFLATED) as out:
            for name in full.namelist():
                data = full.read(name)
                if name not in additional and name in previous and base.read(name) == data:
                    continue
                assert (work / name).resolve().is_relative_to(work.resolve())
                assert not name.startswith(('local-data/', 'node_modules/'))
                out.writestr(name, data)
                print('Overlay', name)
        with ZipFile(candidate) as overlay:
            overlay.extractall(work)
        for name in full.namelist():
            assert (work / name).read_bytes() == full.read(name), name
        verify_player(work, env)
        assert save.read_bytes() == b'[]'
        # Verify the very same overlay against the post-IDM, pre-voice files.
        work = Path(temp) / 'original-401'
        with ZipFile(original) as initial:
            initial.extractall(work)
        save = work / 'local-data' / 'campus.json'
        save.parent.mkdir()
        save.write_bytes(b'[]')
        with ZipFile(candidate) as overlay:
            overlay.extractall(work)
        for name in full.namelist():
            assert (work / name).read_bytes() == full.read(name), name
        verify_player(work, env)
        assert save.read_bytes() == b'[]'
        patch.write_bytes(candidate.read_bytes())
    patch.with_suffix('.zip.sha256').write_text(digest(patch) + '  ' + patch.name + '\n',
                                               encoding='ascii', newline='\n')
    print('PASS 4.0.0 and original 4.0.1 + overlay match the voice edition, saves untouched')


if __name__ == '__main__':
    main()
