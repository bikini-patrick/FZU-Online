"""Jinjiang south plaza, proportions estimated from IMG_3620.jpg."""
from math import atan2, cos, sin

_ANGLE = atan2(34.36,116)
_RAILS = ((3,29),(37,57))
_RAIL_Y = -91.2
_LAMPS = ((9,-86),(49,-86))
_FOOT = .24
_GROUND = .147


def collisions(grid,J):
    for left,right in _RAILS:
        grid.rect(J,(left+right)/2,_RAIL_Y,right-left,.34)
    for x,y in _LAMPS:
        grid.disc(J(x,y),_FOOT)
    # The flush grates can be crossed. The trees supply their own obstacles.


def build(Batch,disk3d,J):
    b=Batch()
    def box(m,x,y,z,w,d,h):
        b.block(m,*J(x,y),z,w,d,h,_ANGLE)

    # Demountable white panels with dark feet and blue sleeves on the pickets.
    for left,right in _RAILS:
        y=_RAIL_Y
        count=round((right-left)/3)
        span=(right-left-.30)/count
        for i in range(count+1):
            x=left+.15+span*i
            box('jet',x,y,_GROUND,.30,.34,.07)
            box('slate',x,y,.217,.18,.21,.055)
            box('ceramic',x,y,.272,.086,.086,.62)
            box('zinc',x,y,.892,.101,.101,.023)
            box('ceramic',x,y,.915,.077,.077,.035)
            if i==count:
                continue
            for z in (.318,.814):
                box('ceramic',x+span/2,y,z,span-.086,.046,.046)
            for k in range(1,14):
                u=x+k*span/14
                box('ceramic',u,y,.364,.036,.032,.45)
                box('steelblue',u,y,.396,.038,.034,.226)
    b.make('garden','晋江楼 · 南广场白色分隔栏')

    b=Batch()
    for x,y in _LAMPS:
        def pole(m,z,r,h):
            disk3d(b,m,*J(x,y),z,r,h,20)
        pole('galv',_GROUND,_FOOT,.09)
        pole('zinc',.237,.161,.096)
        pole('chalk',.333,.115,2.26)
        for z,h in ((.846,.21),(1.278,.088)):
            pole('ruby',z,.117,h)
        pole('ceramic',2.593,.088,7.56)
        pole('zinc',10.153,.117,.121)
        box('chalk',x,y,10.274,1.55,.088,.083)
        # A common up-tilt for the three floodlights, including fins and lenses.
        c,s=cos(.37),sin(.37)
        for dx in (-.588,0,.588):
            u=x+dx
            box('slate',u,y,10.357,.326,.06,.042)
            for side in (-1,1):
                box('slate',u+side*.145,y,10.399,.036,.057,.202)

            def light(m,along,normal,w,d,h):
                k=len(b.v)
                for height in (normal-h/2,normal+h/2):
                    for a,t in ((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)):
                        v=t+along
                        b.v.append((*J(u+a,y+v*c-height*s),10.589+v*s+height*c))
                for face in ((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
                    b.face(m,tuple(k+i for i in face))
            light('jet',0,0,.266,.635,.079)
            for i in range(-2,3):
                light('chalk',i*.114,-.048,.225,.095,.017)
                light('slate',i*.114,.055,.236,.019,.031)
    b.make('garden','晋江楼 · 南广场三联投光灯')

    b=Batch()
    for x in (6,15,24,39,48,57):
        y=-82
        box('darkrock',x,y,_GROUND,1.46,1.46,.005)
        for side in (-1,1):
            box('jet',x+.712*side,y,.152,.036,1.46,.018)
            box('jet',x,y+.712*side,.152,1.388,.036,.018)
            box('jet',x,y+.287*side,.152,1.388,.028,.018)
            box('jet',x+.287*side,y,.152,.028,.546,.018)
        for i in range(-13,14):
            u=x+.051*i
            if abs(i)<6:
                for side in (-1,1):
                    box('slate',u,y+.4975*side,.152,.026,.393,.017)
            else:
                box('slate',u,y,.152,.026,1.388,.017)
    b.make('garden','晋江楼 · 南广场齐平树池格栅')
