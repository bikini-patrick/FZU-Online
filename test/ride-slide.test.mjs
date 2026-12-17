import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { move } from '../public/rules.mjs'

const pedal={x:0,y:1,run:true}
const rider=(az=0)=>({bike:true,x:-.01,y:-.01,z:0,az,steer:0,speed:12})

test('左右擦墙均能减速滑行，仍可打把离开',()=>{
  for(const sign of [-1,1]){
    const p=rider(sign*Math.PI/6)
    const wall=(x,y)=>x<=sign*y+.01?0:-1
    move(p,pedal,.05,wall)
    assert.ok(p.moving&&p.speed>0&&p.speed<12)
    assert.ok(p.x>0&&sign*p.y>0&&wall(p.x,p.y)===0)
    const az=p.az
    move(p,{...pedal,x:-sign},.25,wall)
    assert.ok(sign*(p.az-az)>0&&p.speed>0)
  }
})

test('正撞、封闭角和两侧不通的对角缝均停车，包括高坎',()=>{
  for(const obstacle of [-1,.402]){
    for(const [az,ground] of [
      [0,x=>x<.085?0:obstacle],
      [Math.PI/4,(x,y)=>x<0&&y<0?0:obstacle],
      [Math.PI/4,(x,y)=>(x<0)===(y<0)?0:obstacle],
      [0,(x,y)=>(x<0)===(y<0)?0:obstacle],
      [Math.PI/4,(x,y)=>x+y<0?0:obstacle],
    ]){
      const p=rider(az)
      move(p,pedal,1/120,ground)
      assert.deepEqual([p.x,p.y,p.speed,p.moving,p.run],[-.01,-.01,0,false,false])
    }
  }
})

test('擦过高坎或地图边界时不越界，刹车后不再滑移',()=>{
  for(const obstacle of [-1,.402]){
    const p=rider(Math.PI/3)
    const ground=x=>x<=0?0:obstacle
    move(p,pedal,.25,ground)
    assert.ok(p.y>1&&p.speed>0&&p.speed<12)
    assert.ok(p.x<=0&&p.z===0)
    for(let i=0;i<4;i++)move(p,{...pedal,brake:true},.25,ground)
    assert.equal(p.speed,0)
    assert.ok(p.x<=0&&p.z===0&&!p.moving)
  }
})

test('沿图书馆真实锯齿边缘骑行，逐步检查限速、前进方向和可通行性',()=>{
  const grid=gunzipSync(readFileSync(new URL('../public/assets/nav.bin',import.meta.url)))
  const ground=(x,y)=>{
    const z=grid[Math.floor((y+1024)*4)*8192+Math.floor((x+1024)*4)]
    return z===255?-1:z*.1
  }
  const p={...rider(),x:252,y:129.5,z:ground(252,129.5)}
  for(let i=0;i<90;i++){
    const {x,y,z,az}=p
    move(p,pedal,1/120,ground)
    assert.ok(p.moving&&p.speed>0&&p.speed<=12)
    assert.ok(Math.hypot(p.x-x,p.y-y)<=.1+1e-9)
    assert.ok((p.x-x)*Math.cos(az)+(p.y-y)*Math.sin(az)>=-1e-9)
    assert.ok(p.z===ground(p.x,p.y)&&p.z>=0&&Math.abs(p.z-z)<=.401)
  }
  assert.ok(p.x>257&&p.y>130.5)
})
