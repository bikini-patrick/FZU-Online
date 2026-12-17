"""The crescent around the teaching green. Gallery bridges are open at grade."""
import math,random
from math import sin,cos,pi,hypot,atan2
EXTRA_PALETTE={'T brick stone':'AE8370','T pilaster stone':'BF9581','T brick dark':'8B6653',
'T stone cap':'E4D7C9','T grout':'896D62','T bronze':'544244','T upper glass':'638393','T deep glass':'293B49','T soffit':'C8C2BF','T ribbon':'ADA5A0','T frame':'EEECE6','T roof':'807572','T cream':'D9D2C7'}
def handles(layer,n,f,kind,g,cent):
    return (layer=='teach' or n.startswith(('教学西','阶梯教室 ')))
def passage(n):
    return n.startswith(('弧形教学连廊','连廊 ','西教学楼 4','西教学楼 5'))
def axial(t,v):
    a=-math.radians(32)
    return -17+t*cos(a)-v*sin(a),225+t*sin(a)+v*cos(a)
def build(Batch,pack,sign):
    R=random.Random(655)
    BR='T brick stone';P='T pilaster stone';EDGE='T stone cap';SL='T ribbon';GL='T deep glass';D='T bronze';WHITE='T frame'
    for layer,n,f,kind,g,cen in pack['buildings']:
        if not handles(layer,n,f,kind,g,cen):continue
        b=Batch()
        center=n.endswith('扇区 1')
        east=n.startswith('公共教学楼') and not center
        bridge=passage(n)
        hall=kind=='hall'
        if center:continue
        if hall:f=2
        if bridge:f=3 if n.startswith('西教学楼') else min(f,4)
        step=4.12 if not hall else 4.66
        top=f*step+.58
        zbase=4.3 if bridge else .03
        b.extrude(g,GL if bridge else BR,zbase,top,'T roof')
        for rings,tris in g:
            r=rings[0]
            for (x,y),(q,s) in zip(r,r[1:]+r[:1]):
                L=hypot(q-x,s-y)
                if L<1.:continue
                a=atan2(s-y,q-x);ux=cos(a);uy=sin(a)
                def pos(t,e):return x+t*ux+e*uy,y+t*uy-e*ux
                def rect(m,t,e,z,w,d,h):
                    b.block(m,*pos(t,e),z,w,d,h,a)
                def panel(m,t,e,z,w,h):
                    b.quad(m,(*pos(t-w*.5,e),z),(*pos(t+w*.5,e),z),(*pos(t+w*.5,e),z+h),(*pos(t-w*.5,e),z+h))
                inward=(190.7-(x+q)*.5)*uy-(110.3-(s+y)*.5)*ux
                front=(not hall and not bridge and L<=23 and inward>60)
                if bridge:
                    for i in range(round(L/8)+1):
                        t=L*(i+.5)/(round(L/8)+1)
                        rect('slab',t,-.48,.12,.47,.64,4.2)
                    for j in range(1,f):
                        z=.42+j*step
                        rect('slab',L/2,.11,z-.16,L+.11,.94,.32)
                        rect(SL,L/2,.35,z+.31,L,.25,.62)
                        rect(WHITE,L/2,.54,z+1.03,L,.09,.074)
                        for i in range(round(L/1.37)):
                            rect('galv',(i+.5)*L/round(L/1.37),.26,z,.08,.19,step)
                    rect(EDGE,L*.5,0,top,L,.84,.29)
                    continue
                rect('stone',L/2,.068,.08,L,.34,.52)
                rect(BR,L/2,-.11,top-.01,L,.32,.88)
                rect(EDGE,L/2,.059,top+.84,L+.11,.67,.19)
                rect('galv',L/2,.126,top+.76,L+.09,.16,.081)
                N=max(1,round((L-2)/(2.62 if front else 3.72)))
                W=(L-1.7)/N
                if L<3:continue
                for j in range(f):
                    z=.42+j*step
                    rect(EDGE,L/2,.08,z+step-.36,L+.06,.35,.145)
                    rect('T grout',L/2,.058,z+step-.47,L,.13,.066)
                    for i in range(N):
                        c=.85+W*(i+.5)
                        if front or hall:
                            if hall and j==0:continue
                            w=min(W*.58,1.43)
                            h=2.97 if not hall else 1.64;zz=z+(.52 if not hall else 1.41)
                            rect('T brick dark',c,.062,zz-.11,w+.32,.24,h+.23)
                            rect(EDGE,c,.19,zz-.08,w+.19,.12,h+.16)
                            panel(R.choice([GL,'pane5','T upper glass']),c,.258,zz,w,h)
                            rect(SL,c,.279,zz,.055,.071,h)
                            rect(SL,c,.28,zz+h*.72,w,.07,.062)
                            rect('stone',c,.25,zz-.12,w+.38,.59,.122)
                        elif j>0 or abs(i-N//2)>1:
                            shade=R.choice(['T upper glass',GL,'pane4','pane6'])
                            w=W-.62;h=2.28
                            panel(GL,c,.055,z+.55,W-.14,h+.43)
                            panel(shade,c,.068,z+.89,w,h)
                            for e in [-.47,0,.47]:rect(SL,c+e*w,.08,z+.76,.068,.115,h+.21)
                            rect('galv',c,.115,z+2.57,w,.122,.065)
                            rect(EDGE,c,.26,z+.67,W-.08,.61,.15)
                            if i%3==0:rect('T cream',c,.18,z+2.79,w,.24,.17)
                            if j>0 and i%3==1:
                                rect(SL,c,.52,z+.32,1.32,.56,.62)
                                for u in range(5):rect('slate',c,.81,z+.38+.093*u,1.14,.044,.041)
                        else:
                            panel(GL,c,.08,z+.02,W,3.48)
                            for e in [-.36,0,.36]:rect('metal',c+W*e,.145,z+.05,.082,.24,3.51)
                        if i%2==0 and not front:rect(P,c-W/2,.2,z,.42,.53,step-.13)
                if front:
                    for sgn in [-1,1]:
                        rect(P,L/2+sgn*(L/2-.39),.36,.21,.82,1.02,top+1.04)
                        for j in range(f):
                            rect(EDGE,L/2+sgn*(L/2-.39),.4,j*step+.256,.98,1.06,.151)
                    if east:
                        for t in [.96,L-.96]:
                            for e in (-3.35,.12):
                                rect('zinc',t,e,top,.23,.23,2.24)
                        for j in range(10):rect('galv',L*.5,1.13-j*.64,top+2.13,L+1.82,.145,.177)
                        for j in range(11):rect('T bronze',L*(j+.5)/11,-1.64,top+2.18,.096,6.42,.185)
                        for j in range(6):
                            rect('skylight',L*.5,-4.28+.98*j,top+2.37,L+.84,.946,.052)
                    else:
                        rect(EDGE,L*.5,.16,top-2.65,L,.54,.22)
                elif L>24 and not hall:
                    rect('slab',.85+W*(N//2+.5),1.55,3.95,11,3.91,.44)
                    for side in [-1,1]:rect(BR,.85+W*(N//2+.5)+side*4.85,2.79,.17,.67,.68,3.8)
                    for m in range(3):rect('stone',.85+W*(N//2+.5),1.46,.11+.108*m,11.5,4.86-.58*m,.122)
                    for d in [1.38,L-1.38]:
                        rect('zinc',d,.53,.31,.12,.128,top)
                        for i in range(f):rect(D,d,.52,1.13+i*step,.17,.18,.1)
                    if not east:
                        rect('T roof',L*.51,-5.6,top+.03,L*.73,2.84,.78)
                        rect('stone',L*.51,-5.6,top+.81,L*.73+.35,3.05,.11)
        b.make('teach',n+' · 公共教学区')
    # Main stepped hall between two continuous lecture-house banks.
    b=Batch();a=-math.radians(32)
    def box(m,t,v,z,w,d,h):
        b.block(m,*axial(t,v),z,w,d,h,a)
    for i in [-1,1]:
        box(BR,-1.5,i*12,.08,70.2,7.83,13.1)
        box(EDGE,-1.5,i*12,13.18,70.7,8.44,.34)
        for k in range(4):
            z=.32+k*3.21
            box(EDGE,-1.5,i*15.95,z,70.24,.26,.157)
            for j in range(18):
                t=-34+j*3.83
                box(GL,t,i*15.94,z+.58,2.57,.15,2.01)
                box('zinc',t,i*16.05,z+.61,.072,.075,1.91)
                box(EDGE,t,i*16.15,z+.47,2.86,.51,.16)
            for j in range(3):
                box('T upper glass',33.675,i*12+(j-1)*1.98,z+.51,.23,1.48,2.44)
        box('slate',5,i*7.95,4.2,57,.21,8.44)
        for j in range(12):
            box(WHITE,-27+5.3*j,i*8,.28,.32,.58,16.25)
            box('stone',-27+5.3*j,i*8,.22,.63,.85,1.04)
    for i in range(26):
        box('paving',43.76-i*.401,0,.133+i*.151,.425,16.33,.172)
        box(EDGE,43.92-i*.401,0,.295+i*.151,.097,16.34,.021)
    for i in (-1,1):
        for j in range(26):
            box(BR,43.76-j*.401,i*8.27,.11,.405,.47,1.07+j*.151)
    box('paving',-.79,0,.05,68.86,16.18,4.02)
    box(GL,-19,0,4,2.5,16,11)
    box('T upper glass',2,0,16.18,75,22,.43)
    for j in range(-6,7):
        box(WHITE,2,j*1.76,16.57,75.84,.129,.19)
    for j in range(36):
        box(WHITE,-35.4+j*2.14,0,16.58,.134,21.67,.184)
        box('galv',-35.4+j*2.14,0,15.82,.14,21.67,.44)
    box('slab',39.71,0,16.08,.57,22.19,.78)
    for j in range(8):
        box('stone',4+j*3.3,0,15.3,.23,20,.56)
    b.make('teach','公共教学楼 · 中楼透光大屋盖与双侧阶梯厅')
    b=Batch()
    box('paving',53,0,.052,29,18.2,.095)
    for w,h,z in [(10,.29,.13),(9.32,.25,.42),(8.71,.26,.67)]:
        box('stone',61.3,0,z,w,w,h)
    for i in range(16):
        c=2*pi*i/16;d=c+pi/8
        def pt(a,z,r):return (*axial(61.3+r*cos(a),r*sin(a)),z)
        b.quad('galv',pt(c,.91,.137),pt(d,.91,.137),pt(d,19.6,.074),pt(c,19.6,.074))
    b.make('teach','教学区 · 升旗台')
