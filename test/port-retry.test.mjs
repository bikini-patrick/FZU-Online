import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:net'
import {once} from 'node:events'
import {createLan} from '../server.mjs'

test('端口被占后重试只启动一组房间定时器，关服后无残留',async t=>{
  const host='127.0.0.1',occupied=createServer()
  occupied.listen(0,host)
  await once(occupied,'listening')
  const app=createLan(),active=new Map()
  const start=globalThis.setInterval,stop=globalThis.clearInterval
  t.mock.method(globalThis,'setInterval',(fn,ms,...args)=>{
    const timer=start(fn,ms,...args)
    active.set(timer,ms)
    return timer
  })
  t.mock.method(globalThis,'clearInterval',timer=>{
    active.delete(timer)
    stop(timer)
  })
  try{
    await assert.rejects(app.listen(65536,host),{code:'ERR_SOCKET_BAD_PORT'})
    await assert.rejects(app.listen(occupied.address().port,host),{code:'EADDRINUSE'})
    assert.equal(active.size,0)
    const port=await app.listen(0,host)
    assert.ok(port>0&&port!==occupied.address().port)
    const running=[...active.values()].sort((a,b)=>a-b)
    await app.close()
    assert.deepEqual(running,[50,10000,12000])
    assert.equal(active.size,0)
  }finally{
    occupied.close()
    for(const timer of active.keys())stop(timer)
  }
})
