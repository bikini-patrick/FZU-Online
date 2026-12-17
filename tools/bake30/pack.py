"""Validate and install both region atlases as a single manifest generation."""
import argparse, gzip, json, shutil, sys
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from PIL import Image
from run import WORK, HERE, ROOT, ZONES, CYCLES, digest
import ground
sys.path.insert(0,str(HERE.parent))
from bake29.pack import compose,metadata

if not __debug__:
    raise RuntimeError('Run verification with Python assertions enabled')
PUBLIC=ROOT/'public'
def manifest(f):
    return json.loads(f.read_text(encoding='utf8').split('=',1)[1])
def validate(root):
    src=PUBLIC/'assets/world.bin'
    old=manifest(PUBLIC/'manifest29.mjs')
    m=manifest(root/'manifest30.mjs')
    assert old['world']==m['world']==digest(src)
    mesh=src.read_bytes()
    parts=json.loads(gzip.decompress(mesh[8857997:9158290]))['parts']
    off=np.cumsum([0]+[p[1]*3 for p in parts])
    taken={p[0] for p in old['parts']}
    assert tuple(m['zones'])==ZONES
    for zone,atlas in m['zones'].items():
        base=root/'bakes30'/zone
        assert atlas['meshCRC']==old['meshCRC']
        for part,start,n in atlas['parts']:
            assert part not in taken and off[part]==start and off[part+1]-start==n
            taken.add(part)
        for name,info in atlas['files'].items():
            file=base/name
            assert metadata(file.read_bytes())==info, file
            if name.endswith('.webp'):
                size=2048 if name=='hd.webp' else 4096
                with Image.open(file) as im:
                    assert im.size==(size,size) and im.mode=='RGBA'
                    data=np.asarray(im)
                    assert data[:,:,3].min()>=16 and data[:,:,3].max()==255
                    assert data[:,:,:3].max()>20 and data[:,:,3].std()>10
        uv=np.frombuffer(gzip.decompress((base/'uv.bin').read_bytes()),'<u2').reshape(-1,3,2)
        assert len(uv)*3==sum(p[2] for p in atlas['parts'])
        valid=(uv>0).all(axis=(1,2))
        assert valid.sum()==atlas['faces'] and not uv[~valid].any()
        a,b,c=uv[valid].astype(np.int64).transpose(1,0,2)
        assert np.all((b[:,0]-a[:,0])*(c[:,1]-a[:,1])!=(c[:,0]-a[:,0])*(b[:,1]-a[:,1]))
        assert len(atlas['names'])==len(atlas['coverage'])
        assert sum(row[0] for row in atlas['coverage'])==atlas['charts']
        assert all(ao==n==indirect and pixels>=n for n,ao,pixels,indirect in atlas['coverage'])
        print(zone,atlas['faces'],'triangles',atlas['charts'],'charts',atlas['coverage'],flush=True)
    file=root/'bakes30/ground.webp'
    assert metadata(file.read_bytes())==m['ground']['file']
    source,sha=ground.source()
    with Image.open(file) as im:
        data=np.asarray(im)
        assert sha==m['ground']['landscape'] and data.shape==source.shape
        assert np.array_equal(data[:,:,1:],source[:,:,1:])
        assert np.all(data[:,:,0]>=source[:,:,0])
        assert np.count_nonzero(data[:,:,0]!=source[:,:,0])==m['ground']['changed']>100000
    print('PASS',len(taken),'unique batches, ground',m['ground']['changed'],'changed cells',flush=True)

def makeAtlas(zone,base):
    work=WORK/zone
    info=json.loads((work/'layout.json').read_text(encoding='utf8'))
    source={n:digest(work/n) for n in ['campus.npz','charts.npy','uv.bin','layout.json']}
    info['samples']={}
    for kind in ['ao','indirect']:
        result=json.loads((work/(kind+'.json')).read_text(encoding='utf8'))
        spec=result['spec']
        assert spec['source']==source and spec['script']==digest(CYCLES) and spec['kind']==kind
        assert digest(work/(kind+'4096.npy'))==result['output']
        info['samples'][kind]=spec['samples']
    assert info.pop('world')==digest(PUBLIC/'assets/world.bin')
    atlas,info['coverage']=compose(work,'ao4096.npy','indirect4096.npy')
    info['meshCRC']=manifest(PUBLIC/'manifest29.mjs')['meshCRC']
    base.mkdir(parents=True)
    shutil.copyfile(work/'uv.bin',base/'uv.bin')
    import cv2 as cv
    for name,data in [('hd',cv.resize(atlas,(2048,2048),interpolation=cv.INTER_AREA)),('ultra',atlas)]:
        Image.fromarray(data).save(base/(name+'.webp'),quality=88,method=3,exact=True)
    info['files']={n:metadata((base/n).read_bytes()) for n in ['uv.bin','hd.webp','ultra.webp']}
    print('packed',zone,info['files'],flush=True)
    return info

def install():
    with TemporaryDirectory(dir=HERE) as tmp:
        stage=Path(tmp)
        out=stage/'bakes30'
        m={'world':digest(PUBLIC/'assets/world.bin'),'zones':{zone:makeAtlas(zone,out/zone) for zone in ZONES}}
        m['ground']=ground.build(out/'ground.webp')
        m['ground']['file']=metadata((out/'ground.webp').read_bytes())
        (stage/'manifest30.mjs').write_text('export const campus30='+json.dumps(m,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
        validate(stage)
        files=[(f,PUBLIC/f.relative_to(stage)) for f in out.rglob('*') if f.is_file()]
        summary=stage/'coverage.json'
        shutil.copyfile(WORK/'coverage.json',summary)
        files.extend([(summary,HERE/'coverage.json'),(stage/'manifest30.mjs',PUBLIC/'manifest30.mjs')])
        backups=[]
        try:
            for i,(f,dest) in enumerate(files):
                dest.parent.mkdir(parents=True,exist_ok=True)
                old=stage/('backup-%02d'%i) if dest.exists() else None
                if old:
                    shutil.copy2(dest,old)
                f.replace(dest)
                backups.append((dest,old))
            validate(PUBLIC)
        except BaseException:
            for dest,old in reversed(backups):
                if old:
                    old.replace(dest)
                else:
                    dest.unlink(missing_ok=True)
            raise
if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--verify',action='store_true')
    validate(PUBLIC) if cli.parse_args().verify else install()
