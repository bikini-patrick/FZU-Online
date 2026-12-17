"""Compile vector layers into a small mesh package for Blender's built-in Python."""
from academic import *
from site64 import W,footprint
from residential import residential
from sports import sports
import numpy as np,shapely as sh
from shapely.geometry.polygon import orient
from collections import defaultdict
import gzip,json,random
from PIL import Image,ImageDraw
rng=random.Random(1958)
R=rng.uniform
def parts(g):
    if g.is_empty:return
    if g.geom_type=='Polygon':yield orient(g,sign=1)
    elif hasattr(g,'geoms'):
        for sub in g.geoms:yield from parts(sub)
def tidy(g):
    return sh.set_precision(g if g.is_valid else g.buffer(0),.01).simplify(.014)
def points(p):return [[round(x,3),round(y,3)] for x,y in p.coords[:-1]]
def emit(g):
    result=[]
    for p in parts(tidy(g)):
        if p.area<.001:continue
        rings=[points(ring) for ring in [p.exterior,*p.interiors]]
        ix={tuple(v):j for j,v in enumerate(q for l in rings for q in l)}
        tris=[]
        for t in sh.constrained_delaunay_triangles(p).geoms:
            a,b,c=points(t.exterior)
            s=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
            f=[ix[tuple(x)] for x in (a,b,c)]
            if abs(s)>1.e-9:tris.append(f if s>0 else f[::-1])
        if tris:result.append((rings,tris))
    return result
pack=dict(layers=[],buildings=[],trees=[],terrain=[])
display=[]
def add(group,name,mat,p,l,h=None):
    if h is None:h=l
    shapes=emit(p)
    if shapes:pack['layers'].append((group,name,mat,l,h,shapes))
    display.append((mat,p))
S=sports(lambda *args:add('sport',*args))
D,L=residential()
# The southwest annex in the older drawing falls outside the campus parcel.
D=[(n,q.intersection(box(0,1517,2912,3442)) if n=='生活区西北附楼' else q,f,k) for n,q,f,k in D if n!='生活区西南附楼']
B=academic()+[(n,project(p),f,k) for n,p,f,k in D]+[('64号楼 · 研究生公寓',footprint(),13,'res64')]
B=[(n,tidy(p.intersection(camp.buffer(-.45)) if n=='生活区西北附楼' else p),f,k) for n,p,f,k in B]
building=unary_union([p for _,p,*_ in B]+[geom(938330356).convex_hull])
print('building volumes',len(B),'ground coverage',round(building.area),'beyond outline',round(building.difference(camp).area))
for j,(n,p,f,k) in enumerate(B):
    cc=p.centroid
    idx='new64' if k=='res64' else 'dorm' if j>=len(B)-len(D)-1 else ('jinjiang' if k in ('tower','podium') else 'park' if cc.x>175 and cc.y<-580 else 'teach' if k=='teach' else 'academic')
    pack['buildings'].append([idx,n,f,k,emit(p),list(cc.coords[0])])
# Building 65 was topped out in September 2026. Its construction zone is schematic.
from site65 import polys
site65=unary_union([q.convex_hull.buffer(2.65,join_style=2) for q in polys()]).convex_hull
building=building.union(unary_union(polys()))
add('works','65号楼 · 施工围挡范围','grey64',site65,.035,.23)
pack['site65']=[points(site65.exterior)]
# The lake outline crosses several paths. Model actual bridges or paths above the water.
water_main=geom(727091815).difference(geom(727091814)).union(poly(1891,1410,1945,1384,1977,1454,1920,1471))
west=water_main.intersection(box(-1100,-1200,180,1200))
east=water_main.intersection(box(323,-1200,1200,1200))
core=water_main.difference(unary_union([west,east]))
lake_shapes=[('思勤湖',core),('奋楫湖',east),('致知湖',west),('益清湖',geom(730238627)),('翠微湖',unary_union([geom(727091816),geom(727091817)])),('敏行湖',geom(665613224))]+[(n,project(p)) for n,p in L]
lake_shapes=[(n,p.difference(building.buffer(.7)).intersection(camp)) for n,p in lake_shapes]
# Leave the tree-lined bank and road shown in the residence's completion photographs.
bank=Polygon([W(x,y) for x,y in [(-8,-58),(15.5,-51),(15.8,-39),(17,-14),(16,13),(16.6,39),(15.7,47),(-9,48)]])
lake_shapes=[(n,p.difference(bank)) for n,p in lake_shapes]
wet=unary_union([p for n,p in lake_shapes]).buffer(.05).buffer(-.05)
# Recessed wood and stone edge along the two parcels, central road separates them.
spine=unary_union([LineString(data[i][0]) for i in [963372850,963372852,1372209391,1372209392,1372209393,1372209394,1372209382]]).intersection(box(-400,-967,0,257))
base=camp.union(spine.buffer(22)).buffer(14,quad_segs=6).buffer(-8,quad_segs=6)
add('base','下承板','edge',base.buffer(-2.5),-17,-10.8)
add('base','金属镶边','brass',base.buffer(-.5),-11,-9.3)
add('base','沙盘切面','stone',base,-9.4,-.36)
add('base','草地','grass',camp.buffer(1.2).difference(wet.buffer(.6)),-.37,.0)
add('paths','学府南路','road',spine.buffer(3.74,cap_style=2),-.355,.1)
add('paths','学府南路标线','line',spine.buffer(.11,cap_style=2),.117)
add('water','石砌驳岸','sand',wet.buffer(1.9).difference(wet.buffer(-.2)),-.34,.075)
for n,p in lake_shapes:add('water',n,'water',p,-.18)
add('water','浅色水岸','foam',wet.buffer(-.25).difference(wet.buffer(-.63)),-.155)
# Roads and pedestrian promenades
ways,aux,walks,bridge=[],[],[],[]
for i,(ps,t) in data.items():
    if 'highway' not in t or len(ps)<2 or i==938330377:continue
    line=LineString(ps).intersection(camp.buffer(2))
    if line.is_empty or line.length<1:continue
    typ=t['highway']
    if typ in ['pedestrian','footway']:walks.append(line)
    elif typ=='unclassified':ways.append(line)
    else:aux.append(line)
    if t.get('bridge')=='yes':bridge.append(line)
for coords in [
(1211,1454,1260,1624),(1192,1367,1226,1429,1308,1404),(1100,1268,1151,1463,1190,1623),
(990,1901,1005,2045,1004,2293,996,2331),(1087,1931,893,1951),(900,2013,1099,1990),
(906,2070,1105,2050),(911,2124,1104,2110),(905,2182,1107,2175),(900,2245,1104,2235),
(906,2290,1106,2283),(904,2355,1105,2345),(695,1478,710,1707,731,1817),
(352,1530,422,1625,538,1871,716,2048,778,2330),(622,1607,606,1484),
(589,2601,673,2778,812,2771),(673,2585,718,2847),(984,2540,941,2910),
(1320,2400,1350,2407,1450,2406,1512,2435),(2178,2699,2149,2798,2394,2822),
(2365,2591,2438,2540,2527,2530,2561,2450),(2317,2540,2354,2760,2450,2816),
(1311,1110,1371,1076,1474,1044),(1662,652,1743,855,1774,1042)]:
    aux.append(path(*coords))
# 64号楼西侧新环路，连接原有横路。
aux.append(LineString([W(x,y) for x,y in [(-48,52),(-49,21),(-49,-16),(-61,-20),(-63,-25),(-63,-43),(-57,-52)]]))
court64=Polygon([W(x,y) for x,y in [(-56.6,-45),(4,-45),(4,46),(-45,46),(-45,-21),(-56.6,-21)]])
for coords in [
(1468,1625,1578,1575,1740,1460),(1473,1360,1757,1469,1669,1200),
(1545,1280,1680,1389,1791,1524),(1566,1521,1654,1496,1795,1456),
(1760,1357,1689,1380,1647,1451,1646,1508,1692,1564,1768,1586),
(1800,1573,1908,1658,1990,1686,2088,1653),(1742,1573,1700,1642,1610,1648,1532,1720),
(1910,1296,2021,1268,2127,1280,2179,1339),(1908,1287,2020,1165,2107,1148),
(1950,1404,2019,1342,2015,1195,1970,1103),(2167,1352,2148,1457,2188,1572),
(2333,1395,2270,1483,2292,1623),(2121,2060,2198,2220,2217,2250),
(2534,2362,2449,2409,2419,2442,2257,2568),
(409,2084,519,2038,599,2065,646,1968),(614,2184,740,2180,880,2170,917,2103),
(700,2672,796,2735,876,2702),(205,1584,302,1562,386,1600)]:
    walks.append(path(*coords))
# Main axis
def T(x,y):return (190.72+x*.95844-y*.2853,110.30+x*.2853+y*.95844)
def axisbox(x,y,w,h):return translate(rotate(box(-w/2,-h/2,w/2,h/2),16.58,origin=(0,0)),*T(x,y))
eastAxis=axisbox(288,0,445,38).intersection(camp)
plaza=axisbox(98,0,41,42)
island=Point(190.72,110.3).buffer(82)
westAxis=axisbox(-250,0,355,14).difference(building.buffer(1.5))
# layered curbs, road markings and bridges
paved=building.buffer(3.0,join_style=2).union(island).union(plaza).union(eastAxis).union(westAxis)
paved=paved.union(court64).difference(site65)
main=unary_union(ways).buffer(4.15,quad_segs=3)
secondary=unary_union(aux).buffer(2.6,quad_segs=3)
roads=main.union(secondary).intersection(camp.buffer(2)).difference(building.buffer(.14)).difference(site65.buffer(.23))
promenade=unary_union(walks).buffer(1.8,quad_segs=3)
edgewalk=wet.buffer(5.8).difference(wet.buffer(3.2)).intersection(camp)
sidewalk=promenade.union(edgewalk).union(paved).union(roads.buffer(1.45)).intersection(camp.buffer(2)).difference(axisbox(134,0,31,39))
add('paths','步道与广场','sand',sidewalk.difference(roads),-.02,.079)
add('paths','公共道路','road',roads.difference(eastAxis),-.03,.106)
add('paths','路缘石','stone',roads.buffer(.29).difference(roads).difference(eastAxis),.08,.19)
mainline=unary_union(ways).buffer(.11,quad_segs=2).difference(paved)
add('paths','主干道标线','line',mainline,.114)
add('paths','西门步行带','paving',westAxis,.123)
add('paths','校园围边','stone',camp.boundary.buffer(.44).difference(roads.buffer(3)).difference(eastAxis),-.04,.92)
# Gate boulevard, sundial and west pedestrian axis. The twin stepped approaches span Siqin Lake.
add('axis','嘉锡大道','paving',eastAxis.difference(axisbox(134,0,31,39)),-.15,.196)
add('axis','步桥 · 连通水面','water',axisbox(134,0,31,38),-.151)
add('axis','福万广场','ivory',plaza,-.2,.30)
hedges=[]
for j in range(6):
    x=175+j*42
    for y in [-12.4,12.4]:
        for step in range(6):hedges.append(axisbox(x-15+step*6,y,4.6,2.6))
    for step,mat in enumerate(['leafgold','burgundy','leaflight']):
        sel=axisbox(x-12+step*12,0,11.8,11.7)
        add('axis','嘉锡大道 · 花坛 %d-%s'%(j+1,step+1),mat,sel,.196,1.05+.35*(step==1))
add('axis','绿篱','leaf',unary_union(hedges),.196,.94)
for y in [-10.1,10.1]:
    for j in range(19):
        z=.4+1.58*sin(pi*j/18)
        add('axis','思勤湖 · 步桥','ivory',axisbox(119.5+j*1.68,y,1.7,5.9),-.14,z)
        for off in [-2.87,2.87]:add('axis','步桥栏杆','metal',axisbox(119.5+j*1.68,y+off,1.7,.15),z,z+.92)
add('axis','广场叠台','stone',Point(T(98,0)).buffer(7.4),.3,.82)
add('axis','日晷基座','ivory',Point(T(98,0)).buffer(4.2),.82,1.7)
add('axis','东门 · 铺地','sand',axisbox(450,0,74,60).intersection(camp),.202)
add('axis','东门 · 绿岛','hedge',axisbox(454,0,13,35),.21,1.2)
add('axis','广场石刻','darkrock',axisbox(453,0,3.5,22),1.2,4.5)
# Extract four glyph outlines for the inscribed wall, not a bitmap texture.
from PIL import ImageFont
import cv2
mask=Image.new('L',(1200,340))
ImageDraw.Draw(mask).text((600,170),'福州大学',fill=255,font=ImageFont.truetype(__import__("fonts33").font33('kai'),274),anchor='mm')
curves,_=cv2.findContours(np.array(mask),cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE)
ink=Polygon()
for c in curves:
    if len(c)>2 and cv2.contourArea(c)>5:
        ink=ink.symmetric_difference(Polygon([(float(x)-600,170.-float(y)) for x,y in cv2.approxPolyDP(c,.9,True).reshape(-1,2)]).buffer(0))
pack['inscription']=emit(ink)
# plant and terrain masks
banned=unary_union([building.buffer(2.45),wet.buffer(2.7),roads.buffer(1.95),S.buffer(2.0),promenade.buffer(.85),eastAxis.buffer(.05),westAxis.buffer(.1),Point(190.72,110.3).buffer(73),axisbox(450,0,74,60)])
banned=banned.union(court64.buffer(1.7)).union(site65.buffer(2))
# Crosswalks, trees and lighting are placed from the same ground plan as the model.
pack['streetlights']=[]
pack['crossings']=[]
for li,line in enumerate(ways):
    if line.geom_type!='LineString' or line.length<35:continue
    for j,d in enumerate(np.arange(10,line.length-3,39)):
        s=1 if (li+j)%2 else -1
        a=line.interpolate(d-.4);b=line.interpolate(d+.4);p=line.interpolate(d)
        ang=atan2(b.y-a.y,b.x-a.x)
        q=Point(p.x-s*sin(ang)*4.89,p.y+s*cos(ang)*4.89)
        if camp.contains(q) and not (site65.contains(q) or building.distance(q)<.7 or roads.contains(q) or wet.contains(q) or S.contains(q) or eastAxis.contains(q)):
            if all(hypot(q.x-x,q.y-y)>15 for x,y,w in pack['streetlights']):
                pack['streetlights'].append([q.x,q.y,ang-pi/2*s])
    for d in (9,line.length-9):
        p=line.interpolate(d);a=line.interpolate(d-2);b=line.interpolate(d+2)
        if roads.buffer(.1).contains(p) and not eastAxis.contains(p) and wet.distance(p)>4 and building.distance(p)>7 and all(hypot(p.x-x,p.y-y)>30 for x,y,w in pack['crossings']):
            pack['crossings'].append([p.x,p.y,atan2(b.y-a.y,b.x-a.x)])
# Smooth heights with soft contour transitions. Elevations are artistic approximations.
hills=[]
for nm,poly0,amp in [
 ('长湾山',poly(1329,2186,1534,2055,1620,1959,1700,1788,1992,1728,2131,1730,2282,1793,1930,2138,1797,2136,1732,2294,1750,2380,1694,2521,1515,2420,1376,2292),57),
 ('西侧生态林',poly(181,1520,354,1540,504,1805,542,1929,674,2050,521,2116,361,2038,291,1924,208,1800),38),
 ('科技园北丘',poly(1765,2408,1940,2372,2184,2275,2278,2147,2379,2065,2412,2112,2199,2415,1997,2605,1919,2702),26)]:
    hills.append((nm,poly0.buffer(-11).buffer(9).difference(building.buffer(7)).difference(roads.buffer(3.7)).difference(S.buffer(6)).difference(wet.buffer(5)),amp))
def elev(poly0,amp,xs,ys):
    q=sh.points(xs,ys)
    d=np.where(sh.contains_xy(poly0,xs,ys),sh.distance(poly0.boundary,q),0)
    return amp*np.sin(1.47*np.minimum(1,d/(amp*2.95)))**1.42*(.94+.087*np.sin(xs*.052+ys*.031)+.05*np.sin(xs*.105-ys*.088))
for nm,pp,amp in hills:
    xmin,ymin,xmax,ymax=pp.bounds
    xs,ys=np.meshgrid(np.arange(xmin-7,xmax+14,6.),np.arange(ymin-7,ymax+14,6.))
    zz=elev(pp,amp,xs,ys)-.042
    pack['terrain'].append([nm,np.round(np.stack((xs,ys,zz),axis=2),3).tolist()])
# Repeated planting canopies placed only on clear land. Central lawns and view corridors stay open.
plantzone=camp.buffer(-2).difference(banned).difference(sidewalk.buffer(.25)).difference(plaza.buffer(1))
forest=unary_union([p for n,p,h in hills])
sh.prepare(plantzone);sh.prepare(forest)
trees=[];used=set()
def plant(x,y,h,kind):
    if not sh.contains_xy(plantzone,x,y):return
    k=(int(x//5.0),int(y//5.0))
    if k in used:return
    used.add(k);trees.append([round(x,2),round(y,2),0,round(h,2),kind,round(R(0,6.28),3)])
# Preserve a gap across the lake promenade to see the building entry.
for y in [-22.7,22.7]:
    for x in range(83,427,9):plant(*T(x,y),R(8.2,10.7),rng.choice([1,2,5,6]))
for ln in ways+aux:
    if ln.length<16:continue
    for d in np.arange(3.,ln.length-2,10.5 if ln in ways else 13.3):
        a=ln.interpolate(d-1);b=ln.interpolate(d+1);m=ln.interpolate(d);v=atan2(b.y-a.y,b.x-a.x)
        for s in (-1,1):
            if rng.random()<.13:continue
            rad=(8.3 if ln in ways else 6.8)*s
            plant(m.x-rad*sin(v),m.y+rad*cos(v),R(7.0,11.7),rng.choice([0,1,3,4,5,6,7]))
grass_clear=unary_union([island,poly(1904,1292,1976,1120,2075,1111,2225,1294,1952,1385),poly(1512,1423,1605,1307,1710,1283,1641,1476)])
for x in range(-950,855,8):
    for y in range(-975,982,8):
        a=x+R(-3.9,3.9);b=y+R(-3.9,3.9)
        if not sh.contains_xy(plantzone,a,b):continue
        f=sh.contains_xy(forest,a,b)
        prob=.88 if f else (.05 if sh.contains_xy(grass_clear,a,b) else .205+.106*sin(a/40)*cos(b/24)+.117*sin(.058*a-.037*b))
        if rng.random()<prob:
            plant(a,b,R(8.4,16.5) if f else R(5.5,12.1),rng.choice([0,1,2,3,4,5,6,7,8,9,10,11] if f else [0,1,2,3,4,5,6,7,8,10,12,13,14]))
ax=np.array([t[0] for t in trees]);ay=np.array([t[1] for t in trees])
z=np.maximum.reduce([elev(p,h,ax,ay) for nm,p,h in hills])
for t,h in zip(trees,z):t[2]=round(float(h)-.17,2)
trees=[t for t in trees if not (-495 < t[0] < -470 and -729<t[1]<-638)]
for v in range(-40,42,8):
    x,y=W(14.64,v)
    if not wet.contains(Point(x,y)) and roads.distance(Point(x,y))>.45:
        trees.append([x,y,-.08,R(6.1,8.75),rng.choice([1,0,5,6]),R(0,6.28)])
for u,v in [(-18,-19),(-18,-13),(-16,7),(-18,13),(-18,19),(-30,17)]:
    x,y=W(u,v);trees.append([x,y,.1,R(4.2,6.4),rng.choice([0,6,10]),R(0,6.28)])
pack['trees']=trees
print('Tree count',len(trees),'roads',round(roads.area),'water',round(wet.area),'site',round(camp.area))
with gzip.open(BASE/'data/campus.json.gz','wt',encoding='utf-8',compresslevel=5) as f:json.dump(pack,f,separators=(',',':'),ensure_ascii=False)
im=Image.new('RGB',(1540,1650),'#eeeae0');d=ImageDraw.Draw(im)
at=lambda p:(round(800+p[0]*.8),round(810-p[1]*.8))
def plot(p,c):
    for g in parts(p):
        d.polygon(list(map(at,g.exterior.coords)),fill=c)
        for h in g.interiors:d.polygon(list(map(at,h.coords)),fill='#cfdcb9')
plot(camp,'#cfdcb9');plot(forest,'#89b17c');plot(sidewalk,'#fdf8ec');plot(roads,'#839095');plot(wet,'#65b8d2');plot(S,'#c7784f');plot(paved,'#fff1cf')
for t in trees:
    x,y=at(t[:2]);d.ellipse((x-2,y-2,x+2,y+2),fill='#4a8458')
for n,p,f,k in B:plot(p,'#a56e55' if k not in ['dorm','villa'] else '#b58b65')
plot(geom(938330356),'#b77936')
(BASE/'tmp').mkdir(exist_ok=True)
im.save(BASE/'tmp/check.png')
