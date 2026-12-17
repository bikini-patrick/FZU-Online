"""Approximation from the local site plan in the Aug. 2025 public notice."""
from math import radians,cos,sin
ang=radians(16.8)
cs,sn=cos(ang),sin(ang)
# SW corner of each southern 13F wing in reference plan pixels.
parts65=[(713.15,1634.75,39.8),(732.65,1727.2,47.),(751.9,1820.1,54.2)]
def at(i,u,v):
    x,y,_=parts65[i]
    return 190.72+(x-1774)/1.43+u*cs-v*sn,110.30-(y-1475)/1.43+u*sn+v*cs

def zones(i):
    w=parts65[i][2]
    return [(0,0,w,19.7,13),(w-14.5,19.7,14.5,20.5,13),(0,19.7,9+3*i,20.5,1),
            (0,40.2,w-8,9.5,2),(w-14.5,40.2,14.5,15.4,2)]
def polys():
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    return [unary_union([Polygon([at(i,x+a,y+b) for a,b in [(0,0),(w,0),(w,d),(0,d)]]) for x,y,w,d,_ in zones(i)]) for i in range(3)]
def works(Batch,pack):
    b=Batch()
    for ring in pack['site65']:
        for j,(x,y) in enumerate(ring):
            from math import atan2,hypot
            X,Y=ring[(j+1)%len(ring)];a=atan2(Y-y,X-x);l=hypot(X-x,Y-y)
            if l<.02:continue
            b.block('hoard',(x+X)*.5,(y+Y)*.5,.22,l+.02,.125,2.22,a)
            b.block('ceramic',(x+X)*.5,(y+Y)*.5,2.4,l+.02,.17,.18,a)
            for j in range(1,1+int(l/4)):
                b.block('galv',x+4*j*cos(a),y+4*j*sin(a),.23,.18,.19,2.52,a)
    b.make('works','65号楼 · 临时围挡')
    for i,(_,_,width) in enumerate(parts65):
        b=Batch()
        def cube(m,x,y,z,w,d,h):b.block(m,*at(i,x,y),z,w,d,h,ang)
        for x,y,w,d,n in zones(i):
            H=49 if n==13 else 9.9 if n==2 else 6
            cube('bitumen',x+w*.5,y+d*.5,.26,w-3.5,d-3.7,H-.48)
            for k in range(n+1):
                z=0 if k==0 else 6+(H-6)*(k-1)/(n-1) if n>1 else 6
                cube('slab',x+w*.5,y+d*.5,z+.19,w,d,.295)
                if k and k<n:
                    for s in [-1,1]:
                        cube('reflector' if k%4==0 else 'galv',x+w*.5,y+d*.5+s*(d*.5+.19),z+.64,w,.067,.137)
                        cube('galv',x+w*.5+s*(w*.5+.19),y+d*.5,z+.64,.066,d,.15)
            for s in (-1,1):
                for j in range(round(w/3.6)+1):
                    cube('cap64',x+.28+j*(w-.56)/round(w/3.6),y+d*.5+s*(d*.5-.47),.26,.53,.88,H)
                for j in range(1,round(d/3.6)):
                    cube('cap64',x+w*.5+s*(w*.5-.44),y+.25+j*(d-.5)/round(d/3.6),.26,.82,.46,H)
            if n==13:
                cube('slab',x+w*.5,y+d*.5,H+.39,w*.23,5.2,4.0)
                cube('grey64',x+w*.5,y+d*.5,H+4.39,w*.23+.3,5.56,.25)
                for j in range(1,int(w/5)):
                    cube('zinc',x+j*5,y-1.05,.37,.077,.077,H+.54)
        if i>0:cube('slab',width-6,60.5,.23,8.5,12.0,5.95)
        o=b.make('works','65号楼 · %s座结构示意'%('北中南'[i]))
        o['状态']='校方公布主体结构封顶，2026年9月10日。施工构件概化。'
