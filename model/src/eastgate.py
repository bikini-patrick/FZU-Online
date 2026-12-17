"""Qishan east approach. Axial section, local coordinates in metres.
Front silhouette and title contours estimated from public entrance photos.
The four-character inscriptions on each side use a standard Kai substitute.
"""
from pathlib import Path
import json,gzip,random
from math import atan2,cos,sin,pi,sqrt,hypot

EXTRA_PALETTE={
    'EG monolith':'705A45','EG monolith flaw':'675544','EG monolith rind':'806953',
    'EG waterfall':'263333','EG basalt':'343837','EG black':'282F31','EG slate':'3E4644',
    'EG lettering':'FFCB40','EG return':'9B641D','EG frame':'9E3823','EG curb':'776F60',
    'EG tile0':'ADADA9','EG tile1':'B9B7B2','EG tile2':'A7A7A2','EG tile3':'B3B3B0',
    'EG stripe':'979B99','EG paving joint':'7F8382','EG wet':'8EA9A8',
    'hedgeEast0':'616C23','hedgeEast1':'879128','hedgeEast2':'A1B42B',
    'hedgeEast3':'B7C63D','hedgeEast4':'CED44B','hedgeEast5':'C5BD39'
}

def patina(mats):
    for k in EXTRA_PALETTE:
        if not k.startswith('EG '):continue
        m=mats[k]
        nt=m.node_tree;node=nt.nodes.new;ln=nt.links.new
        p=nt.nodes.get('Principled BSDF')
        if k=='EG lettering':
            p.inputs['Metallic'].default_value=.49
            p.inputs['Roughness'].default_value=.315
            p.inputs['Emission Color'].default_value=(1,.539,.047,1)
            p.inputs['Emission Strength'].default_value=.51
            continue
        rock=k.startswith('EG monolith')
        water=k in ('EG waterfall','EG wet')
        if not (rock or water or k.startswith('EG tile') or k in ('EG basalt','EG slate','EG black')):continue
        p.inputs['Roughness'].default_value=.78 if rock else .162 if water else .44
        if water:p.inputs['Metallic'].default_value=.42
        pos=node('ShaderNodeNewGeometry').outputs['Position']
        def noise(scale,detail,warp,vec=pos):
            n=node('ShaderNodeTexNoise')
            ln(vec,n.inputs[0])
            n.inputs['Scale'].default_value=scale
            n.inputs['Detail'].default_value=detail
            n.inputs['Roughness'].default_value=.642
            n.inputs['Distortion'].default_value=warp
            return n.outputs[0]
        if rock:
            stretch=node('ShaderNodeVectorMath');stretch.operation='MULTIPLY'
            stretch.inputs[1].default_value=(2.76,2.78,.6)
            ln(pos,stretch.inputs[0])
            c=noise(.789,6.5,.215,stretch.outputs[0])
            fine=noise(21,6,.36)
            mix=node('ShaderNodeMixRGB');mix.inputs[0].default_value=.49
            ln(c,mix.inputs[1]);ln(fine,mix.inputs[2])
            c=mix.outputs[0]
        else:
            c=noise(5 if water else 2.3,5,.27)
            fine=noise(27 if water else 41,4,.115)
        arr=node('ShaderNodeValToRGB')
        ln(c,arr.inputs[0])
        base=tuple(m.diffuse_color[:3])
        for elem,level,factor in zip(arr.color_ramp.elements,(.34,.662),(.21,1.99) if rock else (.52,1.62) if water else (.825,1.13)):
            elem.position=level
            elem.color=(*(v*factor for v in base),1)
        if rock:
            elem=arr.color_ramp.elements.new(.49)
            elem.color=(*(v*.78 for v in base),1)
        ln(arr.outputs[0],p.inputs['Base Color'])
        bumps=node('ShaderNodeBump')
        bumps.inputs['Strength'].default_value=.69 if rock else .52 if water else .16
        bumps.inputs['Distance'].default_value=.054 if rock else .026 if water else .009
        ln(fine,bumps.inputs['Height']);ln(bumps.outputs[0],p.inputs['Normal'])

# Shared footprints in the gate's local frame. Heights and detail are
# photo-based approximations. Only ground-level objects block a walker.
_BOLLARDS=tuple((491.65,j*1.79) for j in range(-7,8))
_BOOTH=(435,26.1,6.31,4.7)
_ARM=(437.92,22.11,.12,2.41)
_MOTOR=(437.92,23.28,.34,.32)
_BASIN=(440.79,0,2.89,25.36)
_LIP=(442.16,0,.227,25.45)

def _lamps(sign):
    return ((434.2-j*14.66,sign*19.27) for j in range(5))

def _posts(sign):
    return ((443.1,sign*(20.44+.58*i)) for i in range(7))

def collisions(grid,T):
    for p in _BOLLARDS:
        grid.disc(T(*p),.24)
    grid.rect(T,*_BASIN)
    grid.rect(T,*_LIP)
    for sign in (-1,1):
        for x,y,w,d in (_BOOTH,_ARM,_MOTOR):
            grid.rect(T,x,sign*y,w,d)
        for p in _posts(sign):
            grid.disc(T(*p),.174)
        for p in _lamps(sign):
            grid.disc(T(*p),.205)

def build(Batch,pack,collections,mats,T):
    patina(mats)
    data=json.loads(gzip.decompress((Path(__file__).resolve().parents[1]/'data'/'gate.json.gz').read_bytes()))
    rng=random.Random(195806);R=rng.uniform
    b=Batch();a=atan2(.2853,.95844)
    def pos(x,y,z):return (*T(x,y),z)
    def box(m,x,y,z,w,d,h):b.block(m,*T(x,y),z,w,d,h,a)
    def flush(name):
        nonlocal b
        obj=b.make('axis','东门 · '+name)
        b=Batch()
        return obj
    def pole(m,x,y,z,r,h,n=12,cap=None):
        k=len(b.v)
        for q,R0 in ((z,r),(z+h,cap if cap is not None else r)):
            for i in range(n):
                t=i*2*pi/n
                b.v.append(pos(x+R0*cos(t),y+R0*sin(t),q))
        for i in range(n):
            j=k+i;s=k+(i+1)%n;b.face(m,(j,s,s+n,j+n))
        b.face(m,tuple(range(k+n,k+2*n)))
    def inscription(key,x,y,z,sx=1,sy=1,d=.048):
        for rings,tri in data[key]:
            verts=[(y+u*sx,z+v*sy) for ring in rings for u,v in ring]
            k=len(b.v);n=len(verts)
            for offset in (0,d):
                b.v.extend(pos(x+offset,u,v) for u,v in verts)
            for i,j,l in tri:
                b.face('EG lettering',(k+i+n,k+j+n,k+l+n))
                b.face('EG return',(k+l,k+j,k+i))
            for ring in rings:
                for i in range(len(ring)):
                    p=k+i;q=k+(i+1)%len(ring)
                    b.face('EG return',(p,q,q+n,p+n))
                k+=len(ring)
    # A rough-hewn granite monolith. Irregular silhouette with high shoulder at
    # the north end, slightly concave ridge, sawn face and a more broken reverse.
    outline=[(-4.85,-1.92),(-1.1,-2.02),(1.32,-1.93),(4.65,-1.95),(4.9,-1.69),
             (4.98,-1.19),(4.86,-.43),(4.8,-.15),(4.54,.68),(4.06,1.35),(3.83,1.74),
             (3.42,1.98),(2.92,1.92),(2.45,2.03),(1.86,1.91),(1.46,1.88),(.96,1.81),
             (.62,1.89),(.15,1.79),(-.67,1.74),(-1.38,1.71),(-2.17,1.66),(-3.35,1.72),
             (-4.38,1.87),(-4.82,1.98),(-5.05,1.75),(-4.98,1.35),(-4.95,.91),
             (-4.93,.65),(-4.95,.46),(-5.03,.23),(-4.95,-.51),(-4.95,-1.26)]
    def rock(x,y,z,sc,sy,sz,hero=False):
        rim=[]
        for (u,v),(p,q) in zip(outline,outline[1:]+outline[:1]):
            n=1+int(hypot(u-p,v-q)/(.248 if hero else .69))
            for i in range(n):
                rim.append((u+(p-u)*i/n+R(-.029,.029),v+(q-v)*i/n+R(-.036,.036)))
        n=len(rim);k=len(b.v)
        # Rings on front, right and rear form a closed shell with triangulated facets.
        bands=[(1.64,.15,.007),(1.64,.37,.011),(1.64,.61,.013),(1.64,.78,.018),
               (1.635,.86,.022),(1.61,.926,.032),(1.56,.97,.052),(1.31,1,.087),
               (.63,1.013,.092),(-.2,1.005,.104),(-.91,.95,.097),(-1.41,.847,.096),
               (-1.68,.6,.13),(-1.77,.32,.129),(-1.81,.16,.111)]
        if not hero:bands=bands[::2]
        for j,(depth,s,irregularity) in enumerate(bands):
            for i,(u,v) in enumerate(rim):
                dx=R(-1,1)*irregularity
                if hero and j<6:
                    q=u*s;r=v*s
                    # The inscription face was lightly dressed. A continuous
                    # corrugation here keeps the polar mesh from imprinting
                    # radial facets through the mineral surface.
                    glaze=.009*sin(3.61*q+.93*r)+.004*sin(5.42*q-2.3*r)+.003*sin(8.57*r+1.71*q)
                    dx=glaze+dx*(0 if j<5 else .21)
                t=irregularity*(.62*sin(2.22*u+1.48*v+depth*.43)+R(-.43,.43))
                b.v.append(pos(x+sc*(depth+dx),y+sy*(u*s+t),z+sz*(v*s+t)))
                if j==0:continue
                l=k+n*(j-1)+i;h=k+n*(j-1)+(i+1)%n
                col='EG monolith'
                if j>5 and rng.random()<.28:col=rng.choice(('EG monolith flaw','EG monolith rind'))
                b.face(col,(l,l+n,h+n));b.face(col,(l,h+n,h))
        for idx,(u,r) in enumerate(((1.64,k),(-1.81,k+(len(bands)-1)*n))):
            v=len(b.v);b.v.append(pos(x+sc*u,y,z))
            for i in range(n):
                t=(v,r+i,r+(i+1)%n)
                b.face('EG monolith',tuple(reversed(t)) if idx else t)
    rock(453,0,2.27,1,1,1,True)
    rock(454.1,-8.34,.65,.51,.26,.31)
    rock(452.3,-6.48,.52,.41,.21,.183)
    rock(454.36,8.09,.56,.37,.357,.28)
    flush('题名石及三处散石')
    inscription('logo',454.522,0,2.158,1,1,.185)
    flush('题名石 · 福州大学金字')
    # Slate plaza, perimeter joints, carriageway and stone bollards.
    box('EG paving joint',453.54,0,-.454,80.94,65,.669)
    for i in range(69):
        for j in range(56):
            x=413.141+i*1.17+.585
            y=(j-27.5)*1.155
            box(rng.choice(('EG tile0','EG tile0','EG tile1','EG tile2','EG tile3')),x,y,.209,1.163,1.148,.019)
    for x in (424.83,437.7,448.23,461.1,475.14,489.18):
        box('EG stripe',x,0,.224,.222,64.68,.009)
    for x,y in _BOLLARDS:
        pole('EG black',x,y,.226,.24,.042,24)
        pole('EG slate',x,y,.268,.24,.037,24,.221)
        pole('EG basalt',x,y,.305,.221,.412,24)
        pole('EG black',x,y,.717,.208,.029,24)
        pole('EG basalt',x,y,.746,.221,.112,24)
        pole('EG slate',x,y,.858,.221,.035,24,.195)
        pole('EG basalt',x,y,.893,.195,.01,24,.172)
    flush('石板前庭与临街石墩')
    # Red-framed gatehouses with high transoms and dark spandrels on both sides.
    for sign in (-1,1):
        bx,by,bw,bd=_BOOTH
        y=sign*by
        box('EG basalt',bx,y,.192,bw,bd,.225)
        box('EG black',bx,y,.417,6.11,4.54,.067)
        box('pane6',435,y,.397,5.76,4.21,3.71)
        box('EG black',435,y,3.95,6.39,4.83,.193)
        box('EG frame',bx,y,4.143,6.49,4.91,.081)
        box('EG slate',bx,y,4.224,6.53,4.95,.036)
        for s in (-1,1):
            for t in (-1,1):box('EG frame',435+s*3.04,y+t*2.23,.281,.235,.23,3.95)
            for zz in (1.01,2.95,3.95):
                box('EG frame',435+s*3.04,y,zz,.211,4.59,.166)
                box('EG frame',435,y+s*2.23,zz,6.1,.17,.166)
            for t in range(-2,3):
                box('EG black',435+s*2.91,y+t*.83,.39,.08,.058,3.62)
                box('EG black',435+t*1.07,y+s*2.12,.39,.063,.09,3.62)
            box('EG frame',435+s*2.97,y,.372,.13,4.33,.71)
            box('EG frame',435,y+s*2.19,.372,5.9,.13,.71)
            box('EG black',435+s*3.02,y,.377,.09,1.21,2.56)
            box('glass',435+s*3.076,y,.422,.03,1.084,2.4)
            # Door stiles, threshold, pull and recessed transom rails.
            for side in (-1,1):
                box('EG black',bx+s*3.097,y+side*.545,.419,.064,.052,2.445)
            box('EG slate',bx+s*3.09,y,.41,.112,1.13,.042)
            box('EG black',bx+s*3.09,y,2.815,.112,1.13,.086)
            for z in (1.33,1.74):
                box('metal',bx+s*3.118,y+.426,z,.079,.036,.033)
            pole('galv',bx+s*3.149,y+.426,1.297,.017,.51)
            box('EG black',bx+s*2.928,y,3.486,.056,4.26,.055)
            box('EG black',bx,y+s*2.134,3.486,5.81,.063,.055)
        mx,my,mw,md=_MOTOR
        box('EG black',mx,sign*my,.224,mw,md,.1)
        box('metal',mx,sign*my,.324,mw-.04,md-.04,1.07)
        box('EG black',mx,sign*my,1.394,mw,md,.047)
        box('ruby',mx+.153,sign*my,1.0,.011,.21,.074)
        ax,ay,aw,ad=_ARM
        box('ivory',ax,sign*ay,1.21,aw,ad,.109)
        for i in range(5):box('ruby',ax,sign*(ay-.97+.444*i),1.2,.127,.215,.13)
        for x,yy in _lamps(sign):
            pole('galv',x,yy,.21,.125,7.77,12,.084)
            pole('slate',x,yy,.207,.205,.72,16)
            pole('metal',x,yy,.927,.205,.084,16,.13)
            pole('EG slate',x,yy,7.829,.102,.189,16)
            for i in range(4):
                angle=(i+.5)*pi/2
                pole('galv',x+.172*cos(angle),yy+.172*sin(angle),.951,.014,.049,6)
            box('galv',x,yy-sign*.733,7.898,.102,1.61,.092)
            box('metal',x,yy-sign*1.647,7.86,.268,.77,.107)
            box('ceramic',x,yy-sign*1.647,7.843,.24,.665,.03)
            box('EG slate',x,yy-sign*1.647,7.967,.233,.637,.032)
        for x,yy in _posts(sign):
            pole('brick',x,yy,.21,.174,.066,16)
            pole('cinnabar',x,yy,.276,.145,.49,16,.034)
            pole('chalk',x,yy,.505,.096,.089,16,.076)
            pole('chalk',x,yy,.643,.064,.05,16,.053)
            pole('brick',x,yy,.766,.034,.014,16,.028)
    flush('红框门亭、升降闸与引道灯')
    # Split granite outward wings and a stepped, flaring cascade between them.
    box('EG basalt',438.39,0,.215,3.96,39.32,2.231)
    box('EG black',438.39,0,2.446,4.03,39.4,.087)
    for sign in (-1,1):
        for col in range(8):
            for row in range(2):
                box(rng.choice(('EG slate','EG basalt','EG black')),440.417,sign*(10.274+1.245*col),.227+row*1.136,.098,1.226,1.121)
        for j,char in enumerate('明德至诚' if sign==-1 else '博学远志'):
            inscription(char,440.449,sign*15.66+(j-1.5)*1.316,1.815,.96,1.19,.059)
    for mat,(x,y,w,d),z,h in (('EG black',_BASIN,.212,.127),('EG basalt',_LIP,.23,.191)):
        box(mat,x,y,z,w,d,h)
    box('EG waterfall',441.22,0,.34,2.03,25.26,.056)
    for i in range(21):
        x=440.26+.0793*i;z=2.471-i*.101;w=19.84+.195*i
        box('EG black',x,0,.325,.17,w,z-.312)
        box('EG waterfall',x+.023,0,z,.151,w+.016,.038)
        box('EG waterfall',x+.076,0,z-.147,.056,w-.042,.162)
        # Broken thin highlights on individual ledges.
        for j in range(22):
            y=R(-w*.48,w*.48)
            box('EG wet',x+.107,y,z-.022,.006,R(.07,.39),R(.008,.032))
    for j in range(-8,9):
        y=j*1.114
        pole('EG black',439.39,y,2.532,.064,.07)
        for i in range(13):
            t=i/13;u=(i+1)/13
            def arc(v,d):
                return pos(439.39+v*1.015,y+d,2.578+1.36*v*(1-v)-.19*v)
            b.quad('EG wet',arc(t,-.023),arc(u,-.023),arc(u,.023),arc(t,.023))
    flush('校训翼墙与黑石叠水')
    # Low Duranta hedge. A darker internal bush core is covered in irregular,
    # tipped leaflets and lighter upright growth along the clipped margins.
    box('EG curb',454,0,.211,12.98,25.98,.09)
    box('hedgeEast0',454,0,.293,12.9,25.9,.174)
    for side in (-1,1):
        box('hedgeEast1',454+side*5.63,0,.41,1.5,25.78,.331)
        box('hedgeEast1',454,side*12.18,.41,9.82,1.416,.305)
    for i in range(84):
        for j in range(170):
            x=447.59+i*.154+R(-.059,.059)
            y=-12.87+j*.152+R(-.062,.062)
            edge=max(abs(x-454)-4.9,abs(y)-11.52)
            if edge<0 and abs(x-454)<2 and abs(y)<4.55:continue
            z=(.774 if edge>0 else .54)+R(-.046,.077)+.032*sin(x*3+y*2.5)+.017*sin(.8*y+4.9*x)
            for t in range(2):
                phi=R(-pi,pi);u=cos(phi);v=sin(phi);d=R(.09,.177);w=R(.033,.071)
                mat='hedgeEast'+str(rng.choice((1,2,2,3,4,5) if edge>0 else (0,1,1,2,3)))
                b.quad(mat,pos(x,y,z-.146),pos(x+u*d*.56+v*w,y+v*d*.56-u*w,z-.052),
                       pos(x+u*d,y+v*d,z),pos(x+u*d*.56-v*w,y+v*d*.56+u*w,z-.052))
            if i in (0,83) or j in (0,169):
                for t in range(7):
                    phi=R(-pi,pi);u=cos(phi);v=sin(phi);zz=R(.398,.76)
                    xx=x+R(-.06,.06);yy=y+R(-.067,.067)
                    b.quad('hedgeEast'+str(rng.choice((0,1,2,2,3))),pos(xx,yy,zz-.129),
                           pos(xx+u*.07+v*.037,yy+v*.07-u*.037,zz-.036),pos(xx+u*.132,yy+v*.132,zz),
                           pos(xx+u*.07-v*.037,yy+v*.07+u*.037,zz-.036))
    flush('金叶绿篱与散植')
