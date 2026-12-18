import {passportStops} from '../public/checkin.mjs'
import {termFrom} from './market26.mjs'
import {fields} from '../public/fields26.mjs'
import {restoreFields} from './campus.mjs'
import {journalFrom,stairs,roomById} from '../public/places22.mjs'
import {spots} from '../public/spots.mjs'
import {visit} from './daily.mjs'
import { destinations as places } from '../public/life.mjs'
import {doorAt,nearStop,outside,activityId} from '../public/entrances.mjs'

const clamp = value => Math.max(0, Math.min(100, value))
const near = (p, q, radius) => Math.hypot(p.x - q.x, p.y - q.y) <= radius

export function initLife(p, now) {
  p.inside = null
  p.entryDoor = null
  p.buff={warmUntil:0,focusUntil:0}
  p.life = { term:termFrom({},now), ...restoreFields(), coins: 30, energy: 80, hunger: 75, mood: 70, credits: 0, stamps: [], done: [], journal: journalFrom() }
  // 秒数和操作冷却只在服务端保留，客户端只接收整数属性。
  p.lifeClock = { energy: 0, hunger: 0, mood: 0, readyAt: now, last: null }
}

// Separate arrivals at the busiest photo points while keeping them within
// their trigger circle. Probe height along the radius, never through a wall.
function landmarkSpot(p,place,height,players){
  if(!['gate','study','jinjiang','avenue','pass-avenue','pass-stadium','dial'].includes(place.id))return place
  const peers=[...players].filter(q=>q!==p&&!q.inside&&!q.offline)
  for(let n=0;n<125;n++){
    const angle=n*2.399963,r=.42*Math.sqrt(n)
    const dx=Math.cos(angle)*r,dy=Math.sin(angle)*r
    const x=place.x+dx,y=place.y+dy
    if(peers.some(q=>(q.x-x)**2+(q.y-y)**2<.60**2))continue
    let z=height(place.x,place.y),ok=z>=0
    const steps=Math.ceil(r/.15)
    for(let i=1;ok&&i<=steps;i++){
      const next=height(place.x+dx*i/steps,place.y+dy*i/steps)
      ok=next>=0&&Math.abs(next-z)<=.21;z=next
    }
    if(ok)return {...place,x,y}
  }
  return place
}

function relocate(p, place, indoors, height) {
  const slot=(p.slot||0)%8
  let { x, y, az } = indoors ? { x: [0,-1.25,1.25,-1.85,1.85,-1,1,0][slot||0], y: (slot||0)<3 ? -4 : -2.9+(slot-3)*.54, az: Math.PI / 2 } : place
  // Space groups along the bank or lawn without moving anybody off navigable ground.
  if(!indoors && place.kind && slot){
    const offset=(slot%2===0?1:-1)*Math.ceil(slot/2)*.50
    const u=x-Math.sin(az)*offset,v=y+Math.cos(az)*offset
    if(height(u,v)>=0 && Math.abs(height(x,y)-height(u,v))<.41){
      x=u;y=v;az=Math.atan2(place.ty-y,place.tx-x)
    }
  }
  const z = indoors ? 0 : height(x, y)
  if (!Number.isFinite(z) || z < 0) throw Error('目的地暂时无法到达')
  Object.assign(p, {
    inside: indoors ? place.id : null, x, y, z, az,
    input: null, moving: false, run: false, jumpedAt: -Infinity,
  })
}

const activities = {
  dorm: { energy: 45, mood: 8 },
  food: { coins: -6, hunger: 50, energy: 10, mood: 5 },
  class: { coins: 8, credits: 2, energy: -15, hunger: -8 },
  study: { coins: 4, credits: 1, energy: -8, hunger: -5, mood: 4 },
}
const labels = { coins: '余额', credits: '学分', energy: '体力', hunger: '饱腹', mood: '心情' }

function use(p, place, now, players) {
  const { life, lifeClock } = p
  const id = activityId(place.id)
  if (place.inside) {
    if (p.inside !== place.id) throw Error('请先进入' + place.name)
    if (!near(p, { x: 0, y: 3 }, 3)) throw Error('请走到室内互动点附近')
    if (lifeClock.last === id && now < lifeClock.readyAt) throw Error('请稍候再试')
  } else {
    if (!nearStop(p,place) && doorAt(p)?.id!==place.id) throw Error('请靠近打卡点')
    if (life.stamps.includes(place.id)) throw Error(place.name + ' 已打卡')
  }
  const changes = place.inside ? activities[id] : { coins: 3, mood: 6 }
  if (life.coins + (changes.coins ?? 0) < 0) throw Error('余额不足，可以上课或自习获取奖励')
  if (life.energy + (changes.energy ?? 0) < 0) throw Error('体力不足，请先回宿舍休息')
  const gains = []
  for (const [key, delta] of Object.entries(changes)) {
    const before = life[key]
    life[key] = key==='coins'||key==='credits' ? before + delta : clamp(before + delta)
    const change = life[key] - before
    if (change) gains.push(labels[key] + (change > 0 ? '+' : '') + change)
  }
  if(['study','class'].includes(place.id)&&p.buff?.focusUntil>now){
    p.buff.focusUntil=0;life.credits++;gains.push('专注加成 学分+1')
  }
  if(place.inside && place.id!=='dorm'){
    // A classmate must have been at the same interaction point recently.
    const partner=[...players].find(q=>q.id!==p.id && q.inside===p.inside &&
      q.lifeClock.last===id && now < q.lifeClock.readyAt && near(p,q,5))
    if(partner){
      life.mood=clamp(life.mood+1)
      partner.life.mood=clamp(partner.life.mood+1)
      gains.push('与'+partner.name+'结伴'+place.action+'，双方心情提升')
    }
  }
  const previous = life.done.length + life.stamps.length
  const log = place.inside ? life.done : life.stamps
  if (!log.includes(id)) log.push(id)
  if (previous===7 && life.done.length+life.stamps.length===8) {
    life.coins+=20
    gains.push('集齐八处校园足迹，奖励 ¥20')
  }
  lifeClock.last = id
  lifeClock.readyAt = now + 3000
  return [place.name + place.action + '完成', ...gains].join(' · ')
}

export function lifeAction(p, msg, now, height, players=[]) {
  const outdoors = !p.inside
  if(msg.type==='floor'){
    const lift=stairs(p.inside)
    if(!lift)throw Error('这里没有开放其他楼层')
    const dest=roomById(lift.next)||places.find(q=>q.id===lift.next)
    relocate(p,dest,true,height)
    return '已到达'+dest.name
  }
  if (msg.type === 'exit' || (msg.type === 'use' && !outdoors)) {
    if (outdoors) throw Error('当前已在室外')
    const extra=roomById(p.inside)
    const place = places.find(q => q.id === (extra?.site||p.inside))
    if(msg.type==='use'&&['tea','mart'].includes(p.inside))throw Error('请在柜台选择商品')
    if(msg.type==='use')return extra?visit(p,now):use(p,place,now,players)
    const door=p.entryDoor
    relocate(p,door?.id===place.id?outside(door):place,false,height)
    p.entryDoor=null
    return '已离开'+place.name
  }
  const place = msg.type === 'use' && !msg.place
    ? places.find(q => nearStop(p,q)||doorAt(p)?.id===q.id)
    : places.find(q => q.id === msg.place) || (msg.type==='travel'&&[...spots,...fields,...passportStops].find(q=>q.id===msg.place))
  if (!place) throw Error('请选择地点或靠近打卡点')
  switch (msg.type) {
    case 'travel':
      relocate(p, landmarkSpot(p,place,height,players), false, height)
      p.entryDoor=null
      return '已到达' + place.name
    case 'enter': {
      if (!outdoors) throw Error('请先离开当前房间')
      const door=doorAt(p)
      const atDoor=door?.id===place.id
      if(!atDoor&&(place.id==='rose'||!nearStop(p,place)))throw Error('请靠近正门入口或地图集合点')
      if(place.id==='jinjiang'){
        relocate(p,roomById('foyer'),true,height)
        p.entryDoor=atDoor?door:null
        return '已进入晋江楼，向前走可签到'
      }
      if (!place.inside) throw Error('这里没有室内场景')
      relocate(p, place, true, height)
      p.entryDoor=atDoor?door:null
      return '已进入' + place.name + '，请向前走到互动点'
    }
    case 'use':
      return use(p, place, now, players)
    default:
      throw Error('未知的校园操作')
  }
}

export function live(p, dt, now) {
  if (!Number.isFinite(dt) || dt <= 0) return
  const { life, lifeClock } = p
  // 按实际活动时间累计，避免每帧取整丢失消耗，也不补扣暂停期间的时间。
  lifeClock.hunger += dt / 25
  if(!p.bike&&!(p.pair?.duo==='ride'&&p.pair.until===0&&!p.pair.pairing)) lifeClock.energy += dt / (p.run ? (p.buff?.warmUntil>now?12:6) : p.moving ? 18 : -30)
  lifeClock.mood += dt / (life.hunger < 20 || life.energy < 15 ? 12 : -90)
  for (const key of ['hunger', 'energy', 'mood']) {
    const units = Math.trunc(lifeClock[key])
    lifeClock[key] -= units
    life[key] = clamp(life[key] - units)
  }
  if (now >= lifeClock.readyAt) lifeClock.last = null
}
