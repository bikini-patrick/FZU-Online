"""Qishan teaching precincts. Drafted against Minhou teaching plan and site photos.
Coordinates follow the principal campus axis, +U along Jiaxi, +V across it.
Separate wings keep the courtyards and open passages passable in the web export.
"""
from math import atan2, sin, cos, pi, radians
from random import Random
A=atan2(.2853,.95844)
C,S=cos(A),sin(A)
def W(x,y):return C*x-S*y,S*x+C*y
EXTRA_PALETTE={'campusOrange':'F55B0A','mechCopper':'CB7957','mechRed':'BD1E23','clayQS':'B88E74','honeyQS':'D7AF85','smokeQS':'81746B','railQS':'CCD1CD',
 'sandQS':'D7BA9D','shadowQS':'34383B','stoneQS':'AF9985','porcelainQS':'F0F1EE',
 'redQS':'A42021','warmQS':'DDD3C0','marbleQS':'BDAF9F','plinthQS':'69625C','terraQS':'9D6250'}
def handles(layer,n,f,kind,g,cent):
    return layer=='academic' and (kind in ('science','school') and
        (n.startswith(('北区院系楼','西区实验组团','实验组团连廊','实验翼楼')) or
        n in ('紫金矿业学院','学院连廊','圆形阶梯教室','土木工程学院实验室','建筑学院','化学化工实验室','化学实验楼','实验北楼','实验东翼')))
# Main wall extremities U0, V0, U1, V1, storeys. 'bridge' volumes are raised.
wings=[]
def add(label,style,lst):
    for item in lst:
        u,v,U,V,n,*opts=item
        ang,sign,side,offset=(opts+[0,'',0,0][len(opts):])
        wings.append((label,style,(u+U)/2,(v+V)/2,U-u,V-v,n,radians(ang),sign,side,offset))
add('紫金 · 院落','zijin',[(322,555,369,567,5,0,'紫金地质与矿业学院',0,3),
 (322,567,333,584,5),(356,567,369,584,5),(322,584,369,597,5),(372,556,395,596,5)])
add('紫金 · 连接体','bridge',[(368,569,373,576,3),(368,585,373,592,3)])
add('原石化教研楼','oil',[(327,612,394,629,4,0,'化工学院'),(322,637,380,651,6,26),(379,629,394,647,3)])
add('机电中心和实践基地','hall',[(422,625,508,653,2),(422,653,482,673,1),(482,653,518,706,1),
 (499,706,558,722,1),(434,646,497,661,4),(507,625,526,647,3)])
add('机械 · 教研楼','mech',[(419,566,437,597,4),(438,585,510,602,5),(456,545,526,563,4,0,'机械工程及自动化学院'),(498,563,526,585,5)])
add('车辆工程实验中心','hall',[(584,626,677,645,1),(584,645,601,671,1),(586,671,676,690,2),(658,645,676,671,2)])
add('电气 · 北区','power',[(585,547,646,566,4),(585,566,606,583,4),(585,583,646,602,4),(651,547,684,563,3),(651,584,684,602,3)])
add('第三学科群 · 西廊','bridge',[(582,268,591,517,3)])
for y,Y,south,north,name in [(458,516,17,16,'电气工程与自动化学院'),(365,428,14,14,'物理与信息工程学院'),(268,339,19,18,'计算机与大数据学院')]:
    add(name,'power',[(606,y,669,y+south,5,0,name,0,-20),(606,Y-north,669,Y,5),
      (669,y+2,687,Y-2,5),(591,y,606,y+south,6),(591,Y-north,606,Y,6)])
    add(name+' · 跨院连廊','bridge',[(637,y+south,644,Y-north,3)])
add('超级计算中心','compute',[(523,273,575,293,4,0,'福建省超级计算中心'),(514,273,523,285,3),(541,320,583,338,2)])
add('第五学科群 · 文科','arts',[(399,501,456,519,4,0,'外国语学院'),(461,501,515,519,4,0,'人文社会科学学院'),
 (417,460,457,477,4,0,'八方物流学院'),(463,460,515,477,4),(436,417,515,436,5)])
add('第五学科群 · 脊廊','bridge',[(515,416,525,520,3),(452,477,467,501,2),(456,436,471,460,2),(458,376,470,417,2)])
add('经管 · 曲折连廊','arts',[(458,379,532,395,4,45)])
for x,y,w,d,title in [(322,389,50,39,'法学院'),(378,360,45,42,''),(423,336,43,40,'经济与管理学院')]:
    add('第五学科群 · 围院','arts',[(x,y,x+w,y+12,4,0,title),(x,y+d-12,x+w,y+d,4),
      (x,y+12,x+10,y+d-12,4),(x+w-10,y+12,x+w,y+d-12,4)])
add('模拟法庭','round',[(338,440,368,463,1)])
# North-west teaching blocks. Leave the Shaowu annex parcel clear.
add('第四学科 · 结构实验','hall',[(-22,444,65,467,1),(56,488,130,511,1),(-81,416,-11,430,1)])
add('第四学科 · 实验附楼','civil',[(-18,438,66,444,3),(63,478,132,488,3),(-77,408,-11,416,3)])
add('第四学科 · 土木','civil',[(-20,340,36,354,5,0,'土木工程学院'),(-20,369,27,386,5),
 (26,354,36,385,5),(-21,354,-12,369,4)])
add('第四学科 · 建筑','arch',[(51,375,115,391,5,0,'建筑学院'),(105,391,117,427,5),
 (71,408,105,426,4),(58,403,71,415,1,-9)])
add('工程实践中心','trial',[(-165,380,-107,393,5),(-199,345,-139,366,5),(-161,366,-151,378,4)])
# Main physical-chemistry stairs run east to west, between two laboratory wings.
add('第一学科 · 化学','chem',[(-202,281,-102,300,5),(-203,241,-116,258,5),(-203,200,-153,217,5),(-142,200,-115,217,5),
 (-99,281,-61,298,5),(-99,241,-61,258,5),(-99,205,-61,234,4)])
add('第一学科 · 门厅','atrium',[(-121,258,-107,281,4,0,'化学学院',1)])
add('第一学科 · 西廊','bridge',[(-203,258,-191,281,2),(-203,217,-191,241,2),(-116,217,-106,241,3),(-116,241,-99,258,3)])
add('第一学科 · 环境','env',[(-204,151,-163,168,5,0,'环境与资源学院'),(-155,151,-118,168,5),(-204,111,-163,128,4),(-155,111,-118,128,4),(-204,74,-118,88,4)])
add('第一学科 · 短廊','bridge',[(-171,88,-163,111,3),(-171,128,-163,151,3),(-163,151,-155,168,4),(-163,111,-155,128,4),(-153,200,-142,217,4),(-204,88,-195,111,2)])
def footprints():
    for _,st,x,y,w,d,_,a,*rest in wings:
        if st=='bridge':continue
        if st=='round':yield [W(x+w*.5*cos(k*pi/24),y+d*.5*sin(k*pi/24)) for k in range(48)]
        else:yield [W(x+i*w/2*cos(a)-j*d/2*sin(a),y+i*w/2*sin(a)+j*d/2*cos(a)) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    yield [W(x,y) for x,y in [(-20,329),(-4,329),(-4,340),(-20,340)]]
    yield [W(x,y) for x,y in [(-107,261),(-90,261),(-90,278),(-107,278)]]
# Fenestration follows the school photographs of the north and west labs.
# The unphotographed elevations use corresponding campus masonry families.
def build(Batch,pack,collections,mats,sign):
    rng=Random(195856)
    def mat(s):return {'arts':'clayQS','hall':'stoneQS','mech':'sandQS','bridge':'warmQS','compute':'stoneQS',
                'arch':'sandQS','civil':'stoneQS','trial':'honeyQS','chem':'honeyQS','oil':'marbleQS','power':'sandQS',
                'zijin':'sandQS','env':'clayQS','atrium':'shadowQS','round':'warmQS'}[s]
    _mechanical(Batch,sign)
    for ii,(label,st,x,y,w,d,n,a,title,entry,offset) in enumerate(wings):
        if st=="mech" and title:continue
        b=Batch();R=A+a;X,Y=W(x,y)
        def pos(i,j):
            return X+cos(R)*i-sin(R)*j,Y+sin(R)*i+cos(R)*j
        def block(m,u,v,z,l,t,h):
            b.block(m,*pos(u,v),z,l,t,h,R)
        def finish():
            b.make('colleges',label+' · '+str(ii+1).zfill(2),origin=(X,Y,0))
        if st=='round':
            def ellipse(z,r=1):return [(*pos(w*.5*r*cos(k*pi/64),d*.5*r*sin(k*pi/64)),z) for k in range(64)]
            for z,Z,r,m in ((0,1,1,'plinthQS'),(1,6.1,.965,'stoneQS'),(6.1,6.6,1,'chalk'),(6.6,7,.93,'zinc'),(7,7.4,.65,'metal')):
                L,H=ellipse(z,r),ellipse(Z,r)
                for k in range(64):
                    b.quad(m,L[k-1],L[k],H[k],H[k-1])
                    b.quad(m,H[k-1],H[k],(*pos(0,0),Z))
                    if z==1:
                        b.block('smokeQS',*L[k][:2],1,.27,.27,5.1)
                        if k%4!=0:b.quad('pane4',*[(p[0],p[1],h) for p,h in [(L[k-1],2),(L[k],2),(H[k],5.6),(H[k-1],5.6)]])
            finish();continue
        dy={'hall':8.0,'zijin':4.04,'arch':4.08,'oil':3.78,'bridge':4.,'chem':4.14,'atrium':4.14}.get(st,3.97)
        if st=='hall' and n>1:dy=5.4
        # Neighbouring wings have visibly staggered parapets. Keep coplanar faces apart.
        floor=.43;roof=dy*n+floor+.024*(ii%7)
        low=4.29 if st=='bridge' else -.06
        body='porcelainQS' if st=='chem' and 240<y<251 else mat(st)
        block(body,0,0,low,w-.07,d-.07,roof-low)
        block('bitumen',0,0,roof,w-.15,d-.15,.084)
        block('roof',0,0,roof+.08,w-1.22,d-1.22,.078)
        if st!='bridge' and w>19:
            sx,sy=-w*.21,d*.066
            block(body,sx,sy,roof+.10,6.4,5.3,2.65)
            block('slab',sx,sy,roof+2.75,6.89,5.78,.24)
            block('metal',sx,sy-2.68,roof+.16,1.02,.08,2.15)
            if st in ('chem','env','trial','power','mech'):
                for i in range(max(1,int(w/22))):
                    u=w*.32-i*5
                    block('galv',u,sy,roof+.14,3.4,2.33,.58)
                    block('zinc',u-1.18,sy,roof+.71,.6,.69,1.92)
                    block('slate',u-1.18,sy,roof+2.62,.75,.82,.13)
                    for j in range(4):block('railQS',u+.16,sy,roof+.72+j*.15,2.17,2.24,.066)
        if st=='bridge':
            block('slab',0,0,low-.31,w+.33,d+.33,.34)
            length=max(w,d)
            for z in (() if label.endswith("短廊") and n==4 else (-1,1)):
                for i in range(max(1,int(length/9))):
                    t=(i+.5)/max(1,int(length/9))*length-length*.5
                    block('stoneQS',*( (t,z*(d/2-.59)) if w>d else (z*(w/2-.59),t) ),.16,.72,.72,low)
        for side in range(4):
            l,h=(w,d) if side%2==0 else (d,w)
            angle=R+side*pi/2
            dx,dy0=cos(angle),sin(angle)
            nx,ny=dy0,-dx
            def P(t,r):return X+t*dx+nx*(r+h*.5),Y+t*dy0+ny*(r+h*.5)
            def beam(m,t,r,z,L,D,H):b.block(m,*P(t,r),z,L,D,H,angle)
            def pane(m,t,r,z,L,H):
                p=P(t-L/2,r);q=P(t+L/2,r)
                b.quad(m,(*p,z),(*q,z),(*q,z+H),(*p,z+H))
            # Suppress inward-facing elevations at flush joints to adjoining wings.
            def inside(t):
                u,v=P(t,.4);u,v=C*u+S*v,C*v-S*u
                for k,(_,_,cx,cy,sw,sd,sn,sa,*_) in enumerate(wings):
                    if k==ii:continue
                    if abs((u-cx)*cos(sa)+(v-cy)*sin(sa))<sw/2 and abs((v-cy)*cos(sa)-(u-cx)*sin(sa))<sd/2:return True
                return False
            wallBase=.37 if low<0 else low
            beam(body,0,-.095,roof-.03,l,.29,.65)
            beam('railQS',0,-.078,roof+.62,l+.12,.45,.112)
            if not (title and side==entry) and all(inside(l*q) for q in (-.41,0,.41)):continue
            if low<0:beam('plinthQS',0,.027,.08,l,.19,.62)
            if st in ('power','arts','oil','zijin','mech','civil'):
                beam('smokeQS',0,.19,roof-.34,l+.32,.55,.13)
                beam('slab',0,.41,roof-.21,l+.59,1.14,.21)
            solid=(l<22 and l<max(w,d) and st in ('arts','mech','arch','power','env','civil','chem','trial','hall'))
            if solid:
                for iz in range(1,n):
                    beam('smokeQS',0,.035,iz*dy+.42,l,.11,.072)
                for t in (-l*.25,l*.25):
                    pane('pane6',t,.055,wallBase+.47,.76,roof-wallBase-1.14)
                    for iz in range(1,n):pane('slab',t,.068,iz*dy+.413,.78,.165)
                continue
            if st=='atrium':continue
            count=max(2,round((l-.95)/({'hall':5.8,'chem':4.04,'zijin':3.51,'arts':3.40,'arch':3.8,'power':3.94}.get(st,3.65))))
            pitch=(l-1.17)/count
            door=side==entry and bool(title) and st!='civil'
            if side==0 and title=='计算机与大数据学院':
                # Sixteen facade bays. Blue glazed stair splits the eight- and four-bay windows.
                beam('clayQS',0,.024,.7,l,.098,roof-.69)
                beam('porcelainQS',-11.8,.09,roof-3.56,39.36,.18,3.37)
                beam('porcelainQS',23.6,.09,roof-3.56,15.71,.18,3.37)
                beam('porcelainQS',11.812,.15,.48,8.68,.26,roof-.38)
                for iz in range(5):
                    z=.43+iz*dy
                    for j in range(16):
                        t=(j-7.5)*3.9375
                        if j in (10,11):continue
                        span=3.32 if j>1 else 2.61
                        pane('shadowQS',t,.193,z+1.02,span+.095,2.29)
                        pane(['pane4','pane6','pane3','pane5'][(j*7+iz*3)%4],t,.207,z+1.07,span,2.19)
                        for barfrac in (-.25,0,.25):
                            pane('railQS',t+span*barfrac,.239,z+1.07,.042,2.19)
                        beam('porcelainQS',t,.304,z+2.62,span+.34,.46,.166)
                        if (j+iz*7)%3==0 and iz and j!=15:
                            beam('porcelainQS',t+1.15,.49,z+.24,1.025,.53,.71)
                            pane('metal',t+1.02,.76,z+.321,.652,.54)
                            for row in range(6):pane('railQS',t+1.02,.775,z+.35+.091*row,.65,.021)
                            for xx in (.84,1.49):beam('slate',t+xx,.434,z+.16,.061,.69,.085)
                        if iz==4 and j>=2:beam('porcelainQS',t-1.97,.32,z+.32,.39,.48,3.4)
                    pane('pane4',11.812,.32,z+.32,7.76,3.23)
                    for q in range(7):beam('railQS',11.812+(q-3)*1.275,.393,z+.28,.076,.181,3.28)
                    beam('porcelainQS',11.812,.42,z+2.54,7.83,.21,.084)
                    for q in range(6):beam('metal',11.812,.57,z+.43+q*.144,7.76,.061,.047)
                    beam('porcelainQS',11.812,.412,z-.04,8.085,.542,.43)
                for i in range(43):beam('metal',-31.43+i*1.495,-.031,roof+.58,.066,.076,1.056)
                for zz in (.96,1.285,1.633):beam('metal',0,-.02,roof+zz,62.92,.078,.052)
                for i in range(9):beam('metal',-8.3+(i-4)*2.042,.079,roof+.63,.092,.101,1.19)
                sign(b,'campusOrange',title,P(-8.3,.164),(nx,ny),roof+.75,1.905,2.042,.14,'kai')
                continue
            civilFront=title=='土木工程学院' and side==0
            if civilFront:
                # The solid southern wing has paired tall narrow punched lights.
                count=30
                pitch=(l-1.17)/count
            hide={j:inside((j+.5-count*.5)*pitch) for j in range(count)}
            glazed=st in ('bridge','compute')
            for iz in range(1 if low>0 else 0,n):
                base=iz*dy+floor
                if st in ('chem','trial','env','zijin','power','mech','hall'):
                    beam('porcelainQS' if st in ('chem','trial') else 'slab',0,.122,base+dy-.26,l,.42,.158)
                    beam('smokeQS',0,.053,base+dy-.36,l,.21,.1)
                if st=='chem':
                    beam('railQS',0,.222,base+.79,l,.55,.107)
                if glazed:
                    beam('metal',0,.043,base+.09,l,.23,.41)
                for j in range(count):
                    t=(j+.5-count*.5)*pitch
                    if hide[j] or (door and abs(t-offset)<4.3 and iz==0):continue
                    if civilFront:
                        if t<-11.4:continue
                        t+=.196*(-1 if j%2 else 1)
                        pane('shadowQS',t,.03,base+.72,.853,2.79)
                        pane(rng.choice(['pane3','pane4','pane6']),t,.042,base+.801,.757,2.65)
                        pane('railQS',t,.073,base+2.68,.783,.062)
                        beam('marbleQS',t,.065,base+.62,1.014,.32,.098)
                        continue
                    shaft=(j in (1,count-2) and st in ('zijin','power','arts','oil','trial') and l>28)
                    span=pitch*(.98 if glazed or shaft else .79 if st in ('chem','hall','power','arch') else .68 if st in ('oil','zijin','trial') else .59)
                    z=base+(.12 if shaft or glazed else .98 if st!='hall' else 1.52)
                    ht=dy-(.29 if shaft or glazed else 1.65 if st!='hall' else 2.43)
                    shade=rng.choice(['pane3','pane5','pane6','pane4','pane2'])
                    pane('shadowQS',t,.012,z-.072,span+.135,ht+.145)
                    pane('pane5' if shaft else shade,t,.032,z,span,ht)
                    pane('railQS',t,.051,z+ht*.728,span,.052)
                    for r in [-.245,.245] if span>2.42 else [0]:
                        pane('railQS',t+span*r,.062,z,.052,ht)
                    if not glazed and not shaft:
                        beam('marbleQS' if st=='arts' else 'railQS',t,.09,z-.145,span+.23,.285,.12)
                    if st=='chem' and body!='porcelainQS' and iz>0 and (j*3+iz)%4!=0:
                        # Wall-mounted condenser with corner straps and grille.
                        u=t+span*.35
                        beam('porcelainQS',u,.395,z+.06,.93,.49,.64)
                        pane('metal',u-.06,.65,z+.135,.59,.465)
                        for q in range(4):pane('railQS',u-.06,.658,z+.19+.106*q,.59,.035)
                        for q in [-.31,.31]:beam('slate',u+q,.32,z-.012,.07,.65,.075)
            if st in ('trial','power','mech','arts','arch','hall','zijin','bridge'):
                for j in range(0,count+1,1 if st in ('bridge','arch') else 2):
                    t=(j-count*.5)*pitch
                    if hide[min(j,count-1)] or (door and abs(t-offset)<4.3):continue
                    beam('metal' if glazed else 'stoneQS' if st in ('hall','arts') else 'warmQS',t,.19,wallBase,.133 if glazed else .41,.52 if st!='arch' else 1.07,roof-wallBase-.29)
            if st in ('power','zijin','trial','arts') and l>26:
                for t in (-l*.5+.33,l*.5-.33):
                    beam('terraQS' if st=='arts' else 'stoneQS',t,.07,.48,.68,.41,roof-.039)
                    beam('railQS',t,.301,.66,.081,.088,roof-.81)
            if door:
                mlen=max(8.25,len(title)*1.12+1.05)
                beam('plinthQS',offset,.41,.32,8.5,.96,3.73)
                pane('pane3',offset,.93,.43,8.39,3.19)
                for j in range(9):
                    beam('railQS',offset+(j-4)*1.024,.99,.45,.068,.12,3.32)
                beam('railQS',offset,1,2.89,8.34,.14,.097)
                for j in (-1,0,1):beam('brass',offset+j*1.018,1.087,1.21,.05,.062,.67)
                # The verge is particularly narrow along the computing and mechanical wings.
                slip={'计算机与大数据学院':1.43,'机械工程及自动化学院':1.64,'紫金地质与矿业学院':13.56,'法学院':18.6,
                      '经济与管理学院':11.88,'建筑学院':7.50,'福建省超级计算中心':6.07}.get(title,9.36)
                slim=slip<2
                canopy=1.83 if slim else 4.02
                beam('slab',offset,canopy*.45,3.74,mlen+.46,canopy+.28,.234)
                beam('smokeQS',offset,canopy,3.78,mlen+.65,.21,.162)
                beam('plinthQS',offset,.74,3.97,mlen,1.76,1.42)
                if title!='电气工程与自动化学院':sign(b,'gold',title,P(offset,1.65),(nx,ny),4.23,.91,1.105,.075,'hei')
                if not slim:
                    for u in (-1,1):
                        beam(body,offset+u*(mlen*.5-.37),2.92,.28,.64,.74,3.47)
                        beam('plinthQS',offset+u*(mlen*.5-.37),2.92,.21,.77,.85,.52)
                    for j in range(3):beam('marbleQS',offset,2.46,.175+j*.1,mlen+.83-j*.29,5.32-.66*j,.12)
                else:
                    beam('marbleQS',offset,.53,.182,mlen+.22,1.62,.196)
                beam('paving',offset,slip*.5,-.042,mlen+1.3,slip,.254)
                for k in range(1,int(slip/1.65)+1):beam('stoneQS',offset,1.65*k,.212,mlen+1.3,.034,.009)
                for u in (-1,1):
                    beam('plinthQS',offset+u*(mlen*.5+.65),slip*.5,-.065,.18,slip,.287)
                    beam('marbleQS',offset+u*(mlen*.5+.65),slip*.5,.222,.187,slip,.033)
        finish()
    # The chemistry forecourt in the north-west image has a double stair, dark
    # glass skybridge, opaque left stair enclosure and gridded granite paving.
    b=Batch()
    def box(m,x,y,z,w,d,h):b.block(m,*W(x,y),z,w,d,h,A)
    def east(m,x,y,z,w,h):
        b.quad(m,(*W(x,y-w/2),z),(*W(x,y+w/2),z),(*W(x,y+w/2),z+h),(*W(x,y-w/2),z+h))
    def paved(x,y,w,h,step=2.1,z=.249):
        box('plinthQS',x,y,-.072,w,h,z+.072)
        for i in range(-int(w/step/2),int(w/step/2)+1):box('marbleQS',x+step*i,y,z,.12,h,.01)
        for i in range(-int(h/step/2),int(h/step/2)+1):box('marbleQS',x,y+i*step,z,w,.12,.01)
    def steps(x,y,width,n,height=.154,depth=.357):
        for i in range(n):
            box('stone',x+depth*(i+.5),y,.2,depth+.002,width,(n-i)*height+.049)
            box('railQS',x+depth*(i+.96),y,.2+(n-i)*height+.032,.043,width,.022)
    yy=269.5
    paved(-79,yy,36,20,1.72)
    box('slab',-105,yy,.13,4.14,17,4.12)
    steps(-103,yy,16.7,13)
    box('marbleQS',-97.3,yy,.189,2.26,16.7,2.065)
    steps(-96.26,yy,16.7,13)
    for i in range(13):
        box('stone',-103+.357*(i+.5),yy,2.21,.36,16.7,(13-i)*.154+.045)
        box('slab',-103+.357*(i+.962),yy,2.235+(13-i)*.154,.051,16.7,.03)
    # Perennial drifts in polished granite beds. Narrow folded leaf blades
    # and flower clusters form separate silhouettes at ground level.
    flora=Random(706)
    def pot(x,y,width,depth,along=False):
        w,d=(depth,width) if along else (width,depth)
        box('plinthQS',x,y,-.12,w,d,.61)
        box('stone',x,y,.49,w+.052,d+.052,.085)
        box('shadowQS',x,y,.57,w-.206,d-.206,.042)
        for k in range(int(w*d*10)):
            u=flora.uniform(-.5,.5)*(w-.34);v=flora.uniform(-.5,.5)*(d-.34)
            xx=x+u;yy0=y+v
            root=(*W(xx,yy0),.596)
            L=flora.uniform(.27,.61)
            flower=flora.random()<.15
            for j in range(9):
                a=flora.random()*pi*2
                t=L*flora.uniform(.45,.98)
                cx,sx=cos(a)*t,sin(a)*t
                tone=flora.choice(('leaf1','leaf3','leaf5','leaf2','leaf8'))
                p=(*W(xx+cx*.42-sx*.175,yy0+sx*.42+cx*.175),.598+t*.8)
                q=(*W(xx+cx*.42+sx*.175,yy0+sx*.42-cx*.175),.598+t*.82)
                tip=(*W(xx+cx*.9,yy0+sx*.9),.598+t*flora.uniform(.42,1.41))
                b.quad(tone,root,p,tip,q)
            if flower:
                z=.614+L
                hue=flora.choice(('burgundy','redQS','cinnabar','leafgold'))
                for j in range(5):
                    a=j*pi*.4
                    b.quad(hue,(*W(xx,yy0),z),(*W(xx+.102*cos(a),yy0+.102*sin(a)),z+.055),
                           (*W(xx+.108*cos(a+.92),yy0+.108*sin(a+.92)),z+.063))
    def tree(x,y,ht,idx,z=.58):
        pack['trees'].append([*W(x,y),z,ht,idx,flora.uniform(0,2*pi)])
    for j in (-1,1):
        pot(-94.4,yy+j*9.65,15.62,1.94)
        tree(-95.8,yy+j*9.49,7.6 if j==1 else 8.74,2)
        tree(-89.3,yy+j*9.41,5.4 if j==1 else 4.1,5)
        for k in range(21):
            tree(-101.15+k*.69,yy+j*flora.uniform(9.21,10.02),flora.uniform(.86,1.65),flora.choice([0,2,4,6]))
        for k in range(13):
            box('railQS',-103+.357*(k+.5),yy+j*8.25,2.25+(13-k)*.154,.36,.19,.148)
            box('railQS',-96.26+.357*(k+.5),yy+j*8.25,.25+(13-k)*.154,.36,.19,.148)
    # South side of the court has a pale stair enclosure and a tall glass seam.
    box('porcelainQS',-83.1,258.24,.15,18.1,.87,20.91)
    box('metal',-87.8,258.56,.32,4.96,.77,20.54)
    for j in range(4):
        xx=-89.67+j*1.248
        box('railQS',xx-.612,259.031,.275,.07,.14,20.625)
        for k in range(10):
            box('pane3' if j==0 else 'pane2',xx,258.964,.368+2.031*k,1.184,.058,1.963)
    for k in range(5):
        for j in range(2):
            box('pane5',-79.43+j*1.62,258.699,1.52+k*4.14,1.24,.069,2.01)
            box('railQS',-79.43+j*1.62,258.742,2.84+k*4.14,1.24,.039,.064)
        box('warmQS',-79.56,258.702,.56+k*4.14,10.84,.13,.07)
    # Paired doors and mullions at the head of the broad stair.
    for j in range(-3,4):
        box('railQS',-106.04,yy+1.46*j,4.26,.21,.104,2.91)
        if j!=0:box('brass',-105.884,yy+1.46*j-.16,5.08,.093,.054,.74)
    box('metal',-106.74,yy,4.25,.6,22.96,12.3)
    for j in range(15):
        y=yy+(j-7)*1.508
        for i in range(6):
            east('pane3' if i<2 else rng.choice(['pane2','pane3','pane4','pane5']),-106.42,y,4.265+2.043*i,1.469,1.972)
        box('railQS',-106.31,y-.744,4.23,.18,.069,12.33)
    for i in range(7):box('metal',-106.3,yy,4.23+2.043*i,.18,22.68,.079)
    box('stone',-104.86,yy,7.25,3.56,18,.31)
    box('marbleQS',-103.08,yy,7.48,.29,18.04,1.37)
    sign(b,'redQS','化学学院',W(-102.89,yy),W(1,0),7.69,.99,1.77,.075,'hei')
    for i in range(8):
        box('shadowQS',-104.12,yy+(i-3.5)*2.11,7.155,1.99,.137,.093)
        box('porcelainQS',-104.12,yy+(i-3.5)*2.11,7.147,1.83,.084,.012)
    # South face of civil engineering. An entrance stair and curtain wall are
    # recessed between a vertical inscribed pier and punched window bays.
    def south(m,x,y,z,w,h):
        b.quad(m,(*W(x-w/2,y),z),(*W(x+w/2,y),z),(*W(x+w/2,y),z+h),(*W(x-w/2,y),z+h))
    box('stoneQS',-17.47,338.49,.14,4.52,3.55,20.85)
    for j,c in enumerate('土木工程学院'):
        sign(b,'shadowQS',c,W(-17.47,336.67),W(0,-1),17.2-j*1.74,1.32,1.45,.092,'hei')
    box('metal',-9.72,338.79,.23,11.2,2.9,17)
    for i in range(8):
        for j in range(8):
            south(rng.choice(['pane3','pane2','pane5']),-9.72+(i-3.5)*1.375,337.31,.32+j*2.09,1.31,2.02)
        box('railQS',-9.72+(i-3.5)*1.375-.672,337.21,.3,.082,.18,16.66)
    box('galv',-9.72,335.19,7.8,11.23,4.35,.22)
    for k in range(-4,5):
        box('railQS',-9.72+k*1.18,336.98,3.6,.081,.098,3.02)
        box('metal',-9.72+k*1.18,335.2,7.65,.108,4.26,.18)
    box('railQS',-9.72,336.98,6.52,10.84,.11,.104)
    box('plinthQS',-9.72,337.21,.148,10.82,.49,3.418)
    for k in (-2,-1,1,2):
        box('brass',-9.72+1.18*k-.11,336.905,4.67,.043,.048,.61)
    box('stoneQS',-9.72,333.24,-.14,11.16,8.48,.362)
    box('paving',-9.72,326.78,-.12,17.32,5.26,.334)
    for i in range(10):box('stoneQS',-17.62+i*1.75,326.78,.214,.041,5.24,.013)
    for j in (-1,1):
        pot(-9.72+j*6.69,333.04,7.5,1.92,True)
        for i in range(8):
            tree(-9.72+j*6.7,329.99+.84*i,flora.uniform(1.01,1.62),flora.choice([0,2,4]))
        pot(348.5+j*7.81,546.06,6.58,1.63,True)
        for i in range(8):tree(348.5+j*7.81,543.4+i*.75,flora.uniform(1.05,1.52),flora.choice([1,3,5]))
    for j in range(2):
        pot(6.7+j*16.2,337.25,14.25,1.76)
        for i in range(14):tree(.39+j*16.2+i*.97,337.25,flora.uniform(1.12,1.79),flora.choice([1,3,5]))
    for i in range(22):
        box('marbleQS',-9.72,337.12-i*.36,.19,10.96,.365,.05+(22-i)*.154)
        box('slab',-9.72,336.96-i*.36,.21+(22-i)*.154,10.96,.065,.043)
    for j in (-1,1):
        for i in range(7):
            box('metal',-9.72+j*5.36,337.11-i*1.22,3.55-i*.524,.078,.077,.94)
        for dz in (0,.41):
            for dx in (-.046,.046):
                x=-9.72+j*5.36+dx
                b.quad('railQS',(*W(x,337.11),4.48-dz),(*W(x,329.73),1.33-dz),(*W(x,329.73),1.26-dz),(*W(x,337.11),4.41-dz))
    box('slab',7.8,339.42,20.18,55.72,3.92,.32)
    # Glazed centre of the old chemical engineering practical teaching centre.
    for center,v0,h in [(-171,345,20.02),(-144,380,20.02)]:
        box('metal',center,v0-.6,.31,10.23,1.47,h-.43)
        for k in range(6):
            for j in range(10):south('pane2' if k%2==0 else 'pane5',center+(k-2.5)*1.69,v0-1.346,.42+j*1.93,1.63,1.86)
            box('zinc',center+(k-2.5)*1.69-.837,v0-1.405,.32,.09,.14,h-.52)
        box('railQS',center,v0-2.2,4.17,11.03,4.67,.26)
        for i in [-4.1,4.1]:box('stone',center+i,v0-3.74,.27,.39,.39,3.95)
    b.make('colleges','化学、土木与化工实践 · 台阶、连桥和门厅')


def _mechanical(Batch,sign):
    # Western brick blade, screened laboratories and the recessed two-storey
    # colonnade are aligned to the south verge, leaving the road unobstructed.
    b=Batch()
    def box(m,x,y,z,w,d,h):
        b.block(m,*W(x,y),z,w,d,h,A)
    def wall(x,X,y,Y,h,m='stoneQS'):
        box(m,(x+X)/2,(y+Y)/2,-.08,X-x,Y-y,h+.08)
    def curtain(a,z,width,height,y,n,rows):
        box('shadowQS',a+width/2,y+.032,z,width,.27,height)
        for j in range(n):
            dx=width/n;x=a+(j+.5)*dx
            for k in range(rows):
                dz=height/rows;Z=z+k*dz
                box('pane6' if (j+k)%7 else 'pane3',x,y-.128,Z+.023,dx-.046,.052,dz-.047)
                if k%3==1 and (j+k)%5==1:
                    box('pane4',x,y-.294,Z+.046,dx-.092,.302,dz*.48)
            box('metal',x-dx/2,y-.163,z,.055,.082,height)
    wall(456,526,553,563,19.28)
    wall(456,466.8,545,553,19.21)
    wall(467,475,546.8,553,19.19)
    wall(475,481,548,553,19.87,'porcelainQS')
    wall(481,498,546.9,553,19.34,'shadowQS')
    wall(498,526,546,553,18.31)
    box('slab',491,554,19.37,70.41,18.19,.21)
    box('bitumen',491,554,19.58,69.3,17.77,.075)
    box('porcelainQS',486,552,19.56,21.8,10.3,2.85)
    box('pane5',487,546.825,19.64,16.6,.11,2.13)
    for i in range(6):box('railQS',479.1+i*3.1,546.67,19.57,.16,.21,2.29)
    for j in range(5):
        z=.35+j*3.78
        box('pane6',465.16,544.91,z,1.67,.28,3.15)
        box('warmQS',465.16,544.83,z,1.69,.32,1.26)
        for i in range(6):
            y=546.5+i*2.83
            box('pane5',455.944,y,z+.75,.145,2.12,2.51)
            box('railQS',455.82,y,z+.76,.132,.071,2.48)
            box('railQS',455.82,y,z+2.62,.132,2.14,.076)
            box('stoneQS',455.77,y+1.36,z-.15,.6,.42,3.78)
        for i in range(18):
            x=457.9+i*3.74
            box('pane5',x,563.08,z+.54,2.75,.18,2.67)
            box('railQS',x,563.19,z+2.43,2.82,.09,.064)
            box('railQS',x,563.19,z+.62,.064,.09,2.61)
        for i in range(5):
            x=504.05+i*4.58
            box('pane3',x,545.96,z+.4,3.29,.22,2.86)
            box('stoneQS',x+1.84,545.54,z-.1,.51,1.06,3.78)
            box('railQS',x,545.77,z+2.48,3.47,.15,.071)
    for i,ch in enumerate('机械工程及自动化学院'):
        sign(b,'mechCopper',ch,W(460.42,544.925),W(0,-1),17.41-i*1.436,1.097,1.18,.082,'hei')
    curtain(468.2,3.84,6.6,15.16,545.96,6,10)
    curtain(475.42,.32,5.36,9.4,547.76,5,6)
    curtain(481,.28,16.13,9.38,546.74,12,6)
    curtain(477.41,9.71,20.96,9.53,545.83,17,7)
    box('porcelainQS',476.15,546.97,.29,2.22,4.25,20.81)
    box('railQS',487.12,546.06,9.35,23.95,4.05,.62)
    box('porcelainQS',487.12,544.07,9.41,24.37,.312,.54)
    for x in (479.2,483.7,494.91,498.22):
        box('railQS',x,544.98,.17,.43,.46,9.22)
        box('plinthQS',x,544.98,.12,.55,.62,.39)
    for i in range(4):box('metal',484+i*2.91,546.21,.31,.129,.19,3.18)
    box('railQS',488.34,546.13,3.31,9.61,.18,.17)
    box('paving',487,546.2,-.053,30,5.25,.261)
    for i in range(14):box('marbleQS',474.2+i*1.99,546.2,.211,.036,5.21,.012)
    for j in range(2):
        box('stone',488.3,545.88+.35*j,.205+j*.104,8.83,1.75-.51*j,.106)
    # Red clustered steel blades stand in a round stone apron across the lane.
    x,y=462,528
    def pt(x,y,z):return (*W(x,y),z)
    for r,z,m in [(3.45,.204,'paving'),(1.76,.24,'stoneQS'),(.84,.353,'darkrock')]:
        for j in range(48):
            a=pi*j/24;t=a+pi/24
            def vertex(a,z):return pt(x+r*cos(a),y+r*sin(a),z)
            b.quad(m,pt(x,y,z),vertex(a,z),vertex(t,z))
            b.quad(m,vertex(a,.05),vertex(t,.05),vertex(t,z),vertex(a,z))
    for j in range(6):
        a=pi*j/3
        def ring(r,s,z):
            return [pt(x+r*cos(a)+s*cos(a+k*pi/2),y+r*sin(a)+s*sin(a+k*pi/2),z) for k in range(4)]
        rings=[ring(.305,.23,.35),ring(.26,.236,3.18),ring(.83,.34,4.08+.29*(j%3)),ring(1.095,.054,4.85+.48*(j%4))]
        for p,q in zip(rings,rings[1:]):
            for k in range(4):b.quad('mechRed',p[k-1],p[k],q[k],q[k-1])
        b.quad('mechRed',*rings[-1])
    b.make('colleges','机械工程及自动化学院 · 西南题墙、深廊与红色雕塑')
