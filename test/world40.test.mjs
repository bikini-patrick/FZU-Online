import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../lib/game.mjs'
import {maps} from '../public/rules.mjs'
import {checkinById} from '../public/checkin.mjs'

function crowded(map){
  const world=new Game({map,now:0})
  for(let i=0;i<50;i++)world.join({id:'p'+i,name:'同学'+i},0)
  return world
}
function unique(world,place){
  const coords=[...world.players.values()].map(p=>p.x+','+p.y)
  assert.equal(new Set(coords).size,50,place)
}
test('四个集合点各有 50 个独立出生位，满员保护不影响老玩家',()=>{
  for(const {id} of maps){
    const world=crowded(id)
    unique(world,id)
    assert.throws(()=>world.join({id:'extra',name:'新人'},100),/已满/)
    assert.equal(world.state('p0',100).online,50)
  }
})
test('热门地标同时前往不叠人，整批东门合影不吞盖章通知',()=>{
  const world=crowded('gate')
  let t=0
  for(const place of ['study','jinjiang','dial','pass-avenue','pass-stadium','gate']){
    t+=2000
    for(const id of world.players.keys())world.action(id,{type:'travel',place},t)
    unique(world,place)
  }
  const before=world.event.id,gate=checkinById('gate')
  for(const p of world.players.values()){
    assert(Math.hypot(p.x-gate.x,p.y-gate.y)<=5)
    world.action(p.id,{type:'passport',id:'gate',action:'photo'},t+500)
  }
  const messages=world.state('p0',t+500,null,before).events
  assert.equal(messages.filter(m=>m.text.includes('盖了')).length,50)
})
