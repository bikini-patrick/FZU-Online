import {sportView,sportAction} from './sports26.mjs'
import {freshDay,earn,marketAction,recordStride} from './market26.mjs'
import {teamTick,teamAction,teamEvent,teamLeave,teamView} from './team26.mjs'
import {campusHeight} from '../public/entrances.mjs'
import {boardBus,busTick,park} from './shuttle.mjs'
import {huntStart,huntView,huntPick} from './hunt.mjs'
import {buy,gesture,rain,notifyPlayer,rewardMorning,clockTick} from './campus.mjs'
import {passActive} from '../public/campus.mjs'
import {lessonAction,lessonTick,lessonView,lessonActor,lessonReset} from './lessons.mjs'
import {errandAction,errandTick,errandView,errandReset} from './errands.mjs'
import {animalView,dailyAction,fishingView} from './daily.mjs'
import { randomInt } from 'node:crypto'
import { bike, course, gridRider, recover, nextGate, standings } from './race.mjs'
import { indoorHeight } from '../public/life.mjs'
import { initLife, live, lifeAction } from './life.mjs'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { maps, jumpHeight, move } from '../public/rules.mjs'
import {checkPairs,handAction,handView,linked,pairActor,umbrellaActor,release,walkPairs} from './pair24.mjs'

// 所有房间共享校园步行网格。每格边长 25 厘米，255 表示不可通行。
const grid = gunzipSync(readFileSync(new URL('../public/assets/nav.bin', import.meta.url)))
if (grid.length !== 8192 ** 2) throw Error('校园步行地图尺寸错误')

const height = campusHeight((x, y) => {
  const i = Math.floor((x + 1024) * 4), j = Math.floor((y + 1024) * 4)
  if (i < 0 || i >= 8192 || j < 0 || j >= 8192) return -1
  const h = grid[j * 8192 + i]
  return h === 255 ? -1 : h * 0.1
})

const slots = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1], [-1, 0]]

// 输入消息和模拟帧都可能先碰到到期时刻，统一在这里结算一次。
function expireRental(p,now){
  if(!p.shortUntil||now<p.shortUntil)return false
  bike(p,false)
  notifyPlayer(p,'短租到期 · 已自动还车',now)
  return true
}

function stop(p) {
  park(p);bike(p,false)
  p.hook=null
  p.missUntil=-Infinity
  p.emoji='';p.gesture=''
  p.jumpedAt = p.checkedAt = -Infinity
}

function spawn(p, zone) {
  p.inside = null
  p.entryDoor = null
  const [forward, right] = slots[p.slot]
  const c = Math.cos(zone.az), s = Math.sin(zone.az)
  p.x = zone.x + c * forward * 1.65 + s * right * 1.35
  p.y = zone.y + s * forward * 1.65 - c * right * 1.35
  p.z = height(p.x, p.y)
  p.az = zone.az
  p.prop = 'none'
  stop(p)
}

function clearGround(p,floor){
  if(!(floor(p.x,p.y)>=0))return
  for(const radius of [1.15,1.95,2.85]){
    for(let i=0;i<16;i++){
      const angle=p.az+Math.PI+(i%2?-1:1)*Math.ceil(i/2)*Math.PI/8
      const c=Math.cos(angle),s=Math.sin(angle),q={x:p.x,y:p.y,z:p.z}
      const steps=Math.ceil(radius/.75)
      for(let j=0;j<steps;j++)move(q,{x:c,y:s,run:false,az:p.az},radius/(steps*3.4),floor)
      if(Math.hypot(q.x-p.x-radius*c,q.y-p.y-radius*s)>.005)continue
      let open=true
      for(let j=0;j<12;j++){
        const t=Math.PI*j/6,z=floor(q.x+.50*Math.cos(t),q.y+.50*Math.sin(t))
        if(z<0||Math.abs(z-q.z)>.22){open=false;break}
      }
      if(open)return {x:q.x,y:q.y,z:q.z}
    }
  }
}

function visible(a, b, distance) {
  // 沿两人视线检查同一份碰撞网格，避免隔墙抓人。
  const n = Math.ceil(distance / 0.08)
  for (let i = 1; i < n; i++) {
    const t = i / n
    const z = height(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)
    if (z < 0 || z > a.z + (b.z - a.z) * t + 1.2) return false
  }
  return true
}

function settings(mode, map) {
  if (!['free','hide','race','hunt'].includes(mode)) throw Error('无效的游戏模式')
  const zone = maps.find(m => m.id === map)
  if (!zone) throw Error('无效的地图')
  return zone
}

export class Game {
  players = new Map()
  host = null
  phase = 'lobby'
  round = 0
  winner = null
  event = { id: 0, text: '' }
  messages = []
  messageSeq = 0
  #rotation = []
  #deadline = 0
  #zone
  #track
  #started=0
  #elapsed=0
  #completed=new Map()
  #podium=null
  #hunt=null
  #campus={}
  #ctx(now){
    const hour=(this.startHour+(now-this.timeBase)/50000)%24
    const weather=this.weather==='auto'?['sunny','cloudy','rain','sunny'][Math.floor(Math.max(0,now-this.createdAt)/180000)%4]:this.weather
    return {now,hour,weather,players:[...this.players.values()],room:this.#campus,height,notify:text=>this.#notify(text)}
  }
  #animals=new Map()
  #pings=null
  hint=false
  seed=randomInt(1,2147483647)

  constructor({ code, mode = 'free', map = 'library', track = 'avenue', now = 0, hideSeconds = 60, seekSeconds = 300 }) {
    this.code = code
    this.mode = mode
    this.map = map
    this.#zone = settings(mode, map)
    this.#track=course(track)
    this.hideSeconds = hideSeconds
    this.seekSeconds = seekSeconds
    this.createdAt = now
    this.timeBase = now
    this.startHour = 9
    this.weather = "auto"
  }

  #notify(text) {
    this.event = { id: this.event.id + 1, text }
  }

  get #playing() {
    return !['lobby','end'].includes(this.phase)
  }

  join({ id, name, color, gender, hair, outfit }, now) {
    this.#advance(now)
    if (this.#playing) throw Error('对局进行中，请在本局结束后加入')
    if (this.players.size >= slots.length) throw Error('房间已满，最多 8 人')
    if (!id || this.players.has(id)) throw Error('玩家标识无效或已加入')
    if (typeof name !== 'string') throw Error('请输入昵称')
    name = name.replace(/[\x00-\x1f\x7f-\x9f]/g, '').trim()
    if (!name || [...name].length > 16) throw Error('昵称需为 1 到 16 个字符')
    if (!Number.isInteger(color) || color < 0 || color > 5) color = 0
    // 以房间内唯一昵称显示名牌与牵手邀请，不影响另一位同学的本地昵称。
    const names=new Set([...this.players.values()].map(p=>p.name))
    const base=name
    for(let i=2;names.has(name);i++)name=[...base].slice(0,13).join('')+'·'+i
    const used = new Set([...this.players.values()].map(p => p.slot))
    const slot = slots.findIndex((_, i) => !used.has(i))
    const variant=i=>Number.isInteger(i)&&i>=0&&i<=2?i:0
    const p = { id, name, color, hair:variant(hair), outfit:variant(outfit), gender:gender==='female'?'female':'male', slot, role: 'free', score: 0 }
    spawn(p, this.#zone)
    initLife(p, now)
    if(this.mode==='race')gridRider(p,this.#track,height)
    this.players.set(id, p)
    this.#rotation.push(id)
    this.host ??= id
    this.#notify(name + ' 加入了房间')
  }

  settle(id,now){
    const player=this.players.get(id)
    if(!player?.sessionLesson)return
    const ctx=this.#ctx(now)
    // A paid meal belongs to the recipient even if they leave before the animation ends.
    if(player.sessionLesson.treated)player.sessionLesson.until=now
    lessonTick(player,ctx)
  }

  connection(id,online,now) {
    const p=this.players.get(id)
    if(!p)return
    if(!online){teamLeave(p,this.#ctx(now));delete p.sportAim}
    p.offline=!online
    if(!online)release(p,this.players,now,'同伴已断线，双人互动已取消')
  }

  leave(id, now) {
    const p = this.players.get(id)
    if (!p) return
    this.#advance(now)
    teamLeave(p,this.#ctx(now))
    release(p,this.players,now,'同伴已离开，双人互动已取消')
    this.players.delete(id)
    this.#rotation = this.#rotation.filter(player => player !== id)
    const wasHost = id === this.host
    if (wasHost) this.host = this.players.keys().next().value ?? null
    let text = p.name + ' 已离开'
    if (wasHost && this.host) text += '，' + this.players.get(this.host).name + ' 成为房主'
    if (this.#playing && this.mode==='race') {
      if(![...this.players.values()].some(q=>q.finish===null))return this.#finishRace(now)
    } else if (this.phase==='hunting') {
      if(this.players.size<2){this.#reset();text+='，寻宝中止'}
    } else if (this.#playing) {
      if (p.role === 'seeker' || this.players.size < 2) {
        this.#reset()
        text += '，本局中止'
      } else if (![...this.players.values()].some(other => other.role === 'hider')) {
        this.#finish('seeker', text + '，寻找者获胜')
        return
      }
    }
    this.#notify(text)
  }

  #reset() {
    if([...this.players.values()].some(p=>p.sessionLesson))throw Error('有同学还在室内互动，请等本次互动完成')
    this.phase = 'lobby'
    this.winner = null
    this.#elapsed=0
    this.#completed.clear()
    this.#podium=null
    this.#hunt=null;this.#campus={};this.#animals.clear()
    this.#pings=null
    for (const p of this.players.values()) {
      release(p,this.players)
      delete p.sportAim;errandReset(p);lessonReset(p);p.found=0;p.sheltered=false
      p.role = 'free'
      spawn(p, this.#zone)
      if(this.mode==='race')gridRider(p,this.#track,height)
    }
  }

  #start(now) {
    if (this.#playing) throw Error('本局已开始')
    if(this.mode==='hunt'){
      if(this.players.size<2)throw Error('寻宝至少需要 2 位同学')
      const hunt=huntStart(this.#zone,height)
      this.#reset();this.#hunt=hunt;this.phase='hunting';this.#deadline=now+180000
      this.round++
      this.#notify('寻宝开始！找出五张发光校园卡')
      return
    }
    if(this.mode==='race'){
      if(!this.players.size)throw Error('请等待玩家加入')
      this.#reset()
      this.round++
      this.phase='countdown'
      this.#started=this.#deadline=now+3000
      this.#notify('准备出发 · '+this.#track.name)
      return
    }
    if (this.mode !== 'hide') throw Error('请先切换到躲猫猫模式')
    if (this.players.size < 2) throw Error('至少需要 2 人才能开始')
    this.#pings=null
    this.seed=(this.seed+randomInt(1,2147483646)-1)%2147483646+1
    const seeker = this.#rotation.shift()
    this.#rotation.push(seeker)
    this.round++
    this.phase = 'hide'
    this.winner = null
    this.#deadline = now + this.hideSeconds * 1000
    for (const p of this.players.values()) {
      p.role = p.id === seeker ? 'seeker' : 'hider'
      spawn(p, this.#zone)
    }
    this.#notify(this.players.get(seeker).name + ' 是寻找者，快藏起来！')
  }

  #finish(winner, text) {
    this.winner = winner
    this.phase = 'end'
    for (const p of this.players.values()) {
      if (winner === 'hiders' && p.role === 'hider') p.score++
      stop(p)
      p.prop = 'none'
    }
    this.#notify(text)
  }

  #finishHunt(){
    this.#podium=[...this.players.values()].map(({id,name,found,score})=>({id,name,found,score})).sort((a,b)=>b.found-a.found)
    const high=Math.max(0,...[...this.players.values()].map(p=>p.found))
    const first=[...this.players.values()].filter(p=>p.found===high)
    this.#finish(first.length===1?first[0].id:null,first.length===1?first[0].name+' 赢得寻宝赛':'寻宝赛并列第一')
  }
  #finishRace(now) {
    this.phase='end'
    this.#elapsed=Math.max(0,Math.min(now-this.#started,this.#track.limit*1000))
    this.#podium=standings(this.players.values(),this.#track,this.#completed)
    const champ=this.#completed.values().next().value
    this.winner=champ?.id??null
    for(const p of this.players.values())bike(p,true)
    this.#notify(champ?'比赛结束 · '+champ.name+' 获胜':'比赛结束 · 无人完赛')
  }

  #advance(now) {
    if(this.mode==='free')checkPairs(this.players,now,height)
    if(this.phase==='hunting'&&now>=this.#deadline)this.#finishHunt()
    if(this.phase==='countdown'&&now>=this.#started){
      this.phase='racing'
      this.#deadline=this.#started+this.#track.limit*1000
      this.#notify('出发！按顺序穿过所有检查点')
    }
    if(this.phase==='racing'&&now>=this.#deadline)this.#finishRace(now)
    // 使用原截止时间，避免网络延迟或事件循环卡顿延长对局。
    if (this.phase === 'hide' && now >= this.#deadline) {
      this.phase = 'seek'
      this.#deadline += this.seekSeconds * 1000
      this.#notify('寻找开始！靠近 4 米内可以抓捕')
    }
    if(this.phase==='seek' && this.hint && this.#pings===null && now>=this.#deadline-45000){
      // Freeze a single coarse estimate, never a continuously trackable live position.
      this.#pings=[...this.players.values()].filter(p=>p.role==='hider').map(p=>[Math.round(p.x/32)*32,Math.round(p.y/32)*32])
    }
    if (this.phase === 'seek' && now >= this.#deadline) {
      this.#finish('hiders', '时间到，躲藏者获胜')
    }
  }

  #catch(p, now) {
    if (this.phase !== 'seek' || p.role !== 'seeker') throw Error('只有寻找阶段的寻找者能抓捕')
    if (now - p.checkedAt < 750) throw Error('抓捕冷却中')
    p.checkedAt = now
    let target
    let nearest = 4
    for (const q of this.players.values()) {
      if (q.role !== 'hider') continue
      const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)
      if (d <= nearest && visible(p, q, d)) {
        target = q
        nearest = d
      }
    }
    if (!target) {
      p.missUntil=now+2000
      throw Error('4 米内没有可抓捕的目标，2 秒内不能冲刺')
    }
    p.score++
    target.role = 'caught'
    target.prop = 'none'
    stop(target)
    const text = target.name + ' 被抓到了'
    if ([...this.players.values()].some(q => q.role === 'hider')) this.#notify(text)
    else this.#finish('seeker', text + '，寻找者获胜')
  }

  #canMove(p) {
    if(p.hook||p.sessionLesson||p.bus)return false
    if(this.mode==='race')return this.phase==='racing'&&p.finish===null
    return this.phase !== 'end' && p.role !== 'caught' && !(this.phase === 'hide' && p.role === 'seeker')
  }

  action(id, msg, now) {
    const p = this.players.get(id)
    if (!p) throw Error('你不在这个房间')
    this.#advance(now)
    const type = msg?.type
    if(p.sportAim){
      sportView(p,this.#ctx(now))
      if(p.sportAim&&!['input','sport','say','settings','reset','sky'].includes(type))throw Error('请先取消瞄准')
    }
    if(linked(p) && (['jump','shuttle','bike','emote','cast','feed','pet','read','lesson','use'].includes(type) ||
      (type==='errand' && msg.action!=='photo') ||
      (type==='buy' && msg.item==='short')))throw Error(p.pair.duo==='hand'?'请先松开手再进行此操作':'请先结束双人互动')
    if(p.hook)fishingView(p,now)
    if(p.hook&&['bike','jump','use','spawn','enter','floor','travel'].includes(type))throw Error('先收起鱼竿再行动')
    if(expireRental(p,now)&&type==='bike'&&msg.action!=='rent')return
    if(p.bus&&!(type==='team'&&msg.action==='leave')&&!['input','shuttle','emote','say','settings','reset','sky'].includes(type))throw Error('请先下车')
    if(p.job&&['spawn','travel','enter','floor','use','cast','lesson'].includes(type))throw Error('任务期间不能传送或进楼，请先完成或放弃任务')
    if(p.job?.kind==='lap'&&type==='bike')throw Error('校园跑期间不能骑车')
    if(p.sessionLesson&&['floor','exit','travel','spawn','use','buy','refill'].includes(type))throw Error('请先完成当前互动')
    if(p.tray&&['use','travel','spawn','buy','refill'].includes(type))throw Error('请先放下餐盘')
    if (['start', 'reset', 'settings','sky'].includes(type) && id !== this.host) throw Error('仅房主可以操作')
    switch (type) {
      case 'sport': case 'market': case 'team': {
        if(this.mode!=='free'||this.phase!=='lobby')throw Error('请切换到校园生活模式')
        const ctx=this.#ctx(now)
        if(type==='team')return teamAction(p,msg,ctx)
        if(type==='market')return marketAction(p,msg,now)
        const result=sportAction(p,msg,ctx)
        if(msg.action==='shoot')earn(p,'tries',now)
        return result
      }
      case 'unstuck': {
        if(this.mode!=='free'||this.phase!=='lobby')throw Error('仅校园生活可使用脱困')
        if(p.job||p.hook||p.tray||p.sessionLesson||p.bus||p.bike||p.pair||now-p.jumpedAt<720)
          throw Error('请先结束活动或邀请、还车并落地')
        if(now<(p.unstuckAfter??0))throw Error('请稍后再使用脱困')
        // 以本人的位置为起点，优先向后寻找连通且有转身余地的地面，客户端不能指定落点。
        const floor=p.inside?(x,y)=>indoorHeight(x,y,p.inside):height
        const target=clearGround(p,floor)
        if(target){
          stop(p)
          Object.assign(p,target)
        }else if(p.inside&&floor(0,-4)>=0){
          stop(p)
          Object.assign(p,{x:0,y:-4,z:floor(0,-4),az:Math.PI/2})
        }else spawn(p,this.#zone)
        p.unstuckAfter=now+8000
        return target?'已退至附近空地':p.inside?'已返回室内入口':'已返回集合点'
      }
      case 'hand':
        if(this.mode!=='free'||this.phase!=='lobby')throw Error('仅校园生活可以双人互动')
        return handAction(p,msg,this.players,now,height)
      case 'shuttle':{
        if(this.mode!=='free'||this.phase!=='lobby')throw Error('仅校园生活可乘车')
        return boardBus(p,msg,this.#ctx(now))
      }
      case 'pickup':{
        if(this.phase!=='hunting')throw Error('请先开始寻宝')
        huntPick(this.#hunt,p,now,visible)
        if(!this.#hunt.cards.length)this.#finishHunt()
        else this.#notify(p.name+' 找到一张校园卡！还剩 '+this.#hunt.cards.length+' 张')
        return
      }
      case 'buy': case 'lesson': case 'errand':{
        if(this.mode!=='free'||this.phase!=='lobby')throw Error('请返回校园生活')
        if(type==='buy')return buy(p,msg.item,now)
        const ctx=this.#ctx(now)
        if(type==='errand'){
          if((p.hook||p.sessionLesson||p.tray)&&msg.action!=='photo')throw Error('请先完成当前互动')
          return errandAction(p,msg,ctx)
        }
        if(p.bike||p.hook)throw Error('请先步行')
        const result=lessonAction(p,msg,ctx)
        if(p.sessionLesson){p.input=null;p.moving=p.run=false}
        if(msg.action==='class')return (result||'开始听课')+rewardMorning(p,ctx)
        return result
      }
      case 'cast': case 'reel': case 'cancelCast': case 'feed': case 'pet': case 'refill': case 'read':
        if(this.mode!=='free'||this.phase!=='lobby')throw Error('仅校园生活可进行此互动')
        {
          const note=dailyAction(p,msg,now,height,this.#animals)
          if(type==='feed')earn(p,'pets',now)
          if(type==='reel'&&p.hook?.landed===now){
            earn(p,'fish',now);teamEvent(p,'fish',this.#ctx(now))
          }
          return note
        }
      case 'emote': {
        if(this.phase!=='lobby')throw Error('请在大厅使用表情')
        return gesture(p,msg,now,this.mode)
      }
      case 'bike': {
        if(this.mode!=='free'||this.phase!=='lobby'||p.inside)throw Error('请在校园生活的室外借车')
        if(msg.action==='return'&&!p.bike)return '已还车'
        if(msg.action==='rent'&&p.bike)return '已借车'
        if(p.bike){
          bike(p,false)
          return '已还车'
        }
        if(now-p.jumpedAt<720)throw Error('请落地后再借车')
        const price=passActive(p.life,now)?0:3
        if(p.life.coins<price)throw Error('校园卡余额不足，借车需 ¥3')
        p.life.coins-=price;bike(p,true)
        return price?'借车成功 · 余额 -¥3':'日卡借车 · 本次免费'
      }
      case 'recover': {
        if(this.phase!=='racing'||p.finish!==null)throw Error('比赛途中才能复位')
        recover(p,this.#track,height,now)
        return '已返回上一检查点'
      }
      case 'say': {
        const text=typeof msg.text==='string'?msg.text.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e]/g,' ').trim():''
        if (!text||[...text].length>48)throw Error('请输入 1 至 48 个字')
        if(now-(p.lastSaid??-Infinity)<900)throw Error('请稍后再发')
        p.lastSaid=now
        this.messages.push({seq:++this.messageSeq,id,text,name:p.name,at:now})
        if(this.messages.length>12)this.messages.shift()
        return
      }
      case 'sky': {
        if (this.phase!=='lobby') throw Error('本局结束后才能调整天气')
        if (msg.weather!=null && !['auto','sunny','cloudy','rain'].includes(msg.weather)) throw Error('天气无效')
        if (msg.hour!=null) {
          if (!Number.isFinite(msg.hour)||msg.hour<0||msg.hour>=24) throw Error('时间无效')
          this.startHour=msg.hour
          this.timeBase=now
        }
        if(msg.weather!=null)this.weather=msg.weather
        return this.#notify('已调整校园时间与天气')
      }
      case 'floor': case 'travel': case 'enter': case 'exit': case 'use': {
        if (this.mode!=='free'||this.phase!=='lobby') throw Error('请先回到校园生活模式')
        // 普通租车必须明确选择“还车并进入”。先通过门区和状态校验，失败时保留车辆。
        const parking=p.bike&&type==='enter'&&(p.shortUntil||msg.returnBike===true)
        if(p.bike&&type!=='use'&&!parking)throw Error('请先还车')
        const note=lifeAction(p,msg,now,height,this.players.values())
        if(type==='use'&&!p.inside)teamEvent(p,msg.place,this.#ctx(now))
        if(type!=='use')release(p,this.players,now,'地点已改变，双人互动已取消')
        if(!p.bike||type==='enter')stop(p)
        if(['travel','exit','floor'].includes(type))lessonReset(p)
        return (parking?'已还车 · ':'')+note+(type==='use'?rewardMorning(p,this.#ctx(now)):'')
      }
      case 'start':
        return this.#start(now)
      case 'reset':
        this.#reset()
        return this.#notify('已返回大厅')
      case 'settings': {
        if (this.phase !== 'lobby') throw Error('请先回到大厅')
        const {mode=this.mode,map=this.map,track=this.#track.id,hint=this.hint}=msg
        const zone=settings(mode,map)
        const route=course(track)
        if(typeof hint!=='boolean')throw Error('终局提示设置无效')
        const changed=map!==this.map||mode!==this.mode||track!==this.#track.id
        if(changed&&[...this.players.values()].some(q=>q.sessionLesson))throw Error('有同学还在室内互动，请稍后切换')
        this.#zone=zone
        this.#track=route
        this.hint=hint
        this.map=map
        this.mode=mode
        if(changed)this.#reset()
        return this.#notify(mode==='race'?'骑行竞速 · '+route.name:(mode==='free'?'自由漫游':mode==='hunt'?'校园寻宝':'躲猫猫')+' · '+zone.name)
      }
      case 'spawn':
        if (this.phase !== 'lobby') throw Error('仅大厅可以返回出生点')
        if(this.mode==='race')return gridRider(p,this.#track,height)
        release(p,this.players,now,'已返回出生点，双人互动已取消')
        return spawn(p, this.#zone)
      case 'input': {
        // 客户端可能持续发送摇杆状态。锁定期间直接丢弃，避免解锁时沿旧方向移动。
        if (!this.#canMove(p) || (linked(p) && p.pair.leader!==id)) return
        const { x, y, az, run } = msg
        if (![x, y, az].every(Number.isFinite) || Math.abs(x) > 2 || Math.abs(y) > 2) {
          throw Error('无效的移动指令')
        }
        p.input = { x, y, az, run: run === true, brake:msg.brake===true, pairRun:msg.pairRun===true }
        p.inputAt = now
        return
      }
      case 'jump':
        if (p.bike || !this.#canMove(p)) throw Error('当前不能跳跃')
        if (now - p.jumpedAt < 900) throw Error('跳跃冷却中')
        p.jumpedAt = now
        p.prop = 'none'
        return
      case 'catch':
        return this.#catch(p, now)
      case 'prop':
        if (!this.#playing || p.role !== 'hider') throw Error('只有躲藏者可以伪装')
        if (!['none', 'box', 'bush', 'bin'].includes(msg.prop)) throw Error('无效的伪装')
        if (msg.prop !== 'none' && now - p.jumpedAt < 720) throw Error('落地后才能伪装')
        p.prop = msg.prop
        return
      default:
        throw Error('未知操作')
    }
  }

  tick(dt, now) {
    this.#advance(now)
    const ctx=this.mode==='free'?this.#ctx(now):null
    const before=new Map()
    if(ctx){
      clockTick(ctx)
      for(const p of ctx.players){freshDay(p,now);before.set(p,{x:p.x,y:p.y})}
    }
    for (const p of this.players.values()) {
      if(p.hook)fishingView(p,now)
      if(ctx){
        expireRental(p,now)
        notifyPlayer(p,lessonTick(p,ctx),now);notifyPlayer(p,errandTick(p,ctx),now)
        if(p.bus)notifyPlayer(p,busTick(p,dt,ctx),now)
        rain(p,ctx,dt);live(p,dt,now)
      }
      if (!this.#canMove(p) || linked(p))continue
      if(!p.input || now - p.inputAt > 500){
        p.moving=p.run=p.pedal=p.brake=false
        p.speed=p.steer=0
        continue
      }
      const exhausted=(this.mode==='free'&&!p.bike&&p.life.energy<=0)||p.missUntil>now
      const input=exhausted?{...p.input,run:false}:p.input
      move(p,input,dt,p.inside?(x,y)=>indoorHeight(x,y,p.inside):height,(this.mode==='hide'||this.mode==='hunt')&&this.#playing ? this.#zone:null)
      if (p.moving) p.prop = 'none'
      if(this.phase==='racing'){
        nextGate(p,this.#track,now-this.#started)
        if(p.finish!==null){
          this.#completed.set(p.id,{id:p.id,name:p.name,cp:p.cp,finish:p.finish})
          this.#notify(p.name+' 已冲线')
        }
      }
    }
    if(ctx){
      walkPairs(this.players,dt,now,height)
      for(const p of ctx.players)recordStride(p,before.get(p),dt,now)
      teamTick(ctx)
    }
    if(this.phase==='racing'&&![...this.players.values()].some(p=>p.finish===null))this.#finishRace(now)
  }

  state(id, now) {
    this.#advance(now)
    const ctx=this.#ctx(now),self=this.players.get(id)
    const blind = this.phase === 'hide' && this.players.get(id)?.role !== 'hider'
    const results=this.mode==='race'?this.#podium??standings(this.players.values(),this.#track,this.#completed):this.#podium??[]
    const players = [...this.players.values()].map(p => {
      const { id, name, color, role, score, x, y, z, az, run, moving, prop } = p
      const info = { id, name, color, role, score }
      if (blind && role === 'hider') return info
      info.gender=p.gender;info.hair=p.hair;info.outfit=p.outfit
      const jump = jumpHeight((now - p.jumpedAt) / 1000)
      if(this.mode==='race')Object.assign(info,{cp:p.cp,finish:p.finish,rank:results.find(q=>q.id===id)?.rank})
      if(this.mode==='free')Object.assign(info,lessonActor(p,now),pairActor(p,now),{
        shuttle:!!p.bus,line:p.bus?.path.from.id,busLeft:p.bus?Math.ceil(p.bus.path.length-p.bus.metres):undefined,mint:p.life.items.includes('mint'),
        shortUntil:p.shortUntil,parcel:!!p.job?.parcel,charm:p.life.items.includes('charm'),
        aim26:p.sportAim?.field,
        ...umbrellaActor(p,this.players,ctx.weather==='rain'&&!p.sportAim)
      })
      return { ...info, x, y, z, az, run, moving, prop, jump, inside:p.inside,
        found:this.mode==='hunt'?p.found||0:undefined,gesture:now-p.emoteAt<4000?p.gesture:'',
        fishing:fishingView(p,now),bike:p.bike, speed:p.speed, steer:p.steer, pedal:p.pedal, brake:p.brake,
        emoji:now-p.emoteAt<4000?p.emoji:'', penalty:Math.max(0,p.missUntil-now) }
    })
    return {
      hand:handView(self),
      hunt:this.#hunt&&self?huntView(this.#hunt,self,now):null,
      ...(this.mode==='free'&&self?{team:teamView(self,ctx),sports:sportView(self,ctx),note:self.note,notes:self.notes,bell:self.bell,buff:self.buff,lesson:lessonView(self,now),errand:errandView(self,ctx)}:{}),
      cats:this.mode==='free'?animalView(this.#animals,now):[],
      seed:this.seed,hint:this.hint,track:this.#track.id,results,
      elapsed:this.phase==='racing'?now-this.#started:this.#elapsed,
      pings:this.phase==='seek'&&this.#pings&&this.#deadline-now>41000&&this.players.get(id)?.role==='seeker'?this.#pings:[],
      code: this.code, host: this.host, mode: this.mode, map: this.map,
      phase: this.phase, round: this.round, winner: this.winner,
      remaining: this.#playing ? Math.ceil((this.#deadline - now) / 1000) : 0,
      messages:this.messages,event: { ...this.event }, players,life:this.players.get(id)?.life,
      hour:ctx.hour,forecast:this.weather,weather:ctx.weather,
    }
  }
}
