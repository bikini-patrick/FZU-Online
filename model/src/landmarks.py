# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
"""Qishan walking model. Facades estimated from school photographs and reference frames.
Coordinates in metres. The plan controls the two Jinjiang footprints, school records the height.
"""
import gzip,json
from pathlib import Path
from math import atan2,cos,sin,pi
from functools import lru_cache
import bpy

@lru_cache(maxsize=1)
def lettering():
    return json.loads(gzip.decompress((Path(__file__).resolve().parents[1]/'data'/'letters.json.gz').read_bytes()))

def label(v,face,key,text,center,normal,z,sz,pitch,depth):
    """Relief inscription with separate front, return and back faces, including counters."""
    for i,c in enumerate(text):
        mid=center+normal*1j*(i-(len(text)-1)*.5)*pitch
        for rings,tris in lettering()[c]:
            pts=[(mid+normal*1j*x*sz,z+y*sz) for r in rings for x,y in r]
            n=len(pts);a=len(v)
            for d in [0,depth]:
                for q,h in pts:
                    w=q+normal*d
                    v.append((w.real,w.imag,h))
            for x,y,t in tris:
                face(key,(a+t,a+y,a+x))
                face(key,(a+n+x,a+n+y,a+n+t))
            for r in rings:
                for i in range(len(r)):
                    x=a+i;y=a+(i+1)%len(r)
                    face(key,(x,y,y+n,x+n))
                a+=len(r)

def illuminated(name,rgb,power,metal):
    if (m:=bpy.data.materials.get(name)):return m
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1.)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=m.diffuse_color
    p.inputs['Roughness'].default_value=.29
    p.inputs['Metallic'].default_value=metal
    p.inputs['Emission Color'].default_value=m.diffuse_color
    p.inputs['Emission Strength'].default_value=power
    return m

def build(Batch,pack,collections,mats):
    mats['raised_brass']=illuminated('raised_brass',(1.,.705,.284),.52,.5)
    mats['bronze_led']=illuminated('bronze_led',(1.,.765,.53),3.,.1)
    # Both building outlines are almost parallel to the ceremonial road.
    podium,tower=[next(r for r in pack['buildings'] if r[3]==k) for k in ['podium','tower']]
    p,q=podium[4][0][0][0][:2]
    base=complex(*podium[5])
    u=complex(*q)-complex(*p);u/=abs(u)
    ang=atan2(u.imag,u.real)
    cx=complex(*tower[5])
    b=Batch()
    def block(m,x,y,z,w,d,h):
        a=base+u*complex(x,y)
        b.block(m,a.real,a.imag,z,w,d,h,ang)
    def sides(x,y,w,d):
        for j,(p,L) in enumerate(((complex(x,y-d/2),w),(complex(x+w/2,y),d),
                                 (complex(x,y+d/2),w),(complex(x-w/2,y),d))):
            v=1j**j
            def panel(m,t,s,z,width,depth,height,p=p,v=v,j=j):
                pt=base+u*(p+v*complex(t,-s))
                b.block(m,pt.real,pt.imag,z,width,depth,height,ang+j*pi/2)
            yield j,L,panel
    def make(name):
        nonlocal b
        o=b.make('jinjiang','晋江楼 · '+name)
        b=Batch()
        return o

    # Undercroft. Glazing is set behind the edge of the pale two-storey box.
    for x,y,w,d in [(0,-31.8,108,19.6),(0,32.2,110,20.4),(-44,0,20,44),(44,0,20,44)]:
        block('slate',x,y,-.1,w,d,5.45)
    for side,L,f in sides(0,0,109,83.2):
        n=round(L/1.58)
        for j in range(n):
            t=-L/2+L*(j+.5)/n
            f(('pane3','pane5','glass','pane6')[j%4],t,.035,.15,L/n-.04,.094,4.96)
            f('zinc',t-L/(2*n),.122,.14,.063,.16,5.04)
        f('jet',0,.134,3.42,L,.123,.145)
    for side,L,f in sides(0,0,116,91):
        n=round(L/8.35)
        for j in range(n+1):
            t=L*(j/n-.5)
            if side==0 and abs(t+7)<7:continue
            f('slab',t,0,.07,.79,.85,5.25)
            f('cinnabar' if side==0 and abs(t+7)<19 else 'jet',t,.435,.1,.65,.062,5.19)
        f('jet',0,.33,5.13,L+.9,1.05,.21)
        for j in range(n*2):
            f('bronze_led',L*((j+.5)/(n*2)-.5),.7,5.094,1.11,.072,.045)
    block('slate',-7,-44,3.77,15.6,6.13,.27)
    block('galv',-7,-47.06,3.78,15.8,.16,.27)
    for i in [-1,1]:
        block('cinnabar',-7+i*7.38,-46.5,.14,.48,.45,3.66)
        block('zinc',-7+i*6.95,-45.32,.25,.17,2.45,3.58)
    for j in range(4):
        block('paving',-7,-44.24,.065+j*.073,15.5-j*.54,8.54-j*.87,.078)
    for j in range(7):
        x=-7+(j-3)*1.71
        block('glass',x,-41.96,.36,1.71,.17,3.4)
        block('steelblue',x-.84,-42.09,.35,.094,.10,3.4)
        block('zinc',x+.63,-42.15,1.03,.06,.1,1.35)
    block('jet',-7,-42.07,3.18,12.05,.18,.57)
    label(b.v,b.face,'raised_brass','福州大学校史馆',base+u*complex(-7,-42.16),-1j*u,3.45,.46,.83,.041)
    for side in (-1,1):
        block('ruby',side*38,-43.1,.1,10,3.8,4.99)
        block('cinnabar',side*38,-45,3.75,10.02,.64,1.36)
        block('jet',side*38,-45.04,1.13,6.48,.19,2.56)
    make('架空门厅与校史馆')

    # Courtyard roof garden and elbow blocks.
    for x,y,w,d in [(0,-35.14,120.96,26.22),(0,35.14,120.96,26.22),(-47.37,0,26.22,44.06),(47.37,0,26.22,44.06)]:
        block('ceramic',x,y,5.31,w,d,10.11)
        block('roof',x,y,15.42,w,d,.16)
        block('plant',x,y,15.58,w-4,d-4,.085)
    for inner in (False,True):
        for side,L,f in sides(0,0,68.52 if inner else 120.96,44.06 if inner else 96.5):
            m=-1 if inner else 1
            f('sill64',0,m*.095,5.305,L+.12,.26,.227)
            f('ceramic',0,m*.016,15.46,L+.14,.52,.67)
            f('galv',0,m*.011,16.13,L+.27,.56,.076)
            if inner:
                f('pane2',0,-.08,5.74,L-.8,.16,9.31)
                f('ceramic',0,-.22,10.2,L,.34,.38)
                n=round(L/2)
                for j in range(1,n):f('steelblue',L*(j/n-.5),-.2,5.68,.14,.33,9.45)
                continue
            # A recessed glass return interrupts the eastern end of the entrance facade.
            n=round((L-2)/4.34)
            pitch=(L-2)/n
            for j in range(n):
                t=(j+.5-n*.5)*pitch
                if side==0 and t<-45:continue
                if side==0 and t>45:
                    f('glass',t,.055,5.5,pitch-.05,.165,9.83)
                    f('steelblue',t,.17,5.5,.088,.18,9.85)
                    continue
                for level in range(2):
                    z=6.76+level*4.32
                    f('slate',t,.045,z,2.19,.14,2.83)
                    for k in (-1,1):
                        f(('pane6','pane3','pane5')[(j+level)%3],t+k*.506,.123,z+.08,.94,.069,2.67)
                        f('chalk',t+k*1.09,.15,z-.08,.112,.31,2.98)
                    f('sill64',t,.16,z-.07,2.3,.32,.09)
                    f('ceramic',t,.18,z+2.81,2.31,.413,.126)
                f('slab',t-pitch*.5,.018,5.58,.023,.047,9.87)
            for z in (5.59,10.31,15.15):f('slab',0,.025,z,L,.07,.048)
    mats['satin_copper']=illuminated('satin_copper',(.24,.104,.031),.02,.56)
    label(b.v,b.face,'satin_copper','晋江楼',base+u*complex(-52.97,-48.27),-1j*u,12.72,2.4,3.32,.151)
    for j in range(26):
        block('zinc',-17+1.4*j,-27.1,15.64,.228,5.76,.31)
    for j in (-1,1):
        block('slab',j*40,-36,15.6,8,4.1,1.53)
        for t in range(-4,5):
            block('galv',j*40+t*.79,-36,17.14,.47,4.25,.08)
    make('校史馆与屋顶花园')

    # Sky lobbies interrupt the facades on alternate corners. A structural core
    # continues through each recess. Height is measured from the exterior grade.
    base=cx
    W,D=46.84,39.16
    block('jet',0,0,.01,W-8,D-9,86.78)
    for j in (-1,1):
        for i in (-1,1):
            block('ceramic',j*19.26,i*16.13,.18,1.02,.89,86.57)
    for section,(z0,z1) in enumerate(((.12,22.15),(36.05,40.76),(63.76,68.45))):
        for side,L,f in sides(0,0,W-7.8,D-8.8):
            n=round(L/1.76)
            for i in range(n):
                t=L*((i+.5)/n-.5)
                f('pane3' if i%3 else 'pane5',t,.06,z0,L/n-.03,.12,z1-z0)
                f('jet',t-L/(2*n),.17,z0,.08,.22,z1-z0)
            for z in (z0+.35,z1-.18):f('galv',0,.17,z,L,.21,.093)
            if section:
                f('zinc',0,.91,z0+1.24,L+.67,.103,.092)
                for i in range(n+1):
                    f('zinc',L*(i/n-.5),.91,z0,.047,.055,1.24)
        block('slate',0,0,z1-.32,W-.09,D-.09,.32)
        if section:block('slab',0,0,z0-.32,W-.12,D-.08,.32)
    make('通高门厅与空中庭院')

    # Deep window openings cut into separate cladding panels. Glass sits behind
    # the front of each jamb and behind the drip edge.
    for section,(z0,z1,count) in enumerate(((22.15,36.05,3),(40.76,63.76,5),(68.45,86.8,4))):
        dh=(z1-z0)/count
        block('slab',0,0,z0,W-1.24,D-1.24,z1-z0)
        for side,L,f in sides(0,0,W,D):
            n=8 if side%2==0 else 7
            pitch=(L-1.6)/n
            # The blank end panels alternate, as in the upper art gallery.
            blankleft=2 if (side+section)%2==0 else 0
            blankright=1 if (side+section)%2 else 0
            for row in range(count):
                z=z0+dh*row
                h=2.51
                f('ceramic',0,-.355,z,L,.71,1.04)
                f('ceramic',0,-.355,z+h+1.04,L,.71,dh-h-1.04)
                f('slab',0,.013,z+.009,L,.036,.026)
                for j in range(n):
                    x=pitch*(j+.5-n*.5)
                    if j<blankleft or j>=n-blankright:
                        f('ceramic',x,-.353,z+1.04,pitch,.706,h)
                        continue
                    opening=2.65
                    for i in (-1,1):
                        f('ceramic',x+i*(pitch+opening)*.25,-.355,z+1.04,(pitch-opening)/2,.71,h)
                        f(('pane3','pane5','pane6','glass')[(j+row+section)%4],x+i*.665,-.29,z+1.05,1.32,.114,h-.015)
                        f('slate',x+i*1.25,-.15,z+1.04,.094,.21,h)
                    f('ceramic',x,-.15,z+1.04,.183,.38,h)
                    f('zinc',x,-.11,z+1.04,2.67,.415,.066)
                    f('zinc',x,-.136,z+1.04+h-.084,2.67,.3,.083)
                    f('slate',x,-.21,z+1.04+h*.74,2.61,.061,.049)
                for j in (-1,1):
                    f('ceramic',j*(L/2-.4),-.354,z+1.04,.8,.708,h)
        if section==2:
            block('jet',0,0,z1,W-.23,D-.23,.23)
        o=make(('档案馆','教学研究层','美术馆下部')[section])
        o['总楼层']=21;o['高度依据']='校方建筑简介';o['建筑高度_m']=98.3
    # Sloping gallery roof and clerestory. All strips are cut from the same pitch.
    def wedge(m,x1,x2,y1,y2,z0,z1):
        k=len(b.v)
        for z in (z0,z1):
            for x,y in ((x1,y1),(x2,y1),(x2,y2),(x1,y2)):
                a=base+u*complex(x,y)
                b.v.append((a.real,a.imag,z(x) if callable(z) else z))
        for f in ((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
            b.face(m,tuple(k+t for t in f))
    slope=lambda x:91.9+.178*x
    wedge('ceramic',-W*.5,-.3,-D/2,D/2,86.8,slope)
    wedge('glass',-.3,W*.5,-D/2+.38,D/2-.38,86.8,slope)
    wedge('jet',-W*.5-.5,W*.5+.5,-D/2-.7,D/2+.7,slope,lambda x:slope(x)+.31)
    wedge('slab',-W*.5-.58,W*.5+.58,-D/2-.78,D/2+.78,lambda x:slope(x)+.31,lambda x:slope(x)+.77)
    for i in (-1,1):
        for j in range(16):
            x=-.19+1.54*j
            block('zinc',x,i*(D/2-.27),86.8,.107,.27,slope(x)-86.8)
    for j in range(-11,12):
        block('jet',W*.5,j*1.72,86.8,.18,.13,slope(W*.5)-86.8)
    block('cinnabar',5.7,3,87.1,13.15,23.7,11.2)
    block('ruby',5.7,-8.89,94.18,11.48,.125,3.47)
    for i in range(18):
        block('jet',.4+i*.62,-8.99,94.28,.096,.15,3.19)
    make('美术馆 · 折线天窗')

