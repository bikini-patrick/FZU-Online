"""Rebuild the outdoor illumination atlas and lightweight instance prototypes.

Offline tool only. Uses V8.1 read-only, Python + NumPy + OpenCV. Run from anywhere.
No photos are loaded or edited. The binary contains derived mesh and lighting data.
"""
import gzip, json, struct
from pathlib import Path
import cv2 as cv
import numpy as np
ROOT = Path(__file__).resolve().parents[1]
V8 = ROOT/'model'
asset = ROOT/'public/assets'
out = asset/'landscape.bin'
source = V8/'output'
meta = json.loads(gzip.decompress((source/'chunks.gz').read_bytes()))
streetlights = json.loads(gzip.decompress((V8/'data/campus.json.gz').read_bytes()))['streetlights']
raw = np.frombuffer(gzip.decompress((source/'world.gz').read_bytes()), 'u1').reshape(-1,3,10)
game = (asset/'world.bin').read_bytes()
assert meta['trees']==json.loads(gzip.decompress(game[8857997:9158290]))['trees']
rng = np.random.default_rng(2212)

def vertices(t, i):
    return t[:,:,:6].copy().view('<u2')*(np.array(i[5:8])/65535)+np.array(i[2:5])

def thin_tree(t, i):
    """Weld twigs in local space. Replace groups of folded leaves with wider blades."""
    p=vertices(t,i)
    palm=i[8]==14
    bark=t[:,0,9]==0
    q=p[bark]
    # Thin branches need connected edges; dropping small faces would punch holes.
    step=np.where(q[:,:,2:3]<3,.073,.126) if not palm else .115
    keys=np.rint(q/step).astype('i4')
    _,idx=np.unique(keys.reshape(-1,3),axis=0,return_inverse=True)
    idx=idx.reshape(-1)
    pooled=np.array([np.bincount(idx, weights=a) for a in q.reshape(-1,3).T]).T/np.bincount(idx)[:,None]
    ii=idx.reshape(-1,3); indices=np.sort(ii,axis=1)
    good=np.logical_and(indices[:,0]!=indices[:,1],indices[:,1]!=indices[:,2])
    keep=np.flatnonzero(good)[np.unique(indices[good],axis=0,return_index=True)[1]]
    trunk=pooled[ii[keep]]; brown=t[bark,0,6:][keep]
    blades=p[~bark]; colors=t[~bark,0,6:]
    center=blades.mean(1)
    edges=blades-np.roll(blades,1,axis=1)
    axis=edges[np.arange(len(edges)),np.linalg.norm(edges,axis=2).argmax(1)]
    axis/=np.maximum(1.e-7,np.linalg.norm(axis,axis=1)[:,None])
    # Cluster by leaf centre. Every projected blade retains its original orientation and tint.
    cell=.183 if palm else .276
    quant=np.floor(center/cell).astype(np.int32)
    _,a=np.unique(quant,axis=0,return_index=True)
    a=rng.permutation(a)
    normal=np.cross(edges[a,0],edges[a,1])
    wide=np.cross(axis[a],normal)
    wide/=np.maximum(1.e-7,np.linalg.norm(wide,axis=1)[:,None])
    factor=rng.uniform(.80,1.18,(len(a),1))
    tip=axis[a]*factor*(.274 if palm else .227)
    side=wide*factor*(.108 if palm else .154)
    mid=center[a]
    leaf=np.stack([mid-tip*.75,mid+tip*.14+side,mid+tip],axis=1)
    extra=np.stack([mid-tip*.75,mid+tip,mid-tip*.16-side],axis=1)
    # Area compensated half canopy and single-sided medium LOD. Both render double-sided.
    near=np.concatenate([leaf,extra])
    positions=np.concatenate([trunk,near],axis=0)
    tint=np.concatenate([brown,colors[a],colors[a]],axis=0)
    use=min(len(a),max(900,int(len(a)*.54)))
    # Prefix LOD also used for cast shadows.
    positions[len(trunk):len(trunk)+use]=mid[:use,None]+(leaf[:use]-mid[:use,None])*1.23
    return positions,tint,len(trunk)+use

def compress_trees():
    chunks=[];packed=bytearray();start=0
    for i in meta['parts']:
        n=i[1];t=raw[start:start+n];start+=n
        if i[8]<0:continue
        points,color,medium=thin_tree(t,i)
        lo=points.min(axis=(0,1));size=points.max(axis=(0,1))-lo
        buf=np.empty((len(points),3,10),'u1')
        buf[:,:,:6].view('<u2')[:]=np.rint((points-lo)/size*65535).clip(0,65535).astype('<u2')
        buf[:,:,6:]=color[:,None]
        packed.extend(buf.tobytes())
        chunks.append([12,len(points),*lo.tolist(),*size.tolist(),i[8],medium,medium])
    print('Tree LODs (full and shadow)',[(i[1],i[9]) for i in chunks],flush=True)
    assert len(chunks)==15
    return chunks,packed

def trim(parts,mesh):
    # Reproduce the flight exporter's retention cutoffs, then restore just the missing faces.
    # Walk-up details (stone engraving, sundial ticks, planting and trims) had been
    # sized for distant aerial footage. Never draw a duplicated coplanar face.
    threshold={1:.013,2:.011,3:.032,4:.045,6:.115,8:.026,9:.006,15:.032,16:.04,18:.03,19:.005,20:.075,21:.075}
    start=0;count=0
    totals={}
    for i in meta['parts']:
        group,n,x,y,z,l,w,h,k=i
        src=raw[start:start+n];start+=n
        if k!=-1 or group in (17,10,11,13):continue
        xyz=vertices(src,i)
        a=np.linalg.norm(np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0]),axis=1)*.5
        lost=(a<=threshold.get(group,.05))&(src[:,0,9]!=10)
        # Far-away AC grilles, trim etc. only need the largest pieces.
        important=group in (1,2,3,9,18,19)
        if not important:lost&=(a>.018)|((src[:,0,9]==5)&(a>.006))
        if not lost.any():continue
        missing=src[lost]; medium=a[lost]>.007
        if group in (1,2,3,9,19):medium[:]=True
        pieces=np.concatenate([missing[medium],missing[~medium]])
        # A tight cell bound makes the extra surface detail cheap to cull at ground level.
        bounds=xyz[lost].reshape(-1,3)
        lo,hi=bounds.min(0),bounds.max(0)
        parts.append([100+group,len(missing),x,y,z,l,w,h,-1,0,int(medium.sum()),*lo,*hi])
        mesh.extend(pieces.tobytes())
        totals[group]=totals.get(group,0)+len(missing)
        count+=len(missing)
    print('Walk-up detail restored',count,totals,flush=True)

def bake():
    # 1 m per texel. A separate ground visibility term avoids darkening whole buildings.
    N=2048; center=1024
    height=np.zeros((N,N),'u1');trees=height.copy();lamps=height.copy();water=height.copy()
    offset=0; bulbs=[]
    for i in meta['parts']:
        n=i[1];t=raw[offset:offset+n];offset+=n
        if i[8]>=0 or i[0]==17:continue
        p=vertices(t,i)
        k=t[:,0,9]
        planar=np.abs((p[:,1,0]-p[:,0,0])*(p[:,2,1]-p[:,0,1])-(p[:,2,0]-p[:,0,0])*(p[:,1,1]-p[:,0,1]))
        for tri in p[k==1]:
            cv.fillConvexPoly(water,np.rint(tri[:,:2]+center).astype('i4'),255)
        for pos in p[(k==10)&(p[:,0,2]>.5)].mean(1):
            x,y,z=np.rint(pos).astype(int)
            if abs(x)<1024 and abs(y)<1024:lamps[y+center,x+center]=max(lamps[y+center,x+center],min(190,int(46+z*16)))
        roof=(k!=7)&(k!=2)&(planar>.73)&(p[:,:,2].min(1)>1.5)
        # Gather roof projections and edge positions before compositing from low to high.
        for tri in p[roof]:
            bulbs.append((min(255,int(tri[:,2].mean()*2)),np.rint(tri[:,:2]+center).astype('i4')))
    for z,tri in sorted(bulbs,key=lambda b:b[0]):
        cv.fillConvexPoly(height,tri,z)
    for cultivar in meta['trees']:
        for x,y,z,_,sx,sy,sz in cultivar:
            X,Y=round(x)+center,round(y)+center
            if 0<=X<N and 0<=Y<N and z<3 and sz>.23:
                cv.circle(trees,(X,Y),max(1,round(2.15*(sx+sy)/2)),120,-1)
                trees[Y,X]=255
    lights=[]
    def axis(u,v,z):
        return [190.72+u*.95844-v*.28530,110.30+u*.2853+v*.95844,z]
    light_pos=[[x+1.13*np.cos(a),y+1.13*np.sin(a),6.018] for x,y,a in streetlights]
    light_pos.extend(axis(153+j*17,side*15.7,5.02) for j in range(16) for side in (-1,1))
    light_pos.extend(axis(434.2-j*14.66,side*(19.27-1.647),7.847) for j in range(5) for side in (-1,1))
    for x,y,z in light_pos:
        X,Y=round(x)+center,round(y)+center
        if 0<=X<N and 0<=Y<N:
            lamps[Y,X]=255
            lights.append([round(x,3),round(y,3),z])
    # Ground AO integrates visibility of occupied sky sectors over 3 spatial scales.
    shadow=np.zeros_like(height,'f')
    for dist,weight in [(1,.42),(4,.34),(13,.24)]:
        occ=height.astype('f')*.5
        occ=occ/np.sqrt(occ*occ+float(dist*dist))
        shadow+=cv.boxFilter(occ,-1,(2*dist+1,2*dist+1))*weight
    shadow+=cv.GaussianBlur(trees.astype('f')/255,(7,7),1.3)*.72
    occlusion=np.uint8(np.clip(shadow,0,1)*255)
    sources=lamps.astype('f')
    glow=cv.GaussianBlur(sources,(33,33),4.3)*84+cv.GaussianBlur(sources,(11,11),1.45)*4
    texture=np.stack((occlusion, np.uint8(np.clip(glow,0,255)),height),axis=2)
    # Water tiles permit a cheap camera test before launching the reflection pass.
    yy,xx=np.where(cv.resize(water,(128,128),interpolation=cv.INTER_AREA)>0)
    return texture, lights, np.column_stack((xx,yy)).astype('i4').tolist()

parts,mesh=compress_trees()
trim(parts,mesh)
texture, lights, water=bake()
header=json.dumps(dict(parts=parts,lights=lights,water=water),separators=(',',':')).encode()
payload=struct.pack('<II',len(header),len(mesh))+header+mesh+texture.tobytes()
out.write_bytes(gzip.compress(payload,compresslevel=6,mtime=0))
print('Baked world illumination',texture.shape,'lights',len(lights),'water cells',len(water),'bytes',out.stat().st_size)


