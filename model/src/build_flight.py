"""Recreate the game mesh from the V8.1 Blender export. The original camera path selects the same triangle order."""
from pathlib import Path
from base64 import b64encode
from math import cos,sin,radians,pi
import gzip,json,subprocess,sys
import numpy as np

SRC=Path(__file__).resolve().parent
ROOT=SRC.parent
OUT=ROOT/'work/flight'
RATE=20
DURATION=168
# East-north-up in metres, unwrapped headings and elevation in degrees.
# Eye motion and view motion are independent around the inner turns.
KEYS=[
 (0,780,216,86,176,-17),
 (4,710,233,56,182,-17),
 (8,643,247,39,194,-8.5),
 (15,490,194,47,197,-8),
 (20,374,161,53,196,-14),
 (24,303,119,50,171,-19),
 (28,245,77,68,136,-25),
 (31,194,78,83,137,-23),
 (36,108,130,85,145,-23),
 # Northbound arc frames the front court before looking back down both side roads.
 (39,55,181,91,152,-15),
 (44,-43,258,96,159,-24),
 (47,-91,332,105,196,-39),
 (50,-151,377,114,237,-46),
 (52,-193,376,117,268,-39),
 (56,-241,306,118,303,-43),
 # West Gate is visible ahead, with the underpass receding below the cross-campus road.
 (59,-247,218,115,284,-38),
 (62,-236,130,113,264,-31),
 (65,-220,42,112,250,-45),
 (68,-218,-46,111,223,-36),
 (70,-231,-106,106,198,-36),
 (73,-246,-200,107,218,-36),
 (76,-231,-298,118,242,-37),
 # Follow Xuefu South Road. Look into the southern junction, then across to Zijin.
 (79,-194,-403,129,264,-31),
 (82,-175,-505,129,245,-45),
 (85,-196,-597,118,192,-40),
 (88,-251,-668,108,173,-24),
 # Lake-side approach to 64. Hold the facade, then reveal its southern access.
 (91,-319,-719,99,176,-23),
 (94,-390,-763,94,159,-33),
 (97,-470,-792,99,119,-46),
 (101,-580,-797,115,55,-36),
 (105,-655,-727,139,22,-27),
 (111,-639,-516,151,31,-24),
 (117,-519,-336,152,33,-21),
 (124,-313,-133,152,50,-22),
 (130,-142,60,165,52,-23),
 (135,12,235,167,56,-22),
 (140,164,410,141,41,-28),
 (144,330,507,117,-7,-26),
 (148,510,542,124,-69,-30),
 (152,652,475,134,-129,-36),
 (156,763,346,135,-164,-26),
 (160,837,237,136,-187,-19),
 (164,831,201,112,-191,-19),
 (168,780,216,86,-184,-17)
]
STOPS=[
 (0,'东门','Gate'), (7,'嘉锡大道','Avenue'),(16,'思勤湖','Lake'),
 (21,'图书馆与日晷','Library'),(29,'公共教学区','Teaching'),
 (39,'邵武楼','Shaowu'),(51,'化学学院','Chemistry'),
 (62,'丁香园与京元','NorthDining'),(75,'生活区','Dining'),
 (82,'紫荆园','CanteenClose'),(88,'64 号楼','Residence64'),
 (101,'望舒湖','SouthLake'),(114,'校园全景','Campus'),
 (126,'教学楼群','TeachingHall'),(136,'北区学院','NorthCampus'),
 (144,'北区工科组团','Engineering'),(151,'晋江楼','Jinjiang')]
def route():
    # Periodic cubic Hermite interpolation followed by a short symmetric low-pass
    # filter; the last sample closes with exactly one complete rotation.
    raw=np.array(KEYS,float)
    turn=np.array([DURATION,0,0,0,-360,0])
    extended=np.vstack((raw[-2]-turn,raw,raw[1]+turn))
    m=(extended[2:,1:]-extended[:-2,1:])/(extended[2:,:1]-extended[:-2,:1])
    times=np.arange(RATE*DURATION+1)/RATE
    k=np.searchsorted(raw[:,0],times,side='right')-1
    k=np.clip(k,0,len(raw)-2)
    w=raw[k+1,:1]-raw[k,:1]
    u=(times[:,None]-raw[k,:1])/w
    v=(1-u)**2*((1+2*u)*raw[k,1:]+u*w*m[k])+u*u*((3-2*u)*raw[k+1,1:]+(u-1)*w*m[k+1])
    for i in range(v.shape[1]):
        width=1.12 if i<3 else 2.32
        n=round(3.5*width*RATE)
        win=np.exp(-.5*(np.arange(-n,n+1)/(width*RATE))**2)
        p=np.r_[v[-n-1:-1,i]-turn[i+1],v[:,i],v[1:n+1,i]+turn[i+1]]
        v[:,i]=np.convolve(p,win/win.sum(),mode='valid')
    print('flight distance',round(np.linalg.norm(np.diff(v[:,:3],axis=0),axis=1).sum(),1),'maximum rates', np.max(np.abs(np.diff(v,axis=0)),axis=0)*RATE)
    assert np.allclose(v[-1]-v[0],turn[1:])
    assert max(abs(np.diff(v[:,3])))*RATE<16
    # Include the loop seam in the motion test. Do not wrap azimuth before differencing.
    velocities=np.diff(v,axis=0)*RATE
    acceleration=np.diff(np.vstack([velocities,velocities[:1]]),axis=0)*RATE
    assert np.linalg.norm(acceleration[:,:3],axis=1).max()<9
    assert np.abs(acceleration[:,3:]).max()<4
    assert v[:,2].min()>38
    v[:,3:]=np.radians(v[:,3:])
    samples=np.column_stack((times,v))
    stops=[]
    for t,name,thumb in STOPS:
        stops.append(dict(t=t,name=name,thumb=thumb))
    return dict(duration=DURATION,chapters=stops,samples=np.round(samples,6).tolist())

def write_route(d):
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/'flight-data.js').write_text('window.FLIGHT='+json.dumps(d,separators=(',',':'),ensure_ascii=False)+';\n',encoding='utf8')

def asset_bundle(data):
    # Walk collision and close-up foliage are unnecessary at the audited flight heights.
    payload={}
    chunks=json.loads(gzip.decompress((ROOT/'output/chunks.gz').read_bytes()))
    raw=np.frombuffer(gzip.decompress((ROOT/'output/world.gz').read_bytes()),np.uint8).reshape(-1,3,10)
    path=np.array(data['samples'])[:,1:4]
    low=np.minimum(path[1:],path[:-1])-8
    high=np.maximum(path[1:],path[:-1])+8
    def broad(lo,hi):return np.flatnonzero(((high>=lo)&(low<=hi)).all(axis=1))
    def inspect(lo,hi,candidates,kind):
        for k in candidates:
            if ((hi>=low[k])&(lo<=high[k])).all(axis=1).any():
                raise RuntimeError(f'Clearance within 8m of {kind} at t={k/RATE:.2f}')
    for trees in chunks['trees']:
        coords=np.array(trees)
        radius=coords[:,4:].max(axis=1,keepdims=True)
        # Conservatively enclose the entire rotating billboard.
        bbox=radius*[12,12,12]
        xyz=coords[:,:3].copy()
        xyz[:,2]+=5.1*coords[:,6]
        limits=(xyz+bbox)[:,2]>=low[:,2].min()
        if limits.any():
            lo=(xyz-bbox)[limits];hi=(xyz+bbox)[limits]
            inspect(lo,hi,broad(lo.min(axis=0),hi.max(axis=0)),'trees')
    parts=[];offset=0;packed=bytearray();area_all=0.;area_kept=0.
    for group,n,x,y,z,l,m,h,k in chunks['parts']:
        src=raw[offset:offset+n];offset+=n
        if k!=-1:continue
        xyz=src[:,:,:6].view('<u2')*[l/65535,m/65535,h/65535]+[x,y,z]
        ids=broad([x,y,z],[x+l,y+m,z+h])
        if len(ids):
            inspect(xyz.min(axis=1),xyz.max(axis=1),ids,group)
        # Preserve all ground, lake, mountain surfaces and lit signage. Reduce sub-pixel trim
        # on complex facades, grouping each LOD as a prefix of the same vertex array.
        a=np.linalg.norm(np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0]),axis=1)*.5
        area_all+=a.sum()
        threshold={1:.013,2:.011,3:.032,4:.045,6:.115,8:.026,9:.006,
                   10:0,11:0,13:0,15:.032,16:.04,17:0,18:.03,19:.005,20:.075,21:.075}.get(group,.05)
        keep=a>threshold
        special=(src[:,0,9]==10)|(group==17)|(group==10)|(group==11)|(group==13)
        keep|=special
        if not keep.any():continue
        area_kept+=a[keep].sum()
        coarse=(a>=1.3)|special
        medium=(a>=.35)|special
        for mask in [coarse,medium&~coarse,keep&~medium]:
            packed.extend(src[mask].tobytes())
        parts.append([group,int(keep.sum()),x,y,z,l,m,h,-1,int(coarse.sum()),int(medium.sum())])
    assert offset==len(raw) and sum(n[1] for n in parts)*30==len(packed)
    print('Audited 8m clearance along all',len(low),'segments incl. all source meshes and tree instances')
    print('Faces, area retained',len(packed)//30,round(area_kept/area_all*100,4))
    chunks['parts']=parts
    def encode(buf):return b64encode(buf).decode('ascii')
    def compress(buf):return encode(gzip.compress(buf,compresslevel=4,mtime=0))
    # Private review export. All unaffected vertices keep their original UV indices.
    import hashlib
    for index,count,digest in ((70976, 492, '2ab0629fc17b175f797334aa3dbfbece96a1bf8cc4c5ac19c11ff4be07713f70'), (88407, 50, 'a4e6d0e780f1c850b9bd5a52175af6bb5e178667b319218e306f2b7d0fbb811c')):
        a,b=index*30,(index+count)*30
        if hashlib.sha256(packed[a:b]).hexdigest()!=digest:
            raise ValueError('Re-evaluate relief slots after changing the source scene')
        packed[a:b]=bytes(b-a)
    payload['world.gz']=compress(bytes(packed))
    payload['chunks.gz']=compress(json.dumps(chunks,separators=(',',':')).encode())
    for name in ('sky.jpg','woods.png'):
        payload[name]=encode((ROOT/'output'/name).read_bytes())
    # Transcode local material maps for distant viewing. No external resource loading.
    from imageio_ffmpeg import get_ffmpeg_exe
    for name in ('grass','wall','road','pave','grassN','wallN','roadN','paveN'):
        src=ROOT/'data'/(name+'.jpg')
        cmd=[get_ffmpeg_exe(),'-v','error','-nostdin','-i',str(src),'-vf','scale=512:512:flags=lanczos','-frames:v','1','-q:v','4','-c:v','mjpeg','-f','image2pipe','pipe:1']
        output=subprocess.check_output(cmd)
        assert output.startswith(b'\xff\xd8')
        payload[src.name]=encode(output)
    print('Payload kB',{k:len(v)//1000 for k,v in payload.items()})
    return payload

