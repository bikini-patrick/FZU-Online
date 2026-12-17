import {randomInt} from 'node:crypto'
import {spots} from '../public/spots.mjs'
import {cats,books,catById,fishById,roomById,FEED_MS,BOOK_MS,REEL_MS} from '../public/places22.mjs'

const addMood=(p,n)=>p.life.mood=Math.min(100,p.life.mood+n)
const near=(p,x,y,range)=>Math.hypot(p.x-x,p.y-y)<=range
const waitText=ms=>Math.max(1,Math.ceil(ms/1000))+' 秒'
export function fishingView(p,now){
 const hook=p.hook
 if(!hook)return null
 const {landed,bite,target}=hook
 if(landed!=null&&now<landed+2800)return {phase:'caught',since:landed,target,kind:hook.kind,size:hook.size}
 if(landed==null&&now<bite)return {phase:'wait',since:hook.at,target}
 if(landed==null&&now<bite+REEL_MS)return {phase:'bite',since:bite,target}
 p.hook=null
 return null
}
export function animalView(scene,now){
 return cats.map(({id})=>{
   const event=scene.get(id)
   return {id,eating:now<event?.eatsUntil,happy:now<event?.happyUntil}
 })
}
export function dailyAction(p,msg,now,height,scene){
 const a=p.life,j=a.journal,action=msg.type
 if(action==='cancelCast'){
   if(!p.hook)throw Error('当前没有抛竿')
   p.hook=null
   return '已收起鱼竿'
 }
 if(action==='reel'){
   const fishing=fishingView(p,now)
   if(!fishing)throw Error('错过了咬钩，再抛一次吧')
   if(fishing.phase==='caught')throw Error('已经收竿')
   if(fishing.phase==='wait'){p.hook=null;return '提早了，等浮漂下沉再收竿'}
   const hook=p.hook,fish=fishById(hook.kind)
   hook.landed=now
   hook.size=randomInt(fish.size[0],fish.size[1]+1)
   const record=j.fish[fish.id],fresh=record.count===0
   record.count++;record.max=Math.max(record.max,hook.size)
   addMood(p,4)
   if(fresh)a.coins+=3
   return fish.name+' · '+hook.size+' cm，已放流'+(fresh?' · 首次记录 +¥3':'')
 }
 if(p.hook)throw Error('请先收竿')
 if(p.bike)throw Error('请先还车')
 if(action==='refill'){
   if(j.food>96)throw Error('背包已满')
   if(a.coins<3)throw Error('余额不足，去自习或上课可获得奖励')
   a.coins-=3;j.food+=3
   return '补给成功 · 猫粮 +3，余额 -¥3'
 }
 if(action==='read'){
   if(!j.loan)throw Error('请先到图书馆二楼借一本书')
   const left=j.loan.at+BOOK_MS-now
   if(left>0)throw Error('再读 '+waitText(left)+' 即可完成')
   const id=j.loan.id
   if(!j.books.includes(id)){j.books.push(id);a.credits++}
   j.loan=null;addMood(p,3)
   return '读完《'+books[id].title+'》，已归还 · 学分 +1'
 }
 if(p.inside)throw Error('请先走到室外')
 const spot=spots.find(s=>s.id===msg.place)
 if(!spot)throw Error('地点不存在')
 if(action==='cast'){
   if(spot.kind!=='fish'||!near(p,spot.x,spot.y,3.6))throw Error('请走近垂钓点')
   if(now-p.jumpedAt<720)throw Error('落地后才能抛竿')
   const k=(p.slot%2===0?1:-1)*Math.ceil(p.slot/2)*.46
   const x=spot.x-Math.sin(spot.az)*k,y=spot.y+Math.cos(spot.az)*k
   const ok=height(x,y)>=0&&Math.abs(height(x,y)-height(spot.x,spot.y))<.41
   const target=[spot.tx-Math.sin(spot.az)*k*.48,spot.ty+Math.cos(spot.az)*k*.48,spot.tz]
   p.x=ok?x:spot.x;p.y=ok?y:spot.y;p.z=height(p.x,p.y)
   p.az=Math.atan2(target[1]-p.y,target[0]-p.x)
   p.input=null;p.moving=p.run=false
   const weights=spot.id==='lake'?['gold','gold','silver','koi']:['green','green','silver','koi']
   p.hook={at:now,bite:now+randomInt(2250,4951),landed:null,target,kind:weights[randomInt(weights.length)]}
   return '已抛竿，等浮漂下沉'
 }
 if(spot.kind!=='cat'||!near(p,spot.tx,spot.ty,4.25))throw Error('请再靠近小猫一点')
 const cat=catById(spot.id),record=j.cats[cat.id],effect=scene.get(cat.id)||{}
 if(action==='feed'){
   if(!j.food)throw Error('猫粮用完了，打开手帐可以补给')
   if(record.feeds&&record.last+FEED_MS>now)throw Error(cat.name+'还不饿，再等 '+waitText(record.last+FEED_MS-now))
   j.food--;record.feeds++;record.last=now
   record.bond=Math.min(5,record.bond+1)
   effect.eatsUntil=now+5000
   addMood(p,5)
 }else if(action==='pet'){
   if(record.pet&&now-record.pet<12000)throw Error('让它歇一会儿吧')
   record.pet=now
   addMood(p,2)
 }else throw Error('未知的互动')
 p.az=Math.atan2(spot.ty-p.y,spot.tx-p.x)
 effect.happyUntil=Math.max(effect.happyUntil??0,now+(action==='feed'?6500:3300))
 scene.set(cat.id,effect)
 return action==='feed'?cat.name+'在吃猫粮 · 亲密度 '+record.bond+'/5 · 剩余 '+j.food+' 份':cat.name+'蹭了蹭你的手'
}
export function visit(p,now){
 const place=roomById(p.inside),j=p.life.journal
 if(!place||!near(p,...place.point,2.25))throw Error('请走到室内互动点附近')
 if(place.id==='stacks'){
   if(j.loan)throw Error('你借的书还在手帐里，先读完吧')
   const id=books.findIndex((_,i)=>!j.books.includes(i))
   if(id<0)return '馆藏短篇已读完，打开手帐可重读'
   j.loan={id,at:now}
   if(!j.tours.includes(place.id))j.tours.push(place.id)
   return '借到《'+books[id].title+'》 · 打开手帐阅读'
 }
 const fresh=!j.tours.includes(place.id)
 if(fresh){j.tours.push(place.id);p.life.coins+=3;addMood(p,5)}
 return place.action+'完成'+(fresh?' · 首次到访 +¥3':' · 已收录在手帐')
}
