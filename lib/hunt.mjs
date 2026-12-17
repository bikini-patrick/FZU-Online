import {randomInt} from 'node:crypto'
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function huntStart(zone,height){
 const points=[]
 // A walkable spoke back to the spawn point guarantees access without jumping.
 const offset=randomInt(360)*Math.PI/180
 for(let i=0;i<144;i++){
   const az=offset+i*Math.PI/72
   let z=height(zone.x,zone.y),last
   for(let r=.1;r<=zone.r-2;r+=.1){
     const x=zone.x+Math.cos(az)*r,y=zone.y+Math.sin(az)*r,h=height(x,y)
     if(h<0||Math.abs(z-h)>.401)break
     z=h
     if(r>=9&&Math.round(r*10)%30===0)last={x,y,z}
     if(r>20&&randomInt(520)===0)break
   }
   if(last)points.push(last)
 }
 const cards=[]
 for(const gap of [15,9,5]){
   while(cards.length<5){
     const possible=points.filter(p=>cards.every(c=>dist(p,c)>gap))
     if(!possible.length)break
     const point=possible[randomInt(possible.length)]
     cards.push({...point,id:cards.length,kind:'hunt'})
   }
 }
 if(cards.length<5)throw Error('可用点不足，请换地图')
 return {cards,pulseUntil:0}
}
export function huntPick(hunt,p,now,visible){
 const index=hunt.cards.findIndex(c=>dist(p,c)<=2.5&&Math.abs(p.z-c.z)<1&&visible(p,c,dist(p,c)))
 if(index<0)throw Error('走到校园卡 2.5 米内，再按 E 拾取')
 hunt.cards.splice(index,1);p.found++;p.score++
 hunt.pulseUntil=now+3800
}
export function huntView(hunt,p,now){
 const list=[...hunt.cards].sort((a,b)=>dist(a,p)-dist(b,p))
 let pulse=[]
 if(list.length&&now<hunt.pulseUntil){
   const {x,y}=list[0],a=Math.round(Math.atan2(y-p.y,x-p.x)*4/Math.PI)*Math.PI/4
   pulse=[[p.x+Math.cos(a)*28,p.y+Math.sin(a)*28]]
 }
 return {left:list.length,nearby:list.filter(c=>dist(c,p)<=32),pulse}
}
