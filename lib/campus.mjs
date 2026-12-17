import {goods,gestures,chinaDay,owns} from '../public/campus.mjs'
import {cards} from '../public/errands.mjs'
import {bike} from './race.mjs'
export function restoreFields(data={}){
 const num=k=>Number.isSafeInteger(data[k])&&data[k]>=0?data[k]:0
 const list=(key,options)=>options.filter(k=>Array.isArray(data[key])&&data[key].includes(k))
 return {items:list('items',['umbrella','charm','mint']),dayPass:Number.isInteger(data.dayPass)&&data.dayPass>=0&&data.dayPass<=chinaDay(Date.now())?data.dayPass:-1,
  lastMorning:Number.isSafeInteger(data.lastMorning)&&data.lastMorning>=0&&data.lastMorning<=Date.now()?data.lastMorning:null,deliveries:num('deliveries'),peCredits:num('peCredits'),lapBest:num('lapBest'),postcards:list('postcards',cards.map(c=>c.id)),
  textbook:typeof data.textbook==='string'?data.textbook.slice(0,40):''}
}
export function buy(p,id,now){
 const item=goods.find(x=>x.id===id),life=p.life
 if(!item)throw Error('没有这件商品')
 if(owns(life,id,now))throw Error('已拥有该物品')
 const price=id==='short'&&owns(life,'day',now)?0:item.price
 if(life.coins<price)throw Error('校园卡余额不足')
 if(id==='short'){
   if(p.bike||p.inside||p.hook||p.job?.kind==='lap'||now-p.jumpedAt<720)throw Error('请在室外步行时短租')
   bike(p,true);p.shortUntil=now+90000
 }else if(id==='day')life.dayPass=chinaDay(now)
 else life.items.push(id)
 life.coins-=price
 return item.name+' · '+(price?'余额 -¥'+price:'日卡免费')
}
export function gesture(p,msg,now,mode){
 const option=gestures.find(([id,emoji])=>msg.id!=null?id===msg.id:emoji===msg.emoji)
 if(!option||mode!=='free'&&msg.id==null)throw Error('校园生活中才能使用此表情')
 if(now-(p.emoteAt??-Infinity)<1500)throw Error('请稍后再发')
 p.gesture=option[0];p.emoji=option[1];p.emoteAt=now
}
// 同一帧只弹一次，最近 8 组留给因网络积压而错过状态推送的玩家。
const noteLimit=8
export function notifyPlayer(p,text,now){
 if(typeof text!=='string'||!text.trim())return
 const sameTick=now!=null&&p.noteAt===now
 const notes=p.notes??[]
 p.note={seq:(p.note?.seq??0)+1,text:sameTick?p.note.text+' · '+text:text}
 p.noteAt=now
 p.notes=[...(sameTick?notes.slice(0,-1):notes.slice(1-noteLimit)),p.note]
}
export function rain(p,ctx,dt){
 const wet=!p.bus&&ctx.weather==='rain'&&!p.inside&&!p.life.items.includes('umbrella')
 const buddy=wet&&ctx.players.some(q=>q!==p&&!q.inside&&!q.bus&&q.life.items.includes('umbrella')&&Math.hypot(p.x-q.x,p.y-q.y)<=3)
 if(buddy&&!p.sheltered)notifyPlayer(p,'共撑一把伞 · 不再淋雨',ctx.now)
 p.sheltered=buddy
 if(wet&&!buddy&&p.run&&!p.bike)p.lifeClock.mood+=dt/3
}
export function rewardMorning(p,ctx){
 if(p.inside!=='class'||ctx.hour<7.5||ctx.hour>=8||ctx.now-(p.life.lastMorning??-Infinity)<1200000-25000)return ''
 p.life.lastMorning=ctx.now
 p.life.coins+=5;p.life.credits++
 return ' · 早八全勤 +¥5、学分 +1'
}
export function clockTick(ctx){
 const {room,hour,players}=ctx,prev=room.lastHour
 room.lastHour=hour
 if(prev==null)return
 if(prev<7.5&&hour>=7.5&&hour<8)ctx.notify('早八倒计时！8 点前到公共教学楼听课可获全勤奖')
 if(prev<21.5&&hour>=21.5&&hour<22){
   for(const p of players)if(['study','stacks'].includes(p.inside)){
     p.bell=ctx.now;notifyPlayer(p,'图书馆即将闭馆，请带好随身物品回宿舍休息',ctx.now)
   }
 }
}

