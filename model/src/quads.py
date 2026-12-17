"""Reconcile new site plans with legacy landscaping before Blender build."""
from pathlib import Path
import json,gzip
import shapely as sh
from shapely.geometry import Point,Polygon,LineString
import views,shaowu,lecture,canteens,colleges
DATA=Path(__file__).resolve().parents[1]/'data'
pack=json.loads(gzip.decompress((DATA/'campus.json.gz').read_bytes()))
solid=sh.union_all([Polygon(r) for module in (colleges,canteens,shaowu) for r in module.footprints()])
# Remove trees in newly traced wings, arcades, entrance plazas and sight lines.
pieces=[solid.buffer(2.4),Polygon([lecture.axial(i,j) for i,j in [(-36,-19),(43,-19),(43,19),(-36,19)]]),
        Polygon([views.T(i,j,0)[:2] for i,j in [(403,-29),(499,-30),(499,30),(403,29)]])]
for label,key,loc,t,cam,lens,aim,fov in views.stops[7:]:
    pieces.append(LineString([loc[:2],t[:2]]).buffer(5.1 if key!='Teaching' else 4.5))
    if cam[2]<12:pieces.append(LineString([cam[:2],aim[:2]]).buffer(5.7))
for ident,p,t,l in views.extra[5:]:
    if p[2]<13:pieces.append(LineString([p[:2],t[:2]]).buffer(4.38))
for label,style,x,y,w,d,n,ang,title,side,offset in colleges.wings:
    if title:
        point=colleges.W(x+offset,y-d/2-3)
        pieces.append(Point(point).buffer(5.2))
pieces.append(Point(colleges.W(-15.6,329.43)).buffer(6.1))
pieces.append(Point(colleges.W(462,528)).buffer(6.3))
pieces.append(LineString([colleges.W(428,520.9),colleges.W(475,547)]).buffer(7.2))
pieces.append(Point(colleges.W(486,531)).buffer(9.2))
pieces.append(Polygon([colleges.W(u,v) for u,v in [(540,473),(603,473),(603,501),(540,501)]]))
pieces.append(Polygon([lecture.axial(i,j) for i,j in [(38,-12),(73,-12),(73,12),(38,12)]]))
pieces.append(Polygon([colleges.W(i,j) for i,j in [(606,241),(668,241),(668,268),(606,268)]]))
mask=sh.union_all(pieces)
sh.prepare(mask)
def good(t):
    x,y=t[:2]
    if -399<x<-301 and -630<y<-595:return False
    if -365<x<-336 and -599<y<-516:return False
    if -399<x<-302 and -152<y<-105:return False
    if 9<x<85 and 530<y<614:return False
    if 57<x<130 and 548<y<586:return False
    return not sh.contains_xy(mask,x,y)
old=len(pack['trees'])
pack['trees']=[t for t in pack['trees'] if good(t)]
print('Tree clearances',old-len(pack['trees']))
for name in ('streetlights','crossings'):
    pack[name]=[t for t in pack[name] if not solid.buffer(1.6).contains(Point(t[:2]))]
file=DATA/'quads.gz'
file.write_bytes(gzip.compress(json.dumps(pack,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
print('Quads ready',len(pack['trees']),file.stat().st_size)
