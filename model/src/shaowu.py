"""Shaowu Hall. Based on the 2024 published architectural elevations and campus plan."""
from math import cos,sin,atan2,pi,hypot
import random
EXTRA_PALETTE={'SW porcelain stone':'E3E2E0','SW porcelain shadow':'BCBEC3','SW graphite':'252D39','SW cream stone':'E9E6DE','SW steel':'79808A','SW glass':'526171','SW glassshade':'2B333D','SW gold':'BB824D','SW vent':'414449'}
def local(x,y):
    x-=308;y+=303
    return 190.72+.95844*x-.2853*y,110.30+.2853*x+.95844*y
def footprints():
    yield [local(x,y) for x,y in [(-37,-20),(-30,-20),(-30,-25),(38,-25),(38,25),(-1,25),(-1,9),(-37,9)]]
def build(Batch,sign):
    R=random.Random(7913)
    a=atan2(.2853,.95844)
    W='SW porcelain stone';S='SW porcelain shadow';D='SW graphite';M='SW steel';G='SW glass';B='SW glassshade'
    b=Batch()
    def rect(m,x,y,z,w,d,h):
        b.block(m,*local(x,y),z,w,d,h,a)
    def glass(x,y,z,w,d,h):
        rect(G,x,y,z,w,d,h)
    def finish(n):
        nonlocal b
        o=b.make('colleges','邵武楼 · '+n);b=Batch()
        return o
    # East facing arcade and deep setbacks at the base.
    rect('paving',2,0,-.1,89,57,.31)
    for i in range(-11,12):
        rect(S,42,i*2.4,.21,7.15,.033,.014)
    for i in range(4):
        rect('stone',39-i*.37,0,.208+.126*i,4.2-.55*i,21-i*.64,.136)
    for x,y,w,d in [(-17,-7,35,29),(16,0,31,46)]:
        glass(x,y,.20,w,d,8)
        for i in range(int(w/1.65)):
            for side in (-1,1):rect(M,x-w/2+i*1.65,y+side*d/2,.22,.10,.18,7.94)
    for j in range(11):
        for y in [-24.4,-18.45]:
            rect(W,36.8-6.52*j,y,.14,.92,.86,8.55)
    for i in range(-4,5):
        if abs(i)>1:rect(W,37,i*5.94,.13,.98,.85,8.4)
        rect(M,31.55,i*2.2,.68,.18,.132,7.58)
    for j in (-1,1):
        rect('SW gold',36,j*18.1,3.96,5.9,12.8,.18)
        rect(W,36,j*18.1,4.14,6.08,12.88,.34)
    for j in range(11):rect('SW gold',36.2,j*1.66-8.3,5.03,7.8,.09,.39)
    rect(D,36.22,0,5.44,8.12,17,.52)
    rect(W,36.15,0,5.96,8.34,17.22,.27)
    for j in range(-5,6):
        rect(W,2+6.48*j,-22.12,4.04,5.98,6,.32)
        rect('SW gold',2+6.48*j,-22.12,3.9,5.93,6,.14)
    # Entrance name, marble screen
    rect('SW cream stone',38.37,13.46,.21,.73,3.65,7.92)
    for i,ch in enumerate('邵武楼'):
        sign(b,'SW gold',ch,local(38.78,13.46),(cos(a),sin(a)),5.33-i*1.39,1.15,1.2,.11,'kai')
    finish('首层架空与入口')
    def elevation(x1,y1,x2,y2,z1,z2,blank=False,special=False):
        l=hypot(x2-x1,y2-y1);u=(x2-x1)/l;v=(y2-y1)/l
        def panel(m,s,t,h,d,w,r):
            b.block(m,*local(x1+s*u+t*v,y1+s*v-t*u),h,d,w,r,a+atan2(v,u))
        N=max(1,round(l/2.18));pitch=l/N
        panel(W,l/2,-.121,z1,l,.25,z2-z1)
        if blank:
            for i in range(1,2*N):panel(S,i*pitch*.5,.007,z1,.023,.014,z2-z1)
            for i in range(3,17):
                z=8.4+(i-3)*3.9
                if z1+.2<z<z2:panel(M,l/2,.009,z,l,.014,.026)
            return
        for j in range(N):
            x=(j+.5)*pitch
            for i in range(3,16):
                z=8.4+(i-3)*3.9
                if z<z1-.5 or z+3.2>z2:continue
                h=1.88 if i>3 else 2.24
                w=pitch*.72
                panel(R.choice((G,G,B,'pane5','pane6')),x,.027,z+.73,w,.077,h)
                panel(M,x,.092,z+.738,.048,.102,h)
                panel(S,x,.111,z+.64,w+.12,.33,.092)
                panel(M,x,.068,z+h+.717,w,.16,.057)
            panel(W,x-pitch*.44,.182,z1,pitch*.18,.58,z2-z1)
            panel(S,x-pitch*.326,.16,z1,.065,.44,z2-z1)
            if z2>48:
                panel('SW vent',x,.039,z2-1.22,pitch*.71,.075,1.21)
                for vj in range(-2,3):panel(S,x+.252*vj,.14,z2-1.22,.049,.115,1.22)
        panel(W,l*.5,.078,z2-.24,l,.43,.29)
    # Lower laboratory shoulders, rising to a U-shaped upper storey.
    for x1,x2,y1,y2,z,h in [(-37,-24,-19.9,8.8,8,25.1),(-30,-24,-25,-19.9,8,25.1),(-24,-7,-25,8.8,8,44.8),
                              (-7,38,-25,25,8,36.4),(-7,37.45,-24.55,24.55,36.4,38.96),
                              (-7,37.96,-25,-8,38.96,59.46),(-7,37.96,8,25,38.96,59.46),(-7,14,-8,8,38.96,59.46)]:
        rect(B if z==36.4 else S,(x1+x2)/2,(y1+y2)/2,z,x2-x1,y2-y1,h-z)
        rect('bitumen',(x1+x2)/2,(y1+y2)/2,h,x2-x1,y2-y1,.054)
    for y in [-25,25]:
        if y<0:
            elevation(-30,y,-17,y,8.1,25.2);elevation(-17,y,-7,y,8.1,44.8)
            elevation(-7,y,38,y,8.1,36.55);elevation(-7,y,38,y,38.9,59.6)
        else:
            elevation(38,y,-7,y,8.1,36.55);elevation(38,y,-7,y,38.9,59.6)
    elevation(-7,25,-7,9,8.1,59.66,True)
    elevation(-7,9,-24,9,8.1,44.82)
    elevation(-24,8.8,-37,8.8,8.1,25.1)
    elevation(-37,8.8,-37,-19.9,8,25.2)
    elevation(-37,-19.9,-30,-19.9,8,25.2)
    elevation(-30,-19.9,-30,-25,8,25.2,True)
    elevation(-24,8.8,-24,-25,25.2,44.85,True)
    elevation(-7,9,-7,-25,44.85,59.7)
    elevation(38,-25,38,25,8,36.55)
    for j in [-1,1]:
        y1,y2=(-25,-15.1) if j<0 else (15.1,25)
        elevation(38,y1,38,y2,38.9,59.56,True)
        y1,y2=(-15.1,-8) if j<0 else (8,15.1)
        elevation(38,y1,38,y2,38.9,59.56)
    elevation(14,-8,14,8,39,59.6)
    elevation(14,8,38,8,39,59.6)
    elevation(38,-8,14,-8,39,59.6)
    rect(G,36.9,0,39.2,2.12,16.1,6.7)
    for m in range(11):rect('zinc',38.03,-8+m*1.60,39.2,.19,.09,6.77)
    rect(W,37.52,0,45.95,1.56,16,.54)
    for m in range(20):
        rect(W,38.97,-13+m*2,7.91,.42,1.65,10.06)
    rect(S,38.51,5.85,7.95,.72,39.7,9.92)
    for j in [-25.63,25.63]:
        for i in (-.5,14.3,29.1):rect('SW steel',i,j,8,1.42,.14,51.44)
    rect(G,7,-25.46,7.9,2.12,.59,31.15)
    rect(D,7,-25.8,38.35,2.15,.29,.39)
    finish('十五层陶瓷幕墙及空中连桥')
    # Parapets and a raised, open mechanical screen with crossbars.
    for x0,x1,y0,y1,h,z in [(-7,38,-25,25,59.44,65.4),(-24,-7,-25,8.85,44.85,48.7),(-36,-24,-19.8,8.9,25.2,29.2)]:
        for x in [x0,x1]:
            rect(W,x,(y0+y1)/2,z-.56,.44,y1-y0+.44,.56)
            if x==x1 and z>60:
                for j in [-1,1]:
                    rect(S,x,j*16.5,h,.29,16.9,z-h)
            else:rect(M,x,(y0+y1)/2,h,.41,y1-y0,1.08)
            for j in range(13):rect(W,x,y0+(y1-y0)*j/12,h,.33,.23,z-h)
        for y in (y0,y1):
            rect(W,(x0+x1)/2,y,z-.56,x1-x0,.4,.56)
            rect(S,(x0+x1)/2,y,h,x1-x0,.27,1.12)
            for i in range(1,21):rect(W,x0+(x1-x0)*i/21,y,h,.17,.29,z-h)
        for j in range(1,6):rect(W,x0+(x1-x0)*j/6,(y0+y1)/2,z-.62,.29,y1-y0,.5)
        for j in range(1,5):rect(W,(x0+x1)/2,y0+(y1-y0)*j/5,z-.37,x1-x0,.32,.36)
    for y in [-17,16]:
        for i in range(5):
            rect('galv',i*6,y,59.52,4.8,6,1.51)
            for j in range(-3,4):rect('slate',i*6+.59*j,y,61.04,.35,4,.037)
    obj=finish('屋顶通透格架')
    obj['高度依据']='2024年设计公示。主体15层，控制高度60米，顶架标高65.4米。'
