"""Compile V8 from the immutable pre-retrofit campus. No changes to V4–7."""
import gzip,json,math
from pathlib import Path
import shapely as sh
from shapely.geometry import Polygon,LineString,Point,box
from shapely.geometry.polygon import orient
from osm import data
import precincts, east_routes as east
D=Path(__file__).resolve().parents[1]/'data'
def read(f):return json.loads(gzip.decompress((D/f).read_bytes()))
def save(f,v):(D/f).write_bytes(gzip.compress(json.dumps(v,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=5,mtime=0))
def shape(geo):return sh.union_all([Polygon(r[0],r[1:]) for r,t in geo])
def pieces(p):
    if p.is_empty:return
    if p.geom_type=='Polygon':yield orient(p,sign=1)
    elif hasattr(p,'geoms'):
        for c in p.geoms:yield from pieces(c)
def emit(g):
    # Keep per-ring vertex indices for Blender extrusion and face winding.
    geo=[]
    for p in pieces(sh.set_precision(g,.001)):
        if p.area<.0001:continue
        rings=[list(r.coords)[:-1] for r in (p.exterior,*p.interiors)]
        ix={v:i for i,v in enumerate(v for r in rings for v in r)}
        tris=[]
        for t in sh.constrained_delaunay_triangles(p).geoms:
            a,b,c=list(orient(t,sign=1).exterior.coords)[:3]
            tris.append([ix[a],ix[b],ix[c]])
        if tris:geo.append([rings,tris])
    return geo
def way(i):return LineString(data[i][0])
# Midline from opposing mapped carriageways. Projected north-east axis in metres.
centres=[(-226.0,-340.28),(-228.315,-295.325),(-232.25,-253.175),(-239.075,-194.265),
 (-245.015,-147.565),(-250.195,-110.02),(-268.265,-14.035),(-291.745,82.765),
 (-305.41,131.54),(-320.455,180.12),(-338.46,232.88)]
axis=LineString(centres)
zero=axis.project(Point(-259.23,-62))
def at(s,x=0):
    # C1 lateral normal through centreline bends.
    t=zero+s
    p=axis.interpolate(t)
    a,b=[axis.interpolate(min(axis.length,max(0,t+i))) for i in (-7,7)]
    u,v=b.x-a.x,b.y-a.y
    k=x/math.hypot(u,v)
    return p.x+v*k,p.y-u*k
def strips(a,b,l,r):
    steps=[a+i*(b-a)/math.ceil((b-a)/2) for i in range(math.ceil((b-a)/2)+1)]
    return Polygon([at(s,l) for s in steps]+[at(s,r) for s in steps[::-1]])
def level(s):
    # 4.5 m clear below the structural slab. Ramps are approximations.
    t=max(0,min(1,(abs(s)-49)/156))
    return -5.28+5.38*t*t*(3-2*t)
def route(i):
    return way(i).intersection(box(-310,-108,-203,-20) if i in (269466821,727091821) else box(-281,-655,-193,-602))
west=[route(i) for i in (269466821,727091821)]
south=[route(i) for i in (938330386,938330387)]
deck=strips(-22.5,22.5,-30,30)
opening=strips(-205,205,-8.96,8.96)
cap=strips(-49,49,-9.12,9.12)
wings=sh.union_all([strips(-205,205,a,b) for a,b in [(-19.5,-8.96),(8.96,19.5)]])
# Continue at grade past each ramp all the way to the mapped merges.
slips=[]
for sign,side,id in [(-1,1,1372209395),(-1,-1,1372209396),(1,-1,1372209397),(1,1,1372209398)]:
    points=sorted(data[id][0],key=lambda p:sign*p[1])
    tail=[p for p in points if sign*(axis.project(Point(p))-zero)>209]
    slips.append(LineString([at(sign*s,side*12.95) for s in range(43,206,2)]+tail))
    assert tail
bypass=sh.union_all([l.buffer(3.35) for l in slips]).difference(opening)
endcaps=sh.union_all([l.buffer(5.15) for l in slips]).difference(opening)
wings=wings.union(endcaps)
islands=sh.union_all([strips(a,b,-7.4,7.4).buffer(-1.75).buffer(1.75)
                      for a,b in [(-37,-29),(29,37)]])
flowers=sh.union_all([strips(a,b,l,r) for a,b in [(-205,-49),(49,205)]
                        for l,r in [(-9.58,-8.49),(8.49,9.58)]]+
                     [strips(a,b,-9.58,9.58) for a,b in [(-49,-48),(48,49)]])
links=sh.union_all([s.buffer(5.6) for s in west])
southroad=sh.union_all([s.buffer(4.15) for s in south])
top=deck.union(links).union(cap)
mask=sh.union_all([top,opening,wings,southroad.buffer(2)])
def main():
    q=read('baseline.gz')
    layers=q['layers']
    orig={item[1]:item for item in layers}
    def surf(n):return shape(orig[n][-1])
    def put(n,geom):
        orig[n][-1]=emit(geom)
        assert orig[n][-1],n
    def add(n,m,p,lo,hi):
        layers.append(['paths',n,m,lo,hi,emit(p)])
    roads=surf('公共道路')
    roads,walks,marks=precincts.revise(roads,surf('步道与广场').union(roads),surf('主干道标线'))
    roads,walks,marks=east.revise(roads,walks,marks)
    east.extras(add,roads)
    roads=roads.union(southroad).difference(top).difference(opening)
    cuts=opening.buffer(.01)
    spine=surf('学府南路').difference(strips(-204.9,204.9,-12,12))
    put('学府南路',spine)
    put('学府南路标线',surf('学府南路标线').intersection(spine).difference(southroad))
    put('公共道路',roads)
    put('东门 · 铺地',east.apron)
    put('东门 · 绿岛',east.island)
    put('嘉锡大道',surf('嘉锡大道').difference(east.rect(east.T,493.5,-22,522,22)))
    walks=walks.union(southroad.buffer(1.65)).difference(roads).difference(mask.difference(southroad.buffer(1.7))).difference(spine)
    put('步道与广场',walks)
    put('路缘石',roads.buffer(.29).difference(roads).difference(precincts.parking().buffer(1.52)).difference(mask).difference(surf('嘉锡大道').buffer(1)).difference(east.cross.buffer(.7)).difference(east.entrance.buffer(.4).union(east.street.buffer(1))))
    put('主干道标线',marks.intersection(roads).difference(spine.buffer(2)))
    # Remove the legacy east-gate run by its original identity, before re-triangulation.
    fence=orig['校园围边'][-1]
    assert 620<Polygon(fence[3][0][0]).centroid.x<635
    put('校园围边',shape(fence[:3]+fence[4:]).difference(mask.buffer(1)).difference(east.fence_gap))
    # Fill narrow off-boundary gaps between the imported campus grass
    # and the mapped road, below paved surfaces and away from the lake.
    edge=east.rect(east.T,445,-75,519.2,94)
    put('草地',surf('草地').union(edge).difference(cuts))
    add('西一门 · 地面广场','paving',deck,-.28,.202)
    add('西一门 · 斜向通学路','sand',links.difference(deck),-.18,.183)
    add('西一门 · 地道盖板','stone',cap,-.70,.142)
    add('学府路 · 两侧慢行带','paving',wings.difference(top).difference(roads).difference(bypass).difference(spine),-.12,.13)
    add('学府路 · 辅路','road',bypass,-.11,.157)
    add('西一门 · 广场花池','hedge',islands,.14,.61)
    add('学府路 · 三角梅花带','hedge',flowers,.12,.89)
    # Open edges of the depressed carriageway are not a pedestrian walk surface.
    rim=opening.difference(strips(-206,206,-8.45,8.45)).difference(cap)
    add('学府路 · 挡墙顶缘','stone',rim,.10,.79)
    add('三区 · 过街线', 'line',sh.union_all([LineString([(x,-640.2),(x,-633.2)]).buffer(.18,cap_style=2) for x in range(-245,-224)]).intersection(southroad),.116,.116)
    q['xuefu']={'profiles':[[s,*at(s),*at(s,1),level(s)] for s in range(-205,206)],
                'horizon':emit(box(-3950,-3950,3950,3950).difference(opening)),
                'deck':list(deck.exterior.coords)}
    # Eliminate props stranded in the lane or at former crossings.
    clear=east.clearance.union(mask.buffer(1.4)).union(precincts.clearance()).union(spine.buffer(2.15))
    sh.prepare(clear)
    for key in ('trees','streetlights','crossings'):
        q[key]=[t for t in q[key] if not sh.contains_xy(clear,*t[:2])]
    east.plant(q)
    for station in [-33,33]:
        x,y=at(station,0)
        q['trees'].append([x,y,.4,8.6,2,1.5])
    save('belt.gz',[t for t in read('belt_orig.gz') if not sh.contains_xy(clear,*t[:2])])
    print('Surface m2',round(deck.area),round(roads.area),'trees',len(q['trees']))
    save('quads.gz',q)
if __name__=='__main__':main()

