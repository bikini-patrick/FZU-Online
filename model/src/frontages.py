"""Planted approaches, stepped tree pits, footpaths and breaks between groups."""
from math import cos,sin,pi,atan2,hypot
import random
from colleges import W
from lecture import axial
def build(Batch,pack):
    R=random.Random(201403)
    b=Batch()
    def path(a,d,w,z=.143,m='paving'):
        x,y=a;u,v=d
        dist=hypot(u-x,v-y)
        b.block(m,(x+u)/2,(y+v)/2,-.061,dist,w,z+.061,atan2(v-y,u-x))
    def tree(q,h=8,k=None,z=.03):
        pack['trees'].append([*q,z,h,R.choice([1,2,5,7,9,10]) if k is None else k,R.random()*pi*2])
    def bed(x,y,ang,l,w=1.56):
        def pt(dx,dy):return x+dx*cos(ang)-dy*sin(ang),y+dx*sin(ang)+dy*cos(ang)
        b.block('gardenGranite',x,y,-.043,l,w,.411,ang)
        b.block('gardenSoil',x,y,.36,l-.24,w-.24,.041,ang)
        for side in (-1,1):
            b.block('stone',*pt(0,side*(w/2-.055)),.357,l+.02,.124,.077,ang)
        for i in range(max(2,round(l/1.02))):
            t=(i+.5)/round(l/1.02)-.5
            tree(pt(t*(l-.21),.06*sin(i*4)),R.uniform(1.28,1.86),4,.14)
        # Fine leaf tips soften the granite edge.
        for i in range(int(l*110)):
            u,v=pt(R.uniform(-l*.49,l*.49),R.uniform(-.45*w,.45*w))
            a=R.uniform(-pi,pi);d=R.uniform(.11,.28);z=.49+R.random()*.48
            dx=cos(a);dy=sin(a)
            b.quad(R.choice(('leaf','leaf4','leaflight','leaf3','leaf6','burgundy')), (u,v,.396),(u+d*.5*dx-.064*dy,v+d*.5*dy+.064*dx,z-.075),(u+d*dx,v+d*dy,z),(u+d*.5*dx+.064*dy,v+d*.5*dy-.064*dx,z-.085))
    # Connect the flag terrace and two teaching wings to the library forecourt.
    path(axial(46,0),axial(139,0),8.8,.163)
    for s in [-1,1]:
        path(axial(65,0),axial(114,52*s),3.4,.159)
        for t in [76,91,106,121,136]:
            tree(axial(t,7.8*s),R.uniform(8.1,10.8),R.choice([1,5,7,14]))
        for j in range(13):
            a=(j+.5)*.097+.067
            x=190.7-153*cos(-.5+s*a);y=110.3-153*sin(-.5+s*a)
            # Inner perimeter of the teaching green.
            if abs(y-110.3)<35:continue
            if -15<x<162 and 37<y<271:
                if min(hypot(x-e[0],y-e[1]) for e in pack['trees'])<5:continue
                if abs((x+17)*.53+(y-225)*.848)<12:continue
                tree((x,y),R.uniform(8,11.2))
    # North dining forecourt. Approach passes between the two old halls.
    path((-396,-145),(-393,-104.5),12.9,.191)
    path((-322.2,-121),(-325,-99),13.78,.185)
    path((-355,-146),(-355,-102),9.21,.189)
    path((-403,-129),(-316,-112),4.7,.176)
    for x,y in [(-410,-126),(-380,-116),(-370,-123),(-338,-110),(-312,-102)]:
        bed(x,y,.225,7.7,1.97);tree((x-.43,y-.81),R.uniform(8.45,10.7),5,.337)
    for x,y in [(-364,-135),(-346.5,-123),(-381,-131),(-312,-109),(-403,-132)]:
        tree((x,y),R.uniform(7.1,11.9),3)
    path((37,558),(41,522),7.7,.158)
    path((15,539),(55,527),3.2,.151)
    for x,y in [(23,553),(30,546),(20,540),(52,536),(73,531),(87,547),(98,551)]:
        tree((x,y),R.uniform(6.81,9.2))
    bed(28,551,-.09,11,2.34);bed(52,532,-.41,7,2.05)
    # Electrical engineering entrance plaza and tree-lined edges.
    for s in (-1,1):
        for i in range(5):
            tree(W(550+i*6,487+s*(16.8+R.uniform(-1.6,1.6))),R.uniform(7.9,11.64),5)
        bed(*W(569.1,487+s*13.64),.28945,12,2.15)
        for j in range(3):
            tree(W(630+j*9,445+s*2.13),R.uniform(6,9.7))
    for a,d,w in [(W(554,487),W(578,487),9.0),(W(88,346),W(84,371),8),(W(644,346),W(617.5,359),3.2)]:
        path(a,d,w,.158)
    # Unobtrusive hedges and trees, with the centre sight lines kept open.
    for u,v in [(334,547),(362,548),(600,355),(637,358),(69,366),(99,366),(328,383),(366,384)]:
        bed(*W(u,v),.28945,8.7,1.84)
        tree(W(u,v),R.uniform(7,10),R.choice([1,2,4,6,13]),.36)
    b.make('garden','教学区与食堂 · 廊前步道和树池')
