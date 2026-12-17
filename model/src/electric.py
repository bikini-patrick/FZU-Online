"""West face of Xinchu Hall. Principal elevations estimated from the school panorama."""
from colleges import W,A
from math import sin,cos,pi,hypot

def build(Batch,pack,sign):
    b=Batch()
    def box(m,x,y,z,l,w,h):
        b.block(m,*W(x,y+487),z,l,w,h,A)
    def p(x,y,z):return (*W(x,y+487),z)
    def brace(x,y,z,Y,Z,r=.106):
        length=hypot(Y-y,Z-z)
        dy=-(Z-z)/length*r;dz=(Y-y)/length*r
        K=len(b.v)
        for X in (x-.115,x+.115):
            for t,q in ((y,z),(Y,Z),(Y,Z),(y,z)):
                s=-1 if len(b.v)-K in (0,1,4,5) else 1
                b.v.append(p(X,t+s*dy,q+s*dz))
        for f in ((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
            b.face('railQS',tuple(K+i for i in f))
    # Keep the existing raised gallery, enclose underneath, then bridge across its roof.
    box('shadowQS',586.5,0,.12,8.8,57.86,3.84)
    box('warmQS',586.5,0,13.32,8.95,57.95,5.65)
    box('sandQS',598.1,.5,.17,13.9,24.94,19.01)
    box('roof',594,.5,19.18,22.4,24.93,.09)
    box('sandQS',580.96,0,.11,1.72,57.96,18.96)
    box('sandQS',581.85,0,12.98,1.47,57.94,6.15)
    for s in (-1,1):
        # The two wide ochre flank walls have a slight outward splay.
        for k in range(11):
            y=s*(19.02+.455+k*.905)
            box('clayQS' if k==0 else 'sandQS',580.63-.062*k,y,.12,1.35,.898,18.56+.036*k)
            box('slab',580.59-.062*k,y,18.68+.036*k,1.5,.917,.122)
        box('stoneQS',580.52,s*17.85,.13,1.27,2.44,18.88)
        for i in range(5):
            z=1.23+i*3.64
            box('pane6',579.809,s*17.85,z,.16,2.31,2.37)
            box('smokeQS',579.68,s*17.85,z+2.3,.25,2.39,.146)
            box('slab',579.694,s*17.85,z+1.9,.057,2.28,.082)
            box('zinc',579.69,s*17.85,z,.058,.054,2.28)
        # White pylons, stepped copings, deep dark glazed reveals and stone returns.
        y=s*14.45
        box('stoneQS',580.524,y,.15,2.986,4.67,21.73)
        box('porcelainQS',578.976,y,.156,.268,4.594,21.687)
        box('plinthQS',578.96,y,.12,.35,4.71,.71)
        box('slab',580.46,y,21.863,3.42,4.99,.255)
        for j in range(1,14):
            box('railQS',578.832,y,.265+j*1.54,.027,4.6,.024)
        for j in range(5):
            box('pane6',580.55,s*12.06,.82+j*4.16,2.14,.135,3.26)
            box('galv',580.51,s*11.99,2.98+j*4.16,2.18,.062,.073)
    for i,ch in enumerate('电气工程与自动化学院'):
        sign(b,'plinthQS',ch,W(578.815,472.55),W(-1,0),18.27-i*1.711,1.39,1.45,.105,'kai')
    for i,ch in enumerate('新楚楼'):
        sign(b,'shadowQS',ch,W(579.59,462.08),W(-1,0),15.04-2.18*i,1.22,1.45,.087,'kai')
    # The upper glass gallery bows forward. Four 6 m diagonals follow its face.
    def face(y):return 579.62+.413*(y/12.)**2
    for i in range(16):
        y=-11.25+1.5*i
        x=face(y)
        for h,H,m in ((.83,2.83,'pane6'),(3.71,2.95,'pane3'),(6.72,2.96,'pane6'),(9.74,2.31,'pane5'),(12.11,2.06,'pane6'),(14.24,2.82,'pane3')):
            u=x+(.19 if h<6.7 else 0)
            box(m,u,y,h,.401,1.49,H)
            box('metal',u-.209,y-.727,h,.078,.068,H+.037)
            box('slate',u-.214,y,h+H-.035,.096,1.51,.11)
            box('galv',u-.227,y,h+H*.75,.052,1.5,.041)
        for z in (6.587,12.03,14.19):
            box('railQS',x-.27,y,z,.34,1.51,.17)
        box('warmQS',x-.28,y,16.56,1.48,1.55,.215)
        box('porcelainQS',x-.29,y-.69,16.74,1.85,.209,.26)
        box('railQS',x-.39,y,17.02,1.71,1.53,.066)
    for i in range(4):
        y=-12+6*i
        x=face(y+3)-.526
        brace(x,y,12.04 if i%2==0 else 6.72,y+6,6.72 if i%2==0 else 12.04)
        box('railQS',face(y)-.47,y,6.61,.257,.188,5.58)
    box('railQS',face(12)-.47,12,6.61,.257,.188,5.58)
    # Stone portal and metal framed double doors.
    for s in (-1,1):
        box('warmQS',579.14,s*2.88,.75,.87,.48,3.39)
        box('pane4',579.18,s*1.327,.755,.198,2.632,2.84)
        for j in (0,1,2):box('zinc',579.035,s*(.025+1.304*j),.77,.098,.069,2.875)
        box('ruby',579.009,s*1.335,1.989,.074,2.63,.061)
        box('galv',578.967,s*.223,1.53,.097,.038,.921)
    box('warmQS',579.12,0,3.61,.88,5.97,.51)
    box('paving',571.92,0,-.13,19.99,35.96,.356)
    for k in range(-3,4):box('plinthQS',570.62,k*5.33,.225,17.35,.504,.008)
    for k in range(4):box('plinthQS',562.71+4.58*k,0,.226,.484,35.82,.009)
    for i in range(4):
        box('marbleQS',578.052+.216*i,0,.13,5.151-.432*i,23.64,.233+i*.145)
        box('slab',575.475+.432*i,0,.338+i*.145,.067,23.62,.044)
    box('ruby',578.09,0,.801,1.06,2.41,.018)
    # Flat solar collectors over the terrace, including a silver perimeter and tile grid.
    for i in range(5):
        for j in range(12):
            x=583.01+2.12*i;y=(j-5.5)*1.939
            box('galv',x,y,18.86,.118,.119,1.015)
            box('railQS',x,y,19.82,2.086,1.914,.094)
            box('pane6',x,y,19.909,2.049,1.874,.023)
            for q in (-.516,0,.516):box('zinc',x+q,y,19.931,.014,1.878,.006)
            box('zinc',x,y,19.932,2.047,.019,.008)
    b.make('colleges','电气学院 · 西门')
