import {earn} from './market26.mjs'
import { randomInt } from 'node:crypto'
import { orders, orderById, site, closeTo, lapSites, lapTime, cards } from '../public/errands.mjs'

const REFRESH = 180000
function board({room,now}) {
  if (!room.rush || now >= room.rush.until) {
    const prior = room.rush
    const jumps = prior ? Math.floor((now-prior.until)/REFRESH)+1 : 1
    const choices = orders.filter(o => o.id !== prior?.order)
    room.rush = { round:(prior?.round??0)+jumps, order:choices[randomInt(choices.length)].id,
      until:(prior?.until??now)+jumps*REFRESH, closed:false }
  }
  return room.rush
}
const left = (deadline,now) => Math.max(0,Math.ceil((deadline-now)/1000))
export function errandReset(p) { p.job = null }

function targetOf(job) {
  if (job.kind === 'lap') return lapSites[job.cp]
  const order = orderById(job.order)
  return job.parcel ? order.to : order.from
}
export function errandView(p,ctx) {
  const { now, room, height } = ctx
  const { round, order, until, closed } = board(ctx)
  let job = null
  if (p.job) {
    const task = p.job
    const target = targetOf(task), point = site(target)
    job = { kind:task.kind, order:task.order, target, z:height(point.x,point.y),
      parcel:task.parcel, urgent:!!task.round, cp:task.cp, elapsed:task.started == null ? 0 : now-task.started,
      remaining:left(task.deadline,now) }
  }
  return { job, rush:{round,order,closed,seconds:left(until,now)}, leaders:room.leaders??[] }
}

function photo(p,msg,{players,hour,weather}) {
  const {az,pitch,visible,studio} = msg
  if (!Number.isFinite(az) || !Number.isFinite(pitch) || Math.abs(pitch) > Math.PI/2 ||
      !Array.isArray(visible) || visible.length>8 || typeof studio !== 'boolean') throw Error('无效的相机参数')
  // 自由摄影机可离角色数百米，不能拿角色坐标代替机位。
  if (studio || Math.abs(pitch) > .78) return ''
  const facing = id => {
    const q=site(id)
    if (p.inside || Math.hypot(p.x-q.x,p.y-q.y) > 18) return false
    return Math.cos(az-q.az) >= .35
  }
  let card
  if(p.inside==='food') card=cards[3]
  else if(p.inside==='dorm') {
    const group=players.filter(q=>q.inside==='dorm' && visible.includes(q.id))
    if(group.length>=2)card=cards[4]
  }
  else if(hour>=17.5 && hour<19 && facing('dial'))card=cards[0]
  else if(weather==='rain' && facing('gate'))card=cards[1]
  else if((hour>=21 || hour<5) && facing('study'))card=cards[2]
  else if(weather==='sunny' && hour>=6 && hour<12 && facing('avenue'))card=cards[5]
  if (!card || p.life.postcards.includes(card.id)) return ''
  p.life.postcards.push(card.id)
  return '明信片盖章 · 《'+card.name+'》'
}

function advanceLap(p,ctx) {
  const {now,room,notify}=ctx
  const job=p.job
  if (p.bike || !closeTo(p,lapSites[job.cp])) return
  if (job.cp===0) { job.started=now; job.deadline=now+240000 }
  if (++job.cp<lapSites.length) return
  const ms=Math.max(1,now-job.started), life=p.life
  life.peCredits+=2
  life.coins+=6
  life.mood=Math.min(100,life.mood+10)
  if (!life.lapBest || ms<life.lapBest) life.lapBest=ms
  const list=room.leaders??[]
  const prior=list.find(r=>r.id===p.id)
  if(!prior || ms<prior.ms){
    room.leaders=list.filter(r=>r.id!==p.id).concat({id:p.id,name:p.name,ms}).sort((a,b)=>a.ms-b.ms).slice(0,3)
  }
  errandReset(p)
  notify(p.name+' 完赛 '+lapTime(ms)+' · 体育学分 +2 · ¥6 · 心情 +10　前三名 '+
    room.leaders.map((r,i)=>(i+1)+'. '+r.name+' '+lapTime(r.ms)).join('　'))
}

export function errandTick(p,ctx) {
  if(!p.job)return
  if(ctx.now>=p.job.deadline) {
    const title=p.job.kind==='lap'?'校园跑':'跑腿'
    errandReset(p)
    ctx.notify(p.name+' 的'+title+'任务超时')
  }else if(p.job.kind==='lap') advanceLap(p,ctx)
}

function deliver(p,ctx) {
  const {players,now,notify}=ctx
  const {round,order}=p.job
  const pay=round?15:orderById(order).pay
  p.life.coins+=pay
  p.life.deliveries++;earn(p,'ship',now)
  errandReset(p)
  if(round) {
    // 三分钟只刷新接单板，同批次在途订单共享一次结算。
    const offer=board(ctx)
    if(offer.round===round)offer.closed=true
    let others=0
    for (const peer of players) {
      if (peer.job?.round!==round || peer.job.deadline<=now) continue
      peer.life.coins+=3
      errandReset(peer)
      others++
    }
    notify(p.name+' 率先送达急单，获得 ¥15'+(others?'，其余 '+others+' 名接单人各获 ¥3':''))
  }
  return '配送完成 · +¥'+pay
}

export function errandAction(p,msg,ctx) {
  const {now}=ctx
  const {action}=msg
  if(action==='photo')return photo(p,msg,ctx)
  if(p.job && now>=p.job.deadline) {
    errandTick(p,ctx)
    throw Error('任务已超时')
  }
  if (action==='cancel') {
    if (!p.job)throw Error('当前没有任务')
    errandReset(p)
    return '已放弃本次任务'
  }
  if(action==='accept'||action==='lap'){
    if(p.job)throw Error('请先完成或放弃当前任务')
    if(p.hook)throw Error('请先收竿')
    if(action==='lap'){
      if(p.bike)throw Error('请先还车再参跑')
      if(!closeTo(p,'avenue')&&!closeTo(p,'study'))throw Error('请到嘉锡大道或图书馆广场参跑')
      p.job={kind:'lap',cp:0,started:null,deadline:now+180000,parcel:false}
      advanceLap(p,ctx)
      return p.job.cp?'已计时，下一站图书馆广场':'请先跑到嘉锡大道起点'
    }
    if(p.inside && p.inside!=='dorm')throw Error('请到宿舍或室外接单')
    const urgent=msg.order==='rush'
    const offer=board(ctx)
    if(urgent && (offer.closed||offer.round!==msg.round))throw Error('急单已结束，请重新打开接单板')
    const order=orderById(urgent?offer.order:msg.order)
    if(!order)throw Error('没有这个订单')
    p.job={kind:'delivery',order:order.id,round:urgent?offer.round:null,parcel:false,deadline:now+720000}
    return '已接单 · 请到'+site(order.from).name+'取件'
  }
  if(p.job?.kind!=='delivery')throw Error('请先接取跑腿订单')
  const order=orderById(p.job.order)
  if(action==='pickup'){
    if(p.job.parcel)throw Error('已取件，请送到目的地')
    if(!closeTo(p,order.from))throw Error('请靠近取件点')
    p.job.parcel=true
    p.job.deadline=now+order.seconds*1000
    return '已取件 · 请送至'+order.recipient
  }
  if(action==='complete'){
    if(!p.job.parcel)throw Error('请先取件')
    if(!closeTo(p,order.to))throw Error('请靠近收件点')
    return deliver(p,ctx)
  }
  throw Error('未知的任务操作')
}
