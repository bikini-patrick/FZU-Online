// Local two-process acceptance. Does not contact production. Run with node checks/load40.mjs [seconds].
import WebSocket from 'ws'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {setTimeout as sleep} from 'node:timers/promises'
import {createDecoder} from '../public/network40.mjs'

const duration=Math.min(600,Math.max(10,Number(process.argv[2])||30))
const tmp=mkdtempSync(join(tmpdir(),'fzu40-load-'))
const service=spawn(process.execPath,['server.mjs'],{windowsHide:true,env:{...process.env,FZU_HOST:'127.0.0.1',FZU_PORT:'0',FZU_SAVE_DIR:tmp,FZU_METRICS:'1',FZU_IP_LIMIT:'60'}})
const sockets=[],peers=[],errors=[]
let all='',dropped=0,measuring=false,loop
const wait=async (predicate,ms=9000)=>{
 const start=Date.now()
 while(!predicate()){
   if(errors.length||Date.now()-start>ms)throw Error('等待超时 '+predicate+' '+errors.join())
   await sleep(20)
 }
}
service?.stdout.on('data',b=>{all+=b;for(const l of String(b).split('\n'))if(l.startsWith('{'))console.log(l)})
service?.stderr.on('data',b=>errors.push(String(b)))
try {
 await wait(()=>/http:\/\/127\.0\.0\.1:\d+/.test(all))
 const origin=all.match(/http:\/\/127\.0\.0\.1:\d+/)[0]
 const connect=async(i,full=false)=>{
   const ws=new WebSocket(origin.replace('http','ws')+'/play',{origin,perMessageDeflate:i%5!==0})
   sockets.push(ws)
   const send=msg=>ws.send(JSON.stringify(msg)),decode=createDecoder()
   const peer={send,frames:0,gaps:[],bytes:0}
   ws.on('message',raw=>{
     const m=JSON.parse(raw)
     if(m.type==='joined')peer.id=m.id
     if(m.type==='error'){if(full)peer.error=m.message;else errors.push(m.message)}
     if(m.type!=='state')return
     const view=decode(m)
     peer.state=view
     if(!view.players.every(p=>p.look&&Number.isFinite(p.x)&&Number.isFinite(p.y)))errors.push('外观或坐标丢失')
     if(measuring){
       if(peer.last)peer.gaps.push(Date.now()-peer.last)
       peer.last=Date.now();peer.frames++;peer.bytes+=raw.length
     }
   })
   ws.on('close',()=>{if(measuring&&!full)dropped++})
   ws.on('error',e=>errors.push(e.message))
   await once(ws,'open')
   send({type:'create',mode:'passport',map:'gate',name:'验收'+i,color:i%6,gender:i%2?'male':'female',profile:''})
   return peer
 }
 for(let group=0;group<5;group++)peers.push(...await Promise.all(Array.from({length:10},(_,i)=>connect(group*10+i))))
 await wait(()=>peers.every(p=>p.state?.players.length===50))
 const h=await (await fetch(origin+'/health')).json()
 assert.equal(h.online,50)
 const extra=await connect(51,true)
 await wait(()=>extra.error)
 assert.match(extra.error,/已满/)
 for(const p of peers)assert.equal(new Set(p.state.players.map(q=>q.x+','+q.y)).size,50)
 peers[0].send({type:'passport',id:'gate',action:'photo'})
 await wait(()=>peers.every(p=>p.state.event.text.includes('盖了')))
 peers[1].send({type:'chat',channel:'world',text:'一起逛校园'})
 await wait(()=>peers.every(p=>p.state.messages.some(m=>m.text==='一起逛校园')))
 console.log('满员拒绝、50 个独立出生位、全员见证盖章、世界聊天均正常')
 measuring=true
 const t=Date.now()
 let i=0
 loop=setInterval(()=>{
   i++
   for(const [n,p] of peers.entries()){
     const a=n*2.39996+i*.108
     p.send({type:'input',x:Math.cos(a),y:Math.sin(a),az:a,run:n%2===0})
   }
 },100)
 await sleep(duration*600)
 for(const [n,p] of peers.entries())if(n>=25)p.send({type:'travel',place:'study'})
 await wait(()=>peers.every(p=>p.state.players.length===25))
 peers[0].send({type:'chat',channel:'nearby',text:'只在东门'})
 await wait(()=>peers.slice(0,25).every(p=>p.state.messages.some(m=>m.text==='只在东门')))
 await sleep(duration*400)
 measuring=false
 for(const p of peers.slice(25))assert(!p.state.messages.some(m=>m.text==='只在东门'))
 const elapsed=(Date.now()-t)/1000,gaps=peers.flatMap(p=>p.gaps).sort((a,b)=>a-b)
 const result={online:h.online,seconds:+elapsed.toFixed(1),dropped,minHz:+(Math.min(...peers.map(p=>p.frames))/elapsed).toFixed(2),
   p95GapMs:gaps[Math.floor(gaps.length*.95)],p99GapMs:gaps[Math.floor(gaps.length*.99)],
   rawMbps:+(peers.reduce((s,p)=>s+p.bytes,0)*8/elapsed/1e6).toFixed(2),errors}
 console.log(JSON.stringify(result))
 assert.equal(dropped,0);assert.deepEqual(errors,[]);assert(result.minHz>=4.5);assert(result.p95GapMs<260)
}finally{
 clearInterval(loop);measuring=false
 for(const s of sockets)s.terminate()
 if(service){const exit=once(service,'exit');service.kill();await exit}
 rmSync(tmp,{recursive:true,force:true})
}
