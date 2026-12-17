"""Shared camera definitions. World coordinates are east, north, up in metres."""
from math import cos,sin,radians,atan2,dist
from site64 import W
def T(u,v,z):return (190.72+u*.95844-v*.28530,110.30+u*.2853+v*.95844,z)
def B(u,v,z):return (*W(u,v),z)
# title / id / tripod / aim / field camera / lens / target / 360 mm equiv FOV
stops=[
 ('图书馆','Library',T(86,6,1.94),T(46,6,10.0),T(86,4.7,2.28),22,T(46,6,11.95),77),
 ('日晷','Sundial',T(104,0,2.51),T(98,0,1.93),T(105.85,-.84,4.13),18,T(98,0,2.45),86),
 ('晋江楼','Jinjiang',(566.5,277.45,1.91),(539.7,363.3,31),(584.5,187.5,39),27,(539.7,363.28,41),96),
 ('东门','Gate',T(477,-5,1.94),T(452,0,3),T(484,-13,3.1),27,T(450,0,3.64),80),
 ('嘉锡大道','Avenue',T(208,8.5,1.94),T(55,7,12),T(202,-7,4.1),41,T(50,4.2,10.7),74),
 ('思勤湖','Lake',T(134,10.1,3.66),T(43,1,10.4),T(139,12.5,6.5),34,T(40,3,12),79),
 ('64 号楼','Residence64',B(14,1,1.84),B(-10,0,11),B(63,-9,6.3),23,B(-6,0,22.5),95)]
extra=[
 ('DialDetail',T(103.8,-.48,9.7),T(99.05,0,1.92),21.5),
 ('TowerClose',(556.32,300,2.34),(550,319,7.5),21),
 ('Campus',(960,-1120,485),(0,-15,5),31),
 ('Reading',T(79,6,2.4),T(43,6,8),24),
 ('SouthLake',B(55,21,3),B(-10,0,17.5),31)]
from colleges import W as Cxy
from shaowu import local as Sxy
from lecture import axial as Lxy
def P(fn,x,y,z):return (*fn(x,y),z)
def C(x,y,z):return P(Cxy,x,y,z)
def S(x,y,z):return P(Sxy,x,y,z)
def L(x,y,z):return P(Lxy,x,y,z)
stops[3]=('东门','Gate',T(476,-1.2,1.92),T(453,0,2.85),T(484.2,-1.7,2.25),27.8,T(452,0,3.05),88)
stops.extend([
 ('紫金学院','Zijin',(193.24,602.16,1.87),(175.2,631.22,9.0),(193.24,602.16,3.75),23,(175.2,631.22,9.0),87),
 ('化学学院','Chemistry',(-136.79,240.42,1.88),(-181,227.48,8.5),(-136.79,240.42,2.9),23,(-181,227.48,8.5),80),
 ('计算机学院','Computing',C(634,245.5,1.81),C(630,269,11.75),C(640,243.8,6.45),15.9,C(633,268,11.66),91),
 ('邵武楼','Shaowu',S(62,-19,1.88),S(24,0,26),S(112,-74,44),22.35,S(-2,2,29.4),101),
 ('公共教学楼','Teaching',L(79,-7,1.89),L(29,0,8.42),L(248,-12,73),23,L(38,7,13),93),
 ('紫荆园与玫瑰园','Dining',(-351.5,-624.6,1.79),(-351,-565,9.2),(-351.5,-628.5,4.4),13,(-351,-560,7.4),108),
 ('丁香园与京元','NorthDining',(-351,-82,1.88),(-346,-144,6.5),(-351,-82,4.6),16,(-346,-144,6.5),101),
 ('桃李园','Taoli',(46,530,1.94),(42,571,8.5),(66,511,9.4),27,(45,573,6.9),96),
 ('土木学院','Civil',C(6,311,1.85),C(7,344,9.2),C(-5,292,4.8),24,C(5,344,9.2),91)])
stops.append(('紫荆园南门','CanteenClose',(-392,-621.3,1.87),(-379,-599,7.65),(-392,-621.3,3.1),19,(-379,-599,7.6),92))
stops.extend([
 ('电气学院','Xinchulou',C(547,487,1.84),C(581,487,10.68),C(544,480,4.6),19,C(581,487,10.78),92),
 ('机械学院','Mechanics',C(449,532,1.84),C(480,545,7.9),C(442,521,5.7),22,C(476,547,8.6),96)])
extra.extend([
 ('GateOblique',T(474.8,-13.5,2.46),T(451,0,2.17),32),
 ('GateWide',T(492.1,0,3.3),T(444,0,4.3),25),
 ('ShaowuEast',S(61,-14,3.27),S(36,1,9.5),17),
 ('ChemistryCourt',C(-59,261,4.8),C(-111,273,8.05),25.5),
 ('Rose',(-319,-624,2.85),(-315,-594,7.9),21),
 ('Bauhinia',(-364,-624,3.6),(-385,-593,7.42),21),
 ('Clove',(-391,-111,3.1),(-387,-146,5.53),23.1),
 ('Jingyuan',(-355,-99,3.49),(-321,-134,5.9),24),
 ('TeachingHall',L(56.4,-3.8,2.64),L(34,0,8.3),19.8),
 ('Engineering',C(564,480,67),C(627,382,6),29),
 ('NorthCampus',C(311,215,184),C(392,553,0),28),
 ('WestCampus',C(142,252,143),C(-89,283,3.6),26),
 ('Mechanical',C(428,520.9,10.2),C(475,547,8.3),25),
 ('Physics',C(622,343,3.5),C(616,373,9.27),17),
 ('Electrical',C(537,488,12.41),C(582,487,11.85),22),
 ('Architecture',C(68,339,6.13),C(82,384,9.97),24)])

def make(camera,sc):
    def frame(n,eye,target,lens,roll=0):
        return camera(n,target,[a-b for a,b in zip(eye,target)],lens,radians(roll),True)
    for label,id,p,t,eye,lens,look,fov in stops:
        o=frame('View_'+id,eye,look,lens,-6 if id=='Library' else 0)
        if id=='Gate':main=o
        o=frame('Pano_'+id,p,(*t[:2],p[2]),22)
        o.data.type='PANO';o.data.panorama_type='EQUIRECTANGULAR'
        o.data.clip_start=.09
        o['观景点']=label
    for n,e,t,l in extra:frame('View_'+n,e,t,l)
    sc.camera=main
    return main
