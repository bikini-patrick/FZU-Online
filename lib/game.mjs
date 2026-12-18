import {sportView,sportAction} from './sports26.mjs'
import {freshDay,earn,marketAction,recordStride} from './market26.mjs'
import {teamTick,teamAction,teamEvent,teamLeave,teamView} from './team26.mjs'
import {campusHeight} from '../public/entrances.mjs'
import {boardBus,busTick,park} from './shuttle.mjs'
import {initPassport, passportAction, passportTick, passportTransit, passportView} from './passport.mjs'
import {normalizeLook,legacyLook} from '../public/wardrobe.mjs'
import {buy,gesture,rain,notifyPlayer,rewardMorning,clockTick} from './campus.mjs'
import {passActive} from '../public/campus.mjs'
import {lessonAction,lessonTick,lessonView,lessonActor,lessonReset} from './lessons.mjs'
import {errandAction,errandTick,errandView} from './errands.mjs'
import {animalView,dailyAction,fishingView} from './daily.mjs'
import { randomInt } from 'node:crypto'
import {bike} from './bike.mjs'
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

// Preflight each spawn location on the same 25 cm campus grid used by movement.
const spawnPoints = new Map()
function spawnPoint(zone, slot) {
  if (!spawnPoints.has(zone.id)) {
    const sites = [], c = Math.cos(zone.az), s = Math.sin(zone.az)
    for (let r=0; r<=15 && sites.length<50; r++) {
      for (let i=-r; i<=r; i++) for (let j=-r; j<=r; j++) {
        if (Math.max(Math.abs(i),Math.abs(j)) !== r) continue
        const x=zone.x + (c*i+s*j)*1.24, y=zone.y+(s*i-c*j)*1.24, z=height(x,y)
        if (z<0 || Math.abs(z-height(zone.x,zone.y))>0.5) continue
        if ([[.38,0],[-.38,0],[0,.38],[0,-.38]].every(([a,b])=>Math.abs(height(x+a,y+b)-z)<=.4))
          sites.push({x,y,z,az:zone.az})
      }
    }
    spawnPoints.set(zone.id,sites)
  }
  const point=spawnPoints.get(zone.id)[slot]
  if (!point) throw Error('此处暂无空闲出生点')
  return point
}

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
  p.emoji='';p.gesture=''
  p.jumpedAt = -Infinity
}

function spawn(p, zone) {
  p.inside = null
  p.entryDoor = null
  Object.assign(p,spawnPoint(zone,p.slot))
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

function settings(mode, map) {
  if (!['free','passport'].includes(mode)) throw Error('无效的游戏模式')
  const zone=maps.find(m=>m.id===map)
  if(!zone)throw Error('无效的地图')
  return zone
}

export class Game {
  players=new Map()
  phase='lobby'
  event={id:0,text:''}
  messages=[]
  messageSeq=0
  #events=[]
  #campus={}
  #ctx(now){
    const hour=(this.startHour+(now-this.timeBase)/50000)%24
    const weather=this.weather==='auto'?['sunny','cloudy','rain','sunny'][Math.floor(Math.max(0,now-this.createdAt)/180000)%4]:this.weather
    return {now,hour,weather,aoi:this.aoi,players:[...this.players.values()],room:this.#campus,height,notify:text=>this.#notify(text)}
  }
  #animals=new Map()
  seed=randomInt(1,2147483647)

  constructor({code='campus',mode='passport',map='library',now=0,capacity=50,aoi=100}={}) {
    this.code=code
    this.mode=mode
    this.map=map
    this.capacity=capacity
    this.aoi=aoi
    settings(mode,map)
    this.createdAt = now
    this.timeBase = now
    this.startHour = 9
    this.weather = "auto"
  }

  #notify(text) {
    this.event = { id: this.event.id + 1, text }
    this.#events.push(this.event)
    if(this.#events.length>50)this.#events.shift()
  }

  join({id,name,color,gender,hair,outfit,look,map=this.map},now) {
    this.#advance(now)
    const home=settings(this.mode,map)
    if(this.players.size>=this.capacity)throw Error('校园已满，最多 '+this.capacity+' 人')
    if (!id || this.players.has(id)) throw Error('玩家标识无效或已加入')
    if (typeof name !== 'string') throw Error('请输入昵称')
    name = name.replace(/[\x00-\x1f\x7f-\x9f]/g, '').trim()
    if (!name || [...name].length > 16) throw Error('昵称需为 1 到 16 个字符')
    if (!Number.isInteger(color) || color < 0 || color > 5) color = 0
    // 重名只影响本次显示，不覆盖设备上的昵称。
    const names=new Set([...this.players.values()].map(p=>p.name))
    const base=name
    for(let i=2;names.has(name);i++)name=[...base].slice(0,13).join('')+'·'+i
    const used = new Set([...this.players.values()].map(p => p.slot))
    const variant=i=>Number.isInteger(i)&&i>=0&&i<=2?i:0
    let slot=0
    while(used.has(slot))slot++
    const p={id,name,color,hair:variant(hair),outfit:variant(outfit),gender:gender==='female'?'female':'male',slot,home}
    spawn(p,home)
    initLife(p,now)
    initPassport(p)
    this.players.set(id,p)
    this.dress(id,look)
    this.#notify(name+' 进入了校园')
  }

  dress(id,look,strict=false){
    const p=this.players.get(id)
    const value=normalizeLook(look,p,{...p.life.passport,mint:p.life.items.includes('mint')})
    if(strict&&(!look||Object.keys(value).some(key=>value[key]!==look[key])))throw Error('造型无效或尚未解锁')
    Object.assign(p,legacyLook(value))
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
    if(!online){passportTransit(p,'offline',now);p.input=null;teamLeave(p,this.#ctx(now));delete p.sportAim}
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
    this.#notify(p.name+' 离开了校园')
  }

  #advance(now){checkPairs(this.players,now,height)}
  #canMove(p){return !p.hook&&!p.sessionLesson&&!p.bus}

  action(id,msg,now){
    const result=this.#apply(id,msg,now)
    if(['travel','spawn','enter','exit','floor','unstuck','shuttle','bike'].includes(msg.type))
      passportTransit(this.players.get(id),msg.type,now)
    return result
  }

  #apply(id, msg, now) {
    const p = this.players.get(id)
    if (!p) throw Error('你还未进入校园')
    this.#advance(now)
    const type = msg?.type==='chat'?'say':msg?.type
    if(p.sportAim){
      sportView(p,this.#ctx(now))
      if(p.sportAim&&!['input','sport','say','sky'].includes(type))throw Error('请先取消瞄准')
    }
    if(linked(p) && (['jump','shuttle','bike','emote','cast','feed','pet','read','lesson','use'].includes(type) ||
      (type==='errand' && msg.action!=='photo') ||
      (type==='buy' && msg.item==='short')))throw Error(p.pair.duo==='hand'?'请先松开手再进行此操作':'请先结束双人互动')
    if(p.hook)fishingView(p,now)
    if(p.hook&&['bike','jump','use','spawn','enter','floor','travel'].includes(type))throw Error('先收起鱼竿再行动')
    if(expireRental(p,now)&&type==='bike'&&msg.action!=='rent')return
    if(p.bus&&!(type==='team'&&msg.action==='leave')&&!['input','shuttle','emote','say','sky'].includes(type))throw Error('请先下车')
    if(p.job&&['spawn','travel','enter','floor','use','cast','lesson'].includes(type))throw Error('任务期间不能传送或进楼，请先完成或放弃任务')
    if(p.job?.kind==='lap'&&type==='bike')throw Error('校园跑期间不能骑车')
    if(p.sessionLesson&&['floor','exit','travel','spawn','use','buy','refill'].includes(type))throw Error('请先完成当前互动')
    if(p.tray&&['use','travel','spawn','buy','refill'].includes(type))throw Error('请先放下餐盘')

    switch (type) {
      case 'passport': return passportAction(p,msg,this.#ctx(now))
      case 'look': {
        if(now<(p.nextLook||0))throw Error('请稍后再换装')
        this.dress(id,msg.look,true)
        p.nextLook=now+450
        return '新造型已应用'
      }
      case 'sport': case 'market': case 'team': {
        const ctx=this.#ctx(now)
        if(type==='team')return teamAction(p,msg,ctx)
        if(type==='market')return marketAction(p,msg,now)
        const result=sportAction(p,msg,ctx)
        if(msg.action==='shoot')earn(p,'tries',now)
        return result
      }
      case 'unstuck': {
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
        }else spawn(p,p.home)
        p.unstuckAfter=now+8000
        return target?'已退至附近空地':p.inside?'已返回室内入口':'已返回集合点'
      }
      case 'hand':
        return handAction(p,msg,this.players,now,height)
      case 'shuttle':{
        return boardBus(p,msg,this.#ctx(now))
      }
      case 'buy': case 'lesson': case 'errand':{
        if(type==='buy'){
          const result=buy(p,msg.item,now)
          if(msg.item==='mint')this.dress(id,{...p.look,topColor:12,bottomColor:12,shoesColor:12,bagColor:12,accColor:12})
          return result
        }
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
        {
          const note=dailyAction(p,msg,now,height,this.#animals)
          if(type==='feed')earn(p,'pets',now)
          if(type==='reel'&&p.hook?.landed===now){
            earn(p,'fish',now);teamEvent(p,'fish',this.#ctx(now))
          }
          return note
        }
      case 'emote': {
        return gesture(p,msg,now,this.mode)
      }
      case 'bike': {
        if(p.inside)throw Error('请在校园生活的室外借车')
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
      case 'say': {
        const text=typeof msg.text==='string'?msg.text.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e]/g,' ').trim():''
        if (!text||[...text].length>48)throw Error('请输入 1 至 48 个字')
        if(now-(p.lastSaid??-Infinity)<900)throw Error('请稍后再发')
        p.lastSaid=now
        const channel=msg.channel==='nearby'?'nearby':'world'
        // Freeze the audience at send time. Entering this neighbourhood later does not reveal its history.
        const audience=channel==='nearby'?new Set([...this.players.values()].filter(q=>this.near(p,q)).map(q=>q.id)):null
        this.messages.push({seq:++this.messageSeq,id,text,name:p.name,at:now,channel,audience})
        if(this.messages.length>12)this.messages.shift()
        return
      }
      case 'sky': {
        if (this.mode!=='free'||this.players.keys().next().value!==id) throw Error('世界时间由服务器统一管理')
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
      case 'spawn':
        release(p,this.players,now,'已返回出生点，双人互动已取消')
        return spawn(p,p.home)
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
        return
      default:
        throw Error('未知操作')
    }
  }

  tick(dt, now) {
    this.#advance(now)
    const ctx=this.#ctx(now)
    const before=new Map()
    {
      clockTick(ctx)
      for(const p of ctx.players){freshDay(p,now);before.set(p,{x:p.x,y:p.y})}
    }
    for (const p of this.players.values()) {
      if(p.hook)fishingView(p,now)
      {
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
      const exhausted=!p.bike&&p.life.energy<=0
      const input=exhausted?{...p.input,run:false}:p.input
      move(p,input,dt,p.inside?(x,y)=>indoorHeight(x,y,p.inside):height)
    }
    {
      walkPairs(this.players,dt,now,height)
      for(const p of ctx.players)recordStride(p,before.get(p),dt,now)
      teamTick(ctx)
      for(const p of ctx.players)if(!p.offline)passportTick(p,ctx)
    }
  }

  near(p,q) {
    return p===q||(!q.offline&&p.inside===q.inside&&
      (p.x-q.x)**2+(p.y-q.y)**2<=this.aoi**2)
  }

  // The relay needs only a verified, live membership, never the client's team id.
  voiceTeam(id,now) {
    const p=this.players.get(id)
    if(!p||p.offline)return
    for(const t of this.#campus.teams26?.values()??[]){
      if(t.until>now&&t.members.has(id))return t.id
    }
  }

  // Actor descriptions are identical for all observers in one tick.
  frame(now){
    const ctx=this.#ctx(now)
    const actors=new Map()
    for(const p of ctx.players){
      const {id,name,gender,color,hair,outfit,look,x,y,z,az,run,moving}=p
      const info={id,name,gender,color,hair,outfit,look}
      const jump = jumpHeight((now - p.jumpedAt) / 1000)
      Object.assign(info,lessonActor(p,now),pairActor(p,now),{
        shuttle:!!p.bus,line:p.bus?.path.from.id,busLeft:p.bus?Math.ceil(p.bus.path.length-p.bus.metres):undefined,
        shortUntil:p.shortUntil,parcel:!!p.job?.parcel,charm:p.life.items.includes('charm'),
        aim26:p.sportAim?.field,
        ...umbrellaActor(p,this.players,ctx.weather==='rain'&&!p.sportAim),
        ...(p.passportSeat?{seat:p.passportSeat,pose:'sit'}:{})
      })
      actors.set(id,{...info,x,y,z,az,run,moving,jump,inside:p.inside,
        gesture:now-p.emoteAt<4000?p.gesture:'',emoji:now-p.emoteAt<4000?p.emoji:'',
        fishing:fishingView(p,now),bike:p.bike,speed:p.speed,steer:p.steer,pedal:p.pedal,brake:p.brake})
    }
    return {ctx,actors,online:ctx.players.filter(p=>!p.offline).length}
  }

  state(id,now,frame,seen=this.event.id){
    if(!frame)this.#advance(now)
    const {ctx,actors,online}=frame||this.frame(now),self=this.players.get(id)
    if(!self)throw Error('玩家不在线')
    const players=ctx.players.filter(p=>this.near(self,p)).map(p=>actors.get(p.id))
    const {passport,...life}=self.life
    return {
      online,capacity:this.capacity,passport:passportView(self,ctx),hand:handView(self),
      team:teamView(self,ctx),sports:sportView(self,ctx),note:self.note,notes:self.notes,bell:self.bell,buff:self.buff,
      lesson:lessonView(self,now),errand:errandView(self,ctx),cats:animalView(this.#animals,now),
      seed:this.seed,code:this.code,host:null,mode:'passport',map:self.home.id,phase:this.phase,
      messages:this.messages.filter(m=>!m.audience||m.audience.has(id)).map(({audience,...m})=>m),
      event:{...this.event},events:seen<this.event.id?this.#events.filter(e=>e.id>seen):undefined,players,life,hour:ctx.hour,forecast:this.weather,weather:ctx.weather,
    }
  }
}
