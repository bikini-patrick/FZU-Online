"""Qishan postgraduate residence 64, east elevation facing the lake.
Reference elevations 5.20, 8.80, ... 48.40. Approximate exterior, no interiors."""
from math import sin,cos,pi,radians,atan2,hypot
from random import Random
from site64 import W,a64,E

EXTRA_PALETTE=dict(porcelain='F8FAFC',panel64='DDE0E5',frame64='323F51',pane64='3B566C',bronze64='D5A43C',
    sill64='B3BDCA',grey64='919BA6',cool64='688299',rib64='42495A',shadow64='222F3D',pale64='F4F2EA',
    teak64='A16B49',patio64='C7C3B7',reed64='849653',cap64='E3E5E7')
def new64(Batch):
    rng=Random(64)
    b=Batch()
    def finish(title):
        nonlocal b
        b.v=[(*W(x,y),z) for x,y,z in b.v]
        obj=b.make('new64','64号楼 · '+title,(*E,0))
        obj['工程']='福州大学旗山校区研究生公寓 64 号楼'
        obj['地上层数']=13;obj['屋面标高']=48.4;obj['启用']='2025-09-01'
        obj['参考']='闽侯县公示方案 第55–70页及福大竣工照片，外立面近似复原'
        b=Batch()
    def box(m,x,y,z,w,d,h):
        if min(w,d,h)>.00001:b.block(m,x,y,z,w,d,h)
    def YZ(m,x0,x1,pts):
        k=len(b.v);n=len(pts)
        b.v.extend((x,y,z) for x in (x0,x1) for y,z in pts)
        b.face(m,tuple(range(k+n-1,k-1,-1)));b.face(m,tuple(range(k+n,k+n*2)))
        for j in range(n):
            a=k+j;d=k+(j+1)%n;b.face(m,(a,d,d+n,a+n))
    def diagonal(m,x1,x2,y,z,Y,Z,t):
        d=hypot(Y-y,Z-z);v=-t*(Z-z)/d/2;w=t*(Y-y)/d/2
        YZ(m,x1,x2,[(y-v,z-w),(Y-v,Z-w),(Y+v,Z+w),(y+v,z+w)])
    def levels(i):return .47+(0 if not i else 5.2+(i-1)*3.6)
    def rail(x,y,z,w,dy=1):
        box('frame64',x,y,z+1.09,w,.066,.065)
        box('frame64',x,y,z+.15,w,.05,.04)
        steps=max(2,round(w/.87))
        for j in range(steps+1):box('rib64',x-w/2+j*w/steps,y,z,.035,.054,1.13)
        for i in range(1,4):box('sill64',x,y,z+.15+i*.227,w,.029,.032)
    def panels(x,y,z,w,d,h,front=True):
        box('pane64',x,y,z,w,d,h)
        div=max(1,round(w/1.45))
        for j in range(div+1):box('frame64',x-w/2+j*w/div,y,z,.076,d+.068,h)
        for off in [0,h*.72,h]:box('frame64',x,y,z+off,w+.09,d+.075,.105)
    # 3.525 m bays with inset doors, paired utility windows, openings and external rails
    def balcony(x,y,z,w,sg,h,accent):
        inner=y-1.3*sg
        box(rng.choice(['pane64','shadow64','frame64','shadow64']),x,inner,z+.1,w-.09,.13,h-.16)
        box('panel64',x-w*.28,inner+.12*sg,z+.08,w*.38,.14,h-.19)
        box('frame64',x-w*.28,inner+.22*sg,z+h*.54,w*.26,.083,.96)
        box(rng.choice(['cool64','pane64','sill64']),x-w*.28,inner+.27*sg,z+h*.54+.065,w*.22,.046,.82)
        box(rng.choice(['cool64','pane64','rib64','frame64']),x+w*.12,inner+.12*sg,z+.22,w*.31,.124,h*.71)
        for zz in (z+h*.7,z+h*.82):box('grey64',x+w*.17,inner+.17*sg,zz,w*.55,.10,.045)
        box('porcelain',x-w/2,y-.68*sg,z,.13,1.39,h)
        box('bronze64' if accent else 'cap64',x-w/2,y+sg*.032,z,.11,.09,h)
        box('pale64',x,y-sg*.62,z-.085,w+.04,1.57,.19)
        box('cap64',x,y+sg*.08,z-.25,w+.035,.22,.22)
        rail(x,y-.07*sg,z+.1,w)
    for sign,L,number,label in [(-1,56.4,16,'南翼'),(1,42.3,12,'北翼')]:
        ym=sign*33.4
        for i in range(13):
            z=levels(i);h=levels(i+1)-z
            edge=0 if i<9 else -7.05
            ln=L+edge
            box('panel64',(edge-L)/2,ym,z,ln,15.57,h)
            # White ceramic return walls, alternating thin black joints.
            for end,x in [(1,edge),(-1,-L)]:
                box('panel64',x-end*.118,ym,z,.24,18.30,h)
                for dy in [-5.06,5.06]:
                    box('porcelain',x+.016*end,ym+dy,z+.018,.055,8.145,h-.024)
                    for j in [-3,-1,1,3]:
                        box('sill64',x+.052*end,ym+dy+j*.97,z+.02,.016,.038,h-.025)
                box('shadow64',x+.035*end,ym,z+.25,.075,1.94,h-.52)
                for k in (-.47,0,.47):box('frame64',x+.09*end,ym+k,z+.28,.09,.043,h-.58)
                for k in [.31,h-.8]:box('grey64',x+.09*end,ym,z+k,.08,1.95,.06)
            for side in (-1,1):
                y=ym+side*9.15
                for j in range(number-(0 if i<9 else 2)):
                    x=-L+(j+.5)*3.525
                    if i==0:
                        panels(x,y-.45*side,z+.08,3.49,.11,4.41)
                        box('pale64',x-1.63,y-side*.41,z,.38,1.03,h)
                    elif side==-sign and abs(x+33.3)<2.8:
                        box('panel64',x,y-.52*side,z,3.53,1.19,h)
                        panels(x,y+.12*side,z+1,2.16,.11,1.91)
                    else:balcony(x,y,z,3.525,side,h,j%4==2)
        for i,x,w in [(9,-3.525,7.05),(13,(-L-7.05)/2,L-7.05)]:
            z=levels(i);box('cap64',x,ym,z-.15,w,18.36,.23)
            for d in [-1,1]:box('porcelain',x,ym+9.05*d,z,w,.17,.67)
            box('porcelain',x+w/2-.08,ym,z,.18,18.2,.68)
            for k in range(int(w/2)):
                box('grey64',x-w/2+1.9*k+.35,ym,z+.081,.012,17.9,.018)
            if i==13:
                box('porcelain',-14.62,ym,z,6.7,6.44,3.88)
                box('sill64',-14.62,ym,z+3.85,7.03,6.81,.24)
                for k in range(10):box('frame64',-11.2,ym,z+.7+k*.22,.15,4.32,.09)
                # Rooftop pipework, paired service risers and roof vents
                for k in range(3):
                    box('sill64',-24-k*2,ym+4.4*sign,z,1.1,1.8,.76)
                    for j in range(4):box('rib64',-24-k*2,ym+4.4*sign-.61+.36*j,z+.76,.95,.19,.04)
                box('porcelain',-L+.08,ym,z,.18,18.22,.68)
        box('pale64',-L/2,ym,.08,L+.18,18.6,.41)
        finish(label+' | 退台、阳台与屋顶')
    # Central north-facing slope recedes by one bay on the upper storeys.
    for i in range(13):
        z=levels(i);h=levels(i+1)-z
        n=8-max(0,i-8);w=n*3.525
        box('panel64',-33.15,-18.4+w/2,z,15.62,w,h)
        box('cap64',-33.15,-18.4+w,z,18.3,.15,h)
        for s in (-1,1):
            for j in range(n):
                y=-18.4+(j+.5)*3.525
                k=len(b.v)
                if not i:panels(y,33.15*s+8.83,z,3.5,.22,h-.34)
                elif s<0 and j<2:
                    box('sill64',y,33.15*s+8.42,z,3.55,1.52,h)
                    panels(y,33.15*s+9.21,z+.79,2.85,.16,2.32)
                else:balcony(y,33.15*s+9.15,z,3.525,1,h,j%2==0)
                b.v[k:]=[(-33.15+(Y-33.15*s)*s,X,Z) for X,Y,Z in b.v[k:]]
                if s>0:
                    for index in range(len(b.f)-1,-1,-1):
                        if min(b.f[index])<k:break
                        b.f[index]=tuple(reversed(b.f[index]))
        for y0,y1 in [(-24.32,-18.34),(-18.4+w,24.35)]:
            length=y1-y0;mid=(y1+y0)/2
            box('cap64',-33.15,mid,z-.19,3.44,length,.29)
            for u in (-34.81,-31.49):
                box('porcelain',u,mid,z,.135,length,.53)
                box('frame64',u,mid,z+1.14,.05,length,.052)
                for j in range(1,int(length)):
                    box('frame64',u,y0+j,z+.5,.042,.045,.67)
            for j in range(1,int(length/7)+1):
                box('pale64',-31.59,y0+j*length/(int(length/7)+1),z,.33,.43,h)
    box('porcelain',-33.15,0,levels(13)-.23,3.41,48.52,.38)
    # White upper frame, glazed roof gallery, four-sided void and sloping beam.
    diagonal('porcelain',-42.47,-23.8,9.98,33.05,-8.65,53.5,.67)
    for u in (-42.32,-24.02):
        YZ('cool64',u-.12,u+.12,[(-27.8,48.88),(-4.66,48.88),(-8.67,53.45),(-27.8,53.45)])
        for j in range(13):
            box('frame64',u,-27.7+1.52*j,48.85,.31,.093,4.56)
        for z in (49,51.81,53.03):box('frame64',u,-18.14,z,.32,19.26,.10)
    for x,y,w,d in [(-33.15,-11.83,18.8,6.53),(-33.15,-26.64,18.8,3.67),(-40.16,-19.94,4.78,9.8),(-26.09,-19.94,4.7,9.8)]:
        box('porcelain',x,y,53.14,w,d,.68)
    for y in [-18.28,-12.85]:
        for u in (-24,-42.32):box('porcelain',u,y,48.86,.46,.52,4.31)
    finish('中翼 | 连廊、斜切天际线与采光庭')
    # The lower bridge links two lobbies over an open court.
    for lo,hi in [(-24.4,-17.2),(-4.2,24.36)]:
        box('panel64',-5.66,(hi+lo)/2,.18,10.9,hi-lo,8.95)
        for j in range(2):
            z=[.49,5.7][j];h=[4.84,3.37][j]
            for y in range(round(lo+1),round(hi),3):
                box('frame64',.056,y,z,.14,2.94,h-.19)
                for k in [-1.1,-.3,.52]:box('cool64',.173,y+k,z+.15,.735,.081,h-.62)
            box('porcelain',.128,(hi+lo)/2,z+h-.29,.41,hi-lo,.41)
        for k in range(0,int(hi-lo),5):box('pale64',.26,lo+k,.23,.69,.54,5.47)
    box('pale64',-5.5,.0,9.09,11.45,48.55,.44)
    for j in range(24):
        box('cap64',-2.54,7.87-j*.406,5.45+j*.16,6.06,.415,.27)
    # Floating entrance ribbon over the stairs
    diagonal('porcelain',-11.0,1.37,-18,5.46,-18,14.35,.58)
    for u,v,w,d in [(-10.1,-10,2.36,16.54),(.5,-10,2.12,16.54),(-4.79,-16.16,8.58,4.34),(-4.79,-4.01,8.58,4.45)]:
        box('porcelain',u,v,14.06,w,d,.56)
    diagonal('porcelain',-11,1.4,-2,14.32,8,5.36,.55)
    for j in range(24):
        ang=2*pi*j/24
        b.block('porcelain',-4.8+4.26*cos(ang),-10+4.25*sin(ang),14.04,1.53,1.2,.59,ang)
    for v in [8.5,19.7]:
        box('porcelain',.7,v,.36,.53,.54,5.23)
    box('porcelain',1.39,15.8,5.29,3.18,16.42,.34)
    for y in [-27,31.2]:
        for j in range(3):box('patio64',.88-j*.225,y,.093+j*.136,1.84-j*.45,7.22,.137)
    # Raised, individually modelled identification numerals on the front pier.
    box('shadow64',.29,-18.98,.48,.31,3.64,4.73)
    for vi,code in [(-19.72,'acdefg'),(-18.26,'bcfg')]:
        for needle in code:
            if needle in 'adg':
                z={'a':3.79,'d':1.88,'g':2.836}[needle]
                box('gold',.464,vi,z,.135,1.05,.15)
            else:
                box('gold',.464,vi+(-.50 if needle in 'ef' else .5),2 if needle in 'ce' else 2.96,.135,.133,.834)
    for j in range(38):
        y=-37+j*1.98
        if -15<y<5:continue
        box('sill64',.58,y,.13,.27,.18,1.2)
    finish('面湖入口 | 白色折板、玻璃首层与看台')
    for u,v,x,y in [(-17,-11,7.4,9),(-16,15,7.95,12)]:
        box('pale64',u,v,.1,x,y,.36)
        box('leaf1',u,v,.45,x-.49,y-.49,.4)
        for s in (-1,1):box('teak64',u+s*x*.49,v,.44,.55,y-.2,.15)
    box('patio64',-20,0,.079,42.92,86,.04)
    for i in range(29):box('stone',1.77,-42+i*3,.131,4.25,.034,.009)
    for i in range(14):box('grey64',1.63,-42+i*6,.13,3.48,.09,.017)
    finish('中庭 | 花池、座椅与入口铺地')
