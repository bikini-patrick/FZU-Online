"""Build a self-contained offline viewer. No web server or third-party JS required."""
from pathlib import Path
import base64,json,gzip,sys,math
import views
src=Path(__file__).resolve().parent
root=src.parent
out=root/'output'
tmp=root/'tmp'
preview='--draft' in sys.argv
pano=tmp if preview else out
def encode(p):
    assert p.stat().st_size>256, p
    return base64.b64encode(p.read_bytes()).decode('ascii')
bundle={'stops':[]}
for i,(title,name,p,t,*rest) in enumerate(views.stops):
    dx,dy,dz=[a-b for a,b in zip(t,p)]
    bundle['stops'].append(dict(title=title,id=name,loc=p,az=math.atan2(dy,dx),alt=math.atan2(dz,math.hypot(dx,dy)),fov=rest[-1],pano=encode(pano/(('draft-' if preview else '')+'Pano_'+name+'.jpg'))))
for f in ('woods.png','sky.jpg','world.gz','chunks.gz'):
    bundle[f]=encode(out/f)
for f in ('wall.jpg','grass.jpg','pave.jpg','road.jpg','paveN.jpg','wallN.jpg','roadN.jpg','grassN.jpg','walk.bin.gz'):
    bundle[f]=encode(root/'data'/f)
chunks=json.loads(gzip.decompress((out/'chunks.gz').read_bytes()))
nbytes=sum(g[1]*30 for g in chunks['parts'])
assert len(gzip.decompress((out/'world.gz').read_bytes()))==nbytes
assert len(gzip.decompress((root/'data'/'walk.bin.gz').read_bytes()))==8192**2
print('Terrain, mesh and tree instances verified',nbytes,sum(map(len,chunks['trees'])))
html=(src/'viewer.html').read_text('utf-8')
for name in ['engine.js','tour.js']:
    text=(src/name).read_text('utf-8')
    html=html.replace('@@'+name+'@@',text)
target=out/('test.html' if preview else 'Qishan-Walk.html')
assert html.count('@@assets@@')==1
target.write_text(html.replace('@@assets@@',json.dumps(bundle,ensure_ascii=False,separators=(',',':'))),encoding='utf8',newline="\n")
print(target.name,target.stat().st_size)
