"""Generate the outdoor pedestrian collision and ground-height map, without Blender.

The 8192 square raster stores decimetres in south-to-north rows, west to east.
255 marks obstacles, areas outside the model and terrain above the encoding limit.
Coordinates in metres use floor((x + 1024) * 4), floor((y + 1024) * 4).
"""
from math import atan2, cos, sin, pi, radians, ceil, floor
from pathlib import Path
import gzip
import json
import cv2
import numpy as np
from shapely.geometry import Polygon
from site64 import W
from views import stops
import lecture,colleges,shaowu,canteens,precincts

DATA = Path(__file__).resolve().parents[1] / 'data'
N = 8192
PPM = 4
VOID = 255
OFFSET = N // 2
SHIFT = 4


def frame(x,y,a):
    c,s=cos(a),sin(a)
    return lambda u,v: (x+u*c-v*s,y+u*s+v*c)


def T(x,y):
    return 190.72+x*.95844-y*.28530,110.30+x*.28530+y*.95844


L=frame(190.72,110.30,radians(16.7))
J=frame(547.37,365.55,atan2(34.36,116))


def pixel(p):
    return floor(OFFSET+p[0]*PPM), floor(OFFSET+p[1]*PPM)


def contour(xy):
    return np.rint((np.asarray(xy)*PPM+OFFSET-.5)*(1<<SHIFT)).astype(np.int32)


def sample(grid,p):
    c,r=pixel(p)
    return int(grid[r,c])


class Grid:
    def __init__(self):
        self.floor=np.full((N,N),VOID,np.uint8)
        self.solid=np.zeros_like(self.floor)

    def fill(self,rings,z=None, *, clear=False):
        image=self.solid if z is None else self.floor
        value=(0 if clear else 1) if z is None else round(z*10)
        cv2.fillPoly(image,[contour(r) for r in rings],value,shift=SHIFT)

    def rect(self,F,x,y,w,d,z=None, *, clear=False):
        self.fill([[F(x+i*w*.5,y+j*d*.5) for i,j in
                    ((-1,-1),(1,-1),(1,1),(-1,1))]],z,clear=clear)

    def disc(self,p,r):
        cv2.circle(self.solid,pixel(p),ceil(r*PPM),1,-1)

    def land(self,pack):
        self.xuefu=pack["xuefu"]["profiles"]
        # Paint solid surfaces in elevation order. Open water has no surface,
        # except the actual bridges, causeways and perimeter masonry in the model.
        for group,name,mat,lo,z,geo in sorted(pack['layers'],key=lambda v:v[4]):
            if name in ('东门 · 绿岛','广场石刻','浅色水岸','沙盘切面','下承板','金属镶边') or lo>=2.2:
                continue
            if group=='axis' and (name.startswith('嘉锡大道 · 花坛') or name=='绿篱'):
                continue
            if mat=='water':continue
            if (group=='works' or z>.45 and name not in ('思勤湖 · 步桥','广场叠台')
                or name=='Athletics_PoolWater'):
                for rings,_ in geo:self.fill(rings)
            elif mat not in ('line','foam') or name=='Athletics_GoalPosts':
                for rings,_ in geo:self.fill(rings,z)
        for _,grid in pack['terrain']:
            # Six-metre model grid resampled at the centre of each pixel.
            points=np.asarray(grid,np.float32)
            x,y=points[0,0,:2]*PPM+OFFSET-.5
            dx=(points[0,1,0]-points[0,0,0])*PPM
            dy=(points[1,0,1]-points[0,0,1])*PPM
            c,r=max(0,floor(x)),max(0,floor(y))
            w=min(N-c,ceil(x-c+dx*(points.shape[1]-1))+1)
            h=min(N-r,ceil(y-r+dy*(points.shape[0]-1))+1)
            z=cv2.warpAffine(points[:,:,2],np.float32([[dx,0,x-c],[0,dy,y-r]]),(w,h))
            region=self.floor[r:r+h,c:c+w]
            np.maximum(region,np.clip(np.rint(z*10),0,VOID).astype(np.uint8),out=region)

    def approaches(self,pack):
        # Replay the exact generated paths and planted areas in the pedestrian map.
        # Draw approaches before steps so the higher entry platforms take precedence.
        import frontages
        class Footpaths:
            def block(_,mat,x,y,z,w,d,h,a):
                if mat=='gardenGranite':self.rect(frame(x,y,a),0,0,w,d)
                if mat=='paving':self.rect(frame(x,y,a),0,0,w,d,z+h)
            def quad(_, *ignored):pass
            def make(_, *ignored):pass
        frontages.build(Footpaths,pack)

    def buildings(self,pack):
        for block in pack['buildings']:
            _,name,_,kind,geo,_=block
            if colleges.handles(*block) or lecture.passage(name) or name=='桃李园餐厅' and canteens.handles(*block):continue
            if kind in ('podium','res64'):
                continue
            for rings,_ in geo:
                shell=Polygon(rings[0],rings[1:]).buffer(1.42 if kind=='dorm' else .53)
                for p in getattr(shell,'geoms',(shell,)):
                    self.fill([p.exterior.coords,*[hole.coords for hole in p.interiors]])
                for ring in rings:
                    edges=[(complex(*a),complex(*b)-complex(*a))
                           for a,b in zip(ring,ring[1:]+ring[:1])]
                    longest=max(abs(d) for _,d in edges)
                    for a,d in edges:
                        width=abs(d)
                        if width<12 or kind=='villa':continue
                        f=frame(a.real,a.imag,atan2(d.imag,d.real))
                        if kind=='dorm':
                            if width!=longest:continue
                            count=max(1,round((width-.65)/3.63))
                            centre=.32+(count//2+.5)*(width-.64)/count
                            self.rect(f,centre,-1.21,4.1,1.53)
                            for depth in (2.94,3.83):
                                for side in (-1,1):
                                    self.disc(f(centre+side*2.05,-depth),.21)
                        elif width>22:
                            for side in (-1,1):
                                self.disc(f(width/2+side*2.24,-2.04),.21)
        for section in (colleges,shaowu,canteens):
            for poly in section.footprints():
                shell=Polygon(poly).buffer(.38)
                self.fill([shell.exterior.coords])
        self.rect(lecture.axial,-2,0,71,32)
        self.rect(lecture.axial,61.3,0,10,10)
        self.rect(lecture.axial,38.58,0,11.4,15.4,clear=True)
        for j in range(26):self.rect(lecture.axial,43.76-j*.401,0,.41,15.8,.30+j*.151)
        # Accessible centre of the chemistry stairs
        C=colleges.W
        self.rect(C,-97.2,269.5,18.6,16.12,clear=True)
        self.rect(C,-89.5,269.5,6.0,16.4,.20)
        self.rect(C,-9.72,332,10.36,10.5,clear=True)
        self.rect(C,-9.72,327,10.36,5.6,.21)
        self.rect(C,-97.3,269.5,2.47,16.32,2.24)
        self.rect(C,-104.78,269.5,3.9,16.31,4.25)
        for i in range(13):
            self.rect(C,-96.26+.357*(i+.5),269.5,.37,16.41,.21+(13-i)*.154)
            self.rect(C,-103+.357*(i+.5),269.5,.37,16.41,2.24+(13-i)*.154)
        for i in range(22):self.rect(C,-9.72,337.12-i*.36,10.36,.37,.24+(22-i)*.154)
        self.rect(C,-9.72,338.32,11.1,1.98)
        self.rect(C,-17.47,338.49,4.52,3.55)
        self.rect(C,585.25,487,11.5,58)
        self.rect(C,598,487,14,25)
        self.rect(C,571.5,487,19,36,.22)
        self.disc(C(462,528),3.45)
        for i in range(4):self.rect(C,578.052+.216*i,487,5.151-.432*i,23.64,.363+i*.145)
        self.rect(lecture.axial,100,0,70,8.8,.16)
        canteens.navigation(self,pack)
        # Jinjiang: the upper storeys overhang a recessed glazed ground floor.
        self.rect(J,0,0,110.3,84.85)
        for x,y,w,d in [(-7.,-62.2,18.,27.6),(-5.,-87.65,5.4,23.3),(0.,55.92,10.,14.8)]:
            self.rect(J,x,y,w,d,.09)
        for k in range(4):
            self.rect(J,-7,-44.24,15.5-k*.54,8.54-k*.87,.143+.073*k)
        for side in (-1,1):
            self.rect(J,side*38,-43.3,10.2,4.3)
            self.rect(J,-7+side*7.1,-45.7,.98,2.2)
            for k in range(12):self.rect(J,side*58,91*(k/11-.5),1.,1.)
            for k in range(15):
                x=116*(k/14-.5)
                if side<0 and abs(x+7)<7:continue
                self.rect(J,x,side*45.5,1.,1.)
        for x,y,w,d in [(-32,-55.5,19.8,4.46),(18,-55.5,19.8,4.46),
                        (-36,55.,13.7,3.9),(38,55.,13.7,3.9)]:
            self.rect(J,x,y,w,d)
            if y<0:
                for sign in (-1,1):self.rect(J,x+4.1*sign,-52.68,2.3,.63)
            else:
                self.rect(J,x,52.32,2.3,.63)
        for x in (-15.32,1.32):
            for y in ((-55,-62) if x<0 else (-55,-72,-79)):self.disc(J(x,y),.14)

    def library(self):
        # Four ground floor wings, projecting piers, clock tower and core.
        for wing in [[(6,-68),(70,0),(33,0),(6,-27)],
                     [(64,12),(0,69),(0,36),(37,12)],
                     [(-12,63),(-63,12),(-42,12),(-12,42)],
                     [(-71,0),(-3,-66),(-3,-25),(-28,0)]]:
            self.fill([[L(*p) for p in wing]])
            a,b=[complex(*p) for p in wing[:2]]
            f=frame(a.real,a.imag,atan2((b-a).imag,(b-a).real))
            self.rect(f,abs(b-a)/2,-1,abs(b-a)+.25,2.1)
        self.rect(frame(*L(-17,51),radians(61.7)),0,0,10.05,10.05)
        self.fill([[L(*p) for p in [(-42,0),(-27,0),(-3,-25),(-3,-47),
                  (6,-47),(6,-27),(33,0),(41,0),(41,12),(37,12),(0,36),
                  (0,46),(-12,46),(-12,42),(-42,12)]]])
        # Only the outdoor gallery up to the glass doors is open to visitors.
        self.rect(L,28.15,6,27.55,10.37,clear=True)
        self.rect(L,28.15,6,27.55,10.37,4.95)
        for sign in (-1,1):
            self.rect(L,23.96,6+sign*3.55,.75,3.34)
            self.rect(L,57.61,6+sign*5.37,5.66,1.57)
        for a,b,ang,w in [(41,6,0,11.9*.792),(-42,6,pi,11.9*.717),
                          (1.5,-47,-pi/2,8.9*.717),(-5.8,46,pi/2,11.4*.717)]:
            f=frame(*L(a,b),radians(16.7)+ang)
            for k in range(30):
                r=k*.4+(1.86 if k>=15 else 0)
                t=2.26 if k==14 else .4
                self.rect(f,r+t/2,0,t,w,4.96-.16*k)
            for sign in (-1,1):self.rect(f,6.93,sign*(w*.5+.12),13.86,.34)
        for sign in (-1,1):
            self.rect(T,74*sign,-4.7,6.,4.4)
            self.rect(T,71*sign,15.1,7.6,3.45)
            self.rect(T,73.6*sign,-11.6,2.28,.68)
            for u,v in ((73,-1.48),(77,-1.48),(66.1,13.63),(77,13.63)):
                self.disc(T(sign*u,v),.15)
        for i in range(16):
            if i%4:
                f=frame(190.72,110.3,pi*i/8+.292)
                self.rect(f,77.4,0,1.86,6.3)

    def avenue(self):
        self.rect(T,453.54,0,80.94,65,.228)
        self.rect(T,454,0,13,26)
        self.rect(T,439,0,6.6,39.4)
        import eastgate,plaza_furniture
        eastgate.collisions(self,T)
        plaza_furniture.collisions(self,J)
        for x in (-21.35,7.35):self.disc(J(x,-54.6),.14)
        self.rect(T,134,0,31,14.30)
        for s,x,y,u,v,z in self.xuefu:
            if abs(s)>=50 and s%24==0:
                for a in [-17,17]:self.disc((x+a*(u-x),y+a*(v-y)),.15)
        for side in [-20,20]:
            s,x,y,u,v,z=self.xuefu[205+side]
            for a in [-24,-15,15,24]:self.disc((x+a*(u-x),y+a*(v-y)),.15)
        for radius,z in [(7.92,.56),(7.4,.82)]:
            self.fill([[T(98+radius*cos(j*pi/32),radius*sin(j*pi/32))
                        for j in range(64)]],z)
        for side in (-1,1):
            self.rect(T,134,side*16.025,31,5.95)
            for j in range(16):
                self.disc(T(153+j*17,side*15.7),.16)
            for other in (-1,1):self.rect(T,98+other*10.24,side*10.24,5.78,5.78)
            # Close the narrow construction seam where the first tread meets the plaza.
            self.rect(T,118.58,side*10.1,.49,5.45,.31)
            for i in range(6):
                x=175+42*i
                self.rect(T,x,0,35.94,11.85)
                for k in range(6):self.rect(T,x-15+k*6,side*12.4,4.68,2.68)
                if i%2==0:self.rect(T,x+15,side*14.52,2.25,.64)

    def residence(self):
        # The opening under the elevated ribbon is walkable at ground level.
        for x1,y1,x2,y2 in [(-56.4,-42.55,0,-24.25),(-42.3,24.25,0,42.55),
                            (-42.3,-18.5,-24,10.3),(-35,-24.25,-31.25,24.25),
                            (-11.1,-24.25,.61,-17.2),(-11.1,-4.2,.61,24.25)]:
            self.rect(W,(x1+x2)/2,(y1+y2)/2,x2-x1,y2-y1)
        for u,v,w,d in [(-17,-11,7.9,9),(-16,15,8.4,12),
                        (12.3,-27.5,.23,25),(12.3,22.5,.23,45),
                        (2.7,21.1,2.1,16.8)]:
            self.rect(W,u,v,w,d)
        for y in (-27,31.2):
            for j in range(3):self.rect(W,.88-j*.225,y,1.84-j*.45,7.22,.23+j*.136)
        for v in (-35,-25,8,18,33):
            self.rect(W,2.65,v,.75,2.31)
        self.fill([precincts.parking().exterior.coords])
        for i in range(38):
            v=-37+i*1.98
            if not -15<v<5:self.disc(W(.58,v),.18)

    def shoreline(self):
        walk=[(393,-469),(405,-469),(428,-457),(455,-442),(466,-436),
              (474,-424),(469,-401)]
        for a,b in [*zip(walk,walk[1:]),((453,-443),(443,-425))]:
            d=complex(*b)-complex(*a)
            self.rect(frame(*a,atan2(d.imag,d.real)),abs(d)/2,0,abs(d)+.5,4.3,.91)
        for x,y,r in [(427,-456,5.9),(444,-427,9.5),(466,-436,6.3),(474,-424,4.6)]:
            pts=[(x+r*cos(pi*j/4),y+r*sin(pi*j/4)) for j in range(8)]
            self.fill([pts],1.21)
            for j in range(8):
                self.disc((x+r*.77*cos(pi*j/4),y+r*.77*sin(pi*j/4)),.26)

    def finish(self,pack):
        for x,y,_ in pack['streetlights']:self.disc((x,y),.14)
        # Follow the transplanted museum trees and the off-site tree belt from build.py.
        reloc={(553.65,305.46):(74,-4.7),(555.46,296.4):(71,15.1),
               (563.61,289.48):(-74,-4.7),(528.59,422.34):(-71,15.1),
               (539.04,419.97):(-74,-10.6)}
        with gzip.open(DATA/'belt.gz','rt',encoding='utf-8') as f:
            belt=json.load(f)
        for x,y,z,h,k,a in pack['trees']+belt:
            if (x,y) in reloc:
                x,y=T(*reloc[x,y])
                h=12.85
            self.disc((x,y),max(.25,h*.043))
        # Add 25 cm of clearance for the pedestrian camera. Discard any islands
        # that cannot be reached from the library in <= 40 cm increments.
        self.solid[self.floor==VOID]=1
        cv2.dilate(self.solid,np.ones((3,3),np.uint8),dst=self.solid)
        mask=cv2.copyMakeBorder(self.solid,1,1,1,1,cv2.BORDER_CONSTANT,value=1)
        n,_,_,_=cv2.floodFill(self.floor,mask,pixel(stops[0][2]),0,4,4,
                              flags=4 | cv2.FLOODFILL_MASK_ONLY | (2 << 8))
        print('Reachable',round(n/PPM**2),'m2')
        self.floor[mask[1:-1,1:-1]!=2]=VOID
        return self.floor


def check(grid):
    assert grid.shape==(N,N) and grid.dtype==np.uint8
    for label,key,p,*_ in stops:
        value=sample(grid,p)
        print(key,p[:2],value)
        assert value!=VOID and 1.43 < p[2]-value*.1 < 1.98, key
    for label,f,a,b in [('east stair',lambda x:L(x,6),62,15),
                        ('gate north',lambda x:T(x,29.7),490,415),
                        ('gate south',lambda x:T(x,-29.7),490,415),
                        ('sundial',lambda x:T(x,0),110,104),
                        ('south bridge',lambda x:T(x,-10.1),116,152),
                        ('north bridge',lambda x:T(x,10.1),116,152),
                        ('north avenue',lambda x:T(x,8.5),152,427),
                        ('south avenue',lambda x:T(x,-8.5),152,427),
                        ('chem',lambda x:colleges.W(x,269.5),-87,-105),
                        ('civil',lambda x:colleges.W(-9.72,x),323,336.6),
                        ('lecture',lambda x:lecture.axial(x,0),46,34),
                        ('electric',lambda x:colleges.W(x,487),574,578.85),
                        ('zijing',lambda x:(-383.96559+.078590*x,-606.11448+.996907*x),0,9),
                        ('rose',lambda x:(-321.93992+.044121*x,-609.24548+.999026*x),0,9),
                        ('64 lobby',lambda x:W(x,-10),14,-12)]:
        levels=[sample(grid,f(t)) for t in np.linspace(a,b,round(abs(a-b)*16))]
        print(label,'min',min(levels),'max',max(levels),'step',max(abs(np.diff(levels))))
        assert VOID not in levels and max(abs(np.diff(levels)))<=4, label
        if label=='sundial':
            assert levels[-1]==8
        elif label=='east stair':
            assert levels[-1]==50 and min(np.diff(levels))>=0
        elif 'bridge' in label:
            assert max(levels)==20
    for p in [L(12,6),L(33,-10),J(0,-34),T(98,0),T(135,0),T(180,0),
              T(454,0),W(-5,0),W(35,0),(-1023,-1023)]:
        assert sample(grid,p)==VOID,p


def main():
    with gzip.open(DATA/'quads.gz','rt',encoding='utf-8') as source:
        pack=json.load(source)
    nav=Grid()
    nav.land(pack)
    nav.approaches(pack)
    nav.buildings(pack)
    nav.library()
    nav.avenue()
    nav.residence()
    nav.shoreline()
    result=nav.finish(pack)
    check(result)
    encoded=gzip.compress(result.tobytes(),compresslevel=6,mtime=0)
    assert gzip.decompress(encoded)==result.tobytes()
    (DATA/'walk.bin.gz').write_bytes(encoded)
    print('walk.bin.gz',len(encoded),'bytes')


if __name__=='__main__':
    main()
