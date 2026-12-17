import {test} from 'node:test'
import assert from 'node:assert/strict'
import {streamFocus33} from '../public/focus33.mjs'

function setup(load=async id=>({id})){
 const released=[],reports=[]
 const r=streamFocus33({library:{x:0,y:0},dial:{x:30,y:0},food:{x:300,y:0},dorm:{x:1100,y:0}},
  load,light=>{light.detach?.();released.push(light.id)},s=>reports.push(s))
 async function go(x,attach=light=>!!(light.detach=()=>{})){
   await r.prepare([x,0,2])
   return r.update([x,0,2],attach)
 }
 return {go,r,released,reports}
}

test('Ultra+ 只保留最近两区，离开距离保留缓冲，室内清理后可重新加载',async()=>{
 const {go,r,released,reports}=setup()
 assert.equal(await go(-170),0)
 assert.equal(await go(-152),1)
 assert.equal(await go(-181),1)
 assert.equal(await go(-192),0)
 assert.equal(await go(10),2)
 assert.deepEqual(reports.at(-1).ready,['library','dial'])
 assert.equal(await go(153),2)
 assert.deepEqual(r.ids.sort(),['dial','food'])
 r.clear();assert.deepEqual(r.ids,[])
 assert.equal(await go(153),2)
 r.dispose();r.dispose()
 assert.equal(await go(153),0)
 assert.deepEqual(released.sort(),['dial','dial','food','food','library','library'])
})

test('Ultra+ 迟到的分区不占用新区域，不影响玩家离开房间', async()=>{
 let finish,signal
 const {r,go,released}=setup((id,_,s)=>id==='dorm'?new Promise(ok=>{finish=ok;signal=s}):{id})
 const old=r.prepare([1100,0,1])
 await Promise.resolve()
 assert.equal(await go(300),1)
 assert.equal(signal.aborted,true)
 finish({id:'dorm'})
 await old
 assert.deepEqual(r.ids,['food'])
 assert.deepEqual(released,['dorm'])
 r.dispose();assert.deepEqual(released,['dorm','food'])
})

test('Ultra+ 校验或显存失败只降级单区，回到该地时重试',async()=>{
 let retry=false,failedSignal
 const {r,go,released,reports}=setup(async (id,_,signal)=>{
  if(id==='library'&&!retry){failedSignal=signal;throw Error('bad crc')}
  return {id}
 })
 assert.equal(await go(5),1)
 assert.deepEqual(reports.at(-1).failed,['library'])
 assert.equal(failedSignal.aborted,true)
 assert.equal(await go(900),0)
 assert.equal(await go(1100,()=>false),0)
 assert.deepEqual(reports.at(-1).failed,['dorm'])
 retry=true
 assert.equal(await go(0),2)
 r.dispose()
 assert.deepEqual(released.sort(),['dial','dial','dorm','library'])
})
