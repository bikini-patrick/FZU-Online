import {nearField,aimSample,shotResult} from '../public/fields26.mjs'

// 场内只存本房赛况和每位同学的最近一球，个人累计次数由校园卡保存。
function eligible(p,ctx){
 const f=nearField(p)
 if(!f||p.offline||p.pair||p.bike||p.bus||p.hook||p.sessionLesson||p.job||p.tray||ctx.now-p.jumpedAt<720)return
 const z=ctx.height(p.x,p.y)
 if(!(z>=0)||Math.abs(z-p.z)>.41)return
 return f
}
function current(p,ctx){
 const aim=p.sportAim
 if(!aim)return
 if(ctx.now-aim.at>=11000||eligible(p,ctx)?.id!==aim.field||Math.hypot(p.x-aim.x,p.y-aim.y)>.45){
   delete p.sportAim
   return
 }
 return aim
}
function roomSports(ctx){
 return ctx.room.sports26??={shots:new Map(),totals:new Map()}
}
export function sportAction(p,msg,ctx){
 const now=ctx.now
 if(msg.action==='cancel'){
   delete p.sportAim
   return '已取消瞄准'
 }
 const f=eligible(p,ctx)
 if(!f)throw Error('请空手步行到罚球点附近，先结束其他互动')
 if(msg.action==='aim'){
   if(current(p,ctx))throw Error('已开始瞄准')
   if(now<(p.sportReady??0))throw Error('请等待上一球落地')
   if(now<(p.aimReady??0))throw Error('请稍后再瞄准')
   p.aimReady=now+500
   p.az=Math.atan2(f.ty-p.y,f.tx-p.x)
   p.sportAim={field:f.id,stage:'lock',at:now,x:p.x,y:p.y}
   return
 }
 const aim=current(p,ctx)
 if(!aim||aim.stage!==msg.action)throw Error('请重新开始瞄准')
 const elapsed=now-aim.at
 if(elapsed<160)throw Error('请等指针滑入中间色带')
 const sample=aimSample(elapsed)
 if(msg.action==='lock'){
   Object.assign(aim,{stage:'shoot',at:now,side:sample})
   return
 }
 // 方向和力度只能取自两次服务端计时，不信任客户端位置、成绩和命中标记。
 const shot={by:p.id,field:f.id,x:p.x,y:p.y,z:p.z,at:now,side:aim.side,power:sample}
 shot.hit=shotResult(shot)
 delete p.sportAim
 p.sportReady=now+2500
 const room=roomSports(ctx)
 for(const id of room.totals.keys())if(!ctx.players.some(q=>q.id===id))room.totals.delete(id)
 if(!room.totals.has(p.id))room.totals.set(p.id,{})
 const row=room.totals.get(p.id)[f.id]??={shots:0,scored:0}
 room.shots.set(p.id,shot)
 const term=p.life.term??={}
 for(const tally of [term,row]){
   tally.shots=(tally.shots||0)+1
   tally.scored=(tally.scored||0)+Number(shot.hit)
 }
 return f.id==='hoop'?'篮球已出手':'已起脚射门'
}
export function sportView(p,ctx){
 if(!p)return null
 const room=roomSports(ctx),aim=current(p,ctx)
 const flights=[],scores=[]
 for(const [id,shot] of room.shots){
   if(ctx.now-shot.at>=2500||!ctx.players.some(q=>q.id===id)){
     room.shots.delete(id)
     continue
   }
   const player=ctx.players.find(q=>q.id===id),radius=ctx.aoi??100
   if(!p.inside&&!player.inside&&!player.offline&&Math.hypot(p.x-shot.x,p.y-shot.y)<=radius&&
      Math.hypot(p.x-player.x,p.y-player.y)<=radius)flights.push(shot)
 }
 // 只按当前场地排名，冠军首先比较命中数，同分时出手较少者优先。
 const f=nearField(p)
 if(f)for(const q of ctx.players){
   const tally=room.totals.get(q.id)?.[f.id]
   if(tally)scores.push({id:q.id,...tally})
 }
 scores.sort((a,b)=>b.scored-a.scored||a.shots-b.shots)
 return {aim:aim?{stage:aim.stage,at:aim.at}:null,flights,scores,ready:p.sportReady??0}
}
