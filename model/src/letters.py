"""Bake just the lettering used on the three buildings, independent of Blender."""
from pathlib import Path
import gzip,json
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import shapely as sh
from shapely.geometry.polygon import orient

def parts(p):
    if not p.is_empty:
        if p.geom_type=='Polygon':
            yield orient(p,sign=1)
        elif hasattr(p,'geoms'):
            for child in p.geoms:
                yield from parts(child)

def glyph(ch,font):
    ink = Image.new('L',(640,640))
    pen = ImageDraw.Draw(ink)
    l,t,r,b = pen.textbbox((0,0),ch,font)
    pen.text((320-(l+r)/2,320-(b+t)/2),ch,font=font,fill=255)
    shape=sh.Polygon()
    for c in cv2.findContours((np.array(ink)>90).astype('uint8'),cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE)[0]:
        if cv2.contourArea(c)<8:continue
        a=cv2.approxPolyDP(c,1.05,True).reshape(-1,2)
        if len(a)>2:
            p=sh.Polygon([(float(x)-320,320-float(y)) for x,y in a]).buffer(0)
            shape=shape.symmetric_difference(p)
    shape=sh.set_precision(shape.buffer(2,quad_segs=1,join_style=2),.5).simplify(1.3)
    pieces=[]
    for p in parts(shape):
        if p.area<16:continue
        rings=[list(r.coords)[:-1] for r in [p.exterior,*p.interiors]]
        keys={v:i for i,v in enumerate(q for r in rings for q in r)}
        faces=[]
        for tri in sh.constrained_delaunay_triangles(p).geoms:
            faces.append([keys[q] for q in list(orient(tri,sign=1).exterior.coords)[:-1]])
        pieces.append([[[[x/512,y/512] for x,y in r] for r in rings],faces])
    assert len(pieces)
    return pieces

if __name__=='__main__':
    font=ImageFont.truetype(__import__("fonts33").font33('kai'),512)
    data={c:glyph(c,font) for c in dict.fromkeys('福州大学图书馆晋江楼校史')}
    fn=Path(__file__).resolve().parents[1]/'data'/'letters.json.gz'
    fn.write_bytes(gzip.compress(json.dumps(data,separators=(',',':'),ensure_ascii=False).encode(),mtime=0))
    print(len(data),'glyphs',fn.stat().st_size,'bytes')
