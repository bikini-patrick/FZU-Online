// 景观角色不参与任务、碰撞和存档。所有客户端从房间时间和固定路线推演。
import {tracks} from './tracks.mjs'
import {spots} from './spots.mjs'
import {entrances} from './entrances.mjs'

const {sin,cos,PI,hypot,atan2,min,max,floor}=Math
const mod=(x,m)=>x-m*floor(x/m)
const near=(a,b,d)=>Math.abs(a.x-b.x)<d&&Math.abs(a.y-b.y)<d&&(a.x-b.x)**2+(a.y-b.y)**2<d*d
const level=opts=>min(3,max(0,Math.round(opts.quality??2)))
const roll=(t,index)=>.5-.5*cos(t+index*2.4)
function route(points){
 const legs=[]
 let length=0
 for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[a,b]=points[i],d=hypot(a-x,b-y)
   if(d<.001)continue
   legs.push({x,y,dx:(a-x)/d,dy:(b-y)/d,start:length})
   length+=d
 }
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 return {legs,length,x0:min(...xs),x1:max(...xs),y0:min(...ys),y1:max(...ys)}
}
function sample(path,metres,side=0){
 const {length,legs}=path
 const t=mod(metres,length*2),back=t>length,d=back?2*length-t:t
 let a=0,b=legs.length
 while(b-a>1){
   const j=(a+b)>>1
   if(legs[j].start>d)b=j
   else a=j
 }
 const leg=legs[a],u=d-leg.start,sign=back?-1:1
 // Average the two lane normals across the bend, avoiding jumps at road nodes.
 const j=min(a+1,legs.length-1),s=u/((legs[a+1]?.start??length)-leg.start)
 const dx=leg.dx+(legs[j].dx-leg.dx)*s,dy=leg.dy+(legs[j].dy-leg.dy)*s
 const lateral=sign*side*min(1,d/3,(length-d)/3)
 return {x:leg.x+leg.dx*u+dy*lateral,y:leg.y+leg.dy*u-dx*lateral,az:atan2(sign*dy,sign*dx)}
}
const roads=tracks.map(t=>({...route(t.points),id:t.id}))
const promenades=[
 ['dorm',-490,-690,-489,-670],['dorm',-481,-675,-480,-692],
 ['food',-405,-625,-367,-625],['rose',-336,-612,-306,-611],
 ['class',27,177,62,175],['class',43,187,61,181],
 ['study',248,134,275,138],['study',251,131,274,134],
 ['gate',636,233,656,255],['gate',642,258,650,232],
 ['jinjiang',549,273,584,275],['jinjiang',551,283,570,292],
 ['dial',283,132,300,137],['lake',350,84,363,84],
 ['pond',-500,-535,-501,-514],['avenue',367,171,399,181]
].map(([id,x,y,u,v])=>({...route([[x,y],[u,v]]),id}))
const dining=entrances.filter(d=>d.id==='food'||d.id==='rose')
function countFor(id,h){
 if(h<5.5||h>=23)return 0
 if(id==='food'||id==='rose')return meals(h)?4:1
 if(id==='dorm')return (h<9||h>=17)?4:1
 if(id==='class')return (h>=7&&h<12||h>=13&&h<18)?4:1
 if(id==='study')return h>18?4:2
 if(id==='gate')return h<9||h>16&&h<19?4:2
 return h<8||h>20?1:2
}
const meals=h=>h>=6.5&&h<8.5||h>=11&&h<13.5||h>=17&&h<19.5
const kinds=['bike','ebike','car','shuttle','bike','ebike']
export function traffic(time,height,opts,locals){
 const q=level(opts),p=opts.player,h=opts.hour??12
 if(!p||p.inside)return []
 const result=[],rain=opts.weather==='rain',busy=h>=6&&h<22
 const radius=[24,33,44,47][q],limit=[3,6,11,16][q]
 const players=opts.players||[p]
 const actors=[]
 function add(id,seed,pos,type,speed){
   if(!near(p,pos,radius))return
   const {x,y}=pos,z=height(x,y)
   if(!(z>=0))return
   const bike=type==='bike'||type==='ebike',large=type==='car'||type==='shuttle'
   const umbrella=rain&&!bike&&!large
   const size=large?2.3:bike?.9:umbrella?.8:.43
   if(players.some(a=>!a.inside&&near(a,pos,size+.46))||locals.some(a=>near(a,pos,size+.46)))return
   actors.push({...pos,z,id:'ambient-'+id,name:'',ambient:true,role:'npc',color:seed%6,
     gender:seed%2?'female':'male',outfit:(seed*7)%3,hair:floor(seed/3)%3,prop:'none',jump:0,
     bike,shuttle:type==='shuttle',car:type==='car',ebike:type==='ebike',umbrella,speed,
     run:type==='jog',moving:speed>.04,activity:type,size,dist:(p.x-x)**2+(p.y-y)**2})
 }
 const inRange=r=>p.x>r.x0-radius-2&&p.x<r.x1+radius+2&&p.y>r.y0-radius-2&&p.y<r.y1+radius+2
 for(const [i,r] of promenades.entries()){
   if(!inRange(r))continue
   const count=countFor(r.id,h)
   for(let j=0;j<count;j++){
     const seed=i*19+j,run=!rain&&j===0&&(h<8||h>=17&&h<20)&&!['food','rose','class'].includes(r.id)
     const speed=run?2.6:1.16+.08*(i%3)
     const d=time*speed+seed*.293+2*r.length*j/count
     add('walk'+i+'-'+j,seed,sample(r,d,.64),run?'jog':'walk',speed)
   }
 }
 if(meals(h))for(const [i,d] of dining.entries()){
   if(!near(p,d,radius+18))continue
   for(let j=0;j<6;j++){
     const depth=2.25+j*(rain?1.88:1.41)+.12*roll(time*.91,j)
     const side=3.36+.15*sin(j*2.68)
     add('queue'+i+'-'+j,41+j,{x:d.x-depth*d.c+side*d.s,y:d.y-depth*d.s-side*d.c,az:d.az},'queue',0)
   }
 }
 // 本地车流使用与竞速相同的道路中心线，按弧长二分查找当前路段。
 for(const [i,r] of roads.entries()){
   if(!inRange(r))continue
   const count=Math.ceil(2*r.length/54),lane=r.id==='avenue'?.86:1.42
   for(let j=0;j<count;j++){
     const type=kinds[j%kinds.length]
     if(!busy&&type!=='car'||rain&&type==='bike')continue
     const speed=type==='car'?7.8:type==='shuttle'?5.4:type==='ebike'?4.75:3.52
     const pos=sample(r,time*speed+2*r.length*j/count+i*13,lane)
     add('road'+i+'-'+j,103+j,pos,type,speed)
   }
 }
 actors.sort((a,b)=>a.dist-b.dist)
 for(const a of actors){
   if(!result.some(o=>near(o,a,o.size+a.size)))result.push(a)
   if(result.length>=limit)break
 }
 return result
}

// Paper-white egrets bank over the park, fish occasionally breach the surface,
// and strays wander near the three feeding sites without taking interactive slots.
export function wildlife(time,height,eye,opts={}){
 const q=level(opts),h=opts.hour??12,out=[]
 if(opts.inside)return out
 const p={x:eye[0],y:eye[1]}
 if(h>=5.5&&h<19.5&&opts.weather!=='rain'){
   for(const [j,[x,y]] of [[269,139],[387,177],[648,245],[569,281],[-378,-621],[-490,-526],[346,92],[47,181],[-480,-669]].entries()){
     if(!near(p,{x,y},60))continue
     for(let i=0;i<[2,3,5,7][q];i++){
       const a=time*.265+j*1.75-i*.105,r=18+(i%2?-.5:1)*i
       out.push({kind:'egret',x:x+r*cos(a),y:y+r*.83*sin(a),z:13.7+2*sin(a*2)+i*.32,az:atan2(.83*cos(a),-sin(a)),phase:i*.74})
     }
     break
   }
 }
 for(const s of spots){
   if(!near(p,s,31))continue
   if(s.kind==='fish'){
     for(let i=0;i<[1,2,3,5][q];i++){
       const a=.37*time+i*2.4,r=1.3+i*.35
       const x=s.tx+r*cos(a),y=s.ty+r*.68*sin(a)
       if(height(x,y)>=0)continue
       const jump=mod(time*.36+i*.55,1)
       out.push({kind:'fish',x,y,z:s.tz-.037+.24*sin(PI*min(1,jump*4)),az:atan2(.68*cos(a),-sin(a)),phase:a,jump,index:i})
     }
   }else if(q>0){
     const a=time*.44+s.x,r=1.64
     const x=s.tx+r*cos(a),y=s.ty+r*sin(a)+(s.id==='ginger'?3:0),z=height(x,y)
     if(z>=0&&Math.abs(z-s.tz)<.32)out.push({kind:'stray',x,y,z,az:a+PI/2,phase:a})
   }
 }
 return out
}

