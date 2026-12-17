# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
"""Cycles frames and equirectangular views. SHOTS accepts comma-separated names."""
from pathlib import Path
import os,sys,time,json,bpy
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from fzu_device import enable
import views
enable()
sc=bpy.context.scene;out=here.parent/'output'
img=[i for i in bpy.data.images if i.source=='FILE']
assert len(sc.objects)>9000 and all(im.packed_file for im in img)
print('Embedded textures',len(img),flush=True)
(out/'inventory.json').write_text(json.dumps({c.name:len(c.objects) for c in sc.collection.children},ensure_ascii=False,indent=2),encoding='utf-8')
draft=os.getenv('DRAFT')=='1'
sc.render.use_persistent_data=True
sc.render.image_settings.file_format='JPEG'
sc.render.image_settings.quality=92 if draft else 97
sc.cycles.use_adaptive_sampling=True
sc.render.resolution_percentage=100
all_shots=['View_'+a[1] for a in views.stops]+['View_'+a[0] for a in views.extra]+['Pano_'+a[1] for a in views.stops]
for name in os.environ.get('SHOTS',','.join(all_shots)).split(','):
    cam=bpy.data.objects[name]
    sc.camera=cam
    is360=name.startswith('Pano')
    sc.cycles.samples=6 if draft else (36 if is360 else 56)
    sc.cycles.adaptive_threshold=.113 if draft else (.036 if is360 else .024)
    w=(1200 if is360 else 960) if draft else (5120 if is360 else 3200)
    sc.render.resolution_x=w;sc.render.resolution_y=w//2 if is360 else w*9//16
    p=out/(('draft-' if draft else '')+name+'.jpg')
    sc.render.filepath=str(p);start=time.monotonic()
    assert 'FINISHED' in bpy.ops.render.render(write_still=True)
    assert p.stat().st_size>(1024 if draft else 10000)
    print('DONE',name,round(time.monotonic()-start,2),p.stat().st_size,flush=True)
