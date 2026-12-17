import {move} from '../public/rules.mjs'
import {indoorHeight} from '../public/life.mjs'
import {duoLabels} from '../public/social24.mjs'
import {passActive} from '../public/campus.mjs'
import {notifyPlayer} from './campus.mjs'
import {bike} from './race.mjs'

const inviteRange=3,inviteTime=12000
const ground=(p,height)=>p.inside?(x,y)=>indoorHeight(x,y,p.inside):height
const available=(p,now)=>!p.offline&&!p.sportAim&&!p.bus&&!p.hook&&!p.job&&!p.sessionLesson&&!p.tray&&now-p.jumpedAt>=720&&
  (!p.bike || (p.pair?.duo==='ride'&&p.pair.until===0&&p.pair.leader===p.id))
const faceGap={highfive:.83,shake:.79,hug:.39}
const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))
const label=pair=>duoLabels[pair.duo]
const closeMessage=pair=>pair.duo==='hand'?'已松开手':pair.duo==='ride'?'已下车并还车':'已结束'+label(pair)
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

// 两人的脚下、连线和移动路径都使用同一张步行网格。
function reachable(a,b,floor,limit=inviteRange) {
  const d=gap(a,b)
  if(d>limit || Math.abs(a.z-b.z)>.65)return false
  const n=Math.max(1,Math.ceil(d/.08))
  let last=a.z,x=a.x,y=a.y
  for(let i=1;i<=n;i++){
    const u=a.x+(b.x-a.x)*i/n,v=a.y+(b.y-a.y)*i/n,z=floor(u,v)
    if(!(z>=0 && Math.abs(z-last)<=.401))return false
    if(x!==u&&y!==v&&floor(x,v)<0&&floor(u,y)<0)return false
    last=z;x=u;y=v
  }
  return true
}

export const linked = p => p?.pair?.until===0

export function handView(p) {
  if(!p?.pair)return null
  const {leader,follower,until,duo}=p.pair,leading=leader===p.id
  return {kind:linked(p)?'linked':leading?'outgoing':'incoming',peer:leading?follower:leader,until,leading,...(duo==='hand'?{}:{duo})}
}

export function pairActor(p,now) {
  if(!linked(p))return {canHold:!p.pair && available(p,now)}
  const {peer,leading}=handView(p)
  const {side,duo,pairing}=p.pair
  return {canHold:false,partner:peer,leading,duo,handSide:leading?side:-side,pairing,passenger:duo==='ride'&&!leading}
}

export function umbrellaActor(p,players,raining){
  if(!raining || p.bus || p.inside)return {umbrella:false}
  const own=p.life.items.includes('umbrella')
  if(!linked(p)||p.pair.pairing||p.pair.duo==='follow')return {umbrella:own}
  const {duo,leader,follower}=p.pair
  const shared=leader===p.id&&['hand','bench','picture'].includes(duo)&&
    (own||!!players.get(follower)?.life.items.includes('umbrella'))
  return {umbrella:shared,sharedUmbrella:shared}
}

function halt(p) {
  p.input=null
  p.moving=p.run=false
}

export function release(p,players,now,note) {
  const pair=p?.pair
  if(!pair)return
  for(const id of [pair.leader,pair.follower]){
    const q=players.get(id)
    if(q?.pair!==pair)continue
    if(linked(q)){
      halt(q)
      if(pair.duo==='ride'&&q.id===pair.leader)bike(q,false)
    }
    delete q.pair
    if(note)notifyPlayer(q,note,now)
  }
}

export function checkPairs(players,now,height) {
  for(const a of players.values()){
    if(a.pair?.leader!==a.id)continue
    const b=players.get(a.pair.follower)
    if(!linked(a) && now>=a.pair.until)release(a,players,now,label(a.pair)+'邀请已过期')
    else if(!b || b.pair!==a.pair || a.inside!==b.inside || !available(a,now) || !available(b,now) ||
      !reachable(a,b,ground(a,height)))release(a,players,now,linked(a)?closeMessage(a.pair):label(a.pair)+'邀请已取消')
  }
}

// 局部坐标以领队朝向为前、左侧为正。骑行后座和跟随者在领队身后。
function offset(pair,az){
  const {duo,side}=pair
  const forward=duo==='ride'?-.70:duo==='follow'?-1.32:faceGap[duo]||0
  const lateral=forward?0:side*.82
  return {x:Math.cos(az)*forward-Math.sin(az)*lateral,y:Math.sin(az)*forward+Math.cos(az)*lateral}
}
function target(a,pair,az,floor){
  const d=offset(pair,az)
  const x=a.x+d.x,y=a.y+d.y
  return {x,y,z:floor(x,y),az:faceGap[pair.duo]?wrap(az+Math.PI):az}
}
function rideFee(a,now){
  const price=passActive(a.life,now)?0:3
  if(a.life.coins<price)throw Error('骑行邀请方余额不足，租车需 ¥3')
  return price
}
// 扣款在双方成功就位之后。靠拢受阻、换场地或断线均不产生租金。
function settleRide(p,now){
  const price=p.pair.pendingFare
  if(price===undefined)return true
  if(p.life.coins<price)return false
  p.life.coins-=price
  delete p.pair.pendingFare
  p.ridePaid=true
  notifyPlayer(p,price?'已租双人车 · 余额 -¥3':'已租双人车 · 日卡免费',now)
  return true
}
export function handAction(p,{action,to,until,kind},players,now,height) {
  const q=players.get(to)
  if(!q || q===p || q.offline || p.offline)throw Error('请选择同房间的在线同学')
  if(action==='invite'){
    const duo=kind===undefined?'hand':kind
    if(typeof duo!=='string'||!Object.hasOwn(duoLabels,duo))throw Error('请选择有效的双人互动')
    if(p.pair || q.pair)throw Error('已有互动或邀请，请稍后再试')
    if(now<(p.inviteAfter??0))throw Error('请稍后再邀请')
    if(!available(p,now) || !available(q,now))throw Error('请双方先结束互动并步行')
    if(p.inside!==q.inside || !reachable(p,q,ground(p,height)))throw Error('请走到同一场地的 3 米内，避开障碍')
    if(duo==='ride'){
      if(p.inside)throw Error('请在室外邀请双人骑行')
      rideFee(p,now)
    }
    p.inviteAfter=now+5000
    p.pair=q.pair={leader:p.id,follower:q.id,until:now+inviteTime,duo,canRun:kind!==undefined}
    return '已发送'+duoLabels[duo]+'邀请'
  }
  const pair=p.pair
  if(!pair || pair!==q.pair || (!linked(p)&&until!==pair.until))throw Error('互动邀请已失效')
  if(action==='leave' || (action==='decline' && !linked(p))){
    const note=linked(p)?closeMessage(pair):(p.id===pair.leader?'已取消':'已婉拒')+label(pair)+'邀请'
    release(p,players,now,note)
    return
  }
  if(action!=='accept' || linked(p) || pair.follower!==p.id)throw Error('仅受邀同学可以同意互动')
  // 只读取邀请时服务器记录的类型。确认时重新检查可达性、余款与落座空间。
  const floor=ground(q,height),duo=pair.duo
  const az=faceGap[duo] && gap(p,q)>.1?Math.atan2(p.y-q.y,p.x-q.x):wrap(q.az)
  pair.side=(p.y-q.y)*Math.cos(az)-(p.x-q.x)*Math.sin(az)>=0?1:-1
  const seat=target(q,pair,az,floor)
  if(!reachable(q,seat,floor)||!reachable(p,seat,floor,4.5)||
      (duo==='bench'&&Math.abs(seat.z-q.z)>.1))throw Error('互动空间不足，请移到平坦开阔处')
  if(duo==='ride'){
    pair.pendingFare=rideFee(q,now)
    bike(q,true)
  }
  q.az=az;p.az=seat.az
  // 双方已经同意，可直接切换动作。未接受的邀请仍受五秒限流。
  q.inviteAfter=now
  pair.until=0
  pair.pairing=gap(p,seat)>1e-6
  if(!pair.pairing)settleRide(q,now)
  for(const actor of [p,q]){
    halt(actor)
    actor.emoji=actor.gesture=''
  }
}

// 共用单人步行碰撞器，先试走再一起提交。遇到斜墙时不能只让一个人滑开。
function tryStep(p,dx,dy,az,dt,floor,run=false) {
  const next={x:p.x,y:p.y,z:p.z}
  const budget=dt*(run?6.5:3.4)
  move(next,{x:dx/budget,y:dy/budget,az,run},dt,floor)
  if(Math.hypot(next.x-p.x-dx,next.y-p.y-dy)>1e-6)return null
  return next
}

function cycle(a,b,input,dt,floor){
  // 复用单人骑行转向、刹车和碰撞。额外检查后座扫过的路径，整段通过才提交位置。
  const driver={x:a.x,y:a.y,z:a.z,az:a.az,speed:a.speed,steer:a.steer,bike:true}
  let rear=b,moved=false
  const n=Math.ceil(dt/.025)
  for(let i=0;i<n;i++){
    move(driver,input,dt/n,floor)
    moved||=driver.moving
    const seat=target(driver,a.pair,driver.az,floor)
    if(!reachable(driver,seat,floor)||!reachable(rear,seat,floor))return false
    rear=seat
  }
  Object.assign(a,driver,{moving:moved})
  Object.assign(b,rear,{moving:moved,run:false})
  return true
}
function walk(a,b,dt,now,floor) {
  const pair=a.pair
  a.moving=b.moving=a.run=b.run=false
  if(pair.pairing){
    const seat=target(a,pair,a.az,floor)
    const ex=seat.x-b.x,ey=seat.y-b.y,error=Math.hypot(ex,ey)
    const t=error>1e-6?Math.min(1,dt*3.4/error):1
    const next=tryStep(b,ex*t,ey*t,seat.az,dt,floor)
    if(!next||!reachable(a,next,floor))return false
    Object.assign(b,next)
    pair.pairing=t<1
    if(!pair.pairing){b.moving=false;if(!settleRide(a,now))return false}
    return true
  }
  const input=now-a.inputAt<=500?a.input:null
  if(pair.duo==='ride'){
    if(input)return cycle(a,b,input,dt,floor)
    a.speed=a.steer=0
    a.brake=a.pedal=false
    return true
  }
  if(!input || !(input.x||input.y) || !['hand','follow'].includes(pair.duo))return true
  // 兼容旧客户端：未显式选择新版互动时，run 一直表示普通同行。
  const run=!!(input.run&&(pair.canRun||input.pairRun)&&a.life.energy>0&&b.life.energy>0)
  const budget=dt*(run?6.5:3.4)
  const turn=wrap(Math.atan2(input.y,input.x)-a.az)
  const az=a.az+Math.min(dt*3.6,Math.max(-dt*3.6,turn))
  const prev=offset(pair,a.az),next=offset(pair,az)
  const rx=(next.x-prev.x)/2,ry=(next.y-prev.y)/2
  const forward=(budget-Math.hypot(rx,ry))*Math.max(0,Math.cos(turn))*Math.min(1,Math.hypot(input.x,input.y))
  const x=Math.cos(az)*forward,y=Math.sin(az)*forward
  const left=tryStep(a,x-rx,y-ry,az,dt,floor,run)
  const right=tryStep(b,x+rx,y+ry,az,dt,floor,run)
  if(!left || !right || !reachable(left,right,floor))return false
  Object.assign(a,left)
  Object.assign(b,right)
  return true
}

export function walkPairs(players,dt,now,height) {
  if(!Number.isFinite(dt) || dt<=0)return
  for(const a of players.values()){
    if(!linked(a) || a.pair.leader!==a.id)continue
    const b=players.get(a.pair.follower)
    if(!walk(a,b,Math.min(.25,dt),now,ground(a,height)))release(a,players,now,'前方空间不足，'+closeMessage(a.pair))
  }
}
