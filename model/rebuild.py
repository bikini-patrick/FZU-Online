"""Regenerate and verify world.bin, nav.bin and map.svg without overwriting game files."""
from pathlib import Path
import sys, argparse, shutil, hashlib, gzip, json, tempfile, base64

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0,str(HERE/'src'))
sys.dont_write_bytecode = True

def assemble(folder):
    import build_flight, build_map
    data=build_flight.asset_bundle(build_flight.route())
    layout=['world.gz','chunks.gz','sky.jpg','woods.png','grass.jpg','wall.jpg','road.jpg','pave.jpg','grassN.jpg','wallN.jpg','roadN.jpg','paveN.jpg']
    with (folder/'world.bin').open('wb') as dest:
        for part in layout:
            dest.write(base64.b64decode(data[part],validate=True))
    shutil.copyfile(HERE/'data/walk.bin.gz',folder/'nav.bin')
    build_map.OUT=folder/'map.svg'
    build_map.main()

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--export',type=Path,help='new, separate directory for generated files')
    args=ap.parse_args()
    if not __debug__:
        raise RuntimeError('Use Python without -O')
    with tempfile.TemporaryDirectory() as tmp:
        folder=Path(tmp)
        assemble(folder)
        errors=[]
        for file in ['world.bin','nav.bin','map.svg']:
            output=folder/file
            reference=ROOT/'public'/'assets'/file
            h=hashlib.sha256(output.read_bytes()).hexdigest()
            print(file,h)
            if reference.read_bytes()!=output.read_bytes():
                errors.append(file)
        if args.export:
            shutil.copytree(folder,args.export)
            print('Exported to',args.export,'Changed',errors)
        elif errors:
            raise RuntimeError('Generated assets differ. Do not install without adapting mesh, UV, collision and checks: '+str(errors))
        else:
            print('PASS 3 game assets reproduced byte-for-byte')

if __name__=='__main__': main()
