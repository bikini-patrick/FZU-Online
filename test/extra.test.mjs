import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../lib/game.mjs'

function make(mode='free'){
  const game=new Game({code:'123456',mode})
  game.join({id:'a',name:'小甲'},0)
  game.join({id:'b',name:'小乙'},0)
  return game
}
const run={type:'input',x:1,y:0,az:0,run:true}

test('自由校园体力耗尽禁止冲刺，借车后可骑行，租金、归还与进楼限制',()=>{
  const g=make()
  const p=g.players.get('a')
  p.life.energy=0
  g.action('a',run,0);g.tick(.05,50)
  assert.ok(p.moving&&!p.run)
  g.action('a',{type:'bike'},100)
  assert.equal(p.life.coins,27)
  assert.throws(()=>g.action('a',{type:'travel',place:'food'},150),/还车/)
  assert.throws(()=>g.action('a',{type:'enter',place:'study'},160),/还车/)
  assert.throws(()=>g.action('a',{type:'jump'},170),/跳跃/)
  g.action('a',{...run,x:0,y:1},200)
  g.tick(.05,250)
  const pa=g.state('b',250).players[0]
  assert.ok(pa.bike&&pa.speed>0&&pa.run&&pa.pedal)
  g.action('a',{type:'bike'},300)
  assert.ok(!p.bike&&!p.speed)
  assert.equal(p.life.coins,27)
  p.life.coins=0
  assert.throws(()=>g.action('a',{type:'bike'},350),/余额/)
  g.action('a',{type:'enter',place:'study'},400)
  assert.throws(()=>g.action('a',{type:'bike'},450),/室外/)
})

test('室内结伴互动双方心情提升，表情四秒后消失，切模式不泄漏',()=>{
  const g=make()
  for(const p of g.players.values()){
    g.action(p.id,{type:'enter',place:'study'},0)
    p.y=3
  }
  g.action('a',{type:'use'},1000)
  const note=g.action('b',{type:'use'},1700)
  assert.match(note,/小甲结伴/)
  for(const p of g.players.values())assert.equal(p.life.mood,75)
  g.action('a',{type:'emote',emoji:'📷'},2000)
  assert.throws(()=>g.action('a',{type:'emote',emoji:'📷'},2100),/稍后/)
  assert.equal(g.state('b',5900).players[0].emoji,'📷')
  assert.equal(g.state('b',6000).players[0].emoji,'')
  g.action('a',{type:'settings',mode:'hide'},6100)
  assert.throws(()=>g.action('a',{type:'emote',emoji:'📷'},6300),/校园生活/)
  assert.throws(()=>g.action('a',{type:'bike'},6350),/校园生活/)
})

test('躲猫猫随机种子全员一致，环顾不改变伪装方向，终局位置只短暂给寻找者',()=>{
  const g=make('hide')
  const prev=g.seed
  assert.equal(g.hint,false)
  assert.throws(()=>g.action('b',{type:'settings',hint:true},0),/房主/)
  g.action('a',{type:'settings',hint:true},0)
  g.action('a',{type:'start'},0)
  assert.notEqual(g.seed,prev)
  assert.equal(g.state('a',500).seed,g.state('b',500).seed)
  g.action('b',{type:'prop',prop:'bin'},600)
  const hider=g.players.get('b')
  const facing=hider.az
  g.action('b',{type:'input',x:0,y:0,az:1.5},700)
  g.tick(.05,750)
  assert.equal(hider.az,facing)
  assert.equal(hider.prop,'bin')
  assert.deepEqual(g.state('a',314999).pings,[])
  const pings=g.state('a',315000).pings
  assert.ok(pings.length===1&&pings[0].every(x=>x%32===0))
  assert.deepEqual(g.state('b',315000).pings,[])
  assert.deepEqual(g.state('a',319000).pings,[])
})

test('空抓只限制冲刺两秒，空抓提示同步',()=>{
  const g=make('hide')
  g.action('a',{type:'start'},0)
  const p=g.players.get('a')
  g.players.get('b').x+=12
  assert.throws(()=>g.action('a',{type:'catch'},60000),/2 秒/)
  g.action('a',run,60100);g.tick(.05,60150)
  assert.ok(p.moving&&!p.run)
  assert.equal(g.state('a',60500).players[0].penalty,1500)
  g.action('a',run,62100);g.tick(.05,62150)
  assert.ok(p.moving&&p.run)
})
