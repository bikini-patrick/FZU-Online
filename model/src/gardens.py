"""Street-scale planting and furnishings for the Qishan campus walk.

All planting is model geometry, including the leaves on the clipped parterres.
The clipped avenue and paired bridges follow the aerial site photograph. The
plant species, flower drifts, furniture and secondary details are illustrative.
"""
from math import cos, sin, atan2, pi, sqrt, ceil, tau
from random import Random

EXTRA_PALETTE = {
    'gardenGranite':'A8A297', 'gardenLid':'D1CDC2', 'gardenInlay':'81796C',
    'gardenSoil':'44392D', 'gardenBronze':'45483F', 'gardenWarm':'FFF2CA',
    'gardenTeak':'9E6333', 'gardenTeak2':'BB8150', 'gardenMetal':'29322F',
    'gardenStem':'575D29', 'gardenStamen':'F6C65B', 'gardenIvory':'FFF6E7',
    'gardenPetal':'F78C91', 'gardenRose':'D14967', 'gardenPink':'E76486',
    'gardenPlume':'DFD3AA', 'gardenPlume2':'B8AD81',
}
# Shadow, core, mature foliage, and the warmer tips of the spring flush.
_LEAVES = [
    ('263C25', '415A2A', '738E3D', '8DAC48', 'ACBD56'),  # gold privet
    ('422634', '673039', '823A3E', 'A34B48', 'BF6655'),  # loropetalum
    ('183527', '36592C', '4E7535', '6D9448', '879D45'),  # boxwood
    ('17382F', '21533C', '376F4F', '588A56', '80AA64'),  # schefflera
    ('394F2D', '506D3F', '729455', '9DAF5F', 'BBC775'),  # sedge
]
FOLIAGE = [['gardenLeaf%d%d' % (i,j) for j in range(5)] for i in range(5)]
for _keys, _colors in zip(FOLIAGE, _LEAVES):
    EXTRA_PALETTE.update(zip(_keys, _colors))


def build(Batch, pack, collections, mats, T):
    rng = Random(195812)
    R, pick = rng.uniform, rng.choice
    axis = atan2(.2853, .95844)
    jangle = atan2(34.36, 116)
    def J(x,y):
        return (547.37+x*cos(jangle)-y*sin(jangle),
                365.55+x*sin(jangle)+y*cos(jangle))

    def frame(p,a):
        x0, y0 = p
        c, s = cos(a), sin(a)
        return lambda x,y:(x0+x*c-y*s,y0+x*s+y*c)

    def flush(name):
        nonlocal b
        b.make('garden', name)
        b = Batch()

    def curb(p,a,w,d,z,h=.26,lip=.11):
        q=frame(p,a)
        b.block('gardenSoil',*p,z-.026,w-.108,d-.108,h-.023,a)
        for sign in (-1,1):
            for x,y,width,depth in ((0,sign*(d-lip)*.5,w,lip),
                                     (sign*(w-lip)*.5,0,lip,d-2*lip)):
                uv=q(x,y)
                b.block('gardenGranite',*uv,z-.023,width,depth,h-.041,a)
                b.block('gardenLid',*uv,z+h-.064,width+.017,depth+.017,.064,a)

    def seat(p,a,z):
        q=frame(p,a)
        for side in (-1,1):
            for j in (-1,1):
                b.block('gardenMetal',*q(side*.91,j*.219),z-.025,.067,.067,.445,a)
            b.block('gardenBronze',*q(side*.91,0),z+.363,.089,.59,.06,a)
            b.block('gardenMetal',*q(side*.91,.28),z+.4,.041,.046,.48,a)
            b.block('gardenBronze',*q(side*.91,-.23),z+.4,.039,.046,.248,a)
            b.block('gardenTeak',*q(side*.91,.005),z+.648,.067,.58,.047,a)
        for k in range(6):
            b.block(pick(('gardenTeak','gardenTeak2')), *q(0,-.25+.1*k),
                    z+.42,2.23,.089,.045,a)
        for k in range(3):
            b.block('gardenTeak', *q(0,.236),z+.53+.123*k,2.23,.054,.11,a)

    def light(p,a,z):
        for key,t,w,h in [('gardenGranite',-.01,.27,.105),('gardenMetal',.09,.196,.58),
                          ('gardenWarm',.67,.164,.142),('gardenBronze',.81,.226,.047)]:
            b.block(key,*p,z+t,w,w,h,a)
        for k in (1,2):
            b.block('gardenMetal',*p,z+.665+.046*k,.195,.195,.013,a)

    def leaf(p,z,t,length,breadth,rise,key,bend=0.):
        # Diamond lance attached at the petiole, with an arched spine.
        x,y=p
        dx,dy=cos(t),sin(t)
        u,v=x+dx*length*.45,y+dy*length*.45
        h=z+rise*.45+bend
        b.quad(key,(x,y,z),(u+dy*breadth,v-dx*breadth,h),
               (x+dx*length,y+dy*length,z+rise),(u-dy*breadth,v+dx*breadth,h))

    def clipped(p,a,w,d,z,h,family,spacing=.58):
        # Closed gently rounded sides and a jittered grid trimmed at two heights.
        q=frame(p,a)
        colors=FOLIAGE[family]
        nx,ny=ceil(w/spacing),ceil(d/spacing)
        off=len(b.v)
        for i in range(nx+1):
            for j in range(ny+1):
                u=(i/nx-.5)*w; v=(j/ny-.5)*d
                edge=i in (0,nx) or j in (0,ny)
                dz=R(-.052,.052)-(.094 if edge else 0.)
                b.v.append((*q(u+R(-.048,.048),v+R(-.048,.048)),z+h+dz))
                if i and j:
                    k=off+i*(ny+1)+j
                    b.face(pick((colors[1],colors[2],colors[2],colors[2])),
                           (k-ny-2,k-1,k,k-ny-1))
        ring=([off+i*(ny+1) for i in range(nx)] +
              [off+nx*(ny+1)+j for j in range(ny)] +
              [off+i*(ny+1)+ny for i in range(nx,0,-1)] +
              [off+j for j in range(ny,0,-1)])
        for i,k in enumerate(ring):
            u,v=b.v[ring[i-1]],b.v[k]
            b.quad(pick(colors[:2]),(*u[:2],z),(*v[:2],z),v,u)
            # Irregular green outline visible from eye level at the edge.
            dx=v[0]-u[0];dy=v[1]-u[1]
            t=atan2(-dx,dy)
            for j in range(5):
                s=R(.14,.84)
                uv=(u[0]+s*dx,u[1]+s*dy)
                leaf(uv,z+h*R(.09,.79),t+R(-1.1,1.1),R(.1,.19),.062,
                     R(.066,.205),pick(colors[1:4]),.033)
        for i in range(round(w*d*13.2)):
            x,y=R(-.5,.5),R(-.5,.5)
            uv=q(x*w,y*d)
            edge=min(w*(.5-abs(x)),d*(.5-abs(y)))
            zz=z+h-.065-max(0,.084-edge*.19)
            t=R(0,tau)
            leaf(uv,zz,t,R(.085,.234),R(.036,.087),R(.094,.184),
                 pick(colors[2:]),.048)

    def sedge(p,z,h):
        # Arching strap leaves; richer central blades and drooping tips.
        x,y=p
        for j in range(18):
            t=j*2.39996+R(-.23,.23)
            r=h*R(.19,.98)
            a=cos(t)*r; c=sin(t)*r
            u,v=x+a*.067,y+c*.067
            m=h*R(.39,.72)+.16*h*(1-r/h)
            w=R(.017,.044)
            wx=sin(t)*w;wy=-cos(t)*w
            p0,p1=(u+wx,v+wy,z),(u-wx,v-wy,z)
            p2,p3=(u+a*.41+wx,v+c*.41+wy,z+m),(u+a*.41-wx,v+c*.41-wy,z+m)
            b.quad(pick(FOLIAGE[4][:3]),p0,p2,p3,p1)
            b.quad(pick(FOLIAGE[4][2:]),p2,(u+a,v+c,z+m*R(.65,1.31)),p3)
        if rng.random()<.42:
            xx,yy=x+R(-.2,.2),y+R(-.16,.16)
            h1=h*1.13
            b.quad('gardenStem',(x-.009,y,z),(x+.009,y+.008,z),
                   (xx+.007,yy,z+h1),(xx-.007,yy,z+h1))
            for i in range(10):
                t=i*2.4
                b.quad(pick(('gardenPlume','gardenPlume2')),
                    (xx,yy,z+h1-.159+i*.021),
                    (xx+.036*cos(t),yy+.036*sin(t),z+h1-.08+i*.021),
                    (xx+.016*cos(t+.82),yy+.016*sin(t+.82),z+h1+.004+i*.021))

    def bloom(x,y,z,color):
        # Individually cupped funnel-shaped petals around a small yellow centre.
        off=R(0,tau)
        r=R(.036,.068)
        for j in range(5):
            t=off+tau*j/5
            leaf((x,y),z,t,r,.35*r,R(.018,.043),color,-.005)
        b.quad('gardenStamen',(x-.013,y-.009,z+.014),(x+.012,y-.008,z+.014),
               (x,y+.013,z+.022))

    def shrub(p,z,r,h,kind,petal=None):
        colors=FOLIAGE[kind]
        # Compact shaded core, uneven perimeter and rosettes on the branch tips.
        start=len(b.v)
        n=11
        for j,(s,level) in enumerate(((.45,-.04),(.90,.48),(.66,.76),(.21,.92))):
            for i in range(n):
                t=i*tau/n+j*.12
                rr=s*r*R(.92,1.04)
                b.v.append((p[0]+rr*cos(t),p[1]+rr*sin(t),z+level*h*R(.94,1.04)))
            if j:
                for i in range(n):
                    k=start+j*n+i; l=start+j*n+(i+1)%n
                    b.face(colors[j-1],(k-n,l-n,l,k))
        b.face(colors[2],tuple(range(start+3*n,start+4*n)))
        for i in range(82):
            t=i*2.39996+R(-.16,.16)
            up=R(-.45,1.0)
            rr=r*sqrt(1-up*up)*R(.77,.92)
            x=p[0]+rr*cos(t); y=p[1]+rr*sin(t)
            v=z+h*(.48+up*.43)
            length=R(.19,.39)*r
            for j in (-1,0,1):
                key=pick(colors[1:4] if up<.33 else colors[2:])
                leaf((x,y),v,t+j*1.12,length,R(.16,.29)*length,
                     R(.031,.14)+.10*up,key,.039)
            if petal and up>.18 and rng.random()<.32:
                bloom(x+.61*length*cos(t),y+.61*length*sin(t),v+.165,petal)

    def border(p,a,w,d,z,hero):
        # Open centre for the tree. Tall evergreen mass at the back, with a
        # flowing sequence of pale sedge and flowering azaleas on the edge.
        q=frame(p,a)
        curb(p,a,w,d,z,.35,.125)
        base=z+.294
        count=int((w-.5)/1.28)
        for i in range(count):
            u=(i-(count-1)*.5)*1.28
            if abs(u)<.74:continue
            r=R(.64,.91)
            shrub(q(u,.53+R(-.16,.18)),base,r,R(1.13,1.72),3)
        for k in range(round(w/.66)):
            x=-.5*w+.52+.655*k
            y=-.42+.13*sin(x*1.14)
            color='gardenIvory' if k%9<3 else 'gardenRose' if k%9<6 else 'gardenPink'
            if abs(x)>.74:
                shrub(q(x,y),base,R(.41,.62),R(.56,.85),pick((2,3)),color)
        for k in range(round(w/.31)):
            x=-w/2+.29+.307*k
            uv=q(x+R(-.11,.11),-.5*d+R(.21,.49))
            sedge(uv,base,R(.34,.68))
        if hero:
            for k in range(round(w/.46)):
                sedge(q(-w/2+.35+.45*k,.5*d-.32),base,R(.64,.99))

    b=Batch()
    # Approach gardens sit clear of the +6 m entrance centreline and steps.
    for sign in (-1,1):
        border(T(74*sign,-4.7),axis+pi,6.0,4.4,.196 if sign==1 else .079,True)
        border(T(71*sign,15.1),axis,7.6,3.45,.196 if sign==1 else .079,True)
        # Keep the bollards outside the flared sandstone end walls. The
        # upper side of the western entrance lies off the raised axis path.
        for u,v in ((73.0,-1.48),(77.,-1.48),(66.1,13.63),(77.,13.63)):
            light(T(sign*u,v),axis,.196 if sign==1 else (.123 if v<0 else .079))
        seat(T(73.6*sign,-11.6),axis+pi,.196 if sign==1 else .079)
    flush('图书馆 | 东西门 · 春鹃与花叶芒')

    # South forecourt apron is centred on the new research tower entrance.
    # The existing north footpath remains open to the street.
    for x,y,w,d in ((-7.,-62.2,18.,27.6),(-5.,-87.65,5.4,23.3),(0.,55.92,10.,14.8)):
        b.block('paving',*J(x,y),-.04,w,d,.128,jangle)
        for side in (-1,1):
            b.block('gardenInlay',*J(x+side*(w/2-.29),y),.083,.128,d,.014,jangle)
    for y in (-51.,-62.,-73.):
        b.block('gardenGranite',*J(-7.,y),.086,17.23,.28,.011,jangle)
    for x in (-15.32,1.32):
        for y in ((-55.,-62.) if x<0 else (-55.,-72.,-79.)):
            light(J(x,y),jangle,.088)
    for x,side in ((-32.,-1),(18.,1)):
        border(J(x,-55.5),jangle,19.8,4.46,0,False)
        for k in (-1,1):
            seat(J(x+4.1*k,-52.68),jangle+pi,0)
        light(J(x-side*10.65,-54.6),jangle,0)
    for x in (-36.,38.):
        border(J(x,55.),jangle+pi,13.7,3.9,0,False)
        seat(J(x,52.32),jangle,0)
    flush('晋江楼 | 两翼绿岛与木条座椅')

    # Four parterres framing the sundial without clipping its circular steps.
    for sx in (-1,1):
        for sy in (-1,1):
            x,y=98+sx*10.24,sy*10.24
            p=T(x,y)
            curb(p,axis,5.69,5.69,.30,.193)
            clipped(p,axis,5.26,5.26,.429,.684,2,.42)
            for j in range(9):
                sedge(T(x+sx*2.48,y-2.16+j*.54),.425,R(.36,.54))
    flush('福万广场 | 日晷四角绿篱')

    # The aerial photograph shows a longitudinal seam in each clipped bed.
    # Retain the open pedestrian corridors on both sides and between islands.
    for i in range(6):
        x=175+42*i
        curb(T(x,0),axis,35.94,11.85,.196,.232)
        for side in (-1,1):
            for col in range(3):
                clipped(T(x+12*(col-1),side*2.91),axis,11.64,5.53,.371,
                        .925 if col==1 else .64,col)
            for j in range(6):
                p=T(x-15+j*6,side*12.4)
                curb(p,axis,4.68,2.68,.196,.152)
                clipped(p,axis,4.3,2.34,.288,.523,2)
            if i%2==0:
                seat(T(x+15,side*14.52),axis if side<0 else axis+pi,.196)
            for offset in (-6.42,-6.29,6.29,6.42):
                # The surface inlays on the two sides are emitted only once.
                if offset*side<0:continue
                b.block('gardenInlay',*T(x,offset),.194,35.91,.055,.012,axis)
        flush('嘉锡大道 | 绿篱与红花檵木 %02d'%(i+1))

    # Shade variation across the cut foliage. Keep shader names stable so the
    # real-time export can tint all garden leaves with its own material model.
    if mats:
        shader=mats['gardenWarm'].node_tree.nodes.get('Principled BSDF')
        shader.inputs['Emission Color'].default_value=(1.,.71,.4,1.)
        shader.inputs['Emission Strength'].default_value=1.35
