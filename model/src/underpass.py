"""Build the road profile from V8's shared station table. bpy side uses no GIS packages."""
from math import atan2,hypot
def build(Batch,pack):
    rows=pack['xuefu']['profiles']
    def xyz(row,d,h):
        s,x,y,x1,y1,z=row
        return x+d*(x1-x),y+d*(y1-y),h
    def band(m,l,r,a,b,za,zb):
        road.quad(m,xyz(a,l,za),xyz(a,r,za),xyz(b,r,zb),xyz(b,l,zb))
    def span(m,a,b,z,w,h):
        road.block(m,(a[0]+b[0])*.5,(a[1]+b[1])*.5,z,hypot(b[0]-a[0],b[1]-a[1])+.012,w,h,atan2(b[1]-a[1],b[0]-a[0]))
    road=Batch()
    for a,b in zip(rows,rows[1:]):
        s=a[0];za=a[-1];zb=b[-1]
        band('road',-8.46,8.46,a,b,za,zb)
        band('stone',-.18,.18,a,b,za+.27,zb+.27)
        for edge in [-.18,.18]:
            road.quad('stone',xyz(a,edge,za),xyz(b,edge,zb),xyz(b,edge,zb+.27),xyz(a,edge,za+.27))
        for side in (-1,1):
            d=8.45*side
            for pos,width,m in [(.46,.14,'line'),(4.23,.12,'line'),(8.02,.15,'line')]:
                if pos==4.23 and abs(s)>136 and s%9>=3:continue
                band(m,pos*side-width/2,pos*side+width/2,a,b,za+.018,zb+.018)
            top=-.696 if -49<=s<49 else .121
            vs=[xyz(a,d,za-.05),xyz(b,d,zb-.05),xyz(b,d,top),xyz(a,d,top)]
            road.quad('concrete8' if s%8!=0 else 'stone',*(vs if side<0 else vs[::-1]))
            if -49<=s<49:
                if s%6==0:span('ivory',xyz(a,d*.79,0),xyz(b,d*.79,0),-.76,.21,.05)
            elif abs(s)%6==0 and za< -2:road.block('ivory',*xyz(a,d*.993,-.94),.18,.36,.14)
            if abs(s)>=50:
                xo=9.07*side
                if (s+205)%2==0:
                    for j in range(8):
                        off=(j*7%11-5)*.047
                        yaw=atan2(a[4]-a[2],a[3]-a[1])+(.04*j-.13)
                        road.block(('petal8','rose8','leaf3','rose8')[j%4],*xyz(a,xo+off,.84+(j%3)*.042),.37,.77,.22,yaw)
                        road.block(('rose8','leaf3','petal8')[j%3],*xyz(b,xo-off,.86+(j%4)*.06),.43,.92,.16,yaw)
                band('line',side*15.64-.065,side*15.64+.065,a,b,.166,.166)
                band('line',side*10.17-.065,side*10.17+.065,a,b,.166,.166)
                if s%24==0:
                    road.block('zinc',*xyz(a,side*17,.14),.16,.16,6.8)
                    span('zinc',xyz(a,side*17,0),xyz(a,side*15.35,0),6.91,.14,.12)
                    span('ivory',xyz(a,side*15.35,0),xyz(a,side*14.56,0),6.89,.3,.13)
    road.make('paths','学府路 · 双向四车道及下穿坡道')
    road=Batch()
    for k in [-49,49]:
        p=rows[205+k]
        span('zinc',xyz(p,-9,0),xyz(p,9,0),-.68,.22,.86)
        for j in range(74):
            d=-9.35+j*.255
            road.block(('petal8','rose8','leaf3')[j%3],*xyz(rows[205+int(k*48/49)],d,.87),.37,.83,.22+(j%4)*.04,.16)
    road.make('paths','学府路 · 洞口及侧护栏')
    road=Batch()
    for s in range(-21,22,3):
        p=rows[205+s]
        span('stone',xyz(p,-30,0),xyz(p,30,0),.203,.06 if s%9 else .24,.007)
    for u in range(-27,28,3):
        span('stone',xyz(rows[183],u,0),xyz(rows[227],u,0),.204,.055,.007)
    # Keep the diagonal travel lines and emergency access open.
    for k in (-1,1):
        for u in (-24,-15,15,24):
            p=rows[205+k*20]
            x,y,z=xyz(p,u,.205)
            road.block('slate',x,y,z,.16,.16,4.2)
            road.block('ivory',x,y,z+4.2,.45,.45,.47)
            road.block('zinc',x,y,z+4.67,.54,.54,.065)
    road.make('paths','西一门 · 铺地分缝与庭灯')

