# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
"""Write separately compressed chunks for the embedded WebGL walking viewer."""
import sys,gzip,json,math,time,bpy,numpy as np,os,struct
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from surfaces import family
from fzu_device import enable
from mathutils import Vector
out=here.parent/'output'
sc=bpy.context.scene
trees=next(c for c in sc.collection.children if c.name.startswith("12 "))
groups={}
for o in trees.objects:groups.setdefault(o.data.name,[]).append(o)
assert len(groups)==15
# A small orthographic PNG of each 3D prototype is the distant LOD in the live viewer.
def bake():
    enable()
    for c in sc.collection.children:
        if not c.name.startswith('14 '):c.hide_render=True
    cam=bpy.data.cameras.new('Atlas camera');cam.type='ORTHO';cam.ortho_scale=15*16
    obj=bpy.data.objects.new('Atlas',cam);sc.collection.objects.link(obj)
    obj.location=(112,-80,5.1);obj.rotation_euler=(math.pi/2,0,0);sc.camera=obj
    for i,objs in enumerate(groups.values()):
        tree=bpy.data.objects.new('tree',objs[0].data)
        tree.location=(16*i,0,0);sc.collection.objects.link(tree)
    sc.render.film_transparent=True
    sc.render.resolution_x=4800;sc.render.resolution_y=320;sc.render.resolution_percentage=100
    sc.cycles.samples=22;sc.cycles.adaptive_threshold=.048
    sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
    sc.render.filepath=str(out/'woods.png');sc.view_settings.exposure+=.27
    bpy.ops.render.render(write_still=True)
    # Radiance environment converted to a browser display texture using Blender's view transform.
    sc.render.image_settings.file_format='JPEG';sc.render.image_settings.color_mode='RGB';sc.render.image_settings.quality=96
    sc.view_settings.exposure=.76
    bpy.data.images['sky.hdr'].save_render(str(out/'sky.jpg'),scene=sc)

def encode(obj,tree):
    m=obj.data;m.calc_loop_triangles()
    vs=np.empty((len(m.vertices),3),np.float32);m.vertices.foreach_get('co',vs.ravel())
    ids=np.empty((len(m.loop_triangles),3),np.int32);m.loop_triangles.foreach_get('vertices',ids.ravel())
    face=np.empty(len(m.loop_triangles),np.int32);m.loop_triangles.foreach_get('polygon_index',face)
    mat=np.empty(len(m.polygons),np.int32);m.polygons.foreach_get('material_index',mat)
    if not tree:
        mw=np.array(obj.matrix_world,dtype='f4');vs=vs@mw[:3,:3].T+mw[:3,3]
    col=np.array([c.diffuse_color[:3] for c in m.materials],dtype='f4')
    col=np.where(col<.0031308,col*12.92,1.055*col**(1/2.4)-.055)
    pal=np.zeros((len(col),4),'u1');pal[:,:3]=np.clip(np.rint(col*255),0,255)
    for j,c in enumerate(m.materials):
        k=c.name.lower()
        kind=family(k)
        if k.startswith(('gardenleaf','gardenpetal','gardenrose','gardenplume','canopy_')):kind=7
        if k in ['gardenwarm','raised_brass','bronze_led'] or 'lit letter' in k or 'backlit' in k:kind=10
        pal[j,3]=kind
    return vs[ids],pal[mat[face]]

def write_mesh():
    meta=[];filename=out/'world.gz'
    def chunk(i,pts,col,tree=-1):
        lo=pts.min(axis=(0,1));hi=pts.max(axis=(0,1));size=np.maximum(.0001,hi-lo)
        num=pts.shape[0];buf=np.empty((num,3,10),'u1')
        buf[:,:,:6].view('<u2')[:]=np.rint((pts-lo)/size*65535).clip(0,65535).astype('<u2')
        buf[:,:,6:]=col[:,None,:]
        meta.append([i,num,*lo.tolist(),*size.tolist(),tree])
        f.write(buf.tobytes())
    instances=[]
    with gzip.open(filename,'wb',compresslevel=5) as f:
        for i,objs in enumerate(groups.values()):
            chunk(12,*encode(objs[0],True),i)
            instances.append([[round(t,4) for t in (*o.location,o.rotation_euler.z,*o.scale)] for o in objs])
        for group in sc.collection.children:
            index=int(group.name[:2])
            if index in (12,14):continue
            pieces=[encode(o,False) for o in group.objects if o.type=='MESH' and len(o.data.polygons)]
            if not pieces:continue
            coords,col=[np.concatenate(a) for a in zip(*pieces)]
            if index==17:
                chunk(index,coords,col);continue
            grid=np.floor(coords.mean(axis=1)[:,:2]/88).astype('i4')
            key=grid[:,0]+grid[:,1]*1024
            order=np.argsort(key,kind='stable')
            boundaries=np.where(np.diff(key[order]))[0]+1
            for sel in np.split(order,boundaries):
                chunk(index,coords[sel],col[sel])
            print('GROUP',index,len(coords),flush=True)
    with gzip.open(out/'chunks.gz','wt',encoding='utf8') as f:json.dump(dict(parts=meta,trees=instances),f,separators=(',',':'))
    print('WORLD',filename.stat().st_size,len(meta),flush=True)
write_mesh()
if os.getenv('FZU_BAKE')=='1':bake()
