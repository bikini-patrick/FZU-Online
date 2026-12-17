"""Dining halls, Qishan. Perimeters and levels come from the site plan.
Restaurant placement follows the campus guide and district service notices.
The details of the facades, canopies and signs are interpretive.
"""
from math import sin,cos,atan2,pi,hypot,radians
from random import Random

EXTRA_PALETTE={
 'foodBlue':'1A599A','foodBlueDeep':'22548A','foodCanteenStone':'AF8967',
 'foodStairStone':'93847A','foodWalkStone':'C7B799','foodPaverStone':'85919F','foodBark':'5E4A34',
 'foodFacade':'E9DED0','foodClayFacade':'9D533E','foodStone':'D7BB9F',
 'foodBrickFacade':'B77457','foodRose':'8E342F','foodPetal':'642D36',
 'foodTea':'28534E','foodTimber':'6E4634','foodFrame':'2B353D',
 'foodPeach':'CD8055','foodCedar':'89533F','foodBronze':'B49A69',
 'foodLime':'E4E5DB','foodCream':'F2E6CD','foodRed':'CE4D3B',
}
HALLS={
 '学生食堂西楼':('紫荆园',3,'foodTea','foodStone',{8:.584,9:.45}),
 '学生食堂东楼':('玫瑰园',3,'foodRose','foodBrickFacade',{10:.317,1:.53}),
 '北区学生食堂':('丁香园',2,'foodPetal','foodFacade',{0:.45}),
 '学生活动中心东厅':('京元餐厅',2,'foodTimber','foodStone',{6:.54}),
 '学生活动中心东楼':('',3,'foodTimber','foodStone',{}),
 '西北区食堂':('',2,'foodTea','foodFacade',{0:.6}),
}
def handles(layer,n,f,kind,g,cent):
    return n in HALLS or n=='桃李园餐厅'

# The rounded and stepped parts of the original plan abut the long east wing.
def lofts():
    return [(39.67,569.74,13.4),(64.1,554.75,17.45)]
def footprints():
    for x,y,r in lofts():
        yield [(x+r*cos(i*pi/24),y+r*sin(i*pi/24)) for i in range(48)]
    for x,y,w,d,a in [(94.92,567.64,54.57,15.38,16),(54,571.16,28,15.4,-19),(67,603.81,19.7,12.27,-17)]:
        c,s=cos(radians(a)),sin(radians(a))
        yield [(x+u*c-v*s,y+u*s+v*c) for u,v in [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]]
    for j in range(24):
        a,c=radians(31+j*5.5),radians(36.5+j*5.5)
        yield [(39.67+u*cos(v),569.74+u*sin(v)) for u,v in [(20,a),(33.8,a),(33.8,c),(20,c)]]

def navigation(grid,pack):
    """Match the two stepped southern approaches, balconies and palms."""
    for _,name,_,_,geom,_ in pack['buildings']:
        if name not in ('学生食堂西楼','学生食堂东楼'):continue
        west=name=='学生食堂西楼'
        j,bay,depth=(8,6.24,12.28) if west else (10,5.91,9.94)
        ring=geom[0][0][0]
        x,y=ring[j];p,q=ring[(j+1)%len(ring)]
        length=hypot(p-x,q-y)
        a,c=(p-x)/length,(q-y)/length
        def local(t,d):return (x+a*t+c*d,y+c*t-a*d)
        centre=HALLS[name][4][j]*length
        grid.rect(local,length/2,depth/2,length,depth,.102)
        grid.rect(local,length/2,2.021,length,3.87,2.03)
        grid.rect(local,centre,2.297,2*bay-.62,3.31,clear=True)
        for k in range(12):
            grid.rect(local,centre,7.689-.334*k,2*bay-.31,.355,.265+k*.161)
        for side in (-1,1):
            grid.rect(local,centre+side*(bay-.092),5.784,.23,4.19)
            for i in (2,3):
                t=centre+side*i*bay-.82
                if 1<t<length-1:grid.disc(local(t,5.72),.28)
        for i in range(-7,8):
            t=centre+i*bay
            if i and 0<=t<=length:grid.rect(local,t,4.051,.63,.84)
        grid.rect(local,centre+(1 if west else -1)*(bay+6.0),8.54,9.9,2.18)

def build(Batch,pack,collections,mats,sign):
    rng=Random(1981)
    def wall(x,y,p,q):
        length=hypot(p-x,q-y)
        u,v=(p-x)/length,(q-y)/length
        def xy(t,o):return x+u*t+v*o,y+v*t-u*o
        def put(m,t,o,z,w,d,h):b.block(m,*xy(t,o),z,w,d,h,atan2(v,u))
        def face(m,a,c,o,z,h):
            l,r=xy(a,o),xy(c,o)
            b.quad(m,(*l,z),(*r,z),(*r,z+h),(*l,z+h))
        def word(m,txt,t,o,z,h,s,f='kai'):
            if txt:sign(b,m,txt,xy(t,o),(v,-u),z,h,s,.066,f)
        return length,put,face,word,xy

    def entry(port,t,name,color,span=14.4):
        length,put,face,word,_=port
        half=min(span/2,length*.43)
        t=max(half+.15,min(length-half-.15,t))
        # Walkable granite threshold, entrance leaves, rails, and inset soffit.
        for i in range(3):
            put('paving',t,2.48-i*.165,.088+.099*i,half*2+1.2-i*.28,5.2-i*.33,.102)
        put('foodFrame',t,.48,.39,half*2-.65,.82,3.95)
        pitch=(half*2-1.25)/10
        for i in range(10):
            c=t+(i-4.5)*pitch
            face('pane6' if i in (3,4,5,6) else 'pane3',c-pitch/2,c+pitch/2,.912,.43,3.34)
            put('galv',c-pitch*.5,.966,.425,.071,.12,3.43)
            put('foodBronze',c,.99,1.38,pitch-.15,.07,.108)
            if 3<=i<=6:
                put('ceramic',c+(.32 if i%2 else -.32),1.13,.89,.046,.08,.93)
        put('galv',t,.973,2.95,half*2-1.19,.12,.084)
        for x in [t-half+.51,t+half-.51]:
            put('foodStone',x,2.82,.392,.7,.78,3.84)
            put('foodFrame',x,2.82,.4,.82,.86,.45)
            put('foodBronze',x,3.24,.94,.061,.085,3.08)
        put('foodTimber',t,1.88,4,half*2,4.03,.3)
        for j in range(15):
            put('foodCedar',t+(j-7)*half/8,2.03,3.89,.14,3.48,.125)
        put(color,t,3.93,3.94,half*2,.34,1.46)
        put('foodBronze',t,4.127,4.02,half*2+.04,.067,.077)
        put('chalk',t,1.924,5.39,half*2+.4,4.55,.174)
        put('metal',t,4.237,5.39,half*2+.5,.076,.19)
        word('foodCream',name,t,4.13,4.143,1.101,1.62)
        for i in [-1,1]:
            for d in range(3):
                x=t+i*(half-1.62+d*.26)
                put('foodBronze',x,4.13,4.35,.074,.084,.62)
            for v in [1.,3.1]:
                put('galv',t+i*(half+.23),v,.3,.063,.058,.89)
            put('foodFrame',t+i*(half+.23),2.,1.18,.083,2.3,.072)
    def facade(port,levels,accent,door,profile):
        length,put,face,word,_=port
        mid=length/2
        put('stone',mid,.034,.11,length,.23,.61)
        put('foodFacade',mid,-.01,levels*4.76,length+.12,.48,.72)
        put('galv',mid,-.04,levels*4.76+.7,length+.26,.62,.094)
        if length<3:return
        n=max(1,round((length-.49)/4.43))
        pitch=(length-.55)/n
        for i in range(levels):
            z=i*4.76
            put('foodLime',mid,.2,z+4.413,length+.12,.64,.32)
            put(accent,mid,.2,z+4.13,length,.45,.26)
            if i:put('galv',mid,.31,z+.77,length,.82,.109)
            for j in range(n):
                t=.275+(j+.5)*pitch
                w=pitch-.52
                if door and i==0 and abs(t-door)<5.8:continue
                if i==2 and profile=='玫瑰园' and j%3==1:
                    face('foodFrame',t-w*.44,t+w*.44,.07,z+1,2.46)
                    for k in range(10):
                        put('zinc',t,.155,z+1.05+k*.246,w*.88,.23,.092)
                    continue
                face('foodFrame',t-w/2,t+w/2,.042,z+.805,3.23)
                glass=rng.choice(['pane2','pane3','pane5','pane6'])
                face(glass,t-w/2+.1,t+w/2-.1,.085,z+.918,2.982)
                for k in range(1,4):
                    x=t+w*(k*.25-.5)
                    face('galv',x-.036,x+.036,.112,z+.88,3.15)
                face('foodLime',t-w/2,t+w/2,.123,z+3.19,.069)
                if rng.random()<.45:
                    face('pane1',t-w*.478,t-.08,.103,z+3.28,.588)
                put('foodLime',t,.179,z+.744,w+.19,.395,.112)
                if profile in ('紫荆园','丁香园') and i:
                    for k in range(2):
                        put('ceramic',t,.37,z+3.97-k*.279,w+.06,.8,.072)
        for i in range(n+1):
            x=.275+i*pitch
            if door and abs(x-door)<5.7:continue
            put(accent if i%3==0 else 'foodLime',x,.245,.204,.54,.612,levels*4.76+.28)
            if i%3==0:
                put('chalk',x,.54,.38,.22,.19,levels*4.76-.06)
        if length>18:
            for x in (1.51,length-.86):
                put('galv',x,.628,.27,.115,.147,levels*4.76+.22)
                for j in range(levels):
                    put('foodFrame',x,.655,j*4.76+2.61,.17,.17,.082)
    def street(port,name,centre):
        # Southern dining terrace. Reference: graduate residence 64 site
        # analysis, p.28, right-hand photograph. Scaled to plan frontage.
        L,put,face,word,xy=port
        west=name=='紫荆园'
        tan='foodCanteenStone' if west else 'foodBrickFacade'
        bay=6.24 if west else 5.91
        def local(x,d,z):
            return (*xy(centre+x,d),z)
        def bar(m,A,B,r,segments=6):
            # Slender handrails, tree trunks and bicycle tubes in local space.
            x,y,z=A;u,v,w=(B[j]-A[j] for j in range(3))
            length=hypot(u,v,w);u/=length;v/=length;w/=length
            k=hypot(u,v)
            U=(v/k,-u/k,0) if k>.00001 else (1,0,0)
            V=(v*U[2]-w*U[1],w*U[0]-u*U[2],u*U[1]-v*U[0])
            def pt(q,j):
                a=2*pi*j/segments
                return local(*(q[t]+r*(U[t]*cos(a)+V[t]*sin(a)) for t in range(3)))
            for j in range(segments):
                b.quad(m,pt(A,j),pt(A,j+1),pt(B,j+1),pt(B,j))
        width=2*bay
        deck=2.033
        put('foodStone',L/2,.065,.105,L,.18,14.695)
        # First level over a ventilated undercroft, with darker glazing behind
        # the colonnade and light-coloured projecting bands at the slab edges.
        for i in range(3):
            z=deck+i*4.34
            num=round(L/2.61)
            gap=L/num
            for j in range(num):
                x=(j+.5)*gap
                if i==0 and abs(x-centre)<bay:continue
                put('foodFrame',x,.199,z+.62,gap-.44,.126,3.12)
                face(rng.choice(('pane3','pane6','pane5')),x-gap*.38,x+gap*.38,.269,z+.736,2.91)
                put('galv',x,.289,z+.74,.054,.073,2.891)
                put('galv',x,.29,z+2.993,gap-.399,.085,.059)
        for j in range(12):
            x=centre+(j-5.5)*.952
            put('foodFrame',x,.252,deck,.98,.24,3.96)
            face('pane6' if 3<=j<=8 else 'pane3',x-.439,x+.439,.405,deck+.095,3.63)
            put('metal',x+.457,.43,deck,.086,.1,3.78)
            put('galv',x,.437,deck+2.763,.94,.14,.068)
            if j in range(3,9):
                put('galv',x+(.28 if j%2==0 else -.28),.52,deck+.63,.055,.089,.914)
        put('foodFrame',centre,.584,deck+2.923,width*.612,.256,.905)
        word('foodRed',name,centre,.735,deck+3.025,.693,1.055,'hei')
        put('stone',L/2,1.785,.065,L,3.62,deck-.15)
        put('slab',L/2,1.828,deck-.113,L,3.656,.116)
        for i in range(12):
            y=7.689-i*.334
            z=.103+i*.161
            put('foodStairStone',centre,y,z,width-.31,.335,.162)
            put('stone',centre,y+.15,z+.16,width-.29,.034,.012)
            for side in (-1,1):
                put('foodLime',centre+side*(bay-.088),y,.08,.188,.342,z+.287)
        for side in (-1,1):
            x=side*(bay-.092)
            bar('galv',(x,3.74,2.394),(x,7.85,.443),.049)
        for i in range(3):
            z=deck+4.34*i
            if i:
                put('foodLime',L/2,1.929,z-.48,L,3.95,.454)
                put('chalk',L/2,3.832,z-.509,L,.273,1.327 if i==1 else .961)
                put('galv',L/2,3.844,z+.817 if i==1 else z+.45,L,.301,.084)
            start=z+(.864 if i==1 else .448 if i==2 else 0)
            for q in range(round(L/.874)+1):
                x=.15+q*(L-.3)/round(L/.874)
                if not i and abs(x-centre)<bay:continue
                put('galv',x,3.8,start,.043,.043,1.011)
            for q in range(5):
                for x,w in ((L/2,L),) if i else (((centre-bay)/2,centre-bay),((L+centre+bay)/2,L-centre-bay)):
                    put('galv',x,3.802,start+.207+q*.204,w,.055,.041 if q<4 else .069)
        # Deep square piers, guard rails and a translucent roof divided
        # into narrow bays by a pale concrete beam grid.
        for j in range(-7,8):
            if j==0:continue
            x=centre+j*bay
            if x<0 or x>L:continue
            put(tan,x,4.051,.1,.577,.776,16.244)
            put('foodStairStone',x,4.051,.099,.63,.842,.582)
            put('foodLime',x,2.151,15.744,.392,4.688,.522)
            for dz in [2.103,6.404,10.756,14.897]:
                put('foodFrame',x,4.452,dz,.589,.023,.034)
        put('foodLime',L/2,4.133,15.722,L,.455,.43)
        put(tan,L/2,4.423,15.82,L,.294,.541)
        for i in range(46):
            x=(i+.5)*L/46
            put('skylight',x,2.273,16.073,L/46-.069,4.081,.084)
            put('galv',x-L/92,2.26,15.94,.066,4.237,.21)
        for y in (.28,1.54,2.97,4.227):put('foodLime',L/2,y,15.86,L,.118,.194)
        # Blue arrow fascia with a circular seal beside it.
        z=deck+4.34-.41
        put('foodBlue' if west else 'foodBlueDeep',centre+.27,4.008,z,5.914,.115,1.079)
        b.quad('foodBlue',local(-3.34,4.064,z),local(-2.68,4.064,z),local(-2.68,4.064,z+1.079))
        word('chalk',name,centre+.27,4.097,z+.123,.837,1.21,'hei')
        for j in range(24):
            def pt(q,r):return local(-4.281+r*cos(q*pi/12),4.051,z+.546+r*sin(q*pi/12))
            b.quad('foodRose',pt(j,.301),pt(j,.424),pt(j+1,.424),pt(j+1,.301))
        # Grey and ochre paving with blue-grey bond bands.
        depth=12.28 if west else 9.94
        put('foodWalkStone',L/2,depth/2,.027,L+.621,depth,.071)
        for j in range(17):
            put('foodPaverStone',j*L/16,depth*.5,.099,.293,depth,.006)
        for j in range(4):
            put('foodPaverStone',L/2,depth*(j+.4)/4,.098,L,.292,.009)
        def palm(x,y,h):
            bar('foodBark',(x,y,.104),(x,y,h),.136,10)
            for k in range(12):
                z=h-1.45+k*.119
                bar('foodCedar',(x,y,z),(x,y,z+.058),.157,10)
            for j in range(14):
                a=j*2.4;u,v=cos(a),sin(a)
                rise=rng.uniform(.43,2.22);radius=rng.uniform(1.44,2.445)
                def Q(s,w=0,dz=0):
                    return (x+u*radius*s-v*w,y+v*radius*s+u*w,h+rise*s-1.4*s*s+dz)
                for k in range(7):bar('leaf2',Q(k/7),Q((k+1)/7),.017,3)
                for k in range(15):
                    t=.095+.055*k
                    d=.37*(sin(t*pi)**.65)
                    for side in (-1,1):
                        m=rng.choice(('leaf2','leaf5','leaf6','leaf7'))
                        points=[local(*q) for q in (Q(t),Q(t+.046),Q(t+.19,d*side,-d*1.041),Q(t+.179,d*side,-d*1.104))]
                        b.quad(m,*points)
            put('foodStairStone',centre+x,y,.112,1.35,1.35,.077)
            put('foodBark',centre+x,y,.192,1.206,1.206,.02)
        for j in (-3,-2,2,3):
            x=j*bay-.82
            if 1<centre+x<L-1:palm(x,5.72,rng.uniform(6.27,7.79))
        def cycle(x,y):
            body=rng.choice(('steelblue','foodRed','zinc','foodTea','jet','zinc'))
            for side in (-1,1):
                w=y+side*.565
                for j in range(18):
                    def rim(k):return (x,w+.312*cos(k*pi/9),.431+.312*sin(k*pi/9))
                    bar('jet',rim(j),rim(j+1),.029,4)
                    if j%3==0:bar('galv',(x,w,.431),rim(j),.008,3)
                bar(body,(x,w,.43),(x,y+side*.293,.913),.031)
                bar(body,(x,w,.43),(x,y,.411),.026)
            bar(body,(x,y-.293,.914),(x,y+.28,.901),.039)
            bar(body,(x,y-.293,.917),(x,y,.41),.035)
            bar(body,(x,y+.28,.9),(x,y,.41),.031)
            bar('galv',(x,y+.283,.9),(x,y+.293,1.179),.025)
            bar('jet',(x-.294,y+.293,1.167),(x+.294,y+.293,1.167),.028)
            put('jet',centre+x,y-.31,.921,.212,.28,.092)
            put('metal',centre+x,y+.61,.845,.318,.255,.227)
        for j in range(11):
            x=(1 if west else -1)*(bay+1.47+j*.909)
            if .67<centre+x<L-.56:
                cycle(x,rng.uniform(8.13,8.901))
    def roof(x,y,z,a):
        b.block('foodFacade',x,y,z,9.6,5.18,2.54,a)
        b.block('ceramic',x,y,z+2.53,10.1,5.63,.29,a)
        for j in range(4):
            xx=x+(j-1.5)*2.19*cos(a)
            yy=y+(j-1.5)*2.19*sin(a)
            b.block('zinc',xx,yy,z+2.82,1.715,2.65,.84,a)
            for k in range(6):
                b.block('slate',xx+(k-2.5)*.24*cos(a),yy+(k-2.5)*.24*sin(a),z+3.67,.118,2.4,.03,a)
    for _,name,flr,k,g,cent in pack['buildings']:
        if name not in HALLS:continue
        title,h,colour,accent,doors=HALLS[name]
        b=Batch()
        b.extrude(g,'foodFacade',-.044,h*4.76,'roof')
        ring=g[0][0][0]
        for j,(left,right) in enumerate(zip(ring,ring[1:]+ring[:1])):
            port=wall(*left,*right)
            centre=port[0]*doors[j] if j in doors else None
            if (title=='玫瑰园' and j==10) or (title=='紫荆园' and j==8):
                street(port,title,centre)
            else:
                facade(port,h,accent,centre,title)
                if centre:entry(port,centre,title,colour,11.4 if port[0]<20 else 14.8)
        roof(*cent,h*4.76,-.068 if '学生食堂' in name and '北区' not in name else .196)
        b.make('food',(title+' · ' if title else '')+name)

    def cylinder(b,x,y,r,base,top,mat,cap,segments=64):
        for i in range(segments):
            a=i*2*pi/segments
            c=(i+1)*2*pi/segments
            p=(x+r*cos(a),y+r*sin(a))
            q=(x+r*cos(c),y+r*sin(c))
            b.quad(mat,(*p,base),(*q,base),(*q,top),(*p,top))
            b.quad(cap,(x,y,top),(*p,top),(*q,top))

    # The faculty restaurant has a circular main dining hall and curved rear
    # volumes with a lower north-west tip, not a single rectangular block.
    for j,(cx,cy,r) in enumerate(lofts()):
        b=Batch()
        n=36 if j==0 else 44
        h=14.28 if not j else 14.12
        cylinder(b,cx,cy,r-.12,.018,h,'foodCedar' if j else 'foodFacade','roof',n)
        for i in range(n):
            a,c=2*pi*(i-.5)/n,2*pi*(i+.5)/n
            L,put,face,word,_=wall(cx+r*cos(a),cy+r*sin(a),cx+r*cos(c),cy+r*sin(c))
            mid=L*.5
            for z in [.0,4.76,9.52]:
                face('foodFrame',-.02,L+.02,.045,z+.52,3.62)
                face(rng.choice(['pane4','pane5','pane3','pane6']),.06,L-.06,.079,z+.64,3.26)
                put('galv',mid,.127,z+3.26,L,.095,.052)
                put('metal',mid,.138,z+.61,.066,.126,3.51)
                put('foodLime',mid,.132,z+4.036,L+.09,.433,.623)
                put('foodBronze',mid,.325,z+4.079,L+.11,.17,.106)
            put('foodStone' if not j else 'foodBrickFacade',0,.21,.46,.226,.5,13.7)
            if i%2==0:
                put('foodLime',0,.54,4.74,.107,.64,9.4)
        for z in (4.52,9.28,14.11):
            cylinder(b,cx,cy,r+.67,z,z+.284,'foodLime','slab',n*2)
        cylinder(b,cx,cy,r+.055,h+.09,h+.75,'stone','roof',n*2)
        cylinder(b,cx,cy,r+.171,h+.742,h+.859,'ceramic','slab',n*2)
        cylinder(b,cx,cy,r*.45,h+.86,h+1.7,'pane5','skylight',n)
        for i in range(n):
            a=i*2*pi/n
            b.block('zinc',cx+cos(a)*r*.45,cy+sin(a)*r*.45,h+.85,.115,.12,.886,a)
        cylinder(b,cx,cy,r*.458,h+1.674,h+1.814,'ceramic','slab',n)
        if not j:
            entrance=wall(cx-8.95,cy-r+.71,cx+8.95,cy-r+.71)
            entry(entrance,8.95,'桃李园餐厅','foodTimber',16.31)
            for side in (-1,1):
                for k in range(21):
                    xx=cx+side*(7.481-.085*k)
                    b.block('foodCedar',xx,cy-r-3.461,.46,.066,.228,3.53)
        b.make('food','桃李园 · '+('圆厅' if not j else '湖岸弧厅'))

    def wing(x,y,w,d,a,flr):
        b0=Batch()
        def local(u,v):return x+cos(a)*u-sin(a)*v,y+sin(a)*u+cos(a)*v
        b0.block('foodFacade',x,y,.01,w,d,flr*4.76-.01,a)
        b0.block('roof',x,y,flr*4.76,w,d,.06,a)
        return b0,[local(-w/2,-d/2),local(w/2,-d/2),local(w/2,d/2),local(-w/2,d/2)]
    for x,y,w,d,a,f,nm in [
        (94.92,567.64,54.57,15.38,16,3,'东翼'),
        (54,571.16,28,15.4,-19,3,'中庭'),
        (67,603.81,19.7,12.27,-17,2,'北端退台')]:
        b,ring=wing(x,y,w,d,radians(a),f)
        for p,q in zip(ring,ring[1:]+ring[:1]):
            facade(wall(*p,*q),f,'foodStone',None,'')
        if nm=='东翼':roof(x,y,4.76*f,radians(a))
        b.make('food','桃李园 · '+nm)
    b=Batch()
    # Concentric dining wing, 2/3 storeys in the general plan.
    for j in range(24):
        a,c=radians(31+j*5.5),radians(36.5+j*5.5)
        x,y=39.67,569.74
        r,R=20,33.8
        p,q,s,t=[(x+u*cos(v),y+u*sin(v)) for u,v in [(r,a),(R,a),(R,c),(r,c)]]
        floors=2 if j<5 or j>16 else 3
        h=floors*4.76
        b.quad('roof',(*p,h),(*q,h),(*s,h),(*t,h))
        for k,(l,m) in enumerate([(p,q),(q,s),(s,t),(t,p)]):
            if k in (0,2) and j not in (0,5,16,23):continue
            b.quad('foodFacade',(*l,.01),(*m,.01),(*m,h),(*l,h))
            if k in (1,3):
                wid,put,face,word,_=wall(*l,*m)
                for level in range(floors):
                    z=level*4.76
                    face('pane3',.04,wid-.04,.074,z+.935,3.14)
                    put('metal',wid*.5,.102,z+.93,.089,.128,3.18)
                    put('chalk',wid*.5,.236,z+4.1,wid+.1,.725,.319)
                    put('foodStone',0,.228,z,.25,.52,4.72)
                put('chalk',wid*.5,.097,h,wid+.1,.44,.474)
    b.make('food','桃李园 · 北侧弯廊')
    def keep_tree(t):
        x,y=t[:2]
        if -399<x<-301 and -631<y<-595:return False
        if -365<x<-336 and -599<y<-516:return False
        if -399<x<-302 and -152<y<-84:return False
        if 9<x<85 and 530<y<614:return False
        if 57<x<130 and 548<y<586:return False
        return True
    pack['trees'][:]=[t for t in pack['trees'] if keep_tree(t)]
