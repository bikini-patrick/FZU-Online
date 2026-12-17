"""Map in metres, east/north. Supplement missing OSM blocks by tracing FZU's public plan."""
from osm import *
from shapely.affinity import affine_transform,rotate,translate
from shapely.geometry import box
from math import *
def xy(a,b):return 190.72+(a-1774)/1.43,110.30-(b-1475)/1.43
def project(p):return affine_transform(p,[1/1.43,0,0,-1/1.43,*xy(0,0)])
def rect(x,y,w,h,a=0):
    return project(rotate(box(x-w/2,y-h/2,x+w/2,y+h/2),a,origin=(x,y)))
def path(*args):return LineString([xy(*p) for p in zip(args[::2],args[1::2])])
def poly(*args):return Polygon(path(*args)).buffer(0)
def disk(x,y,r):return Point(xy(x,y)).buffer(r/1.43,quad_segs=16)
def geom(i):return Polygon(data[i][0]).buffer(0)
def academic():
    B=[]
    def put(n,p,f,k='school'):B.append((n,p,f,k))
    def bl(n,x,y,w,h,a,f,k='school'):put(n,rect(x,y,w,h,a),f,k)
    # OSM footprints in the north science precinct. Low links have distinct rooflines.
    for i in range(330,355):
        if i in (332,333):continue
        nm={337:'紫金矿业学院',346:'圆形阶梯教室',340:'学院连廊'}.get(i,'北区院系楼 '+str(i-329).zfill(2))
        f={330:4,331:3,334:4,335:4,336:5,337:5,338:5,339:5,340:2,341:5,342:5,343:5,346:2,348:4,352:2,353:2,354:2}.get(i,4)
        s=geom(938330000+i)
        if i==335:s=s.difference(rect(2097,477,48,26,-16))
        if i==337:s=s.difference(rect(1730,706,21,25,-16)).difference(rect(1777,691,23,27,-16))
        put(nm,s,f,'science')
    for i in [495429012,495429014,495429016,495429020]:
        put(data[i][1].get('name','化学实验楼'),geom(i),6,'science')
    bl('实验北楼',1426,909,105,33,-16,5)
    put('桃李园餐厅',unary_union([disk(1558,818,35),rect(1567,795,88,36,-28),rect(1637,821,78,22,-16)]),3,'public')
    for j in range(5):
        bl('西区实验组团 '+str(j+1),1164+j*20,1296+j*73,127,24,-16,5,'science')
        if j!=4:bl('实验组团连廊 '+str(j+1),1120+j*20,1348+j*73,14,52,-16,3)
    for j in range(3):bl('实验翼楼 '+str(j+1),1283+j*20,1278+j*75,56,29,-16,4)
    bl('实验东翼',1315,1352,26,109,-16,3)
    # Main lecture halls, four groups around an arc, with transverse links.
    for i in range(357,362):put('西教学楼 '+str(i-356),geom(938330000+i),5 if i<360 else 2,'teach')
    bl('教学西一阶梯厅',1412,1435,29,24,2,2,'hall')
    bl('教学西二阶梯厅',1409,1506,30,20,-3,2,'hall')
    for i,(x,y,w,h,a) in enumerate([(1477,1311,104,32,32),(1544,1239,101,29,45),(1604,1207,76,18,59),(1654,1187,70,18,71),(1702,1177,70,18,83),(1773,1173,72,18,95)]):
        bl('公共教学楼 · 扇区 '+str(i+1),x,y,w,h,a,4 if i==0 else 5,'teach')
    for j,coords in enumerate([(1516,1220,1576,1173,1640,1147,1702,1138,1795,1139),(1583,1259,1617,1234,1666,1215,1711,1205,1778,1207)]):
        put('弧形教学连廊 '+str(j+1),path(*coords).buffer(5.3,cap_style=2,join_style=2),4+j,'teach')
    for j,(x,y,a) in enumerate([(1577,1149,-30),(1638,1128,-18),(1692,1113,-9),(1759,1110,3)]):
        bl('阶梯教室 '+str(j+1),x,y,23,37,a,2,'hall')
    for j,(x,y,w,h,a) in enumerate([(1482,1359,12,52,20),(1448,1341,12,64,23),(1602,1270,16,28,-29)]):bl('连廊 '+str(j+1),x,y,w,h,a,2,'teach')
    # Administrative buildings, waterfront facilities and sports centre
    put('山北行政楼',geom(1386307885),4,'public')
    put('山南行政楼',poly(1756,2254,1792,2243,1783,2204,1856,2185,1857,2196,1903,2184,1907,2213,1882,2218,1884,2241,1852,2250,1860,2271,1787,2290,1782,2271,1758,2275).difference(rect(1835,2238,24,19,-15)),4,'public')
    bl('山南北侧小楼',1847,2166,95,19,-14,2,'public')
    put('素质拓展中心',disk(1512,1855,56).difference(disk(1512,1855,32)).union(rect(1512,1834,125,21,-3)).union(rect(1466,1880,45,32,-28)),3,'public')
    bl('素拓会议厅',1559,1824,54,20,-22,4,'hall')
    put('学生实践中心',geom(981986716),2,'hall')
    put('体育学院',geom(981986715),3,'hall')
    bl('羽毛球馆',1670,2676,103,62,-29,2,'hall')
    bl('游泳馆附属楼',1772,2520,80,21,27,2,'public')
    bl('泳池看台',1767,2462,14,60,27,1,'hall')
    put('临湖交流中心',poly(2080,2042,2089,2021,2115,2006,2147,1990,2175,1997,2186,2017,2137,2038,2110,2063),2,'public')
    bl('南门科技办公楼',1828,2778,92,36,-9,10,'science')
    bl('科技办公楼裙房',1771,2822,48,59,-10,3)
    for j,i in enumerate(range(665613225,665613229)):put('科技园科研楼 '+str(j+1),geom(i),6 if j<3 else 4,'science')
    put('科技园湖畔组团',poly(2036,2650,2108,2598,2134,2636,2084,2663,2074,2688,2048,2680),5,'science')
    # Fan-shaped innovation park block on the SE edge
    c=xy(2502,2616)
    def arc(a,b,r):return LineString([(c[0]+r*cos(radians(a+(b-a)*j/40)),c[1]+r*sin(radians(a+(b-a)*j/40))) for j in range(41)])
    put('科技园 · 弧形楼',arc(85,201,89).buffer(13,cap_style=2),9,'science')
    put('科技园 · 内环廊',arc(65,192,39).buffer(7,cap_style=2),3,'public')
    put('科技园 · 东翼',poly(2564,2456,2658,2456,2654,2527,2614,2583,2567,2551,2599,2517,2599,2491,2564,2491),6,'science')
    put('科技园 · 南翼',poly(2386,2704,2427,2692,2431,2749,2474,2744,2477,2707,2520,2723,2464,2799,2405,2800),6,'science')
    # Jinjiang Building. Axis follows the eastern campus road.
    put('晋江楼 · 校史馆裙房',rect(2284,1110,173,138,-16.5).difference(rect(2284,1110,98,63,-16.5)),3,'podium')
    put('晋江楼 · 研究生科研楼',rect(2261,1082,67,56,-16.5),21,'tower')
    return B
