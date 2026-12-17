# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
"""Fuzhou University | Qishan. Blender 4.5 LTS, autonomous headless build."""
import os,sys,bpy,json,gzip,random,time
from math import *
from mathutils import Vector,Quaternion
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from library import build_library
from fzu_device import enable
import residence64,botany,dorm_detail,landmarks,gardens,surfaces,views
from site64 import W,a64
rng=random.Random(1958)
R=rng.uniform
out=here.parent/'output'
out.mkdir(exist_ok=True)
with gzip.open(here.parent/'data/quads.gz','rt',encoding='utf-8') as src:pack=json.load(src)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.unit_settings.scale_length=1
sc.name='旗山校区 · 东门与晋江楼 V8.1'
collections={}
for i,(k,v) in enumerate([
    ('library','图书馆与钟楼'),('axis','嘉锡大道 · 福万广场 · 东门'),('jinjiang','晋江楼'),('teach','公共教学楼群'),
    ('academic','院系与公共设施'),('dorm','学生生活区'),('park','科技园'),('sport','田径场与球场'),
    ('paths','校园路网与步道'),('water','湖泊与栈道'),('terrain','长湾山与地形'),('trees','林地与行道树'),
    ('base','地块与沙盘基座'),('light','相机与光照'),('new64','64号楼 · 研究生公寓'),('works','65号楼 · 在建区域示意')]):
    c=bpy.data.collections.new(str(i+1).zfill(2)+'  /  '+v)
    collections[k]=c
    sc.collection.children.link(c)
import eastgate,colleges,canteens,shaowu,lecture,fascia
for k,v in [('colleges','20  /  院系组团与邵武楼'),('food','21  /  生活区餐厅与桃李园')]:
    c=bpy.data.collections.new(v);sc.collection.children.link(c);collections[k]=c
palette={
    'grass':'9FB477','stone':'D1C8B7','sand':'E5D5B9','paving':'D8CDB8','road':'788386','line':'F6F1DF',
    'edge':'354D55','brass':'CB994A','water':'358B9C','foam':'99D5CD','mint':'65B8AA','field':'539463','field2':'67A471',
    'court':'478A9E','track':'C46650','clay':'DE9366','metal':'526876','glass':'32576C','hedge':'538144',
    'ivory':'F7EDD9','wall':'EADBC0','butter':'E6C191','linen':'EDE9DE','brick':'B7785D','sun':'E8C795',
    'roof':'B5B9AD','roofs':'C9BCAE','roofg':'A5B7B3','tile':'A85B44','plant':'729757','hill':'7C9D65',
    'leafgold':'B0BF62','leaflight':'8DA951','leaf':'4E773F','burgundy':'A44832','darkrock':'4F4E49','cinnabar':'CB3928',
    'trunk':'594731','gold':'FAD283','timber':'8A5438','slate':'374956','jade':'226B74','studio':'DBDAD2',
    'bark':'685543','leaf0':'447E5A','leaf1':'77A357','leaf2':'669150','leaf3':'91A955','leaf4':'507C45',
    'leaf5':'376B55','leaf6':'487D49','leaf7':'769451','leaf8':'38754A','leaf9':'598346','leaf10':'3B7048','leaf11':'598F61','leaf12':'ACAC4D','leaf13':'B7BB5B','leaf14':'BD8350'}
palette.update(residence64.EXTRA_PALETTE)
palette.update(dorm_detail.EXTRA_PALETTE)
palette.update(botany.EXTRA_PALETTE)
palette.update(gardens.EXTRA_PALETTE)
palette.update({'studio':'E0DED6','grass':'91A662','road':'555D60','water':'236F77','foam':'8CB2AA','sand':'C3BDAB','tile':'795C48',
    'brick':'B47150','facade0':'D9B68D','facade1':'CCC9C3','facade2':'E3C598','slab':'D6D6CC','ceramic':'EFF0E6',
    'pane1':'7295A1','pane2':'436775','pane3':'243E4F','pane4':'5D7C84','pane5':'445463','pane6':'344955',
    'zinc':'89969A','copper':'A36B41','asphalt':'54595B','bench':'9E7145','stripe':'F9C659','roof':'A4ABB0',
    'roofs':'A1907A','roofg':'9AACA7','bitumen':'777D7D','skylight':'70969F','chalk':'EDE9DD','galv':'768283',
    'hoard':'4E8987','steelblue':'507887','jet':'243135','ruby':'963C37','whitecar':'ECECE7','reflector':'EFBB68'})
for section in (eastgate,colleges,canteens,shaowu,lecture):palette.update(section.EXTRA_PALETTE)
def linear(h):
    return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1.,)
palette.update({'petal8':'AB245E','rose8':'DC477B','concrete8':'929FA8'})
palette.update({'JQ granite':'B7B5B1','JQ seam':'838486','JQ graphite':'696D72','JQ red':'AC5740'})
mats={}
for k,h in palette.items():
    m=bpy.data.materials.new(k)
    m.use_nodes=True
    c=linear(h)
    m.diffuse_color=c
    nt=m.node_tree
    shader=nt.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=c
    shader.inputs['Roughness'].default_value=.76
    if k in ['metal','glass','brass','gold','water','jade']:
        shader.inputs['Roughness'].default_value=.24 if k!='water' else .29
        shader.inputs['Metallic'].default_value=.66 if k in ['metal','gold','brass'] else .23
    if k.startswith('pane') or k in ('glass','cool64','skylight','LIB | Insulated glass'):
        shader.inputs['Roughness'].default_value=.19
        shader.inputs['Metallic'].default_value=.42
    if k in ('glass','cool64','pane64','water') or k.startswith('pane'):
        shader.inputs['Coat Weight'].default_value=.32 if k!='water' else .17
        shader.inputs['Coat Roughness'].default_value=.105
    if k=='water':
        shader.inputs['IOR'].default_value=1.333
        shader.inputs['Roughness'].default_value=.195
        shader.inputs['Metallic'].default_value=.17
    if k in ['grass','hill','water','stone','road','sand','paving','roof','roofg','roofs','wall','slab','porcelain'] or k.startswith('leaf'):
        tex=nt.nodes.new('ShaderNodeTexCoord')
        noise=nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value={'water':.96,'grass':.045,'hill':.053,'stone':.74,'road':.14,'wall':.42}.get(k,.78)
        noise.inputs['Detail'].default_value=4.
        nt.links.new(tex.outputs['Object'],noise.inputs['Vector'])
        ramp=nt.nodes.new('ShaderNodeValToRGB')
        gains=(.56,1.32) if k in ['hill','grass'] or k.startswith('leaf') else (.77,1.16) if k in ['road','water'] else (.906,1.05)
        for stop,gain,val in zip(ramp.color_ramp.elements,gains,[.23,.76]):
            stop.position=val
            stop.color=tuple(q*gain for q in c[:3])+(1.,)
        nt.links.new(noise.outputs[0],ramp.inputs[0]);nt.links.new(ramp.outputs[0],shader.inputs['Base Color'])
        if k in ('water','grass','road','paving','sand') or k.startswith('leaf'):
            bump=nt.nodes.new('ShaderNodeBump')
            bump.inputs['Strength'].default_value=.28 if k=='water' else .49 if k.startswith('leaf') else .26
            bump.inputs['Distance'].default_value=.093 if k=='water' else .16 if k.startswith('leaf') else .055
            nt.links.new(noise.outputs[0],bump.inputs['Height']);nt.links.new(bump.outputs[0],shader.inputs['Normal'])
    mats[k]=m

class Batch:
    def __init__(self):
        self.v=[];self.f=[];self.mi=[];self.mm={}
    def face(self,m,f):
        self.f.append(f);self.mi.append(self.mm.setdefault(m,len(self.mm)))
    def quad(self,m,*vs):
        k=len(self.v); self.v.extend(vs); self.face(m,tuple(range(k,k+len(vs))))
    def block(self,m,x,y,z,w,d,h,angle=0):
        u=cos(angle);v=sin(angle);k=len(self.v)
        self.v.extend((x+a*u-b*v,y+a*v+b*u,z+c) for c in (0,h) for a,b in ((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)))
        for face in ((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
            self.face(m,tuple(k+i for i in face))
    def extrude(self,g,m,lo,hi,top=None):
        for rings,tri in g:
            k=len(self.v)
            vs=[p for r in rings for p in r];nn=len(vs)
            self.v.extend((x,y,hi) for x,y in vs)
            for a,b,c in tri:self.face(top or m,(k+a,k+b,k+c))
            if hi<=lo:continue
            self.v.extend((x,y,lo) for x,y in vs)
            for a,b,c in tri:self.face(m,(k+nn+c,k+nn+b,k+nn+a))
            i=k
            for ring in rings:
                for j in range(len(ring)):
                    a=i+j;b=i+(j+1)%len(ring)
                    self.face(m,(a+nn,b+nn,b,a))
                i+=len(ring)
    def make(self,group,name,origin=None,smooth=False):
        if not self.v:return
        if origin is None:origin=(sum(p[0] for p in self.v)/len(self.v),sum(p[1] for p in self.v)/len(self.v),0)
        x,y,z=origin
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata([(p[0]-x,p[1]-y,p[2]-z) for p in self.v],[],self.f)
        for m in self.mm:mesh.materials.append(mats[m])
        mesh.polygons.foreach_set('material_index',self.mi)
        if smooth:mesh.polygons.foreach_set('use_smooth',[True]*len(self.f))
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        obj.location=origin
        collections[group].objects.link(obj)
        return obj
for group,n,m,l,h,g in pack['layers']:
    if group=='axis' and (n.startswith('嘉锡大道 · 花坛') or n=='绿篱'):continue
    if n in ('下承板','沙盘切面','金属镶边','浅色水岸'):continue
    if n in ('广场叠台','日晷基座'):continue
    if n=='福万广场':m='paving'
    if n in ('东门 · 绿岛','广场石刻'):continue
    b=Batch();b.extrude(g,m,l,h)
    b.make(group,n)
for nm,grid in pack['terrain']:
    b=Batch()
    w=len(grid[0])
    b.v=[v for row in grid for v in row]
    for y in range(len(grid)-1):
        for x in range(w-1):
            i=y*w+x
            if any(b.v[j][2]>-.04 for j in (i,i+1,i+w,i+w+1)):b.face('hill',(i,i+1,i+w+1,i+w))
    b.make('terrain',nm,smooth=True)
# Each footprint has its own editable walls, parapets, curtain wall, equipment and roof.
def mass(layer,n,f,kind,g,cent):
    if kind=='res64':return residence64.new64(Batch)
    if kind=='dorm':return dorm_detail.build_dorm(Batch,layer,n,f,kind,g,cent)
    b=Batch()
    cx,cy=cent
    tower=kind=='tower';pod=kind=='podium'
    col='linen' if tower or pod else rng.choice(['wall','butter','sun']) if kind in ('dorm','teach') else rng.choice(['wall','ivory','linen','stone'])
    if kind in ('science','teach','school','hall'):
        col=rng.choice(['wall','facade0','facade1','facade2','ivory'])
    trim=rng.choice(['copper','brick','slate','zinc'])
    roof='plant' if pod else rng.choice(['roof','roofs','roofg','roof','slab'])
    ht=98.3 if tower else f*dict(dorm=3.11,villa=3.24,teach=4.05,school=3.9,science=4.15,hall=6.52,podium=5.15).get(kind,4.15)+R(-.15,.15)
    dz=(ht-.26)/f
    b.extrude(g,col,-.05,ht,roof)
    for rings,tri in g:
        exterior=rings[0]
        longest=0;best=None
        for ring in rings:
            for (x,y),(x2,y2) in zip(ring,ring[1:]+ring[:1]):
                w=hypot(x2-x,y2-y)
                if w<.9:continue
                a=atan2(y2-y,x2-x);dx=cos(a);dy=sin(a)
                def pos(t,e):return x+t*dx+e*dy,y+t*dy-e*dx
                def panel(mat,t0,t1,z,h,e):
                    aa,bb=pos(t0,e),pos(t1,e)
                    b.quad(mat,(*aa,z),(*bb,z),(*bb,z+h),(*aa,z+h))
                def beam(mat,t,e,z,width,depth,height):
                    b.block(mat,*pos(t,e),z,width,depth,height,a)
                beam('ivory',w/2,-.08,ht-.24,w+.09,.41,.75)
                panel('stone',0,w,.11,.79,.028)
                if w>longest and ring is exterior:longest=w;best=(x,y,dx,dy,a)
                if w<3:continue
                if w>11:
                    beam('slate',w/2,.02,.08,w,.39,.46)
                    beam('ceramic',w/2,.052,ht+.51,w+.17,.6,.115)
                    if ring is exterior and w>26:
                        for offset in [.9,w-.9]:
                            beam('galv',offset,.24,.23,.14,.18,ht-.18)
                            for fz in range(2,int(ht),5):beam('slate',offset,.23,fz,.24,.27,.086)
                count=max(1,round(w/(3.52 if kind=='dorm' else 4.17)))
                gap=(w-1.2)/count
                for i in range(f):
                    z=.26+i*dz
                    full=(i in (0,3,8,13,14,19) and tower) or (pod and i==0)
                    if full:
                        panel('slate' if i==0 else 'glass',0,w,z+.03,dz-.12,.08)
                    else:
                        for j in range(count):
                            t=.6+gap*j
                            q=gap*(.21 if tower else .119 if kind=='dorm' else .071)
                            glaze=rng.choices(['pane2','pane3','pane4','pane5','pane6','glass'],[23,26,9,16,9,17])[0]
                            panel(glaze,t+q,t+gap-q,z+dz*.2,dz*.64,.076)
                            panel('galv',t+q,t+gap-q,z+dz*.666,.067,.106)
                            panel('sill64',t+q,t+gap-q,z+dz*.184,.091,.122)
                            if w>16 and (j+i)%4==1:
                                panel('pane1',t+q+.035,t+gap*.46,z+dz*.68,dz*.146,.083)
                            if kind in ('teach','science','school','tower','hall') and w>15:
                                for e in (.265,.738):
                                    panel('sill64',t+gap*e-.027,t+gap*e+.027,z+dz*.2,dz*.64,.113)
                            if tower or (kind in ['teach','science'] and w>23):
                                panel('stone',t+gap*.50-.051,t+gap*.50+.051,z+dz*.21,dz*.63,.102)
                    if w>8 and not tower and kind!='villa':
                        beam('ceramic',w/2,.14,z+dz*.89,w,.51,.19)
                        beam('galv',w/2,.155,z+.68,w,.43,.104)
                        if kind in ('teach','science','public') and w>21:
                            beam('slab',w/2,.45,z+dz*.79,w,.33,.094)
                            if i%3==1:beam(trim,w/2,.285,z+dz*.97,w,.18,.158)
                    if kind=='dorm' and i and w>20:
                        beam('stone',w/2,.37,z,w,.82,.17)
                        panel('metal',0,w,z+.16,.63,.78)
                if (kind in ['teach','science','public','hall'] or pod) and w>13:
                    for j in range(0,count+1,2 if count>10 else 1):
                        beam('ivory',.6+gap*j,.21,.34,.33,.57,ht-.39)
                        if j%3==0:beam(trim,.6+gap*j,.535,.6,.19,.109,ht-.52)
                if w>22 and kind!='villa':
                    panel('slate',w/2-1.45,w/2+1.45,.18,2.66,.37)
                    beam('stone',w/2,1.25,3.08,5.6,2.7,.29)
                    beam('galv',w/2,2.62,3.32,5.78,.18,.17)
                    for u in (-2.24,2.24):beam('chalk',w/2+u,2.04,.18,.27,.27,2.96)
                    for u in [-1.34,-.02,1.34]:beam('sill64',w/2+u,.42,.17,.085,.1,2.69)
                    for step in range(3):beam('paving',w/2,.87,.1+.09*step,5.71-step*.38,3.85-step*.55,.092)
                    if kind in ['teach','dorm','school']:panel('brick',w*.09,w*.09+1.26,.25,ht-.42,.21)
        if not best:continue
        x,y,dx,dy,a=best
        if tower:
            b.block('ivory',cx,cy,ht-1.0,40,32,1.0,radians(16.5))
            b.block('cinnabar',cx-1,cy,ht-.15,10,29,.25,radians(16.5))
            b.block('metal',cx+1,cy,ht,.22,.22,4.2)
        elif longest>17 and kind not in ['villa','podium']:
            for u in ([.18,.70] if longest>42 else [.39]):
                xx=x+longest*u*dx-dy*4.5;yy=y+longest*u*dy+dx*4.5
                b.block('stone',xx,yy,ht-.05,6.5,4.7,1.86,a)
                b.block('ivory',xx,yy,ht+1.81,6.88,5,.19,a)
                for step in [-1.8,0,1.8]:
                    qx=xx+step*dx;qy=yy+step*dy
                    b.block('zinc',qx,qy,ht+2.01,1.4,2.1,.4,a)
                    for j in range(-3,4):b.block('slate',qx-j*.251*dy,qy+j*.251*dx,ht+2.4,1.25,.118,.044,a)
                for j in [-1,1]:b.block('galv',xx+j*3.27*dx,yy+j*3.27*dy,ht+.22,.19,4.41,.16,a)
            if longest>32 and kind in ('teach','science','school','public','hall'):
                for j in range(1,round(longest/3)):
                    t=j*3.0
                    b.block('zinc',x+t*dx-3.04*dy,y+t*dy+3.04*dx,ht+.006,.025,5.4,.02,a)
                for j in range(int(longest*.32)):
                    t=.28*longest+j*1.27
                    if t>.62*longest:break
                    xx=x+t*dx-2.16*dy;yy=y+t*dy+2.16*dx
                    b.block('slate',xx,yy,ht+.11,1.22,2.14,.17,a)
                    b.block('pane4',xx,yy,ht+.27,1.15,2,.05,a)
                    for distance in [-.52,0,.52]:b.block('galv',xx-dy*distance,yy+dx*distance,ht+.32,1.17,.03,.02,a)
        if kind=='hall':
            for j in range(1,4):
                xx=x+longest*.5*dx-dy*(j*2.7);yy=y+longest*.5*dy+dx*(j*2.7)
                b.block('glass',xx,yy,ht,longest*.58,.85,.45,a)
    obj=b.make(layer,n,(cx,cy,0))
    obj['楼层数']=f;obj['建模高度_m']=round(ht,2);obj['高度依据']='校方竣工说明' if tower else '总图与类型估算'
for block in pack['buildings']:
    if any(section.handles(*block) for section in (colleges,canteens,lecture)):continue
    if block[3] not in ('tower','podium'):mass(*block)
lecture.build(Batch,pack,fascia.sign)
shaowu.build(Batch,fascia.sign)
colleges.build(Batch,pack,collections,mats,fascia.sign)
canteens.build(Batch,pack,collections,mats,fascia.sign)
build_library(collections['library'])
landmarks.build(Batch,pack,collections,mats)
print('Architecture built',len(sc.objects),flush=True)
# Freestanding elements on the east axis
collections['garden']=bpy.data.collections.new('18  /  花境与街道小品')
sc.collection.children.link(collections['garden'])
def T(x,y):return (190.72+x*.95844-y*.2853,110.30+x*.2853+y*.95844)
import underpass
underpass.build(Batch,pack)
eastgate.build(Batch,pack,collections,mats,T)
import electric,frontages
electric.build(Batch,pack,fascia.sign)
frontages.build(Batch,pack)
b=Batch()
def disk3d(b,m,x,y,z,r,h,n=32):
    i=len(b.v)
    for H in (z,z+h):
        for j in range(n):b.v.append((x+r*cos(2*pi*j/n),y+r*sin(2*pi*j/n),H))
    for j in range(n):
        a=i+j;d=i+(j+1)%n;b.face(m,(a,d,d+n,a+n))
    b.face(m,tuple(range(i+n,i+2*n)));b.face(m,tuple(reversed(range(i,i+n))))
import sundial
collections['dial']=bpy.data.collections.new('19  /  福万广场 · 日晷')
sc.collection.children.link(collections['dial'])
sundial.build(Batch,pack,collections,mats,T)
for j in range(16):
    for side in [-1,1]:
        xx,yy=T(153+j*17,side*15.7)
        disk3d(b,'metal',xx,yy,.18,.11,4.55,8)
        disk3d(b,'ivory',xx,yy,4.73,.32,.58,8)
        disk3d(b,'metal',xx,yy,5.31,.36,.12,8)
b.make('axis','嘉锡大道 · 灯具')
# Lakeside boardwalk and pavilion, on the mapped water edge
b=Batch()
walk=[(393,-469),(405,-469),(428,-457),(455,-442),(466,-436),(474,-424),(469,-401)]
def span(a,d,z,w,h,m):
    b.block(m,(a[0]+d[0])/2,(a[1]+d[1])/2,z,hypot(a[0]-d[0],a[1]-d[1])+.5,w,h,atan2(d[1]-a[1],d[0]-a[0]))
for a,d in zip(walk,walk[1:]):
    span(a,d,.46,4.3,.45,'timber')
    for t in range(6):
        x=a[0]+(d[0]-a[0])*t/6;y=a[1]+(d[1]-a[1])*t/6
        b.block('slate',x,y,-.27,.67,3.5,.8)
span((453,-443),(443,-425),.48,4.3,.45,'timber')
for px,py,r in [(427,-456,5.9),(444,-427,9.5),(466,-436,6.3),(474,-424,4.6)]:
    disk3d(b,'stone',px,py,-.3,r,1.51,8)
    for j in range(8):
        a=pi*j/4
        disk3d(b,'timber',px+r*.77*cos(a),py+r*.77*sin(a),1.2,.22,4.4,8)
    for h,s in [(5.45,1.14),(7.91,.60)]:
        i=len(b.v)
        for level,(scale,dz) in enumerate([(1,.16),(.78,.25),(.26,2.05),(.02,2.82)]):
            for j in range(32):
                a=j*pi/16
                b.v.append((px+r*s*scale*cos(a),py+r*s*scale*sin(a),h+dz+(.53*cos(8*a) if not level else 0)))
        for z in range(3):
            for j in range(32):
                m=i+32*z+j;q=i+32*z+(j+1)%32;b.face('slate',(m,q,q+32,m+32))
        disk3d(b,'brass',px,py,h+2.59,.22,.96,8)
b.make('water','翠微湖 · 福友阁及水榭')
# Parametric canopy library. Twig clusters share meshes rather than duplicating millions of points.
from streets import streets
streets(Batch,pack)
from site65 import works
works(Batch,pack)
gardens.build(Batch,pack,collections,mats,T)
from east_frame import J
import plaza_furniture
plaza_furniture.build(Batch,disk3d,J)
print('Gardens',len(collections['garden'].objects),flush=True)
# Relocate old-map trees that blocked the entrance of the new museum.
reloc={(553.65,305.46):(74,-4.7),(555.46,296.4):(71,15.1),(563.61,289.48):(-74,-4.7),(528.59,422.34):(-71,15.1),(539.04,419.97):(-74,-10.6)}
for e in pack['trees']:
    if tuple(e[:2]) in reloc:
        e[:2]=T(*reloc[tuple(e[:2])]);e[2]=.25;e[3]=12.85;e[4]=2
with gzip.open(here.parent/'data/belt.gz','rt') as ff:pack['trees'].extend(json.load(ff))
prototypes=[botany.crown(i,Batch) for i in range(15)]
for idx,(x,y,z,h,k,a) in enumerate(pack['trees']):
    o=bpy.data.objects.new('T%05d'%idx,prototypes[k].data)
    o.location=(x,y,z);o.rotation_euler.z=a
    s=h*(.108 if h<12 else .099)
    o.scale=(s*R(.86,1.11),s*R(.87,1.08),s)
    if (x-260)**2+(y-139)**2<260:o.scale.x*=1.24;o.scale.y*=1.25
    collections['trees'].objects.link(o)
for o in prototypes:bpy.data.objects.remove(o,do_unlink=True)
print('Trees linked',len(collections['trees'].objects),flush=True)
# Sun and skylight of a warm clear morning
world=bpy.data.worlds.new('旗山 · 晨间天光')
world.use_nodes=True;sc.world=world
surfaces.ridges(Batch,collections,mats,pack['xuefu']['horizon'])
surfaces.surface()
def point(o,t,roll=0):
    o.rotation_euler=((Vector(t)-o.location).to_track_quat('-Z','Y')@Quaternion((0,0,1),roll)).to_euler()
def sun(energy,pos,c,size):
    light=bpy.data.lights.new('暖阳','SUN')
    light.energy=energy;light.angle=radians(size);light.color=c
    obj=bpy.data.objects.new('晨光',light);collections['light'].objects.link(obj);obj.location=pos;point(obj,(0,0,0))
sun(4.38,(1250,-1050,975),(1,.859,.711),1.98)
def camera(name,t,v,span,roll=0,pers=False):
    c=bpy.data.cameras.new(name)
    c.type='PERSP' if pers else 'ORTHO'
    if pers:c.lens=span
    else:c.ortho_scale=span
    c.clip_start=.35;c.clip_end=18000
    o=bpy.data.objects.new(name,c);collections['light'].objects.link(o)
    o.location=Vector(t)+Vector(v);point(o,t,roll)
    return o
main=views.make(camera,sc)
for key,eye,target,lens in [
    ('01_西一门广场',(-201,-48,36),(-268,-66,3),32),
    ('02_下穿地道',(-239.1,-184,27),(-260,-66,0),36),
    ('03_生活区南路口',(-301,-619,34),(-235,-630,0),30),
    ('04_邵武楼',(-111,277,47),(-179,310,12),27),
    ('05_64号楼南侧',(-463,-800,53),(-524,-728,6),31),
    ('06_思勤湖双桥',(388,181,28),(294,141,4),34)]:
    camera('V8_'+key,target,Vector(eye)-Vector(target),lens,pers=True)
for key,eye,target,lens in [
    ('01_东门与晋江楼',(*J(169,-287),159),(*J(1,-63),27),29),
    ('02_晋江楼南广场',(*J(-70,-186),27),(*J(-4,-29),37),27),
    ('03_东门双侧通道',(*T(537,56),48),(*T(443,-2),2),35),
    ('04_西侧弯道与北街',(*J(-195,143),122),(*J(0,-5),25),28)]:
    view=camera('V81_'+key,target,Vector(eye)-Vector(target),lens,pers=True)
    if key.startswith('01'):main=sc.camera=view
sc['V8.1 局部依据']='2022.10 规划总图、OSM 中心线、实景照片。局部依据现楼轮廓调整，非实测。'
sc['V8 观察点']='第 14 组中 V8_01 至 V8_06 六台相机。地道入口、花池、护栏和道路宽度等局部为近似。'
sc['V8 工程参考']='https://www.fuzhou.gov.cn/zwgk/zdlyxxgk/chxjs/cxjsdt/202301/t20230101_4515027.htm'

enable()
sc.cycles.samples=80;sc.cycles.use_denoising=True
sc.cycles.denoiser='OPENIMAGEDENOISE'
if hasattr(sc.cycles,'denoising_use_gpu'):sc.cycles.denoising_use_gpu=False
sc.cycles.max_bounces=4;sc.cycles.diffuse_bounces=2;sc.cycles.glossy_bounces=2
sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.016
sc.render.resolution_x=2880;sc.render.resolution_y=1620;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGB'
sc.render.filepath='//FZU-render.png'
sc.view_settings.look='AgX - Medium High Contrast'
surfaces.sky(sc)
sc['改造说明']='东门石刻、叠水与门亭。第一至五学科群、邵武楼与教学中楼。餐厅按总图和校区指引定位。未核准的外墙、门牌及景观为示意。'
sc['地图来源']='© OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright'
sc['总图参考']='福州大学基建管理处 · 旗山校区总平面图 · https://hjz.fzu.edu.cn/info/1061/1782.htm'
sc['坐标说明']='米，X东 Y北，局部原点约 119.191 E / 26.061 N'
sc['说明']='校园建筑与景观示意复原。楼高、立面、地形、植被为概化表达，非测绘成果。'
sc['新建项目']='64号楼参考学校竣工照片和县公示设计图。65号楼表现主体封顶施工阶段，位置及形体示意。'
note=bpy.data.texts.new('关于模型 · 先读我')
note.write('V8.1 东门与晋江楼见 V81_01 至 V81_04 四台相机。局部以总图与照片拟合，非测绘数据。\nV8 路网更新见第 09 组。净宽及净高参照福州市通车资料，走向与细部为示意。门头和外墙采用公开总图、照片和近似细部。\n福州大学  /  旗山校区   FUZHOU UNIVERSITY   QISHAN\n\n'+
    '\n'.join(str(sc[i]) for i in ['坐标说明','说明','总图参考','地图来源'])+
    '\n\n建筑外景漫游  ·  选 View_ 开头的相机按 Ctrl + 小键盘 0 可渲染透视画面，Pano_ 为 2:1 球面全景。\n'+
    '林木为实例。若卡顿可关闭第 12 组。第 17 组为氛围远景。第 18 组为景观。\n'+
    'HDRI 与纹理已打包，CC0 / Poly Haven。支持 Cycles 渲染，无合适显卡时可改 CPU。\n')
for s in bpy.data.screens:
    for area in s.areas:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.clip_end=14000;v.clip_start=.42
            v.region_3d.view_distance=64;v.region_3d.view_location=(213,121,8)
            v.region_3d.view_rotation=main.rotation_euler.to_quaternion()
            v.region_3d.view_perspective='CAMERA'
            v.region_3d.view_camera_zoom=8
            v.overlay.show_overlays=False
            v.shading.type='SOLID';v.shading.color_type='MATERIAL';v.shading.show_cavity=True
            v.shading.cavity_type='WORLD';v.shading.show_shadows=True;v.shading.show_specular_highlight=False
sc.render.fps=25
bpy.context.preferences.filepaths.save_version=0
print('SCENE_OBJECTS',len(sc.objects),'GEOMETRIES',len(bpy.data.meshes),flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Qishan-V8.1.blend'),compress=True,relative_remap=False)
