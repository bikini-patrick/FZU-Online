"""Flagged dormitory footprints, in local metres. Exterior details are interpretive."""
from math import atan2, hypot
from random import Random
import re

EXTRA_PALETTE = {
    'dorm_tile':'525E67', 'dorm_ridge':'65747B', 'dorm_zinc':'8B999B',
    'dorm_clay':'B16C53', 'dorm_red':'984939', 'dorm_apricot':'DDA87E',
    'dorm_cream':'EBDBC0', 'dorm_white':'F1E9D8','dorm_warm':'D6C5AC',
    'dorm_blue':'547689','dorm_blind':'8B9C9B','dorm_steel':'4D5B5F',
}

_LETTERS = dict(zip('0123456789CD-',
                    ('abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg',
                     'abc','abcdefg','abcdfg','adef','bcdeg','g')))


def build_dorm(Batch,layer,n,f,kind,g,cent):
    b=Batch()
    rng=Random(n)
    label=re.search(r'[CD]-\d+|\d+',n)
    code=label.group() if label else ''
    number=int(code) if code.isdigit() else 40
    zone=0 if number<9 else 1 if number<25 else 2 if number<46 else 3 if number<60 else 4
    wall=('dorm_cream','dorm_white','dorm_cream','dorm_white','linen')[zone]
    trim=('dorm_clay','dorm_apricot','dorm_clay','dorm_red','dorm_warm')[zone]
    dz=(3.08,3.06,3.09,3.14,3.16)[zone]
    ht=.24+f*dz
    b.extrude(g,wall,-.05,ht,'dorm_tile')
    for rings,_ in g:
        ring=rings[0]
        edges=[]
        for p,q in zip(ring,ring[1:]+ring[:1]):
            v=complex(*q)-complex(*p)
            if abs(v)>.01:edges.append((abs(v),complex(*p),v/abs(v)))
        if not edges:continue
        length,p0,u=max(edges,key=lambda e:e[0])
        if u.real<0:u=-u
        angle=atan2(u.imag,u.real)
        local=[(complex(*p)-p0)/u for p in ring]
        x0,x1=min(z.real for z in local),max(z.real for z in local)
        y0,y1=min(z.imag for z in local),max(z.imag for z in local)
        mid=(y0+y1)/2
        pitch=.246 if zone<3 else .207
        ridge=ht+.23+pitch*(y1-y0)/2
        def at(x,y,z):
            pt=p0+u*complex(x,y)
            return pt.real,pt.imag,z
        # Two pitched tiled planes above the stepped facade, with ridge, fascia and sheet joints.
        def rblock(m,x,y,z,w,d,h):
            b.block(m,*at(x,y,z),w,d,h,angle)
        for sign,side in [(-1,y0-.52),(1,y1+.52)]:
            low=ridge-abs(mid-side)*pitch
            def slope(x,width,above,mat):
                a,c=(side,mid) if sign<0 else (mid,side)
                def pt(xx,yy):return at(xx,yy,ridge-abs(mid-yy)*pitch+above)
                b.quad(mat,pt(x,a),pt(x+width,a),pt(x+width,c),pt(x,c))
            slope(x0-.52,x1-x0+1.04,0,'dorm_tile')
            for j in range(1,int((x1-x0)/2.25)):
                slope(x0+j*2.25,.062,.028,'dorm_ridge')
            rblock('dorm_steel',(x0+x1)/2,side,low-.2,x1-x0+1.15,.2,.22)
            rblock('ivory',(x0+x1)/2,side,low-.33,x1-x0+1.10,.18,.13)
            for end in (x0,x1):
                b.quad(wall,at(end,mid,ht-.035),at(end,side,ht-.035),
                       at(end,side,low),at(end,mid,ridge-.004))
        rblock('dorm_ridge',(x0+x1)/2,mid,ridge-.08,x1-x0+1.23,.41,.21)
        for t in ([.25,.75] if x1-x0>40 else [.43]):
            x=x0+t*(x1-x0)
            rblock('dorm_warm',x,mid+.95,ht,3.7,3.85,ridge-ht+.50)
            rblock('dorm_steel',x,mid+.95,ridge+.48,4.02,4.17,.19)
            for off in (-.75,.75):
                rblock('dorm_zinc',x+off,mid+.95,ridge+.65,1.18,1.75,.27)
        for w,p,d in edges:
            ang=atan2(d.imag,d.real)
            def coord(x,e,z):
                a=p+d*complex(x,-e)
                return a.real,a.imag,z
            def box(m,x,e,z,width,depth,height):
                b.block(m,*coord(x,e,z),width,depth,height,ang)
            def panel(m,x,e,z,width,height):
                l=x-width/2;r=x+width/2
                b.quad(m,coord(l,e,z),coord(r,e,z),coord(r,e,z+height),coord(l,e,z+height))
            panel('dorm_warm',w/2,.016,.03,w,.79)
            box('ivory',w/2,.10,ht-.46,w+.05,.44,.29)
            if w<4.:continue
            if abs((d/u).real)<.74:
                # Rendered numeric plates on both gable ends, no external font.
                if w<8:continue
                for x in (w*.16,w*.84):
                    box(trim,x,.001,.18,1.58,.23,ht-.66)
                    for i in range(f):
                        panel('glass',x,.14,.94+dz*i,1.14,1.64)
                        panel('linen',x,.17,.94+dz*i,.067,1.64)
                        box('ivory',x,.19,.80+dz*i,1.43,.49,.14)
                if code:
                    z=ht-5.4
                    box('dorm_red',w/2,.077,z,1.28*len(code)+.51,.21,2.90)
                    for j,char in enumerate(code):
                        x=w/2+(j-(len(code)-1)/2)*1.28
                        for letter in _LETTERS.get(char,''):
                            if letter in 'agd':
                                panel('ivory',x,.206,z+2.34-'agd'.index(letter)*.97,1.01,.17)
                            else:
                                panel('ivory',x+(.43 if letter in 'bc' else -.43),.207,
                                      z+(.46 if letter in 'ce' else 1.43),.16,1.0)
                continue
            south=d.real>0
            stair=w==length and w>=12
            rooms=max(1,round((w-.65)/3.63))
            gap=(w-.64)/rooms
            balcony=south or zone>=3
            deep=1.31 if balcony else .42
            if stair:
                portal=rooms//2
                centre=.32+(portal+.5)*gap
                box(trim,centre,deep*.51,.17,gap+.02,deep+1.,ht+.72)
                box('ivory',centre,deep*.51,ht+.86,gap+.69,deep+1.48,.27)
                for i in range(1,f):
                    z=.33+i*dz
                    panel('glass',centre,deep+.54,z,gap*.63,dz-.37)
                    panel('dorm_white',centre,deep+.59,z,.12,dz-.37)
                    panel('ivory',centre,deep+.61,z+.81,gap*.64,.09)
                panel('slate',centre,deep+.55,.28,3.02,2.7)
                for s in (-1,1):
                    box('ivory',centre+s*2.05,deep+2.52,.24,.33,.35,2.89)
                    panel('dorm_zinc',centre+s*.72,deep+.62,.3,.08,2.64)
                box('slate',centre,deep+1.27,3.06,5.25,3.77,.21)
                box('ivory',centre,deep+1.27,3.26,5.46,3.95,.15)
                for j in range(3):
                    box('stone',centre,deep+1.31,.082+.095*j,5.36-j*.25,4.78-j*.65,.096)
            for j in range(rooms+1):
                if not balcony and j%3:continue
                x=.32+j*gap
                thick=.31 if j%3==0 else .155
                box(trim if j%3==0 else wall,x,deep/2,.18,thick,deep+.11,ht-.41)
            for i in range(f):
                z=.24+dz*i
                box('ivory',w/2,deep/2,z+dz-.25,w-.16,deep+.28,.21)
                if balcony and i:
                    box('dorm_steel',w/2,deep,z+1.11,w-.3,.092,.092)
                    panel('dorm_warm' if zone<3 else 'dorm_zinc',w/2,deep-.04,z,w-.36,.64)
                    panel('dorm_steel',w/2,deep,z+.80,w-.36,.065)
                for j in range(rooms):
                    if stair and j==portal:continue
                    x=.32+(j+.5)*gap
                    width=gap*.73
                    base=z+(.05 if balcony and i else .72)
                    glass=rng.choices(['glass','dorm_blue','slate','dorm_blind'],[6,4,2,1])[0]
                    panel(glass,x,.044,base,width,z+2.53-base)
                    panel('dorm_white',x-.14*width,.078,base,.085,z+2.53-base)
                    panel('dorm_zinc',x,.073,z+2.02,width,.072)
                    if balcony and i:
                        for s in (-1,0,1):panel('dorm_steel',x+s*gap*.25,deep+.01,z+.63,.053,.51)
                        if rng.random()<.31:
                            panel('dorm_white',x+.26*gap,deep+.039,z+.12,.79,.42)
                            panel('dorm_zinc',x+.23*gap,deep+.055,z+.17,.51,.32)
    o=b.make(layer,n,(*cent,0))
    o['楼层数']=f
    o['建模高度_m']=round(max(pt[2] for pt in b.v),2)
    o['高度依据']='总图轮廓，层高、双坡屋面及阳台为分区概化设计'
    return o
