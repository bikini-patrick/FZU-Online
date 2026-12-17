"""Local batch. Resume only if the scene, code, sampling and file digest agree."""
from pathlib import Path
import argparse, json, sys, os, subprocess, hashlib, time, shutil

if not __debug__:
    raise RuntimeError('Run the batch with Python assertions enabled')
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent.parent
CYCLES=HERE.parent/'bake29'/'cycles.py'
WORK=HERE/'work'
ZONES=('library','dial','canteen','dorm')

def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()

def run(cli):
    if not 1 <= cli.threads <= 12: raise ValueError('1 to 12 threads only')
    prefix=[sys.executable,'-u','-B']
    if not cli.prepared:
        subprocess.run(prefix+[str(HERE/'layout.py')],cwd=ROOT,check=True)
    for zone in ZONES:
        work=WORK/zone
        scene=work/'campus.npz'
        info=json.loads((work/'layout.json').read_text(encoding='utf8'))
        assert info['world']==digest(ROOT/'public/assets/world.bin')
        source={n:digest(work/n) for n in ['campus.npz','charts.npy','uv.bin','layout.json']}
        for kind,samples in [('ao',cli.ao),('indirect',cli.indirect)]:
            mark=work/(kind+'.json')
            target=work/(kind+'2048.npy')
            spec=dict(source=source,script=digest(CYCLES),device=cli.device,samples=samples,kind=kind,size=2048)
            old=json.loads(mark.read_text(encoding='utf8')) if mark.exists() else {}
            if not cli.force and old.get('spec')==spec and target.exists() and old.get('output')==digest(target):
                print(zone,kind,'cached',flush=True)
                continue
            start=time.monotonic()
            print('START',zone,kind,samples,info['faces'],'triangles',flush=True)
            args=[cli.blender,'--background','--factory-startup','--disable-autoexec','--python-exit-code','1',
                  '--python',str(CYCLES),'--','--input',str(scene),'--out',str(target),'--pass',kind,
                  '--size','2048','--samples',str(samples),'--device',cli.device,'--threads',str(cli.threads)]
            if kind=='ao':args.extend(['--save',str(work/'campus.blend')])
            subprocess.run(args,cwd=ROOT,check=True)
            duration=round(time.monotonic()-start,2)
            if any(digest(work/n)!=value for n,value in source.items()):
                raise RuntimeError('Layout changed during bake')
            tmp=mark.with_suffix('.tmp')
            tmp.write_text(json.dumps(dict(spec=spec,output=digest(target),seconds=duration)),encoding='utf8')
            tmp.replace(mark)
            print('DONE',zone,kind,duration,flush=True)
    if not cli.raw:
        subprocess.run(prefix+[str(HERE/'pack.py')],cwd=ROOT,check=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--blender',default=os.environ.get('BLENDER') or shutil.which('blender') or 'blender')
    parser.add_argument('--device',choices=['CPU','OPTIX','CUDA'],default='CPU')
    parser.add_argument('--threads',type=int,default=12)
    parser.add_argument('--ao',type=int,default=256)
    parser.add_argument('--indirect',type=int,default=96)
    parser.add_argument('--prepared',action='store_true',help='use the existing layout')
    parser.add_argument('--raw',action='store_true',help='stop before publishing files to the local game')
    parser.add_argument('--force',action='store_true',help='ignore verified local checkpoints')
    run(parser.parse_args())
