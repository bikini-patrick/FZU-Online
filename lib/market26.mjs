import {shelves,themes,themeCost,dailyGoals,badges,countFor,inShop} from '../public/market26.mjs'
import {chinaDay} from '../public/campus.mjs'
const safe=(value,cap=1e7)=>Number.isSafeInteger(value)&&value>=0?Math.min(value,cap):0
export function termFrom(source={},now=Date.now()){
 const raw=source||{},day=chinaDay(now),today=raw.day===day
 const owned=themes.map((_,i)=>i).filter(i=>!i||Array.isArray(raw.owned)&&raw.owned.includes(i))
 const claim=(list,entries)=>list.map(a=>a[0]).filter(k=>Array.isArray(entries)&&entries.includes(k))
 const teamUntil={}
 for(const k of ['fish','jog','tour']){
   const until=raw.teamUntil?.[k]
   if(Number.isSafeInteger(until)&&until>now&&until<=now+90000)teamUntil[k]=until
 }
 return {day,teamUntil,decor:owned.includes(raw.decor)?raw.decor:0,owned,
   scored:safe(raw.scored,safe(raw.shots)),shots:safe(raw.shots),teams:safe(raw.teams),
   daily:Object.fromEntries(dailyGoals.map(([k,,,cap])=>[k,today?safe(raw.daily?.[k],cap):0])),
   claimed:today?claim(dailyGoals,raw.claimed):[],badges:claim(badges,raw.badges)}
}
export function freshDay(p,now){
 if(p.life.term.day!==chinaDay(now)){
   p.life.term=termFrom(p.life.term,now);p.partialSteps=0
 }
 return p.life.term
}
export function earn(p,key,now,quantity=1){
 const row=dailyGoals.find(([k])=>k===key),t=freshDay(p,now)
 if(!row||!Number.isFinite(quantity)||quantity<=0)return
 t.daily[key]=Math.min(row[3],t.daily[key]+Math.floor(quantity))
}
export function recordStride(p,old,dt,now){
 if(p.inside||p.bus||p.bike||(p.pair?.duo==='ride'&&p.pair.until===0)||!p.moving||!p.run||p.offline||p.pair?.pairing)return
 const d=Math.hypot(p.x-old.x,p.y-old.y)
 if(!(d>0&&d<=Math.min(dt,.25)*8+.015))return
 freshDay(p,now)
 p.partialSteps=(p.partialSteps||0)+d
 if(p.partialSteps>=1){earn(p,'steps',now,p.partialSteps);p.partialSteps%=1}
}
export function marketAction(p,m,now){
 const life=p.life,t=freshDay(p,now)
 if(m.action==='claim'){
   const daily=m.tab==='today'
   if(!daily&&m.tab!=='badges')throw Error('请选择奖励类别')
   const goal=(daily?dailyGoals:badges).find(b=>b[0]===m.id)
   const list=daily?t.claimed:t.badges
   if(!goal||list.includes(m.id))throw Error('奖励不存在或已领取')
   if(countFor(life,m.id,daily)<goal[3])throw Error('目标尚未达成')
   list.push(m.id);life.coins+=goal[4]
   return goal[1]+' · 校园卡 +¥'+goal[4]
 }
 if(p.pair||p.tray||p.bike||p.sessionLesson||p.hook||p.bus||p.job||p.sportAim)throw Error('请先结束当前活动')
 if(m.action==='shop'){
   const product=shelves.find(x=>x.id===m.id)
   if(!product||product.site!==p.inside||!inShop(p))throw Error('请走到对应店铺的柜台前')
   if(now<(p.storeAfter||0))throw Error('请稍后再购买')
   if(life.coins<product.price)throw Error('校园卡余额不足')
   if(product.food&&life.journal.food>97)throw Error('猫粮已满')
   const changes=['hunger','energy','mood'].filter(k=>product[k]&&life[k]<100)
   if(!product.food&&!changes.length)throw Error('状态已满，无需购买')
   p.storeAfter=now+650;life.coins-=product.price
   if(product.food)life.journal.food+=product.food
   for(const k of changes)life[k]=Math.min(100,life[k]+product[k])
   if(!life.journal.tours.includes(p.inside))life.journal.tours.push(p.inside)
   earn(p,'stop',now)
   return product.name+' · 已支付 ¥'+product.price
 }
 if(p.inside!=='dorm')throw Error('请先进入 64 号楼宿舍')
 if(m.action==='theme'){
   if(!Number.isInteger(m.id)||!themes[m.id])throw Error('无效主题')
   const cost=t.owned.includes(m.id)?0:themeCost[m.id]
   if(life.coins<cost)throw Error('校园卡余额不足')
   if(cost){life.coins-=cost;t.owned.push(m.id)}
   t.decor=m.id
   return '换上'+themes[m.id]+(cost?' · 已支付 ¥'+cost:'')
 }
 if(m.action==='wear'){
   const change={}
   for(const [key,cap] of [['hair',3],['outfit',3],['color',6]]){
     if(!Object.hasOwn(m,key))continue
     if(!Number.isInteger(m[key])||m[key]<0||m[key]>=cap)throw Error('无效造型')
     change[key]=m[key]
   }
   if(!Object.keys(change).length)throw Error('请选择造型')
   Object.assign(p,change)
   return '已更换造型'
 }
 throw Error('请选择操作')
}
