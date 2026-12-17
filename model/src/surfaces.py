# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
"""Outdoor light, stone, enamel, clay, foliage and sky. All textures are embedded."""
import bpy,math
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent.parent/'data'
def family(k):
    k=k.lower()
    if k=='water':return 1
    if k in ('grass','plant','hill','lib | roof garden'):return 2
    if k in ('road','asphalt','bitumen'):return 3
    if k in ('paving','sand','lib | paving','patio64','plaza'):return 4
    if 'glass' in k or 'glaz' in k or k.startswith('pane') and k!='panel64' or k in ('cool64','dorm_blue','skylight','lib | atrium light'):return 5
    if k in ('metal','brass','zinc','slate','steel','galv','gold','bronze64') or any(v in k for v in ('aluminium','brass','bronze','steel','zinc','gilt')):return 6
    if k.startswith(('leaf','canopy','reed','hedge','petal','fern','bloom')):return 7
    if k in ('darkrock','stone','wall','ivory','linen','slab','butter','chalk','ceramic','porcelain','sun','brick','clay','panel64','pale64','roof','roofs','slab','dorm_clay','dorm_white','dorm_red','dorm_cream','dorm_apricot','dorm_warm','lib | granite','lib | limestone','lib | sandstone') or 'concrete' in k or 'stone' in k or 'facade' in k:return 8
    if k in ('clayqs','honeyqs','sandqs','porcelainqs','warmqs','marbleqs','terraqs','foodlime','foodcream','foodpeach'):return 8
    if k.startswith('ridge_'):return 9
    return 0

def read_image(f,n=False):
    im=bpy.data.images.load(str(root/f),check_existing=True)
    if n:im.colorspace_settings.name='Non-Color'
    im.pack()
    return im

def surface():
    texture={i:(read_image(k+'.jpg'),read_image(k+'N.jpg',True)) for i,k in [(2,'grass'),(3,'road'),(4,'pave'),(8,'wall')]}
    for m in list(bpy.data.materials):
        if not m.use_nodes or not m.users or m.name.startswith(('canopy','ridge_','bark')):continue
        kind=family(m.name)
        nt=m.node_tree; mk=nt.nodes.new;link=nt.links.new
        p=nt.nodes.get('Principled BSDF')
        if not p:continue
        if kind in texture:
            for node in list(nt.nodes):
                if node.type not in ('BSDF_PRINCIPLED','OUTPUT_MATERIAL'):nt.nodes.remove(node)
            pos=mk('ShaderNodeNewGeometry')
            vec=mk('ShaderNodeVectorMath');vec.operation='SCALE'
            vec.inputs['Scale'].default_value=1/{2:7.4,3:3.8,4:4.2,8:5.5}[kind]
            link(pos.outputs['Position'],vec.inputs[0])
            col,norm=texture[kind]
            def sampler(image):
                n=mk('ShaderNodeTexImage');n.image=image
                n.projection='BOX';n.projection_blend=.12;link(vec.outputs[0],n.inputs[0]);return n.outputs[0]
            raw=sampler(col)
            gray=mk('ShaderNodeRGBToBW');link(raw,gray.inputs[0])
            tone=mk('ShaderNodeMath');tone.operation='MULTIPLY_ADD'
            weight,add={2:(4.35,.29),3:(5.1,.35),4:(1.8,.40),8:(.97,.738)}[kind]
            link(gray.outputs[0],tone.inputs[0]);tone.inputs[1].default_value=weight;tone.inputs[2].default_value=add
            c=tuple(m.diffuse_color[:3])
            if kind==2:c=(.105,.213,.039)
            if kind==3:c=(.097,.105,.114)
            if kind==4:c=(.47,.46,.427) if m.name!='sand' else (.394,.361,.325)
            if m.name=='LIB | Sandstone':c=(.603,.445,.349)
            if m.name=='LIB | Limestone':c=(.76,.642,.525)
            m.diffuse_color=(*c,1)
            mod=mk('ShaderNodeVectorMath');mod.operation='SCALE'
            mod.inputs[0].default_value=c;link(tone.outputs[0],mod.inputs['Scale'])
            link(mod.outputs[0],p.inputs['Base Color'])
            p.inputs['Roughness'].default_value={2:.84,3:.84,4:.59,8:.62}[kind]
            normsrc=sampler(norm)
            if kind==8:
                bump=mk('ShaderNodeBump');bump.inputs['Distance'].default_value=.012;bump.inputs['Strength'].default_value=.34
                link(gray.outputs[0],bump.inputs['Height']);link(bump.outputs[0],p.inputs['Normal'])
            else:
                normal=mk('ShaderNodeNormalMap');normal.space='WORLD'
                normal.inputs['Strength'].default_value={2:.49,3:.43,4:.75}[kind]
                link(normsrc,normal.inputs['Color']);link(normal.outputs[0],p.inputs['Normal'])
            for j,n in enumerate(nt.nodes):
                n.location=((j%4)*270-1050,j//4*-540)
            p.location=(100,20);nt.nodes.get('Material Output').location=(500,20)
        if kind==5:
            p.inputs['Roughness'].default_value=.092;p.inputs['Metallic'].default_value=.54
            p.inputs['Coat Weight'].default_value=.53;p.inputs['Coat Roughness'].default_value=.063
            c=tuple(m.diffuse_color[:3]);p.inputs['Base Color'].default_value=tuple(min(.38,v*.77) for v in c)+(1,)
        if kind==1:
            p.inputs['Roughness'].default_value=.121;p.inputs['Metallic'].default_value=.235
            for n in nt.nodes:
                if n.type=='BUMP':n.inputs['Strength'].default_value=.145;n.inputs['Distance'].default_value=.057
    return texture

def sky(sc):
    nt=sc.world.node_tree;nt.nodes.clear()
    mk=nt.nodes.new;ln=nt.links.new
    env=mk('ShaderNodeTexEnvironment');env.image=read_image('sky.hdr')
    c=mk('ShaderNodeTexCoord');ln(c.outputs['Generated'],env.inputs[0])
    # Keep HDR sky and reflections, use a separate controlled sun for soft shadows.
    lo=mk('ShaderNodeVectorMath');lo.operation='MINIMUM';lo.inputs[1].default_value=(1.65,1.8,2.18);ln(env.outputs[0],lo.inputs[0])
    diff=mk('ShaderNodeBackground');diff.inputs[1].default_value=1.06;ln(lo.outputs[0],diff.inputs[0])
    bg=mk('ShaderNodeBackground');ln(env.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=1.58
    paths=mk('ShaderNodeLightPath')
    sw=mk('ShaderNodeMath');sw.operation='MAXIMUM';ln(paths.outputs['Is Camera Ray'],sw.inputs[0]);ln(paths.outputs['Is Glossy Ray'],sw.inputs[1])
    mix=mk('ShaderNodeMixShader');ln(sw.outputs[0],mix.inputs[0]);ln(diff.outputs[0],mix.inputs[1]);ln(bg.outputs[0],mix.inputs[2]);ln(mix.outputs[0],mk('ShaderNodeOutputWorld').inputs[0])
    for i,n in enumerate(nt.nodes):n.location=(-1000+260*(i//2),-(i%2)*440)
    sky_dir=Vector((.823,-.568,1.112))
    for o in sc.objects:
        if o.type=='LIGHT' and o.data.type=='SUN':
            o.rotation_euler=(-sky_dir).to_track_quat('-Z','Y').to_euler()
            o.data.angle=math.radians(1.56);o.data.energy=4.35
            o.data.color=(1,.86,.70)
    sc.view_settings.exposure=.12
    sc.view_settings.look='AgX - Medium High Contrast'
    sc.cycles.sample_clamp_indirect=3.2
    sc.cycles.max_bounces=5
    sc.cycles.transparent_max_bounces=10

def ridges(Batch,collections,mats,horizon):
    from math import pi,sin,cos
    from mathutils import noise
    c=bpy.data.collections.new('17  /  旗山远景 · 示意山脊')
    collections['distant']=c;bpy.context.scene.collection.children.link(c)
    for j,(r,h,col) in enumerate([(1440,115,(.097,.18,.154)),(1960,229,(.167,.251,.284)),(2640,377,(.238,.345,.423)),(3280,547,(.331,.456,.579))]):
        b=Batch()
        for k in range(8):
            name=f'ridge_{j}_{k}'
            m=bpy.data.materials.new(name);m.use_nodes=True
            m.diffuse_color=tuple(v*(.84+k*.048) for v in col)+(1,)
            p=m.node_tree.nodes.get('Principled BSDF')
            p.inputs['Base Color'].default_value=tuple(v*.052 for v in m.diffuse_color[:3])+(1,)
            p.inputs['Emission Color'].default_value=m.diffuse_color;p.inputs['Emission Strength'].default_value=.855
            mats[name]=m
        n=1100
        for i in range(n):
            a=2*pi*i/n
            for k in range(8):
                t=k/7;r1=r+t*485+35*sin(9*a+j)
                u,v=cos(a),sin(a)
                q=noise.fractal(Vector((u*5,v*5,t+j*2.17)),.92,2.1,6)
                z=t*h*(.81+.21*sin(5*a+j)+.50*q)-30*(1-t)
                b.v.append((r1*u,r1*v,z))
                if k:
                    prev=(i-1)%n*8+k
                    cur=i*8+k;num=max(0,min(7,int(4.5-2*t+3*q)))
                    b.face(f'ridge_{j}_{num}',(prev-1,prev,cur,cur-1))
        o=b.make('distant',f'山峦 · {j+1}',(0,0,0),smooth=True)
        o.visible_shadow=False;o.visible_diffuse=False
    b=Batch();b.extrude(horizon,'grass',-.46,-.46)
    b.make('distant','地平线 · 外围底色')
