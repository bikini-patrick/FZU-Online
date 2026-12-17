"""Rebuild only the vector characters for the dial, from the pinned OFL sources."""
from pathlib import Path
import json,gzip
from PIL import ImageFont
from letters import glyph,parts
import math as m
import shapely as sh

def carving(data):
    def xy(r,a):return (r*m.cos(a),r*m.sin(a))
    def sector(a,b):
        return sh.Polygon([xy(r,a+i*(b-a)/24) for r,seq in [(3.545,range(25)),(2.718,range(24,-1,-1))] for i in seq])
    glyphs=[]
    for char,a in zip('福州1958大学',(-.460,-.223,-.111,-.037,.037,.111,.223,.460)):
        h=.612 if not char.isnumeric() else .468
        def rings2(r):
            return [xy(3.138-y*h,a+x*h/3.138) for x,y in r]
        for rings,_ in data[char]:
            glyphs.append(sh.Polygon(rings2(rings[0]),[rings2(r) for r in rings[1:]]).buffer(0))
    g=sh.union_all(glyphs)
    # The recessed bottoms are darkened like the mineral-filled cuts on the stone.
    sectors=[]
    for i in range(-2,2):
        s=sector(i*m.pi/10+.0011,(i+1)*m.pi/10-.0011)
        for poly in parts(s-g):
            sectors.extend([list(t.exterior.coords)[:3] for t in sh.constrained_delaunay_triangles(poly).geoms])
    return {'slab':sectors,'recess':[list(t.exterior.coords)[:3] for t in sh.constrained_delaunay_triangles(g).geoms],
            'walls':[list(r.coords) for p in parts(g) for r in [p.exterior,*p.interiors]]}

if __name__=='__main__':
    kai=ImageFont.truetype(__import__("fonts33").font33('kai'),512)
    hei=ImageFont.truetype(__import__("fonts33").font33('hei'),512)
    data={c:glyph(c,kai if not c.isdigit() else hei)
          for c in dict.fromkeys('福州大学子丑寅卯辰巳午未申酉戌亥1958')}
    data['cut']=carving(data)
    out=Path(__file__).resolve().parents[1]/'data'/'dial.gz'
    out.write_bytes(gzip.compress(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
    print(len(data),'glyphs',out.stat().st_size,'bytes')
