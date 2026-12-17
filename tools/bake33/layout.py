"""Repack shipped UV islands into stand-alone, near-field lightmaps. Never renumber the game mesh."""
from pathlib import Path
import gzip, sys, json, hashlib, subprocess, tempfile
import numpy as np
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
PUBLIC=ROOT/'public'
WORK=HERE/'work'
sys.path.insert(0,str(HERE.parent))
from bake23.bake import WORLD_SHA,model
from bake29.layout import visible,sites

SIZE=2048
# Every zone replaces whole VAOs. Coordinates are camera approach points, not GPS.
SITES={
    'library':([0,1,2,3,4],240.,130.),
    'dial':([1010],284.65,138.27),
    'canteen':([972,974],-383.14,-595.65),
    'dorm':([917,918,919,920],-497.187,-692.643),
}

def manifest(path):
    return json.loads(path.read_text(encoding='utf8').split('=',1)[1])

def baseline():
    old=manifest(PUBLIC/'manifest29.mjs')
    campus=manifest(PUBLIC/'manifest30.mjs')
    if old['world']!=WORLD_SHA or campus['world']!=WORLD_SHA:
        raise ValueError('Wrong campus version')
    result={}
    for m,path in [(old,'bakes29'),(campus['zones']['west'],'bakes30/west')]:
        packed=(PUBLIC/path/'uv.bin').read_bytes()
        if hashlib.sha256(packed).hexdigest()!=m['files']['uv.bin']['sha']:
            raise ValueError('Original UV buffer has changed')
        uv=np.frombuffer(gzip.decompress(packed),'<u2').reshape(-1,3,2)
        offset=0
        for i,start,n in m['parts']:
            result[i]=(start,n,uv[offset:offset+n//3])
            offset+=n//3
        assert offset==len(uv)
    return result,old['meshCRC']

def area2(uv):
    a,b,c=uv.astype('f8').transpose(1,0,2)
    return abs((a-b)[:,0]*(a-c)[:,1]-(a-b)[:,1]*(a-c)[:,0])*.5

def repack(zone,old,centres,anchor):
    # Original layouts pair at most two triangles per island. Recover adjacency
    # from identical quantized UV points so a paired diagonal stays seamless.
    index={}
    chart=np.empty(len(old),'i4')
    count=0
    for i,tri in enumerate(old):
        keys=[p.tobytes() for p in tri]
        shared={index[k] for k in keys if k in index}
        assert len(shared)<=1
        if shared:j=next(iter(shared))
        else:j=count;count+=1
        chart[i]=j
        for k in keys:index[k]=j
    assert np.bincount(chart).max()<=2
    lo=np.full((count,2),65536);hi=np.zeros((count,2),int)
    np.minimum.at(lo,chart,old.min(1));np.maximum.at(hi,chart,old.max(1))
    size=(hi-lo)*(4096./65535)
    assert size.min()>0
    # Boost pedestrian-level reveals and undersides; lower bound every island
    # by its original 4K pixel extent even far from the entry.
    dist=np.linalg.norm(centres[:,:2]-anchor,axis=1)
    lift=np.clip(1.-dist/54,0.,1.)*np.clip(1.2-centres[:,2]/28,0.,1.)
    if zone=='dial':lift[:]=0
    weights=np.zeros(count);np.maximum.at(weights,chart,lift)
    def trial(k):
        scale=1.+(k-1.)*(1.+.48*weights)
        dims=np.ceil(size*scale[:,None]+.11).astype(int)+4
        if np.any(dims>SIZE) or np.prod(dims,axis=1).sum()>SIZE**2:return
        order=np.argsort(-(dims[:,1]*SIZE+dims[:,0]),kind='stable')
        origin=np.zeros_like(dims)
        rows=[];bottom=0
        for i in order:
            w,h=dims[i]
            for row in reversed(rows):
                if row[0]+w<=SIZE:
                    origin[i]=row;row[0]+=w;break
            else:
                if bottom+h>SIZE:return
                origin[i]=[0,bottom];rows.append([w,bottom]);bottom+=h
        return origin,dims
    a,b=1.,9.
    for _ in range(13):
        k=(a+b)/2
        if trial(k) is None:b=k
        else:a=k
    best=trial(a)
    if best is None: raise ValueError(f"{zone}: original islands do not fit")
    origin,dims=best
    local=(old-lo[chart,None])/(hi-lo)[chart,None]
    mapped=origin[chart,None]+2.05+local*(dims[chart,None]-4.1)
    fit=np.rint(mapped*(65535/SIZE)).astype('<u2')
    ratio=area2(fit)*.25/area2(old)
    assert ratio.min()>1 and fit.min()>6
    return fit,np.column_stack([origin,dims]).astype('i4')

def prepare(zone,exe,parts,raw,source,crc):
    indices,x,y=SITES[zone]
    batches=[];verts=[];col=[];grids=[]
    offsets=np.cumsum([0]+[p[1]*3 for p in parts])
    for i in indices:
        start,n,uv=source[i]
        p=parts[i]
        assert start==offsets[i] and n==3*p[1]
        section=raw[start:start+n]
        verts.append((section['xyz']/65535.*p[5:8]+p[2:5]).astype('f4').reshape(-1,3,3))
        col.append(section['rgba'][::3])
        grids.append(uv)
        batches.append([i,start,n])
    v=np.concatenate(verts);c=np.concatenate(col);grid=np.concatenate(grids)
    use=grid[:,0,0]!=0
    valid=np.isin(c[:,3],[0,4,5,6,8])
    valid&=np.linalg.norm(np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]),axis=1)>.00004
    assert (valid|~use).all()
    flip=np.zeros(len(v),bool)
    if zone in sites:
        hits=visible(exe,v[valid],*sites[zone][1:])
        flip[valid]=hits[:,1]>hits[:,0]
    else:
        offset=0
        for q in verts:
            sl=slice(offset,offset+len(q))
            kept=valid[sl]
            lo,hi=q[kept].min((0,1)),q[kept].max((0,1))
            hits=visible(exe,q[kept],(lo+hi)*.5,max(8.,np.linalg.norm(hi-lo)*1.015),.179,[])
            flip[sl][kept]=hits[:,1]>hits[:,0]
            offset+=len(q)
    old=grid[use]
    uv,charts=repack(zone,old,v[use].mean(1),[x,y])
    dense=np.zeros_like(grid);dense[use]=uv
    pixel=lambda q,size:round(float(area2(q).sum()*(size/65535.)**2))
    before=pixel(old,4096);after=pixel(uv,SIZE)
    info=dict(world=WORLD_SHA,parts=batches,meshCRC=crc,size=SIZE,x=x,y=y,
        charts=len(charts),faces=len(old),baseTexels=before,texels=after)
    print(zone,'faces',len(old),'charts',len(charts),'texel area',before,'->',after,round(after/before,2),flush=True)
    work=WORK/zone
    work.mkdir(parents=True,exist_ok=True)
    (work/'layout.json').write_text(json.dumps(info,indent=1),encoding='utf8')
    (work/'uv.bin').write_bytes(gzip.compress(dense.tobytes(),mtime=0))
    np.save(work/'charts.npy',charts)
    ground=np.array([[-1100,-1100,-.055],[1100,-1100,-.055],[1100,1100,-.055],[-1100,1100,-.055]],'f4')
    cast=valid&~use
    blockers=np.concatenate((v[cast],ground[[[0,1,2],[0,2,3]]]))
    linear=np.clip((c[:,:3]/255.)**2.2,.018,.85).astype('f4')
    blockColors=np.concatenate((linear[cast],np.array([[.29,.28,.25]]*2,'f4')))
    vs=v[use];coords=uv.astype('f4')/65535
    f=flip[use]
    vs[f]=vs[f,::-1];coords[f]=coords[f,::-1]
    np.savez(work/'campus.npz',verts=vs,colors=linear[use],uv=coords,blockers=blockers,blockColors=blockColors)

def build():
    if not __debug__:raise RuntimeError('Python checks disabled')
    buf,parts=model()
    raw=np.frombuffer(buf,dtype=[('xyz','<u2',3),('rgba','u1',4)])
    source,crc=baseline()
    WORK.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=WORK) as temp:
        exe=Path(temp)/'visible.exe'
        subprocess.run(['g++','-std=c++17','-O3',str(HERE.parent/'bake29/visible.cpp'),'-o',str(exe)],check=True)
        for zone in SITES:prepare(zone,exe,parts,raw,source,crc)

if __name__=='__main__':build()
