"""Generate two supplementary V3.0 campus atlases from the shipping world.bin.

world.bin uses a non-indexed mesh. Each atlas owns *whole original batches*,
and reserves UV=(0,0) for the surfaces that keep the vertex AO fallback.
The V2.9 landmark batches are never re-assigned. No .blend source is needed.
"""
import argparse
from collections import Counter
from pathlib import Path
import gzip
import json
import subprocess
import sys
import tempfile

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from bake23.bake import WORLD_SHA, model
from bake29.layout import unwrap, visible

# V8.1 build.py collection IDs. Do not infer building types from wall materials:
# many metres of road kerb and garden edging use exactly the same stone.
GROUPS = {
    1:'图书馆与钟楼', 2:'嘉锡大道与东门', 3:'晋江楼', 4:'公共教学楼群',
    5:'院系与公共设施', 6:'学生生活区', 7:'科技园', 8:'田径场与球场',
    9:'校园路网与步道', 10:'湖岸栈道', 11:'长湾山与地形', 13:'地块与基座',
    15:'64号楼', 16:'65号楼施工示意', 17:'远山', 18:'花境与街道小品',
    19:'日晷', 20:'院系组团与邵武楼', 21:'生活区餐厅与桃李园'
}
REGIONS = {'west': (6,15,16,21), 'east': (2,4,5,7,8,10,20)}
EXCLUDED = {9:'road and footpath network',11:'terrain',13:'map base',
            17:'mountain backdrop',18:'flowerbeds and street furniture'}
# Check actual facade coverage at the game entry points, named wings from
# colleges.py in world coordinates, and a selection of V8.1 building centres.
# These are spot checks, not a claim to identify a unique building per point.
POIS = [
    ('紫荆园门口',21,-383.1403,-595.6466), ('玫瑰园门口',21,-321.4763,-598.7553),
    ('教学楼门口',4,11.609,207.123), ('64号楼门口',15,-497.187,-692.643),
    ('丁香园',21,-385.46,-152.74), ('京元餐厅',21,-323.38,-134.6),
    ('桃李园',21,57.19,574), ('西北区食堂',21,-633.76,-210.68),
    ('1号楼',6,-424.07,-69.68), ('2号楼',6,-337.17,-43.59),
    ('研究生公寓49号楼',6,-682.2,-615.79), ('西区联排住宅1号楼',6,-889.7,-286.9),
    ('邵武楼',20,-190.91,312.79), ('体育学院',5,-127.03,-563.39),
    ('科技园科研楼1',7,542.15,-661.56), ('羽毛球馆',5,117.99,-729.56),
    ('紫金地质与矿业学院',20,171.09,636.25), ('化工学院',20,168.49,697.56),
    ('机械工程及自动化学院',20,312.54,671.06), ('电气工程与自动化学院',20,477.91,628.99),
    ('物理与信息工程学院',20,504.87,538.42), ('计算机与大数据学院',20,531.83,447.85),
    ('福建省超级计算中心',20,445.44,427.87), ('外国语学院',20,264.23,610.77),
    ('人文社会科学学院',20,322.22,628.03), ('八方物流学院',20,285.17,573.70),
    ('法学院',20,219.88,477.58), ('经济与管理学院',20,328.45,454.60),
    ('土木工程学院',20,-91.33,334.86), ('建筑学院',20,-29.72,390.76),
    ('化学学院',20,-186.15,225.78), ('环境与资源学院',20,-221.38,100.52)
]


def candidates(exe, v, area, mat, group):
    """Inspect every building cell from eight directions and two elevations."""
    mid = v.mean(axis=1)
    z = mid[:,2]
    # Water, vegetation, emissive lettering and ground are excluded upstream.
    # Pane and metal reflections stay dynamic. Keep glass as an occluder.
    allowed = (mat!=5) & (mat!=6) & (z>.06) & (area>.03)
    if group in (2,8,10):
        # Do not spend a wall atlas on sports markings or paved roads.
        allowed &= (z>.34) & (area>.18)
    if not allowed.any():
        return None
    lo, hi = v.min(axis=(0,1)), v.max(axis=(0,1))
    span = max(8., np.linalg.norm(hi-lo)*1.015)
    sides = visible(exe,v,(lo+hi)*.5,span,.179,[])
    hits = sides.sum(axis=1)
    allowed &= hits>0
    if not allowed.any():
        return None
    # Importance is area times visible solid angle, with extra attention to
    # pedestrian height and entrances. Hidden faces remain shadow casters.
    visibility = np.clip(hits*(span/1024.)**2/area, .03, 5.)
    near = np.zeros(len(v),bool)
    for _,g,x,y in POIS[:4]:
        if group==g:
            near |= ((mid[:,0]-x)**2+(mid[:,1]-y)**2 < 18**2) & (z < 11)
    low = np.clip((17.-z)/14.,0,1)
    weight = (.55+.65*low+1.3*near) * (.78+.22*np.sqrt(visibility))
    weight *= np.where(mat==4,.63,1.)
    if group in (2,8,10):
        weight *= .66
    score = np.sqrt(area)*weight*(.32+np.sqrt(visibility))
    # A low-rise or isolated building must not lose its whole frontage to the
    # busiest dormitory. Keep the best surface per 12 m cell and facade side.
    n = np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])/(2*area[:,None])
    flip = sides[:,1]>sides[:,0]
    n[flip] *= -1
    axis = np.argmax(abs(n),axis=1)
    side = axis*2+(n[np.arange(len(v)),axis]>0)
    cell = np.floor(mid[:,:2]/12.).astype('i4')
    key = (cell[:,0]*512+cell[:,1])*8+side
    valid = np.flatnonzero(allowed)
    order = valid[np.lexsort((-score[valid],key[valid]))]
    priority = order[np.r_[True,np.diff(key[order])!=0]]
    score[priority] += 1e6
    return valid, score[valid], weight[valid], flip[valid]


def publish(folder, group_ids, parts, offsets, entries, v, c, coverage):
    folder.mkdir(exist_ok=True,parents=True)
    # Keep the layout reproducible even for equal priority scores.
    ids, scores, weights, flips = (np.concatenate([e[j] for e in entries]) for j in range(4))
    budget = 67000
    order = np.argsort(-scores,kind='stable')[:budget]
    if (scores>=1e6).sum()>budget:
        raise ValueError('Too many required facade cells')
    take = order[np.argsort(ids[order])]
    selected, weights, flips = ids[take], weights[take], flips[take]
    pid = np.searchsorted(offsets,selected,side='right')-1
    used = np.unique(pid)
    batches = [[int(i),int(offsets[i]*3),int(parts[i][1]*3)] for i in used]
    groups = np.array([part[0] for part in parts])[pid]
    active = [g for g in group_ids if np.any(groups==g)]
    labels = np.searchsorted(active,groups)
    assert np.array_equal(np.array(active)[labels],groups)
    print(folder.name,'candidates',len(ids),'receivers',len(take),
          'batches',len(batches),'required cells',int((scores>=1e6).sum()),flush=True)
    vertices = v[selected]
    uv, charts = unwrap(vertices,labels,weights)
    grid = np.zeros((offsets[-1],3,2),dtype='<u2')
    grid[selected] = np.rint(uv*65535).astype('<u2')
    packed = grid[selected].astype('i8')
    a,b,d = packed.transpose(1,0,2)
    if not np.all((b[:,0]-a[:,0])*(d[:,1]-a[:,1])!=(b[:,1]-a[:,1])*(d[:,0]-a[:,0])):
        raise ValueError('Atlas has a degenerate UV triangle')
    uv = grid[selected].astype('f4')/65535
    vertices[flips] = vertices[flips,::-1]
    uv[flips] = uv[flips,::-1]
    mid = vertices.mean(axis=1)
    for g in active:
        chosen = groups==g
        coverage['groups'][g].update(atlas=folder.name,receivers=int(chosen.sum()),
            receiverBatches=int(len(np.unique(pid[chosen]))),flipped=int(flips[chosen].sum()))
    for name,g,x,y in POIS:
        if g not in active:continue
        q = mid[groups==g]
        dist = np.hypot(q[:,0]-x,q[:,1]-y)
        coverage['poi'][name]=dict(group=g,xy=[x,y],within25m=int((dist<25).sum()),
                                    nearestMetres=round(float(dist.min()),2))
    # Adjacent occluders need not be re-exported twice across a 2 km campus.
    # Keep blockers in every occupied tile and its full neighbour ring.
    cast = (c[:,3]!=255)
    cast[selected] = False
    ix = np.flatnonzero(cast)
    tile = np.floor(mid[:,:2]/64.).astype('i4')
    cells = np.unique(tile[:,0]+256*tile[:,1])
    around = np.unique(cells[:,None]+np.array([x+256*y for x in (-1,0,1) for y in (-1,0,1)]))
    other = np.floor(v[ix].mean(axis=1)[:,:2]/64.).astype('i4')
    ix = ix[np.isin(other[:,0]+256*other[:,1],around)]
    ground = np.array([[-1100,-1100,-.055],[1100,-1100,-.055],[1100,1100,-.055],[-1100,1100,-.055]],dtype='f4')
    blockers = np.concatenate((v[ix],ground[[[0,1,2],[0,2,3]]]))
    linear = lambda x: np.clip((x[:,:3]/255.)**2.2,.018,.85).astype('f4')
    colors = np.concatenate((linear(c[ix]),np.array([[.29,.28,.25]]*2,'f4')))
    np.savez(folder/'campus.npz',verts=vertices,colors=linear(c[selected]),uv=uv,
             blockers=blockers,blockColors=colors)
    np.save(folder/'charts.npy',charts,allow_pickle=False)
    raw = b''.join(grid[offsets[i]:offsets[i+1]].tobytes() for i in used)
    (folder/'uv.bin').write_bytes(gzip.compress(raw,compresslevel=8,mtime=0))
    info = dict(world=WORLD_SHA,parts=batches,names=[GROUPS[g] for g in active],
                charts=len(charts),faces=len(take))
    (folder/'layout.json').write_text(json.dumps(info,indent=1),encoding='utf8')
    coverage['atlases'][folder.name] = dict(faces=len(take),charts=len(charts),batches=len(batches),
        blockers=len(blockers),rawUVBytes=len(raw),gzipBytes=(folder/'uv.bin').stat().st_size)
    print(folder.name,coverage['atlases'][folder.name],flush=True)


def build(dest):
    dest.mkdir(exist_ok=True,parents=True)
    buf, parts = model()
    old = json.loads((HERE.parent.parent/'public/manifest29.mjs').read_text('utf8').split('=',1)[1])
    assert old['world']==WORLD_SHA
    skips = {p[0] for p in old['parts']}
    raw = np.frombuffer(buf,dtype=[('xyz','<u2',3),('rgba','u1',4)])
    offsets = np.cumsum([0]+[p[1] for p in parts])
    coords = np.zeros((offsets[-1],3,3),'f4')
    colors = raw['rgba'][::3].copy()
    coverage = dict(world=WORLD_SHA,originalBatches=len(parts),originalFaces=int(offsets[-1]),
                    reusedLandmarks=dict(batches=sorted(skips),faces=old['faces']),
                    groups={},atlases={},poi={})
    entries = {region:[] for region in REGIONS}
    with tempfile.TemporaryDirectory() as temp:
        exe=Path(temp)/'visible.exe'
        subprocess.run(['g++','-std=c++17','-O3',str(HERE.parent/'bake29/visible.cpp'),'-o',str(exe)],check=True)
        for i,p in enumerate(parts):
            g,n = p[:2]
            stats = coverage['groups'].setdefault(g,dict(name=GROUPS[g],batches=0,faces=0,
                landmarkBatches=0,candidates=0,receiverBatches=0,receivers=0))
            stats['batches']+=1
            stats['faces']+=n
            start,end=offsets[i:i+2]
            c = colors[start:end]
            if g in EXCLUDED:
                stats.update(reason=EXCLUDED[g])
                c[:,3] = 255
                continue
            v = coords[start:end]
            v[:] = (raw['xyz'][start*3:end*3]/65535.*p[5:8]+p[2:5]).reshape(-1,3,3)
            area = np.linalg.norm(np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]),axis=1)*.5
            valid = (area>.00003) & np.isin(c[:,3],[0,4,5,6,8])
            c[~valid,3] = 255
            if i in skips:
                stats['landmarkBatches']+=1
                continue
            if not valid.any():continue
            region = next(tag for tag,ids in REGIONS.items() if g in ids)
            result = candidates(exe,v[valid],area[valid],c[valid,3],g)
            if result is not None:
                idx,score,weight,flip = result
                stats['candidates']+=len(idx)
                entries[region].append((start+np.flatnonzero(valid)[idx],score,weight,flip))
    for region,groups in REGIONS.items():
        publish(dest/region,groups,parts,offsets,entries[region],coords,colors,coverage)
    for g,stats in coverage['groups'].items():
        if stats['landmarkBatches']==stats['batches']:
            stats.update(reason='reuses V2.9 landmark atlas')
        elif not stats['receivers'] and g not in EXCLUDED:
            stats.update(reason='no visible structural faces above paved surfaces')
    coverage['criteria'] = ('Additional static architecture only. Exclude water, vegetation, emission, '
        'glass, metal, road decorations, sub-ground and degenerate faces. Keep existing vertex AO on '
        'unselected faces. POI counts use face centres in the indicated group, not unique building IDs.')
    (dest/'coverage.json').write_text(json.dumps(coverage,ensure_ascii=False,indent=2),encoding='utf8')


def check_charts(charts, uv, labels):
    """All six coordinates of a paired quad must be inside the same island."""
    owner = np.full((2048,2048),-1,dtype='i4')
    for i,(x,y,w,h,key) in enumerate(charts):
        assert 0<=x<x+w<=2048 and 0<=y<y+h<=2048 and min(w,h)>=6, i
        area = owner[y:y+h,x:x+w]
        assert not (area>=0).any(), ('overlap',i)
        area[:] = i
    xy = (uv*2048).astype('i4')
    boxes = owner[xy[:,:,1],xy[:,:,0]]
    assert (boxes>=0).all() and (boxes==boxes[:,:1]).all()
    assert np.array_equal(charts[boxes[:,0],4],labels)
    counts = np.bincount(boxes[:,0],minlength=len(charts))
    assert counts.min()>=1 and counts.max()<=2


def verify(work=None):
    """Read the editable inputs or, in a distribution without work/, the shipped UVs."""
    if not __debug__:
        raise RuntimeError('Verification requires Python assertions enabled')
    public = HERE.parent.parent/'public'
    if work is None and (HERE/'work/coverage.json').exists():
        work = HERE/'work'
    coverage = json.loads(((work or HERE)/'coverage.json').read_text('utf8'))
    old = json.loads((public/'manifest29.mjs').read_text('utf8').split('=',1)[1])
    if not work:
        release = json.loads((public/'manifest30.mjs').read_text('utf8').split('=',1)[1])
        assert release['world']==WORLD_SHA
        print('Checking distributed mesh and UVs. Editable bake inputs not present.')
    buf, parts = model()
    raw = np.frombuffer(buf,dtype=[('xyz','<u2',3),('rgba','u1',4)])
    offsets = np.cumsum([0]+[p[1] for p in parts])
    assert coverage['world']==old['world']==WORLD_SHA
    assert coverage['originalBatches']==len(parts) and coverage['originalFaces']==offsets[-1]
    skips = {p[0] for p in old['parts']}
    assert coverage['reusedLandmarks']==dict(batches=sorted(skips),faces=old['faces'])
    assert set(map(int,coverage['groups']))==set(GROUPS)
    checked = set()
    counters = {g:Counter() for g in GROUPS}
    for i,(group,n,*_) in enumerate(parts):
        counters[group].update(batches=1,faces=n,landmarkBatches=int(i in skips))
    points = {}
    for zone,group_ids in REGIONS.items():
        d = (work if work else public/'bakes30')/zone
        summary = coverage['atlases'][zone]
        if work:
            info = json.loads((d/'layout.json').read_text('utf8'))
            assert info['world']==WORLD_SHA
            with np.load(d/'campus.npz',allow_pickle=False) as data:
                verts,uv,colors = data['verts'],data['uv'],data['colors']
                assert verts.shape==(info['faces'],3,3) and uv.shape==(len(verts),3,2)
                assert colors.shape==(len(verts),3)
                assert data['blockers'].shape==(summary['blockers'],3,3)
                assert data['blockColors'].shape==(summary['blockers'],3)
        else:
            info = release['zones'][zone]
        assert info['names']==[GROUPS[g] for g in group_ids]
        assert len(info['parts'])==summary['batches']
        assert info['faces']==summary['faces'] and info['charts']==summary['charts']
        compressed = (d/'uv.bin').read_bytes()
        dense = np.frombuffer(gzip.decompress(compressed),'<u2').reshape(-1,3,2)
        assert len(compressed)==summary['gzipBytes'] and dense.nbytes==summary['rawUVBytes']
        labels = []
        offset = cursor = 0
        for i,start,n in info['parts']:
            g = parts[i][0]
            assert g in group_ids and i not in skips and i not in checked, (zone,i)
            assert start==3*offsets[i] and n==3*parts[i][1]
            checked.add(i)
            encoded = dense[offset:offset+n//3]
            offset += n//3
            valid = (encoded>0).all(axis=(1,2))
            assert valid.any() and not encoded[~valid].any(), i
            a,b,c = encoded[valid].astype('i8').transpose(1,0,2)
            assert np.all((b[:,0]-a[:,0])*(c[:,1]-a[:,1])!=(b[:,1]-a[:,1])*(c[:,0]-a[:,0]))
            section = raw[start:start+n]
            rgba = section['rgba'][::3][valid]
            assert np.isin(rgba[:,3],[0,4,8]).all(), i
            v = (section['xyz']/65535.*parts[i][5:8]+parts[i][2:5]).astype('f4').reshape(-1,3,3)[valid]
            span = slice(cursor,cursor+len(v))
            if work:
                # Cycles flips inward triangles and their UVs together.
                flip = (v!=verts[span]).any(axis=(1,2))
                v[flip] = v[flip,::-1]
                mapped = encoded[valid].astype('f4')/65535
                mapped[flip] = mapped[flip,::-1]
                assert np.array_equal(v,verts[span]) and np.array_equal(mapped,uv[span]), i
                linear = np.clip((rgba[:,:3]/255.)**2.2,.018,.85).astype('f4')
                assert np.array_equal(linear,colors[span]), i
                counters[g].update(flipped=int(flip.sum()))
                labels.append(np.full(len(v),group_ids.index(g)))
            cursor += len(v)
            counters[g].update(receiverBatches=1,receivers=len(v))
            points.setdefault(g,[]).append(v.mean(axis=1))
        assert cursor==info['faces'] and offset==len(dense)
        if work:
            charts = np.load(d/'charts.npy',allow_pickle=False)
            assert charts.shape==(info['charts'],5)
            check_charts(charts,uv,np.concatenate(labels))
        print('PASS',zone,len(info['parts']),'batches',cursor,'receivers',flush=True)
    for g,count in counters.items():
        recorded = coverage['groups'][str(g)]
        assert recorded['name']==GROUPS[g]
        for key in ['faces','batches','receivers','receiverBatches','landmarkBatches']:
            assert recorded[key]==count[key], (g,key)
        if g in points:
            assert g in REGIONS[recorded['atlas']]
            assert count['receivers']<=recorded['candidates']<=count['faces']
            if work:
                assert count['flipped']==recorded['flipped']
        else:
            assert g in EXCLUDED or count['landmarkBatches']==count['batches']
    points = {g:np.concatenate(p) for g,p in points.items()}
    assert len(coverage['poi'])==len(POIS)==32
    for name,g,x,y in POIS:
        q = points[g]
        dist = np.hypot(q[:,0]-x,q[:,1]-y)
        count = int((dist<25).sum())
        assert count>0 and coverage['poi'][name]==dict(group=g,xy=[x,y],within25m=count,
            nearestMetres=round(float(dist.min()),2)), name
    print('PASS',len(POIS),'POIs,',len(counters),'groups,',len(checked),'new batches,',
          len(skips),'landmark batches excluded')
    return points


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--work',type=Path)
    cli.add_argument('--verify',action='store_true',help='check existing inputs or distributed UVs without writing')
    args=cli.parse_args()
    if args.verify:
        verify(args.work)
    else:
        build(args.work or HERE/'work')

