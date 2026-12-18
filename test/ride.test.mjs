import test from 'node:test'
import assert from 'node:assert/strict'
import { move } from '../public/rules.mjs'

const go={type:'input',x:0,y:1,run:true,az:0}
test('骑行加速、滑行、刹车、转向，与墙体碰撞即停',()=>{
  const p={bike:true,az:0,x:0,y:0,z:0,speed:0,steer:0}
  for(let i=0;i<100;i++)move(p,go,.05,()=>0)
  assert.equal(p.speed,12)
  assert.ok(p.pedal&&p.moving)
  move(p,{...go,y:0},.1,()=>0)
  assert.ok(!p.pedal&&p.speed>11&&p.speed<12)
  const wall=p.x+.25
  move(p,go,.15,x=>x<wall?0:-1)
  assert.ok(p.x<wall&&p.speed===0)
  move(p,{...go,x:1},.1,()=>0)
  assert.ok(p.az<0&&p.steer>0)
  move(p,{...go,brake:true},.1,()=>0)
  assert.equal(p.speed,0)
  assert.ok(p.brake&&!p.pedal)
})
