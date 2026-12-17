"""Lay out independent lightmap charts against the exact shipped V8.1 vertex order.
The archive contains only the geometry needed for this bake. No Blender source required.
"""
from pathlib import Path
import gzip, json, sys, tempfile, subprocess, argparse, struct, math
import numpy as np
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from bake23.bake import model, WORLD_SHA

# centre of the subject, extent, and a principal view pointing from the subject to the driver.
sites={
 'library':([0,1,2,3,4],(192,110,19),176,.292,[(239,130,9,45),(207,114,10,62)]),
 'gate':([15,16,17,18],(625,240,2.2),55,.292,[(626,240,2,21)]),
 'tower':([19,20,21,22,23],(549,366,39),164,-1.28,[(510,308,7,46),(553,327,7,42),(543,359,52,93)]),
 'dial':([1010],(284.65,138.27,1.84),19,.292,[(284.6,138.2,1.8,11)])
}

def visible(exe,tris,center,span,phi,near):
    cameras=[[*center,phi+j*math.pi/4,alt,span,1.] for j in range(8) for alt in (.035,.63)]
    cameras+=[[*q[:3],phi+a,el,q[3],1.7] for q in near for a in [-.48,0,.55] for el in [-.12,.34]]
    data=struct.pack('<ii',len(tris),len(cameras))+tris.astype('<f4').tobytes()+np.asarray(cameras,'<f4').tobytes()
    raw=subprocess.run([str(exe)],input=data,stdout=subprocess.PIPE,check=True).stdout
    return np.frombuffer(raw,'<f4').reshape(-1,2)

def unwrap(v,labels,weights):
    # Adjacent coplanar triangle pairs share the diagonal and gutter.
    # Other faces receive disjoint individual charts, with no projection overlap.
    pairs={}
    xyz=v.astype('f8')
    edges=np.roll(xyz,-1,axis=1)-xyz
    lengths=np.linalg.norm(edges,axis=2)
    norm=np.cross(edges[:,0],edges[:,1]);norm/=np.linalg.norm(norm,axis=1)[:,None]
    longest=np.argmax(lengths,axis=1)
    chunks=[]
    for i,j in enumerate(longest):
        a,b=xyz[i,j],xyz[i,(j+1)%3]
        key=tuple(sorted((a.tobytes(),b.tobytes())))
        old=pairs.get(key)
        if old is not None and np.dot(norm[i],norm[old])>.9997:
            anchor=xyz[old,(longest[old]+2)%3]
            if np.dot(np.cross(b-a,anchor-a),norm[i])<0:
                chunks.append((i,old))
                del pairs[key]
                continue
        if old is not None:chunks.append((old,))
        pairs[key]=i
    chunks.extend((i,) for i in pairs.values())
    count=len(chunks)
    ix=np.array([x[0] for x in chunks])
    other=np.array([x[-1] for x in chunks])
    pts=np.concatenate((xyz[ix],xyz[other]),axis=1)
    points=pts-pts[:,:1]
    axes=edges[ix]/lengths[ix,:,None]
    ortho=np.cross(norm[ix,None],axes)
    projections=np.stack((points@axes.transpose(0,2,1),points@ortho.transpose(0,2,1)),axis=3)
    ext=np.ptp(projections,axis=1)
    best=np.argmin(ext[:,:,0]*ext[:,:,1],axis=1)
    plane=projections[np.arange(count),:,best,:]
    plane-=plane.min(axis=1)[:,None]
    wide=plane[:,:,0].max(1)<plane[:,:,1].max(1)
    plane[wide]=plane[wide,:,::-1]
    size=plane.max(axis=1)
    assert (size>1.e-7).all()
    ideal=np.clip(size*np.maximum(weights[ix],weights[other])[:,None],.01,405)
    def trial(k):
        dims=np.clip(np.ceil(ideal*k),2,510).astype(int)+4
        order=np.argsort(-(dims[:,1]*2048+dims[:,0]),kind='stable')
        shelf=[]
        origin=np.zeros_like(dims)
        bottom=0
        for i in order:
            w,h=dims[i]
            for row in reversed(shelf):
                if row[0]+w<=2048:
                    origin[i]=row
                    row[0]+=w
                    break
            else:
                if bottom+h>2048:return None
                origin[i]=[0,bottom]
                shelf.append([w,bottom])
                bottom+=h
        return origin,dims
    # Pixel centres inside the gutters. The same normalized layout fits 2K and 4K.
    ratio=math.sqrt(3100000/np.prod(ideal,axis=1).sum())
    for _ in range(45):
        result=trial(ratio)
        if result is not None:break
        ratio*=.92
    if result is None:raise ValueError('Not enough atlas space for gutters')
    origin,dims=result
    uv6=(origin[:,None]+2.05+plane/size[:,None]*(dims[:,None]-4.10))/2048
    uv=np.zeros((len(v),3,2),dtype=np.float32)
    uv[ix]=uv6[:,:3];uv[other]=uv6[:,3:]
    assert uv.min()>0 and uv.max()<1
    print('charts',count,'density',round(ratio,3),'occupied including padding',round(np.prod(dims,axis=1).sum()/2048**2,3),flush=True)
    return uv,np.column_stack([origin,dims,labels[ix]]).astype('i4')

def build(dest):
    dest.mkdir(parents=True,exist_ok=True)
    buf,parts=model()
    raw=np.frombuffer(buf,dtype=[('xyz','<u2',3),('rgba','u1',4)])
    offsets=np.cumsum([0]+[p[1] for p in parts])
    all_v=[];all_c=[];ids=[];orient=[];labels=[];weights=[];blockers=[];blockColors=[]
    used=[]
    with tempfile.TemporaryDirectory() as temp:
        exe=Path(temp)/'visible.exe'
        subprocess.run(['g++','-std=c++17','-O3',str(HERE/'visible.cpp'),'-o',str(exe)],check=True)
        for site,(tag,(chunks,center,span,phi,near)) in enumerate(sites.items()):
            vs=[];cs=[];faces=[]
            for p in chunks:
                start,end=offsets[p:p+2]
                part=parts[p]
                data=raw[start*3:end*3]
                xyz=(data['xyz']/65535.*part[5:8]+part[2:5]).astype('f4').reshape(-1,3,3)
                vs.append(xyz);cs.append(data['rgba'][::3]);faces.append(np.arange(start,end))
                used.append([p,int(start*3),int((end-start)*3)])
            v=np.concatenate(vs);c=np.concatenate(cs);fid=np.concatenate(faces)
            mid=v.mean(axis=1)
            area=.5*np.linalg.norm(np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]),axis=1)
            good=(area>.00002)&~np.isin(c[:,3],[1,2,3,7,9,10])
            if tag=='gate':good&=np.linalg.norm(mid[:,:2]-center[:2],axis=1)<46
            if tag=='dial':good&=area>.000003
            v=v[good];c=c[good];fid=fid[good];area=area[good];mid=mid[good]
            col=np.clip((c[:,:3]/255.)**2.2,.018,.85).astype('f4')
            vis=visible(exe,v,center,span,phi,near)
            flip=vis[:,1]>vis[:,0]
            vis=vis.sum(axis=1)
            # Spend resolution on walking-height facades and small sculpted features.
            lim=[.052,.008,.095,.0013][site]
            priority=np.sqrt(np.clip(vis/np.maximum(.001,area),0,50000))
            use=(vis>2)&(area>lim)
            use&=(c[:,3]!=5)|(area>2.3)
            if site==2:use&=(mid[:,2]<19)|(area>.48)
            if site==1:use&=(mid[:,2]>.10)|(area>.6)
            focus=np.clip(priority/35,.55,2.)*[1,1.7,.97,4.6][site]
            if site==2:focus*=np.where(mid[:,2]<21,1.2,.64)
            focus*=np.where(c[:,3]==5,.6,1.)
            if tag=='dial':focus=np.minimum(focus,6.)
            print(tag,len(v),'receive',use.sum(),'area',round(area[use].sum()),'flip',flip[use].sum(),flush=True)
            all_v.append(v[use]);all_c.append(col[use]);orient.append(flip[use])
            labels.append(np.full(use.sum(),site));ids.append(fid[use]);weights.append(focus[use])
            blockers.append(v[~use]);blockColors.append(col[~use])
    vs=np.concatenate(all_v);flip=np.concatenate(orient)
    colours=np.concatenate(all_c);ids=np.concatenate(ids)
    uv,charts=unwrap(vs,np.concatenate(labels),np.concatenate(weights))
    dense=np.zeros((len(raw),2),'<u2')
    dense.reshape(-1,3,2)[ids]=np.rint(uv*65535).astype('<u2')
    uv=dense.reshape(-1,3,2)[ids].astype('f4')/65535
    vs[flip]=vs[flip,::-1];uv[flip]=uv[flip,::-1]
    # Neutral ground for indirect bounce. The ground is a blocker, never a UV receiver.
    ground=np.asarray([[-100,-100,-.055],[850,-100,-.055],[850,650,-.055],[-100,650,-.055]],'f4')
    blockers.append(ground[[[0,1,2],[0,2,3]]]);blockColors.append(np.array([[.29,.28,.25]]*2,'f4'))
    np.savez(dest/'campus.npz',verts=vs,colors=colours,uv=uv,blockers=np.concatenate(blockers),blockColors=np.concatenate(blockColors))
    np.save(dest/'charts.npy',charts,allow_pickle=False)
    layout=b''.join(dense[start:start+n].tobytes() for _,start,n in used)
    (dest/'uv.bin').write_bytes(gzip.compress(layout,compresslevel=8,mtime=0))
    (dest/'layout.json').write_text(json.dumps(dict(world=WORLD_SHA,parts=used,names=list(sites),charts=len(charts),faces=len(ids)),indent=1),encoding='utf8')
    print('bake ready',len(ids),'triangles',len(layout),'UV bytes',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--work',type=Path,default=HERE/'work')
    build(parser.parse_args().work)

