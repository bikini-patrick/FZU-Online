import test from 'node:test'
import assert from 'node:assert/strict'
import {eyelid33,pairedStep33,solePose33} from '../public/body28.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,[a,b].join(' / '))
const root=[1,0,0,0,1,0,0,0,1,12,-8,1]

test('Shoe follows a ramp in local forward direction and keeps its outsole planted',()=>{
  for(const incline of [-.27,0,.27]){
    const yFacing=[0,1,0,-1,0,0,0,0,1,12,-8,1]
    const posed=solePose33(yFacing,.25,.1,(x,y)=>1+incline*(y+8)+.4*(x-12))
    close(posed.pitch,-Math.atan(incline))
    // Heel and toe transformed from ankle to world space.
    for(const u of [-.084,.172]){
      const z=posed.z+.103-.103*Math.cos(posed.pitch)-u*Math.sin(posed.pitch)
      const y=.25+u*Math.cos(posed.pitch)-.103*Math.sin(posed.pitch)
      close(z,incline*y-.04)
    }
  }
})
test('Shoes stay flat across a stair edge and ignore inaccessible floors or missing ground',()=>{
  for(const x of [-.02,.11]){
    const foot=solePose33(root,0,0,u=>u>12+x?1.15:1)
    close(foot.z,.15)
    close(foot.pitch,0)
  }
  for(const value of [NaN,Infinity,1.7,-1,0]){
    assert.deepEqual(solePose33(root,0,0,()=>value),{z:0,pitch:0})
  }
  assert.deepEqual(solePose33(root,0,0),{z:0,pitch:0})
  assert.equal(solePose33(root,0,0,()=>1.33).z,.247)
  assert.equal(solePose33(root,0,0,()=>.67).z,-.231)
})
test('Blink has progressive closing, a brief hold, slower reopening and staggered cycles',()=>{
  for(const seed of [2.4,4.8,7.2]){
    for(const start of [0,3.08,8.14,11.82]){
      const t=start+11.82-seed*1.73
      close(eyelid33(t-.01,seed),0)
      close(eyelid33(t+.037,seed),.5)
      close(eyelid33(t+.088,seed),1)
      close(eyelid33(t+.1645,seed),.5)
      close(eyelid33(t+.24,seed),0)
      assert.ok(eyelid33(t+.09,seed+2.4)<.1)
    }
  }
})
test('Holding hands tracks one shared motion clock independent of culling and render order',()=>{
  const lead={id:'a',partner:'b',leading:true,moving:true}
  const follow={id:'b',partner:'a',leading:false}
  const pairs=new Map()
  const first=pairedStep33(pairs,follow,lead,2)
  assert.equal(first.speed,1)
  assert.equal(first.sprint,0)
  close(pairedStep33(pairs,lead,follow,2.1).phase,1)
  close(pairedStep33(pairs,follow,lead,2.1).phase,1)
  lead.run=true
  const next=pairedStep33(pairs,follow,lead,2.2)
  assert.ok(next.sprint>0&&next.sprint<1)
  assert.ok(next.phase>2&&next.phase<2.5)
  lead.moving=false
  assert.ok(pairedStep33(pairs,lead,follow,2.3).speed<1)
  assert.equal(pairedStep33(pairs,lead,follow,3).phase,0)
  pairedStep33(pairs,lead,follow,3.1)
  lead.partner='c'
  assert.equal(pairedStep33(pairs,lead,{...follow,id:'c'},3.2).phase,0)
  assert.equal(pairs.size,1)
})
