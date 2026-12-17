// Exercise the real CLI twice with an isolated save directory.
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {mkdtempSync,existsSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import assert from 'node:assert/strict'
const work=mkdtempSync(join(tmpdir(),'fzu-cli-'))
const root=fileURLToPath(new URL('../',import.meta.url))
async function run(profile=''){
 const child=spawn(process.execPath,['server.mjs'],{cwd:root,windowsHide:true,
    env:{...process.env,FZU_SAVE_DIR:work},stdio:['ignore','pipe','inherit']})
 let s,timer
 try{
   const base=await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('CLI timeout')),9000)
     let out=''
     child.stdout.on('data',data=>{
       out+=data.toString()
       const address=out.match(/http:\/\/127\.0\.0\.1:\d+\//)
       if(address){clearTimeout(timer);resolve(address[0])}
     })
   })
   const {urls,hideSeconds,seekSeconds}=await(await fetch(base+'api/info')).json()
   assert.equal(hideSeconds,60);assert.equal(seekSeconds,300)
   const link=urls[0]||base
   console.log('Detected private LAN addresses:',urls.length)
   assert.equal((await fetch(link+'?room=123456')).status,200)
   assert.equal((await fetch(base+'local-data/campus.json')).status,404)
   assert.equal((await fetch(base+'lib/game.mjs')).status,404)
   s=new WebSocket(link.replace('http:','ws:')+'play',{origin:link.slice(0,-1)})
   let token,done=false,requested=false
   await new Promise((resolve,reject)=>{
     timer=setTimeout(()=>reject(Error('Roundtrip timed out')),5000)
     const send=o=>s.send(JSON.stringify(o))
     s.on('error',reject)
     s.once('open',()=>send({type:'create',name:'验证',profile,restore:true}))
     s.on('message',raw=>{
       const data=JSON.parse(raw)
       try{
         if(data.type==='error')throw Error(data.message)
         if(data.type==='joined'){
           assert(data.profile);token=data.profile
           if(profile)assert.equal(profile,token)
         }else if(data.type==='state'&&!done){
           if(!profile&&data.life.coins===30){
             if(requested)return
             requested=true
             send({type:'travel',place:'gate'});send({type:'use',place:'gate'})
           }else{
             assert.equal(data.life.coins,33)
             assert.deepEqual(data.life.stamps,['gate'])
             done=true;send({type:'leave'})
           }
         }
       }catch(e){reject(e)}
     })
     s.once('close',()=>done?resolve():reject(Error('unexpected close')))
   })
   return token
 }finally{
   clearTimeout(timer);s?.terminate()
   if(child.exitCode===null){const end=once(child,'exit');child.kill();await end}
 }
}
try{
 const first=await run()
 await run(first)
 console.log('PASS: production CLI, invitation address, campus card survives restart, data not served')
}finally{
 const file=join(work,'campus.json')
 if(existsSync(file))unlinkSync(file)
 rmdirSync(work)
}
