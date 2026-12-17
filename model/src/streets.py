# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
from math import pi,radians,cos,sin,atan2,hypot
from random import Random
from site64 import W,a64
PARK_V = -62.7  # South side of the access lane, in the residence frame.
def streets(Batch,pack):
    b=Batch()
    rng=Random(276)
    for x,y,a in pack['streetlights']:
        b.block('jet',x,y,.12,.24,.24,.67,a)
        b.block('galv',x,y,.69,.116,.116,5.46,a)
        b.block('galv',x+.51*cos(a),y+.51*sin(a),6.06,1.17,.094,.091,a)
        b.block('jet',x+1.13*cos(a),y+1.13*sin(a),6.03,.77,.29,.122,a)
        b.block('pale64',x+1.13*cos(a),y+1.13*sin(a),6.001,.62,.24,.055,a)
    b.make('paths','照明 | 校园路灯')
    b=Batch()
    for x,y,a in pack['crossings']:
        for j in range(-4,5):
            b.block('line',x-j*.81*sin(a),y+j*.81*cos(a),.119,3.4,.396,.01,a)
    b.make('paths','斑马线 | 道路交叉口')
    # Small vehicles parked between the residence halls.
    b=Batch()
    def car(u,v,a):
        cx,cy=W(u,v);a+=a64
        def box(m,x,y,z,w,d,h):b.block(m,cx+x*cos(a)-y*sin(a),cy+x*sin(a)+y*cos(a),z,w,d,h,a)
        m=rng.choice(['steelblue','whitecar','whitecar','whitecar','ruby','jet','sill64'])
        box('jet',0,0,.26,4.37,1.73,.28)
        box(m,0,0,.48,4.54,1.87,.41)
        box(m,0,0,.84,4.22,1.8,.16)
        box('pane3',-.15,0,.97,2.93,1.74,.29)
        box('pane3',-.18,0,1.22,2.5,1.69,.21)
        box(m,-.18,0,1.4,2.35,1.64,.16)
        for s in [-1,1]:
            box('jet',-.19,.85*s,.98,.11,.08,.48)
            box('ruby',-2.26,.59*s,.64,.09,.55,.14)
            box('ivory',2.26,.59*s,.64,.09,.54,.11)
            for d in (-1,1):
                box('jet',1.38*d,.87*s,.09,.64,.19,.55)
                box('zinc',1.38*d,.988*s,.19,.43,.046,.33)
    for i in range(17):
        u=-54+i*3
        x,y=W(u,PARK_V)
        b.block('asphalt',x,y,.094,2.99,5.3,.045,a64)
        x,y=W(u+1.45,PARK_V)
        b.block('line',x,y,.15,.074,4.83,.013,a64)
        if rng.random()>.37:car(u,PARK_V,pi/2 if i%2 else -pi/2)
    # Leave the lakeside carriageway clear along the east frontage.
    for v in range(-40,45,5):
        if abs(v+10)<7:continue
        x,y=W(12.3,v)
        b.block('stone',x,y,.05,.23,.28,.86,a64)
        for z in (.41,.88):b.block('galv',x-2.5*sin(a64),y+2.5*cos(a64),z,.08,5.09,.06,a64)
    for v in (-35,-25,8,18,33):
        for s in [-.85,.85]:b.block('jet',*W(2.7,v+s),.122,.38,.124,.53,a64)
        for j in range(4):b.block('bench',*W(2.43+j*.16,v),.642,.139,2.27,.095,a64)
    b.make('new64','64号楼 · 道路、停车与滨水护栏')
    b=Batch()
    # Bikes near the entrance. Double rim, split fork, top tube, saddle and handlebars.
    def line(m,start,end,t,n=5):
        from mathutils import Vector
        a,d=map(Vector,(start,end));u=(d-a).normalized()
        e=u.orthogonal().normalized()*t;f=u.cross(e)
        k=len(b.v)
        for c in (a,d):
            for j in range(n):
                pt=c+cos(2*pi*j/n)*e+sin(2*pi*j/n)*f
                b.v.append((*W(pt.x,pt.y),pt.z))
        for j in range(n):
            q=k+j;r=k+(j+1)%n;b.face(m,(q,r,r+n,q+n))
    for t in range(19):
        if t in (4,12,17):continue
        u=rng.uniform(2.46,2.83);v=13.1+t*.89
        m=rng.choice(['water','cinnabar','stripe','jet','stone','hoard'])
        for cc in (-.54,.54):
            for j in range(15):
                a=2*pi*j/15;d=2*pi*(j+1)/15
                p=(u+cc+.325*cos(a),v,.46+.325*sin(a))
                line('jet',p,(u+cc+.325*cos(d),v,.46+.325*sin(d)),.028)
                if j%3==0:line('galv',p,(u+cc,v,.46),.009,3)
        for a,h,x,H in [(-.54,.46,0,.45),(-.54,.46,-.15,.99),(-.13,1.05,.0,.45),(0,.45,.46,.94),(.38,1.13,.54,.46),(-.13,.92,.43,.89)]:
            line(m,(u+a,v,h),(u+x,v,H),.032)
        line('jet',(u+.38,v-.25,1.13),(u+.38,v+.25,1.13),.026)
        b.block('jet',*W(u-.15,v),1.035,.22,.135,.077,a64)
    # Low planting along the actual bank, broken into uneven clumps and reed blades.
    for group,name,m,l,h,geo in pack['layers']:
        if name!='望舒湖南池':continue
        for rings,tri in geo:
            ring=rings[0]
            for j,(x,y) in enumerate(ring):
                X,Y=ring[(j+1)%len(ring)]
                length=hypot(x-X,y-Y)
                if length<.01:continue
                nx=(Y-y)/length;ny=(x-X)/length
                for k in range(int(length*4)):
                    s=rng.random();aa=x+(X-x)*s;bb=y+(Y-y)*s
                    if aa>-458 or not -722<bb<-641 or rng.random()<.25:continue
                    d=rng.uniform(.32,1.35);aa+=d*nx;bb+=d*ny
                    z=rng.uniform(.25,.81)
                    for k in range(18):
                        u=aa+rng.uniform(-.35,.35);v=bb+rng.uniform(-.35,.35)
                        t=rng.uniform(0,6.283);q=rng.uniform(.12,.43)
                        w=.036
                        b.quad(rng.choice(['leaf0','reed64','leafgold','leaf3','leaf4']),(u-w,v,.077),(u+w,v+.026,.077),(u+q*cos(t),v+q*sin(t),z*rng.uniform(.63,1.2)))
    b.make('new64','64号楼 · 临湖植物与自行车')
    b=Batch()
    # Stone seat walls and timber strips on the library forecourt.
    for i in range(16):
        a=pi*i/8+.292
        if i%4==0:continue
        x=190.72+76.8*cos(a);y=110.3+76.8*sin(a)
        for s in (-2.1,2.1):b.block('stone',x-s*sin(a),y+s*cos(a),.11,.76,.39,.41,a)
        for j in (-2,-1,0,1,2):
            b.block('bench',x+j*.12*cos(a),y+j*.12*sin(a),.515,.1,5.33,.093,a)
        b.block('hedge',x+.97*cos(a),y+.97*sin(a),.12,1.09,6.26,.76,a)
    b.make('axis','图书馆 · 休息座椅与绿篱')
