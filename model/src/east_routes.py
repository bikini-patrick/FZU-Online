"""East gate to Jinjiang. Preserve OSM anchors, use the plan for connectivity,
and use the built tower's setbacks and plaza photo instead of the proposed footprint.
All widths, offsets and planting positions are visual approximations.
"""
from east_frame import J,T,canopy
from shapely.geometry import LineString, Polygon,Point
from shapely.ops import substring
import shapely as sh
from osm import data
def rect(f,x,y,r,t):return Polygon([f(x,y),f(r,y),f(r,t),f(x,t)])
def line(f,*p):return LineString([f(*v) for v in p])
def roundline(f,*p):
    a=[f(*q) for q in p]
    for _ in range(3):
        a=[a[0]]+[(x*(1-u)+X*u,y*(1-u)+Y*u) for (x,y),(X,Y) in zip(a,a[1:]) for u in (.25,.75)]+[a[-1]]
    return LineString(a)
def track(i):return LineString(data[i][0])
def join(*g):return sh.union_all(g)
# Keep the two old mapped carriageway junctions. The east spur of the
# southern way predates the inscribed stone. Only use its west tie-in.
north=track(269461684).reverse()
south=roundline(T,(399.31,-20.87),(404,-38.95),(414,-39.4),(498,-39.4),(508,-38),(508,-5),(515,-2.64),(525.4,-2.6),(543.3,-2.5))
side=roundline(J,(72.36,72.85),(71,-54),(70,-61.5),(63,-64),(4,-64),(-13,-67),(-17.5,-79))
front=roundline(J,(-102.2,68.4),(-92,44),(-74,13),(-69,-14),(-65.5,-38),
                (-64.9,-48.55),(-62.2,-52.7),(-46,-63),(-28,-72),(-18,-80),(-9,-104.5))
ties=[line(J,(-68.7,-17),(-88.3,-25.45)),line(J,(-31,-70),(-46.1,-93.0))]
# Adjust the inside of the main bend to the as-built podium setback.
# Mapped coordinates at both ends are unchanged. At the narrowest point the
# carriageway is shifted 3.25 m, leaving a planted separator, not a third link.
original=LineString(list(track(269464976).coords)[:7])
from math import sin,pi
def drift(d):
    p=original.interpolate(d)
    u=3.25*sin(pi*d/original.length)**2
    return p.x-.669*u,p.y-.7433*u
curve=LineString([drift(i*original.length/110) for i in range(111)])
ringTrim=original.buffer(4.23,cap_style=2)
outer=curve.buffer(4.15)
short=front.intersection(rect(J,-83,-72,-37,-26))
inside=join(front.buffer(2.65),front.difference(short.buffer(4)).buffer(3.4))
separator=short.buffer(5.65).intersection(curve.buffer(6.8)).difference(inside.buffer(.43)).difference(outer.buffer(.43)).difference(join(*ties).buffer(5.55)).buffer(-.28).buffer(.28)
# Extend the rear walk, both colonnades and the gate apron to the paths.
apron=rect(T,413.07,-32.5,494.01,32.5)
# Two mapped one-way carriageways on Qishan Ave, including the median openings.
# This replaces the detached 176m proxy slab used by the earlier gate mesh.
trunks=[track(i).intersection(rect(T,451,-616,568,608)) for i in (269464109,269464043)]
junctions=join(north.buffer(4.15),south.buffer(4.15),track(970828237).buffer(2.59))
street=join(*(a.buffer(6.86,cap_style=2) for a in trunks))
edges=join(*(l.offset_curve(u).buffer(.076,cap_style=2) for l in trunks for u in (-6.45,6.45)))
dashes=join(*(substring(l,i,i+4.3).buffer(.079,cap_style=2) for a in trunks
              for l in (a.offset_curve(-2.1),a.offset_curve(2.1)) for i in range(3,int(l.length)-5,10)))
drive=join(roundline(T,(493,39.6),(506,37),(508,33),(508,-19)).buffer(4.15),
           rect(T,494,-6.82,509,1.53))
median=Polygon([*trunks[0].coords,*trunks[1].coords]).buffer(0).difference(street).difference(junctions.buffer(2))
verge=join(*(a.buffer(9.2,cap_style=2) for a in trunks)).difference(street).difference(median)
border=join(rect(T,493.95,-32.51,502.1,32.51),rect(T,457,32.5,495,34.1),*[line(T,(498,29.7*k),(517,29.7*k)).buffer(1.76) for k in [-1,1]])

island=rect(T,447,-12.63,460.6,12.63).buffer(-1).buffer(1)
gateAxis=rect(T,392,-19,493.55,19)
gateWalk=join(apron,border,rect(T,403,-32.5,419,32.5),rect(T,398,-19,415,19),
              *[line(T,(393,s*8.5),(407,s*9),(410,s*29.7),(483,s*29.7)).buffer(2) for s in (-1,1)])
# Paving under the arcade, with a generous square in front, clear of the main road.
fore=Polygon([J(*p) for p in [(-65,-43),(-51,-54),(-5,-81),(-4,-96),(65,-96),(65,-43)]])
fore=join(fore,rect(J,-16,-98,5,-48))
back=rect(J,-65,43,65,62.65)
flanks=join(rect(J,55,-52,65.7,53),rect(J,-65,-52,-55,53))
cross=join(rect(J,-10.2,-116,-3.7,-42),rect(J,29.65,-114,36,-68),
           rect(J,-3.25,60.4,3.25,68.4),rect(J,60,-105,65.8,-48))
square=join(fore,back,flanks,cross)
red=line(J,(-4,-94),(64,-94),(64,-47),(64,57)).buffer(1.14,cap_style=2)
# Frames in front of, not over, the main staircase and the original planting beds.
beds=join(*[rect(J,x-w,y-h,x+w,y+h) for x,y,w,h in
           [(-32,-55.5,10.1,2.4),(18,-55.5,10.1,2.4),(-36,55,7,2.06),(38,55,7,2.06)]])
lanes=join(junctions,drive,street,
           side.buffer(3.32),inside,outer,*(a.buffer(3.04) for a in ties))
# The throat is outside the last hedge of Jiaxi Avenue. Keep both banks intact.
throat=rect(T,403,-32.5,414,32.5).difference(lanes)
cut=join(rect(T,395,-18.99,519,18.99),rect(T,410,-32.4,510,33))
entrance=join(apron,throat,gateAxis)
roadbed=lanes.difference(entrance)
clearance=join(entrance,gateWalk,lanes.buffer(3.3),square,rect(J,-65,-51,65,62.8),
               rect(T,395,-32.5,491,32.5)).buffer(.8)
fence_gap=join(clearance,rect(T,453,-53,516,61)).buffer(1.2)
def revise(r,w,m):
    # Retire obsolete fills only inside the new local treatment.
    r=join(r.difference(cut).difference(ringTrim),roadbed).difference(entrance)
    w=join(w.difference(cut),lanes.buffer(1.87),gateWalk,square,verge).difference(street).difference(median)
    stripe=join(*(substring(curve,k,k+3.1).buffer(.072,cap_style=2) for k in range(7,int(curve.length)-5,7))).difference(join(*ties).buffer(5.7))
    return r,w,join(m.difference(entrance.buffer(.4)).difference(lanes.buffer(1.6)).difference(ringTrim),stripe)
def extras(add,roads):
    add('晋江楼 · 弯道隔离绿带','hedge',separator.difference(roads.buffer(.36)),.078,.48)
    add('旗山大道 · 分向标线','line',join(edges,dashes).difference(junctions.buffer(2.1)),.119,.119)
    add('旗山大道 · 中央绿化','hedge',median,.01,.57)
    stone=square.difference(roads).difference(beds)
    add('晋江楼 · 四面通廊与南广场','JQ granite',stone,-.021,.147)
    add('东门 · 翼侧连廊','JQ granite',gateWalk.difference(apron).difference(roads).difference(gateAxis),-.034,.16)
    joints=join(*[line(J,(x,-96),(x,-45)).buffer(.032,cap_style=2) for x in range(-62,66,2)],
                *[line(J,(-65,y),(65,y)).buffer(.032,cap_style=2) for y in range(-96,-44,2)])
    inlay=join(*[line(J,(x,-96),(x,-46)).buffer(.22,cap_style=2) for x in (-53,-43,-17,-14,0,3,29,37,59)],
               *[line(J,(-65,y),(65,y)).buffer(.18,cap_style=2) for y in (-90,-78,-60,-58,-50,49,58)],
               *[line(J,(x,-55),(x,59)).buffer(.22) for x in (-61.6,61.6)])
    add('晋江楼 · 石材分缝','JQ seam',joints.intersection(stone),.151,.151)
    add('晋江楼 · 深灰拼带','JQ graphite',inlay.intersection(stone),.157,.157)
    add('晋江楼 · 赭红步道','JQ red',red.intersection(stone),.166,.166)
    zebras=join(*[rect(J,x-.195,y-4.6,x+.195,y+4.6) for start,y in [(-9.84,-104.5),(30,-103.8)] for x in [start+.806*i for i in range(8)]])
    add('东门 · 广场侧过街线','stripe',zebras.intersection(roads),.121,.121)
    # A low granite band, no kerb across the crossing or the gateway.
    rim=join(*[line(T,(416,s*32.13),(492,s*32.13)).buffer(.145) for s in [-1,1]])
    add('东门 · 两翼嵌边','JQ graphite',rim.difference(cross),.24,.24)
def plant(q):
    # Keep the terrace, zebra crossings and two gate-side pedestrian paths clear.
    for k,(u,v) in enumerate([(x,sign*y) for sign in (-1,1) for x,y in
                [(415,48),(425,48),(439,48),(452,48),(464,48),(476,48),(489,48),(500,48)]]):
        p=T(u,v)
        if lanes.distance(Point(p))>2.65 and not square.covers(Point(p)):
            q['trees'].append([*p,.01,8.3+k%4,(2,1,5,4)[k%4],k*.6])
    for k,v in enumerate(range(-358,432,11)):
        if -55<v<61 or 202<v<225:continue
        p=T(513-(v*.008),v)
        if lanes.distance(Point(p))>2.8 and not square.covers(Point(p)):
            q['trees'].append([*p,.01,7.6+k%5,(4,1,5,2)[k%4],.718*k])
    for i,x in enumerate(canopy):
        q['trees'].append([*J(x,-82),.16,8.3+(i*17%7)*.35,(1,2,4)[i%3],.52*i])
    for i,(x,y) in enumerate([(-29,-86),(-35,-83),(-49,-68),(-57,-62),(-81,4),(-88,21),(-94,36),(15,-73),(23,-73),(45,-73),(53,-73)]):
        if lanes.distance(Point(J(x,y)))>3 and not square.covers(Point(J(x,y))):
            q['trees'].append([*J(x,y),.015,7.4+(i%4)*.8,(2,1,5)[i%3],.783*i])
def routes():
    return {'west colonnade':line(J,(-61,0),(-56,0)),'east colonnade':line(J,(61,0),(56,0)),
            'main bend':curve,'gate north':line(T,(517,29.7),(409,29.7),(409,8.5),(384,8.5)),
            'gate south':line(T,(517,-29.7),(409,-29.7),(409,-8.5),(384,-8.5)),
            'gate to lobby':LineString([T(490,29.7),T(415,29.7),J(-7,-113),J(-7,-43)]),
            'forecourt':line(J,(-7,-88),(63,-88),(63,60),(-63,60),(-63,-49),(-7,-49)),
            'east crossing':LineString([T(455,29.7),J(33,-113),J(33,-49)]),
            'north lobby':line(J,(0,47),(0,68)),
            'north road':line(J,(-98,68.4),(57,67.9),(72.4,72.8)),
            'east lane':side,'front lane':front,
            'gate north lane':north,'gate south lane':south,
            'link west':ties[0],'link south':ties[1]}

