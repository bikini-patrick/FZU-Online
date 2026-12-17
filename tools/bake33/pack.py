"""Assemble and verify optional V3.3 Cycles lightmaps. No render-time source files needed."""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import gzip
import json
import shutil
import numpy as np
from PIL import Image

from layout import HERE, WORK, WORLD_SHA, PUBLIC, SITES, SIZE, area2, baseline, manifest
from run import CYCLES, digest
from bake29.pack import metadata, extend

if not __debug__:
    raise RuntimeError('Verification requires Python assertions enabled')


def measure(uv, old):
    """UV projected area counts texels without gutters, independently of rasterization."""
    before=area2(old)*(4096/65535.)**2
    after=area2(uv)*(SIZE/65535.)**2
    assert np.all(after>before) and np.all(before>0), 'Surface shrank or degenerated'
    def short(side, px):
        return round(float(np.median(np.ptp(side,axis=1).min(axis=1))*px/65535),3)
    return dict(baseTexels=round(float(before.sum())),texels=round(float(after.sum())),
                baseMedianShort=short(old,4096),medianShort=short(uv,SIZE),
                minimumAreaRatio=round(float(np.min(after/before)),3))


def verify_uv(info, zone, data, source, crc):
    ix,x,y=SITES[zone]
    assert info['parts']==[[i,*source[i][:2]] for i in ix]
    assert info['size']==SIZE and (info['x'],info['y'])==(x,y) and info['meshCRC']==crc
    old=np.concatenate([source[i][2] for i in ix])
    new=np.frombuffer(gzip.decompress(data),'<u2').reshape(-1,3,2)
    selected=old[:,0,0]!=0
    assert old.shape==new.shape and info['faces']==int(selected.sum())
    assert not new[~selected].any() and np.all(new[selected]>6)
    uv=new[selected]
    stats=measure(uv,old[selected])
    assert all(info[k]==v for k,v in stats.items()), 'Changed UVs'
    # Quantized triangles in an island may touch along the shared diagonal.
    # Reconstruct the integer chart boxes from the 2.05 texel inset and verify
    # no other island, including its gutter, can occupy the same texel.
    ids={}
    memberships=[]
    for tri in uv:
        points=[p.tobytes() for p in tri]
        owners={ids[k] for k in points if k in ids}
        assert len(owners)<=1
        if not owners:
            owner=len(memberships)
            memberships.append([])
        else:
            owner=next(iter(owners))
        memberships[owner].append(tri)
        for k in points:ids[k]=owner
    assert len(memberships)==info['charts']
    used=np.zeros((SIZE,SIZE),bool)
    for triangles in memberships:
        assert len(triangles) in (1,2)
        points=np.concatenate(triangles).astype('f8')*(SIZE/65535)
        left=points.min(axis=0)-2.05
        right=points.max(axis=0)+2.05
        a,b=np.rint(left).astype(int)
        c,d=np.rint(right).astype(int)
        assert max(abs(left-[a,b]).max(),abs(right-[c,d]).max())<.02
        assert 0<=a<c<=SIZE and 0<=b<d<=SIZE
        assert not used[b:d,a:c].any()
        used[b:d,a:c]=True
        if len(triangles)==2:
            first,second=triangles
            shared={tuple(p) for p in first}&{tuple(p) for p in second}
            assert len(shared)==2
            i,j=np.array(sorted(shared),dtype='i8')
            def signed(t):
                q=next(pt for pt in t if tuple(pt) not in shared)-i
                return (j-i)[0]*q[1]-(j-i)[1]*q[0]
            assert (signed(first)>0)!=(signed(second)>0)


def verify(folder=PUBLIC):
    world=PUBLIC/'assets/world.bin'
    meta=manifest(folder/'manifest33.mjs')
    assert digest(world)==meta['world']==WORLD_SHA
    source,crc=baseline()
    batch=set()
    assert list(meta['zones'])==list(SITES)
    for zone,info in meta['zones'].items():
        for i,start,n in info['parts']:
            assert i not in batch
            batch.add(i)
        base=folder/'bakes33'/zone
        assert set(info['files'])=={'uv.bin','light.webp'}
        for name,spec in info['files'].items():
            assert metadata((base/name).read_bytes())==spec, (zone,name,'digest')
        verify_uv(info,zone,(base/'uv.bin').read_bytes(),source,crc)
        with Image.open(base/'light.webp') as image:
            assert image.mode=='RGBA' and image.size==(SIZE,SIZE)
            rgba=np.asarray(image)
            assert rgba[:,:,3].min()>=16 and rgba[:,:,3].max()==255 and rgba[:,:,3].std()>10
            assert rgba[:,:,:3].max()>30 and rgba[:,:,:3].std()>3
        assert set(info['samples'])=={'ao','indirect'} and min(info['samples'].values())>0
        assert info['coverage'][0]==info['charts']==info['coverage'][1]==info['coverage'][3]
        assert info['coverage'][2]>info['faces']
        print('PASS',zone,info['faces'],'faces',info['coverage'],'UV area',info['baseTexels'],'->',info['texels'],flush=True)
    print('PASS',len(batch),'disjoint batches; no missing or reduced receivers',flush=True)


def combine(zone,base):
    work=WORK/zone
    info=json.loads((work/'layout.json').read_text(encoding='utf8'))
    assert info.pop('world')==WORLD_SHA
    source,_=baseline()
    grid=np.frombuffer(gzip.decompress((work/'uv.bin').read_bytes()),'<u2').reshape(-1,3,2)
    existing=np.concatenate([source[i][2] for i,_,_ in info['parts']])
    active=existing[:,0,0]!=0
    info.update(measure(grid[active],existing[active]))
    hashes={n:digest(work/n) for n in ['campus.npz','charts.npy','uv.bin','layout.json']}
    info['samples']={}
    passes=[]
    for kind in ['ao','indirect']:
        result=json.loads((work/(kind+'.json')).read_text(encoding='utf8'))
        spec=result['spec']
        target=work/(kind+str(SIZE)+'.npy')
        assert spec['source']==hashes and spec['script']==digest(CYCLES) and spec['kind']==kind
        assert spec['size']==SIZE and result['output']==digest(target)
        info['samples'][kind]=spec['samples']
        pixels=np.load(target,mmap_mode='r')
        assert pixels.shape==(SIZE,SIZE,4) and np.isfinite(pixels).all()
        passes.append(pixels)
    ao,bounce=passes
    assert np.array_equal(ao[:,:,3]>.5,bounce[:,:,3]>.5)
    assert not np.array_equal(bounce[:,:,0],bounce[:,:,2])
    charts=np.load(work/'charts.npy',allow_pickle=False)
    assert len(charts)==info['charts']
    texels=0
    rgba=np.zeros((SIZE,SIZE,4),'u1')
    rgba[:,:,3]=255
    for x,y,w,h in charts:
        a=ao[y:y+h,x:x+w]
        b=bounce[y:y+h,x:x+w]
        count=int(np.count_nonzero(a[:,:,3]>.5))
        assert count>0,(zone,'empty island',x,y,w,h)
        texels+=count
        # Keep bottom-up orientation. Fill and smooth only within each island.
        sky=extend(a,1,(w,h),.61,1.)[:,:,0]
        rgb=extend(b,3,(w,h),.70,0.)
        tile=rgba[y:y+h,x:x+w]
        tile[:,:,:3]=np.rint(255*np.sqrt(np.clip(rgb,0,1))).astype('u1')
        tile[:,:,3]=np.rint(16+239*np.clip(sky,0,1)).astype('u1')
    assert texels==np.count_nonzero(ao[:,:,3]>.5)
    info['coverage']=[len(charts),len(charts),texels,len(charts)]
    base.mkdir(parents=True)
    shutil.copyfile(work/'uv.bin',base/'uv.bin')
    Image.fromarray(rgba).save(base/'light.webp',quality=94,method=4,exact=True)
    info['files']={n:metadata((base/n).read_bytes()) for n in ['uv.bin','light.webp']}
    print('packed',zone,info['coverage'],info['files']['light.webp']['bytes'],'bytes',flush=True)
    return info


def install():
    with TemporaryDirectory(dir=WORK) as tmp:
        stage=Path(tmp)
        atlas=stage/'bakes33'
        meta={'world':WORLD_SHA,'zones':{zone:combine(zone,atlas/zone) for zone in SITES}}
        commit=stage/'manifest33.mjs'
        commit.write_text('export const focus33='+json.dumps(meta,separators=(',',':'))+'\n',encoding='utf8')
        verify(stage)
        changed=[]
        try:
            for i,src in enumerate([p for p in atlas.rglob('*') if p.is_file()]+[commit]):
                dest=PUBLIC/src.relative_to(stage)
                dest.parent.mkdir(parents=True,exist_ok=True)
                old=(stage/('saved-%02d'%i)) if dest.exists() else None
                if old:shutil.copy2(dest,old)
                src.replace(dest)
                changed.append((dest,old))
            verify(PUBLIC)
        except BaseException:
            for dest,old in reversed(changed):
                if old:old.replace(dest)
                else:dest.unlink(missing_ok=True)
            raise


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--verify',action='store_true',help='read only the packaged game files, not work/')
    args=cli.parse_args()
    if args.verify:verify()
    else:install()
