import {randomInt} from 'node:crypto'
import {CHECKINS,checkinById,missionTarget,atTarget,distance,books,bookSites,catSites,classSites,ridePath,stadiumPath,snacks,dailyLimit,dailyBonus} from '../public/checkin.mjs'

const requireIt=(ok,why)=>{if(!ok)throw Error(why)}
const int=(v,max=1e8)=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:0
const dayOf=now=>Math.floor((now+8*3600000)/86400000) // Asia/Shanghai
const pick=(list,raw)=>list.filter(v=>Array.isArray(raw)&&raw.includes(v))

// Server-owned daily order survives reconnect; physical challenges and posture end on logout.
export function restorePassport(raw){
 const stamps=pick(CHECKINS.map(s=>s.id),raw?.stamps)
 const best=int(raw?.best,dailyLimit),attempt=raw?.attempt
 const validAttempt=attempt&&Number.isSafeInteger(attempt.start)&&attempt.start>=0&&attempt.start<=8640000000000000&&
    attempt.day===dayOf(attempt.start)&&[0,1,2].includes(attempt.index)
 return {stamps,points:Math.max(stamps.length*10,int(raw?.points)),
   today:best?int(raw?.today,1e6):0,best,lap:int(raw?.lap,180000),
   snacks:pick([0,1,2],raw?.snacks).slice(0,2),
   ...(validAttempt?{attempt:{day:attempt.day,start:attempt.start,index:attempt.index}}:{})}
}
export function initPassport(p){
 p.life.passport=restorePassport(p.life.passport)
 p.passportSeat=null
 p.passportRuntime={bookAt:randomInt(bookSites.length),book:randomInt(books.length),cat:randomInt(catSites.length),
   seat:randomInt(classSites.length),task:null,card:null}
}

function routeFor(ctx){
 const day=dayOf(ctx.now)
 if(ctx.room.route40?.day!==day){
   // Same order for all players on a China calendar day, including after restart.
   let seed=(day^0x9375ac9)>>>0
   const bag=CHECKINS.map(q=>q.id),ids=[]
   while(ids.length<3){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     ids.push(bag.splice(Math.floor(seed/4294967296*bag.length),1)[0])
   }
   ctx.room.route40={day,ids}
 }
 return ctx.room.route40
}
function dish(ctx){
 const period=Math.floor(ctx.now/30000),stock=ctx.room.dish40
 if(stock?.period!==period)ctx.room.dish40={period,remaining:5}
 return ctx.room.dish40
}
function active(p,ctx){
 const a=p.life.passport
 if(a.attempt&&(a.attempt.day!==dayOf(ctx.now)||ctx.now<a.attempt.start||ctx.now-a.attempt.start>dailyLimit))delete a.attempt
 return a.attempt
}
const titleFor=a=>a.stamps.length===12?'福大通':a.stamps.includes('avenue')?'嘉锡大道车神':a.stamps.includes('gate')?'福大人':'新同学'
function pose(p,now,gesture){
 p.gesture=gesture;p.emoteAt=now;p.emoji=''
}
function cancel(p,reason=''){
 const s=p.passportRuntime
 if(!s?.task)return
 if(s.task.id==='class'&&p.gesture==='sit')p.gesture=''
 p.passportSeat=null
 s.task=null
 if(reason)s.warning={n:(s.warning?.n||0)+1,text:reason}
}
function stamp(p,q,ctx){
 const a=p.life.passport,s=p.passportRuntime,now=ctx.now
 const attempt=active(p,ctx),route=routeFor(ctx)
 const first=!a.stamps.includes(q.id)
 if(first){
   a.stamps.push(q.id)
   a.points+=10
 }
 let bonus=0
 if(attempt&&route.ids[attempt.index]===q.id&&++attempt.index===route.ids.length){
   const ms=Math.max(1,now-attempt.start)
   if(a.today!==route.day){a.points+=dailyBonus;bonus=dailyBonus;a.today=route.day;a.best=ms}
   else a.best=Math.min(ms,a.best||ms)
   delete a.attempt
 }
 cancel(p)
 if(q.id==='gate'||q.id==='night'){
   // Face away from the landmark so the front portrait camera includes its inscription.
   p.az=q.id==='gate'?Math.atan2(p.y-240.0145,p.x-626.48433):-2.8523
   p.input=null;p.moving=p.run=false
   pose(p,now,'peace')
 }else pose(p,now,'stamp')
 s.card={id:q.id,at:now,bonus,first}
 if(first||bonus)ctx.notify?.(p.name+' 在'+q.name+'盖了「'+q.reward+'」章'+(bonus?' · 完成每日路线':''))
 return '「'+q.reward+'」'+(first?' +10 分':' · 复访')+(bonus?' · 每日路线 +'+bonus+' 分':'')
}

// Called only after a successful authoritative action. Do not accept client coordinates.
export function passportTransit(p,type,now){
 const s=p.passportRuntime,t=s?.task
 if(!t)return
 if(type==='exit'&&t.id==='dorm'){if(now<t.alarm)return cancel(p,'请等闹钟响后再出门');t.exited=true;return}
 if(type==='bike'&&t.id==='avenue'&&p.bike)return
 if(['travel','spawn','exit','enter','floor','unstuck','shuttle','bike','offline'].includes(type))cancel(p,'地点或交通方式改变，本次挑战已取消')
}

function startTask(p,q,ctx){
 const s=p.passportRuntime,t={id:q.id,start:ctx.now}
 if(q.id==='dorm'){
   s.task={...t,alarm:ctx.now+3000,end:ctx.now+23000}
   return '3 秒后铃响，铃响再出门'
 }
 if(q.id==='class'){
   const target=classSites[s.seat],side=Math.sign(target.x)
   const occupied=ctx.players.filter(o=>o.inside==='class').map(o=>o.passportSeat||o.sessionLesson?.seat).filter(Boolean)
   const chairs=[]
   for(const col of [-1,0,1])for(const row of (target.y>0?[2,3,4]:[0,1])){
     const x=4.46*side+col*1.25,y=row*1.72-2.518
     if(!occupied.some(o=>Math.hypot(o.x-x,o.y-y)<.2))chairs.push({x,y,z:0,az:Math.PI/2})
   }
   requireIt(chairs.length,'该区座位已满，请稍候')
   p.passportSeat=chairs[0]
   s.task={...t,end:ctx.now+30000,x:p.x,y:p.y}
   p.input=null;p.moving=p.run=false
   pose(p,ctx.now,'sit')
   return '在 '+target.name+' 落座，保持 30 秒'
 }
 const ride=q.id==='avenue'
 requireIt(ride?!!p.bike:!p.bike,ride?'先按 B 或点借车，再开始挑战':'请先还车')
 s.task={...t,end:ctx.now+(ride?90000:180000),next:1}
 if(ride)p.az=Math.atan2(ridePath[1].y-p.y,ridePath[1].x-p.x)
 return ride?'沿大道骑行，按路标到西端':'向东出发，沿跑道顺时针一圈'
}
export function passportAction(p,msg,ctx){
 const s=p.passportRuntime,a=p.life.passport,{now}=ctx
 const action=msg.action??'check'
 if(action==='board'){
   requireIt(now>=(s.boardAfter||0),'请稍后刷新')
   s.boardAfter=now+2000
   s.board=ctx.players.filter(o=>!o.offline&&o.life?.passport?.today===dayOf(now)&&o.life.passport.best)
     .map(o=>[o.name,o.life.passport.best]).sort((a,b)=>a[1]-b[1]).slice(0,50)
   return
 }
 requireIt(now>=(s.after||0),'打卡太快，请稍候')
 s.after=now+300
 if(action==='cancel'){cancel(p);return '已结束本次挑战'}
 if(action==='daily'){
   const r=routeFor(ctx)
   requireIt(!active(p,ctx),'已在每日路线中')
   requireIt(!s.task,'完成当前挑战后再开始计时')
   a.attempt={day:r.day,index:0,start:now}
   return '每日路线开始 · 25 分钟内依次完成 3 站'
 }
 if(action==='abandon'){delete a.attempt;return '已退出每日路线'}
 const q=checkinById(msg.id)
 requireIt(q,'未找到打卡点')
 requireIt(!s.task,'请先完成或取消当前挑战')
 requireIt(!p.offline&&!p.bus&&!p.pair&&!p.sessionLesson&&!p.sportAim&&!p.hook&&!p.tray&&!p.job,'请先结束其他互动')
 requireIt(q.id==='avenue'||!p.bike,'请先还车')
 requireIt(!(now-p.jumpedAt<720),'请落地后打卡')
 requireIt(atTarget(p,missionTarget(q,s)),'请靠近护照指定的打卡点')
 const today=active(p,ctx)
 const onRoute=today&&routeFor(ctx).ids[today.index]===q.id
 requireIt(!a.stamps.includes(q.id)||onRoute,'已有此章，可在护照中重拍明信片')
 if(q.kind==='photo'||q.kind==='night'){
   requireIt(action==='photo','请使用护照相机拍照')
   if(q.kind==='night')requireIt(ctx.hour>=22&&ctx.hour<24&&p.z>=4.8,'请在校园时间 22:00 至午夜到图书馆阶顶')
 }else{
   requireIt(action==='check','无效的打卡操作')
   if(['ride','lap','seat','alarm'].includes(q.kind))return startTask(p,q,ctx)
   if(q.kind==='dish'){
     const stock=dish(ctx)
     requireIt(now%30000<20000&&stock.remaining>0,'本轮已结束，请等下一轮限量菜')
     stock.remaining--
     p.life.hunger=Math.min(100,p.life.hunger+20)
   }
   if(q.kind==='quiz'){
     requireIt(msg.answer===1,'再看看日晷上的年份吧')
   }
   if(q.kind==='snack'){
     requireIt(Number.isInteger(msg.item)&&msg.item>=0&&msg.item<snacks.length,'请选择福州小吃')
     requireIt(!a.snacks.includes(msg.item),'这一样已经买过啦')
     requireIt(p.life.coins>=2,'校园卡余额不足，先去上课或自习吧')
     p.life.coins-=2;a.snacks.push(msg.item)
     if(a.snacks.length<3)return '买到'+snacks[msg.item]+' · 已收集 '+a.snacks.length+' / 3'
     a.snacks=[]
   }
 }
 return stamp(p,q,ctx)
}

export function passportTick(p,ctx){
 const s=p.passportRuntime,t=s?.task
 if(!t)return
 const {now}=ctx,q=checkinById(t.id)
 if(p.offline||p.pair||p.bus||p.sessionLesson||p.sportAim||p.hook||p.tray||p.job)return cancel(p,'其他活动开始，本次挑战已中断')
 if(t.id==='class'){
   if(p.inside!=='class'||distance(p,t)>.08||p.moving||now-p.jumpedAt<720)return cancel(p,'已离座，请重新开始专注')
   if(now>=t.end)return stamp(p,q,ctx)
   pose(p,now,'sit')
   return
 }
 if(now>t.end)return cancel(p,'挑战超时，回到起点再试一次吧')
 if(t.id==='dorm'){
   if(t.exited&&!p.inside&&now>=t.alarm&&distance(p,q)<28)return stamp(p,q,ctx)
   if(p.inside!=='dorm')cancel(p,'请等闹钟响后再出门')
   return
 }
 const ride=t.id==='avenue',path=ride?ridePath:stadiumPath
 if(p.inside||!!p.bike!==ride)return cancel(p,'请保持原来的交通方式')
 if(!atTarget(p,path[t.next]))return
 if(++t.next<path.length)return
 const elapsed=now-t.start
 if(elapsed<(ride?22000:47000))return cancel(p,'用时异常，请重试')
 if(!ride)p.life.passport.lap=Math.min(p.life.passport.lap||elapsed,elapsed)
 return stamp(p,q,ctx)
}
export function passportView(p,ctx){
 const s=p.passportRuntime,a=p.life.passport,route=routeFor(ctx)
 return {...a,title:titleFor(a),book:s.book,bookAt:s.bookAt,seat:s.seat,cat:s.cat,
   task:s.task||undefined,card:s.card||undefined,warning:s.warning,route:route.ids,
   attempt:active(p,ctx)||undefined,day:route.day,left:p.inside==='food'?dish(ctx).remaining:undefined,
   board:s.boardAfter>ctx.now?s.board:undefined}
}
