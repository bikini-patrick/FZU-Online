"""Create an indicative off-site tree belt beyond the old survey edge. No new buildings."""
from osm import camp
from shapely.geometry import Polygon,Point
from views import T
from random import Random
import shapely as sh
import numpy as np, gzip,json
from pathlib import Path
from math import tau
r=Random(437)
trim=Polygon([T(u,v,0)[:2] for u,v in [(410,-45),(516,-45),(516,46),(410,46)]])
p=camp.buffer(8).buffer(15).buffer(-15).convex_hull
strip=camp.buffer(166).difference(camp.buffer(14)).difference(trim)
strip=strip.intersection(p.buffer(300)).intersection(Polygon([(-1500,-1500),(1500,-1500),(1500,1500),(-1500,1500)]))
sh.prepare(strip)
data=[]
for x in range(-1160,1160,14):
    for y in range(-1160,1160,14):
        a=x+r.uniform(-6,6);b=y+r.uniform(-6,6)
        if not sh.contains_xy(strip,a,b) or r.random()<.29:continue
        data.append([round(a,2),round(b,2),-.55,round(r.uniform(8,21),2),r.choice((0,1,2,4,5,6,7,8,11)),round(r.random()*tau,3)])
print('Offsite planting',len(data))
out=Path(__file__).resolve().parents[1]/'data'/'belt.gz'
out.write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode('ascii'),mtime=0))
