import {places} from './life.mjs'
// Fictional scenic rides. Intermediate points use a wider margin than pedestrian routes.
const lines=[
 ['class','jinjiang',[[223,183],[248,205],[280,212],[513,256]]],
 ['avenue','study',[[304,154],[300,152],[296,147],[282,144]]]
]
export function busLine(id){
 const spec=lines.find(([a,b])=>id===a||id===b)
 if(!spec)return null
 const [a,b,turns]=spec,from=places.find(x=>x.id===id),to=places.find(x=>x.id===(a===id?b:a))
 const points=[[from.x,from.y],...(id===a?turns:[...turns].reverse()),[to.x,to.y]]
 const legs=[]
 let length=0
 for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[u,v]=points[i],d=Math.hypot(u-x,v-y)
   legs.push({x,y,at:length,d,dx:(u-x)/d,dy:(v-y)/d})
   length+=d
 }
 return {from,to,points,legs,length}
}
export function busPoint(line,metres){
 const l=line.legs.find(r=>r.at+r.d>metres)||line.legs.at(-1)
 const n=Math.max(0,Math.min(l.d,metres-l.at))
 return {x:l.x+l.dx*n,y:l.y+l.dy*n,az:Math.atan2(l.dy,l.dx)}
}
