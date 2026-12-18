import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {mkdtempSync,mkdirSync,rmdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {once} from 'node:events'
import WebSocket from 'ws'
import {createLan} from '../server.mjs'
import {progress} from '../lib/progress.mjs'

function temp(t){
 const dir=mkdtempSync(join(tmpdir(),'fzu-assert-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 return dir
}
const student=()=>({game:{players:new Map([['user',{life:{coins:31},lifeClock:{readyAt:0}}]])},id:'user'})
test('存档保护能报告写入异常并重试，容量已满时优先恢复已存在的校园卡',t=>{
 const path=temp(t),file=join(path,'campus.json'),backup=file+'.tmp'
 const save=progress(path),owner=student()
 save.attach(owner)
 mkdirSync(backup)
 save.flush()
 assert.equal(save.status().state,'write-failed')
 const next=student()
 save.attach(next)
 assert.equal(next.profile,undefined)
 rmdirSync(backup)
 save.flush()
 assert.equal(save.status().state,'ready')
 const rows=JSON.parse(readFileSync(file,'utf8'))
 for(let i=1;i<1000;i++)rows.push([createHash('sha256').update('test'+i).digest('hex'),{}])
 writeFileSync(file,JSON.stringify(rows))
 const full=progress(path)
 assert.equal(full.status().state,'full')
 full.attach(next)
 assert.equal(next.profile,undefined)
 full.attach(next,owner.profile,()=>false)
 assert.equal(next.profile,owner.profile)
 writeFileSync(file,'[')
 assert.equal(progress(path).status().state,'unreadable')
 assert.equal(readFileSync(file,'utf8'),'[')
})

test('局域网拒绝异站来源，伪造转发头不能绕过连接上限',async t=>{
 const app=createLan({ipLimit:2,saveDir:temp(t)})
 t.after(()=>app.close())
 await assert.rejects(app.listen(0,'192.0.2.2'),/FZU_HOST/)
 const host='127.0.0.1:'+await app.listen(0,'127.0.0.1')
 const open=(ip,origin='http://'+host)=>new WebSocket('ws://'+host+'/play',{
   origin,headers:{'X-Real-IP':ip},handshakeTimeout:3000
 })
 const denied=socket=>assert.rejects(once(socket,'open'),/hang up|reset|closed|ECONNRESET/i)
 await denied(open('192.0.2.1','https://example.org'))
 await once(open('192.0.2.2'),'open')
 await once(open('192.0.2.3'),'open')
 await denied(open('192.0.2.4'))
 const info=await (await fetch('http://'+host+'/api/info')).json()
 assert.deepEqual(info.urls,[])
 assert.equal(info.limit,50)
})

test('保存失败时告知在线及重连玩家，磁盘恢复后重新保存并通知',async t=>{
 const dir=temp(t),block=join(dir,'campus.json.tmp')
 const app=createLan({saveDir:dir})
 t.after(()=>app.close())
 const host='127.0.0.1:'+await app.listen(0,'127.0.0.1')
 const connect=async profile=>{
   const ws=new WebSocket('ws://'+host+'/play',{origin:'http://'+host})
   await once(ws,'open')
   const msg=once(ws,'message',{signal:AbortSignal.timeout(2500)})
   ws.send(JSON.stringify({type:'create',name:'测试',mode:'passport',map:'gate',profile}))
   const data=JSON.parse((await msg)[0])
   assert.equal(data.type,'joined')
   return {ws,data}
 }
 const leave=async ws=>{
   const closed=once(ws,'close',{signal:AbortSignal.timeout(2500)})
   ws.send(JSON.stringify({type:'leave'}))
   await closed
 }
 const storage=ws=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('未收到写入状态')),5000)
   function onMessage(raw){
     const m=JSON.parse(raw)
     if(m.type!=='storage')return
     clearTimeout(timer);ws.off('message',onMessage);resolve(m.storage)
   }
   ws.on('message',onMessage)
 })
 const owner=await connect(''),guest=await connect('')
 assert.equal(owner.data.storage,'ready')
 mkdirSync(block)
 const fail=storage(owner.ws)
 await leave(guest.ws)
 assert.equal(await fail,'write-failed')
 const back=await connect(guest.data.profile)
 assert.equal(back.data.profile,guest.data.profile)
 assert.equal(back.data.storage,'write-failed')
 rmdirSync(block)
 const recovered=storage(owner.ws)
 await leave(back.ws)
 assert.equal(await recovered,'ready')
 await leave(owner.ws)
 assert.equal(JSON.parse(readFileSync(join(dir,'campus.json'))).length,2)
})
