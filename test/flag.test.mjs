import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {campusHeight} from '../public/entrances.mjs'
import {move} from '../public/rules.mjs'

const nav=gunzipSync(readFileSync(new URL('../public/assets/nav.bin',import.meta.url)))
function raw(x,y){
  const n=nav[Math.floor((y+1024)*4)*8192+Math.floor((x+1024)*4)]
  return n===255?-1:n*.1
}
const height=campusHeight(raw)
const a=-32*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
function point(u,v){
  const x=-17+(61.3+u)*c-v*s,y=225+(61.3+u)*s+v*c
  return {x,y,z:height(x,y)}
}

test('升旗台仅恢复铺地和三层踏面，边沿取上级，外围沿用原地形',()=>{
  const blocked=point(2,2)
  assert.equal(raw(blocked.x,blocked.y),-1)
  assert.equal(blocked.z,.93)
  for(const d of [-1,1])for(const t of [-3.7,0,3.7]){
    for(const [edge,z] of [[5.5,.147],[5,.42],[4.66,.67],[4.355,.93]]){
      assert.equal(point(d*edge,t).z,z)
      assert.equal(point(t,d*edge).z,z)
    }
    for(const p of [point(d*6.1,t),point(t,d*6.1)])assert.equal(p.z,raw(p.x,p.y))
  }
})

test('升旗台从四面步行或跑步直穿，逐级上台再下台，无需跳跃',()=>{
  for(const run of [false,true])for(const d of [-1,1])for(const across of [false,true]){
    for(const offset of [-3.9,-2,2,3.9]){
      const at=t=>across?point(offset,t):point(t,offset)
      const p=at(8*d),end=at(-8*d)
      const input={x:(end.x-p.x)/16,y:(end.y-p.y)/16,run}
      const levels=[]
      for(let i=0;i<Math.ceil(16/((run?6.5:3.4)*.025));i++){
        move(p,input,.025,height)
        assert.ok(p.moving)
        if(p.z>=.42&&levels.at(-1)!==p.z)levels.push(p.z)
      }
      assert.deepEqual(levels,[.42,.67,.93,.67,.42])
      assert.ok(Math.hypot(p.x-end.x,p.y-end.y)<.17)
    }
  }
})

test('升旗台中央旗杆仍有碰撞，可沿杆绕开',()=>{
  const origin=point(0,0)
  assert.equal(origin.z,-1)
  assert.equal(point(.4,0).z,-1)
  assert.equal(point(.45,0).z,.93)
  for(let i=0;i<36;i++){
    const x=Math.cos(i*Math.PI/18),y=Math.sin(i*Math.PI/18)
    const p={x:origin.x-x*1.25,y:origin.y-y*1.25,z:.93}
    for(let j=0;j<44;j++){
      move(p,{x,y,run:true},.01,height)
      assert.ok(Math.hypot(p.x-origin.x,p.y-origin.y)>=.42)
      assert.equal(p.z,.93)
    }
    move(p,{x:-y,y:x},.2,height)
    assert.ok(p.moving)
  }
})
