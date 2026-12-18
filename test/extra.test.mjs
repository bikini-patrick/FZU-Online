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

test('室内结伴互动双方心情提升，表情四秒后消失',()=>{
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
})
