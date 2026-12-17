import {randomUUID} from 'node:crypto'
import {notifyPlayer} from './campus.mjs'
import {places} from '../public/life.mjs'
import {spots} from '../public/spots.mjs'
import {doorAt} from '../public/entrances.mjs'
import {teamTasks,teamStops} from '../public/team26.mjs'

// 成员关系只存在于当前房间，不写进个人存档。开局时冻结名单，换房、
// 重置或解散后，即使旧按钮延迟到达也不能影响另一支队伍。
const deadline=6*60_000,interval=90_000
const recruitNotice=new WeakMap()
const near=(a,b,r)=>Math.hypot(a.x-b.x,a.y-b.y)<=r
const lake=spots.find(s=>s.id==='lake')
const stops=teamStops.map(id=>places.find(s=>s.id===id))
const outdoors=p=>!p.inside&&!p.bike&&!p.bus&&!p.offline
const atLake=p=>outdoors(p)&&near(p,lake,3.7)
const atStop=(p,place)=>outdoors(p)&&(near(p,place,6)||doorAt(p)?.id===place.id)
const remaining=(p,kind,now)=>Math.max(0,Math.ceil(((p.life.term?.teamUntil?.[kind]??0)-now)/1000))
const teams=ctx=>ctx.room.teams26??(ctx.room.teams26=new Map())
const current=(p,ctx)=>[...teams(ctx).values()].find(t=>t.members.has(p.id))
const online=(t,ctx)=>ctx.players.filter(q=>!q.offline&&t.members.has(q.id))

function announce(t,ctx,text,except){
 for(const q of online(t,ctx))if(q!==except)notifyPlayer(q,text,ctx.now)
}
function close(t,ctx,text){
 if(teams(ctx).get(t.id)!==t)return
 teams(ctx).delete(t.id)
 if(text)announce(t,ctx,text)
}
function prune(t,ctx){
 const members=online(t,ctx)
 if(!members.some(q=>q.id===t.leader))return close(t,ctx,'队长离开，小队已解散')
 if(ctx.now>=t.until)return close(t,ctx,'本次组队已超时，可以重新发起')
 if(members.length!==t.members.size){
   for(const id of t.members.keys())if(!members.some(q=>q.id===id))t.members.delete(id)
 }
 if(t.active&&members.length<2)return close(t,ctx,'队员不足两人，本次合作已结束')
 return members
}

export function teamLeave(p,ctx){
 const t=current(p,ctx)
 if(!t)return
 t.members.delete(p.id)
 if(prune(t,ctx))announce(t,ctx,p.name+' 离开了小队')
}

export function teamAction(p,msg,ctx){
 if(p.offline||!ctx.players.includes(p))throw Error('请先进入房间')
 for(const t of teams(ctx).values())prune(t,ctx)
 const mine=current(p,ctx)
 if(msg.action==='join'||msg.action==='create'){
   if(mine)throw Error('已经在小队中')
   const create=msg.action==='create',open=teams(ctx).get(msg.id)
   if(!create&&(!open||open.active||open.members.size>=8))throw Error('小队已结束招募')
   const kind=create?msg.kind:open.kind
   if(typeof kind!=='string'||!Object.hasOwn(teamTasks,kind))throw Error('请选择合作项目')
   const wait=remaining(p,kind,ctx.now)
   if(wait)throw Error('本项刚完成，'+wait+' 秒后可重玩')
   if(create){
     const t={id:randomUUID(),kind,leader:p.id,active:false,stage:0,until:ctx.now+deadline,members:new Map([[p.id,{value:0}]])}
     teams(ctx).set(t.id,t)
     // 反复解散与新建不会刷屏，公开的小队列表仍然即时更新。
     if(ctx.now>=(recruitNotice.get(p)??0)){
       recruitNotice.set(p,ctx.now+15000)
       for(const q of ctx.players)if(!q.offline&&!current(q,ctx))notifyPlayer(q,p.name+' 发起了'+teamTasks[kind].name+'，可在组队面板加入',ctx.now)
     }
     return '已发起招募，至少两人后可开始'
   }
   open.members.set(p.id,{value:0})
   announce(open,ctx,p.name+' 加入了小队',p)
   return '已加入，等待队长开始'
 }
 if(!mine||msg.id!==mine.id)throw Error('小队状态已变化')
 if(msg.action==='leave'){
   const captain=mine.leader===p.id
   teamLeave(p,ctx)
   return captain?'已解散小队':'已退出小队'
 }
 if(mine.leader!==p.id)throw Error('仅队长可操作')
 if(msg.action==='remove'){
   const q=ctx.players.find(q=>q.id===msg.to&&mine.members.has(q.id))
   if(!q||q===p)throw Error('请选择其他队员')
   teamLeave(q,ctx)
   notifyPlayer(q,'你已离开该小队',ctx.now)
   return '已移出队员'
 }
 if(msg.action!=='start')throw Error('未知的组队操作')
 if(mine.active)throw Error('任务已经开始')
 if(mine.members.size<2)throw Error('需要至少两位同学')
 mine.active=true
 mine.start=ctx.now
 mine.until=ctx.now+deadline
 for(const q of online(mine,ctx))mine.members.set(q.id,{value:0,x:q.x,y:q.y,at:ctx.now})
 announce(mine,ctx,teamTasks[mine.kind].name+' 开始了 · '+teamTasks[mine.kind].tip,p)
 return teamTasks[mine.kind].tip
}

// 只在服务器已核实真实收竿或地标打卡时调用，客户端不能上报任务进度。
export function teamEvent(p,event,ctx){
 const t=current(p,ctx)
 if(!t?.active||ctx.now>=t.until||p.offline)return
 const members=prune(t,ctx)
 if(!members)return
 const m=t.members.get(p.id)
 if(t.kind==='fish'&&event==='fish'){
   if(!atLake(p)||p.hook?.landed!==ctx.now||!(p.hook.at>=t.start)||m.value)return
   if(!members.some(q=>q!==p&&atLake(q))){
     notifyPlayer(p,'等另一位队友也到图书馆湖畔再一起钓鱼',ctx.now)
     return
   }
   m.value=1
   announce(t,ctx,p.name+' 钓到了一条鱼')
 }
 if(t.kind==='tour'&&event===teamStops[t.stage]&&atStop(p,stops[t.stage])&&p.life.stamps?.includes(event)){
   m.stamped=t.stage
 }
}

function jogging(t,members,now){
 const steps=new Map()
 for(const p of members){
   const m=t.members.get(p.id),dt=(now-m.at)*.001
   const dx=p.x-m.x,dy=p.y-m.y,d=Math.hypot(dx,dy)
   Object.assign(m,{x:p.x,y:p.y,at:now})
   // 只统计模拟帧里的真实位移。瞬移、骑乘、过期输入、转向原地踏步都不计入。
   if(!outdoors(p)||!p.moving||!p.run||dt<=0||dt>.5||d<.001||d>6.5*Math.min(dt,.25)+.02)continue
   const pair=p.pair
   if(pair?.until===0&&pair.duo!=='hand')continue
   const driver=pair?.until===0?members.find(q=>q.id===pair.leader&&q.pair===pair):p
   if(!driver?.input?.run||!(driver.input.x||driver.input.y)||!(now>=driver.inputAt&&now-driver.inputAt<=500))continue
   if(dx*driver.input.x+dy*driver.input.y<=0)continue
   steps.set(p,{dx,dy,d})
 }
 for(const [p,a] of steps){
   for(const [q,b] of steps){
     if(p===q||!near(p,q,8)||a.dx*b.dx+a.dy*b.dy<=0)continue
     const m=t.members.get(p.id)
     m.value=Math.min(teamTasks.jog.goal,m.value+a.d)
     break
   }
 }
}
function tour(t,members,now){
 const place=stops[t.stage]
 const together=members.every(q=>atStop(q,place))
 if(!together){t.arrived=null;return}
 t.arrived??=now
 if(now-t.arrived<2000&&!members.every(q=>t.members.get(q.id).stamped===t.stage))return
 t.stage++
 for(const m of t.members.values())m.value=t.stage
 t.arrived=null
 if(stops[t.stage])for(const q of members)notifyPlayer(q,place.name+' 组队打卡完成 · 下一站 '+stops[t.stage].name,now)
}
export function teamTick(ctx){
 for(const t of teams(ctx).values()){
   const members=prune(t,ctx)
   if(!members||!t.active)continue
   if(t.kind==='jog')jogging(t,members,ctx.now)
   if(t.kind==='tour')tour(t,members,ctx.now)
   const {goal,reward,name}=teamTasks[t.kind]
   if(!members.every(q=>t.members.get(q.id).value>=goal))continue
   // 先移除任务再发奖，不存在客户端领取、重复结算或中途加入搭便车。
   close(t,ctx)
   for(const q of members){
     const term=q.life.term??(q.life.term={})
     term.teams=(term.teams??0)+1
     q.life.coins+=reward
     term.teamUntil={...term.teamUntil,[t.kind]:ctx.now+interval};q.teamPaid=true
     notifyPlayer(q,name+' 全队完成 · 校园卡 +¥'+reward,ctx.now)
   }
 }
}
export function teamView(p,ctx){
 const out={open:[],mine:null,cooldowns:{}}
 for(const t of teams(ctx).values()){
   if(ctx.now>=t.until)continue
   const meta={id:t.id,kind:t.kind,leader:t.leader}
   if(t.members.has(p.id)){
     const members=[...t.members].map(([id,m])=>({id,value:Math.floor(m.value)}))
     out.mine={...meta,active:t.active,members,goal:teamTasks[t.kind].goal,
       seconds:Math.ceil((t.until-ctx.now)/1000),stage:t.stage}
   }else if(!t.active)out.open.push({...meta,count:t.members.size})
 }
 for(const kind of Object.keys(teamTasks)){
   const seconds=remaining(p,kind,ctx.now)
   if(seconds)out.cooldowns[kind]=seconds
 }
 return out
}
