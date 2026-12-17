"""Shared, metre-scale campus trees. Independent seeds keep site planting stable."""
from math import sin, cos, pi, sqrt
from random import Random

_BASE = ['437955','78974B','628447','829B51','547C40',
         '36684C','497A46','799044','406E49','628749',
         '447D4A','58875B','9CA448','B4A850','BE7940']


def _tone(h, gain, warm):
    return ''.join('%02X' % min(255, int(int(h[2*i:2*i+2],16)*gain + w))
                   for i,w in enumerate((warm,warm*.6,0)))


EXTRA_PALETTE = {f'leaf_{i}_{j}':_tone(h,g,w) for i,h in enumerate(_BASE)
                 for j,(g,w) in enumerate(((.79,0),(1,0),(1.13,11)))}


def crown(i,Batch):
    b = Batch()
    rng = Random(33477+i)
    r = rng.uniform
    colors = [f'leaf_{i}_{j}' for j in range(3)]
    tau = 2*pi

    def move(p,a,d,z=0):
        return p[0]+d*cos(a),p[1]+d*sin(a),p[2]+z

    def loop(points):
        k = len(b.v)
        b.v.extend(points)
        return list(range(k,len(b.v)))

    def join(p,q,m):
        for k in range(len(p)):
            b.face(m,(p[k-1],p[k],q[k],q[k-1]))

    def branch(steps,n=6):
        last = None
        for p,w in steps:
            ring = loop(move(p,a*tau/n,w) for a in range(n))
            if last is not None:
                join(last,ring,'bark')
            else:
                b.face('bark',tuple(reversed(ring)))
            last = ring
        b.face('bark',tuple(last))

    def palm():
        # Arching feather fronds, with overlapping folded pinnae on a central rib.
        steps = [((.24*sin(t*.17),.13*sin(.3*t),t),w)
                 for t,w in [(-.38,.39),(.27,.28),(1.6,.21),(4.6,.18),
                             (6.3,.16),(6.9,.27),(7.35,.19),(7.73,.13)]]
        branch(steps,10)
        origin = steps[-1][0]
        for j in range(20):
            k = j/19
            a = j*2.4+r(-.21,.21)
            length = 3.28-2.38*k**3+r(-.2,.15)
            lift = 1.6+2.45*k
            bend = 3.64-2.07*k
            m = colors[0 if j<5 else 1 if j<17 else 2]

            def vein(t,off=0,drop=0):
                p = move(origin,a,length*t,lift*t-bend*t*t-drop)
                return move(p,a+pi/2,off)

            for h in range(17):
                t = h/17
                u = (h+1)/17
                b.quad(m,vein(t,-.04),vein(u,-.03),vein(u,.03),vein(t,.04))
                if h<2:
                    continue
                for side in (-1,1):
                    w = (.12+.52*sin(pi*t))*(1-.38*k)*r(.84,1.12)
                    d = w*r(.36,1.18)
                    tip = vein(t+.12,side*w,d)
                    mid = vein(t+.07,side*w*.54,d*.19)
                    for root,nextp in [(vein(t),vein(u))]:
                        b.quad(m,root,nextp,mid)
                        b.quad(m,nextp,tip,mid)
                        b.quad(m,tip,root,mid)

    def tuft(p,a,w,h,bright):
        # Irregular whorls, darker on the underside. Peripheral shoots share
        # attachment points with the crown to keep the silhouette continuous.
        n = 8
        foot,top = loop([move(p,a,-.15*w,-h*.82),move(p,a,.21*w,h)])
        rings = []
        for j,(z,rad) in enumerate([(-.53,.72),(.02,1),(.55,.76)]):
            ring = loop(move(p,a+q*tau/n+.22*(j%2),w*rad*r(.79,1.19),
                             h*(z+r(-.15,.15))) for q in range(n))
            if rings:
                join(rings[-1],ring,colors[bright if j==2 else 1])
            rings.append(ring)
        for q in range(n):
            b.face(colors[0],(foot,rings[0][q],rings[0][q-1]))
            b.face(colors[bright],(top,rings[2][q-1],rings[2][q]))
            ang = a+q*tau/n
            root = b.v[rings[1][q]]
            # Small lateral clusters break the outer edge of each larger mass.
            center = move(root,ang,-w*.075,h*.06)
            scale = r(.23,.44)
            base,peak = loop([move(center,ang,0,-scale*h),
                              move(center,ang,.08*w,scale*h*r(.92,1.42))])
            points = loop(move(center,ang+j*tau/5,w*scale*r(.78,1.18),
                               h*r(-.1,.1)) for j in range(5))
            for j in range(5):
                b.face(colors[0],(base,points[j],points[j-1]))
                b.face(colors[rng.choice((1,1,bright))],(peak,points[j-1],points[j]))
            start = b.v[peak] if q%2 else b.v[rings[2][q]]
            for side in (-1,0,1):
                axis = ang+side*.96+r(-.28,.28)
                length = w*r(.23,.47)
                ridge = move(start,axis,length*.53,h*r(.07,.17))
                tip = move(start,axis,length,h*r(-.06,.22))
                m = colors[rng.choice((1,bright,bright))]
                left = move(ridge,axis+pi/2,.2*length)
                right = move(ridge,axis-pi/2,.2*length)
                b.quad(m,start,right,tip)
                b.quad(m,start,tip,left)

    def hardwood():
        slim = i in (3,8,9)
        broad = i in (0,4,6,11)
        radius = 1.95 if slim else 3.40 if broad else 2.95
        phase = r(0,tau)
        def stem(z):
            return (.22*sin(z*.52),.16*(cos(z*.48)-1),z)
        branch([(stem(t),w) for t,w in [(-.42,.41),(.55,.257),(2.45,.204),
                                        (4.6,.158),(6.35,.092),(8.8,.049)]],8)
        for j in range(13):
            t = j/12
            a = phase+j*2.4+r(-.16,.16)
            z = (4.18 if slim else 5.10 if broad else 4.69)
            z += (8.91-z)*t+r(-.31,.31)
            if slim:
                width = radius*(.49-.12*t)
                arm = radius*(.61-.49*t)
            else:
                width = radius*r(.36,.45)
                arm = radius*(.66-.53*t**2.4)*r(.9,1.09)
            start = stem(z-r(1.58,2.72))
            end = move(stem(z),a,arm)
            elbow = move(start,a+r(-.35,.35),arm*.55,(z-start[2])*.4)
            branch([(start,.118-.056*t),(elbow,.083-.039*t),(end,.034)],5)
            tuft(end,a,width,r(1.19,1.52) if slim else r(.98,1.33),2 if t>.50 else 1)

    if i==10:
        palm()
    else:
        hardwood()
    return b.make('trees','林冠 %02d'%i,(0,0,0),True)
