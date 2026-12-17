"""Regression checks for the final site. Coordinates are metres, local north up."""
from network import *
from views import T
import numpy as np
import xml.etree.ElementTree as ET
import re
A=D.parent/'site/assets'
for key,page in [('terrain','walk'),('flight','flight')]:
    html=(A/(page+'.html')).read_text(encoding='utf8')
    raw=(A/(key+'.bin')).read_bytes()
    size,idx=re.search(r"fetchPack\('"+key+r"\.bin',(\d+),(\[\[.*?\]\])\)",html).groups()
    assert len(raw)==int(size)
    end=0
    for name,a,b in json.loads(idx):
        assert a==end and a<b<=len(raw)
        end=b
        if name=='walk.bin.gz':
            assert raw[a:b]==(D/name).read_bytes()
            grid=np.frombuffer(gzip.decompress(raw[a:b]),dtype=np.uint8).reshape(8192,8192)
        if name.endswith('.gz'):gzip.decompress(raw[a:b])
    assert len(raw)==end
def heights(q):
    i,j=np.floor((np.array(q)+1024)*4).astype(int).T
    return grid[j,i].astype(int)
def check(k,line):
    p=sh.get_coordinates(sh.line_interpolate_point(line,np.linspace(0,line.length,math.ceil(line.length*10)+1)))
    z=heights(p)
    assert z.max()<255 and abs(np.diff(z)).max()<=4,(k,p[z==255][:4],z.max(),abs(np.diff(z)).max())
    print(k,len(z),round(line.length,1),'m')
for k,curve in {**precincts.routes(),'northA':west[0],'northB':west[1],'southA':south[0],'southB':south[1]}.items():
    for d in (0,1.2,-1.2):
        check(k+' '+str(d),curve.offset_curve(d) if d else curve)
for i,line in enumerate(slips):check('slip '+str(i+1),line)
for sign in (-1,1):
    for side in (-14,14):
        check('end connection',LineString([at(sign*k,side) for k in range(200,218)]))
    for lo,hi,v in [(116,152,10.1),(152,427,8.5)]:
        check('east axis', LineString([T(k,sign*v,0)[:2] for k in (lo,hi)]))
    assert np.all(heights([at(sign*s,x) for s in range(51,204) for x in [-7,0,7]])==255)
    assert np.all(heights([at(sign*s,x) for s in [32,48.6] for x in [-5,0,5]])==255)
for k,l in east.routes().items():check(k,l)
assert np.all(heights([at(0,x) for x in range(-29,30)])!=255)
assert max(heights([at(s,0) for s in range(-22,23)]))<255
assert 2699<deck.area<2701
assert all(level(t)<=-5.26 for t in range(-49,50))
q=read('quads.gz')
layers={n:geo for group,n,m,lo,hi,geo in q['layers']}
assert all(n in layers for n in ['西一门 · 地面广场','学府路 · 三角梅花带','学府路 · 辅路'])
for name in ('学府南路','学府路 · 辅路','公共道路'):
    surface=shape(layers[name])
    trees=np.array(q['trees']+read('belt.gz'))
    assert not sh.contains_xy(surface,trees[:,0],trees[:,1]).any(),name
assert shape(layers['公共道路']).intersection(precincts.parking()).area<.01
f=json.loads((A/'flight-data.js').read_text(encoding='utf8').split('=',1)[1].strip().rstrip(';'))
assert len(f['chapters'])==17 and len(f['samples'])==3361 and f['duration']==168
ET.parse(A/'map.svg')
print('PASS: 2 packs, 17 chapters, 10 x 3 walking lines, 4 merges and both approaches, avenue, gate, bridges, collision exclusions, SVG')


from east_frame import J
import eastgate
fixed=list(eastgate._BOLLARDS)
for side in (-1,1):
    fixed += [(435,side*26.1),(437.92,side*22.11),(437.92,side*23.28),*eastgate._posts(side),*eastgate._lamps(side)]
assert (heights([T(x,y,0)[:2] for x,y in fixed])==255).all()
assert (heights([J(x,-82) for x in east.canopy]+[J(x,-86) for x in (9,49)]+[J(x,-91.2) for x in (5,26,38,51)])==255).all()
assert (heights([J(x,-91.2) for x in range(31,36)])<255).all()
assert (heights([J(side*58,91*(k/11-.5)) for side in (-1,1) for k in range(12)])==255).all()
assert (heights([T(476,32.8,0)[:2],T(501,20,0)[:2],T(515,17,0)[:2]])<255).all()
r=shape(layers['公共道路']).intersection(east.clearance)
for geo in (shape(layers['奋楫湖']),shape(layers['校园围边']),east.island,shape(next(b[4] for b in q['buildings'] if b[3]=='podium'))):
    assert r.intersection(geo).area < .01
for l in (east.north,east.south,*east.ties,east.side,east.front,*east.trunks):
    assert l.difference(r.buffer(.02)).length<.05
print('PASS: V8.1 east, 16 routes,',len(fixed),'gate obstacles, crossing, new tree pits, lamps, rails and avenue')
