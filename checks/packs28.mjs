// Local browser test. No LAN broadcasts, saved games, accounts or media devices.
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {createLan} from '../server.mjs'
const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}catch{pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const app=createLan(),errors=[]
const pick=t=>'[data-action=pack28][data-value="'+t+'"]'
const current=p=>p.evaluate(async()=>(await import('./play.mjs')).currentPack28())
const ready=(p,t)=>p.waitForFunction(t=>window.s28.last?.phase==='ready'&&s28.last.wanted===t,t)
const click=(p,id)=>p.locator(id).click()
const game=p=>p.locator('#game').waitFor({state:'visible'})
const pref=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('fzu-look-23')))
let browser,base
async function room(p){
 await click(p,'#menu')
 await click(p,'[data-action=settings]')
}
async function view(mobile=false,code=''){
 const p=await browser.newPage({isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,viewport:mobile?{width:390,height:844}:{width:1240,height:754}})
 p.setDefaultTimeout(45000)
 const requests=[]
 p.on('request',r=>{if(/\/packs28\/.+\.(glb|webp)$/.test(r.url()))requests.push(new URL(r.url()).pathname)})
 p.on('pageerror',e=>errors.push(String(e)))
 await p.addInitScript(()=>{
   localStorage.setItem('fzu-look-23',JSON.stringify({quality:0,auto:false,sound:false}))
   const stats=window.s28={count:0,deleted:0}
   window.addEventListener('fzu-resources',e=>stats.last=e.detail)
   window.WebSocket=class extends WebSocket{
     constructor(...args){super(...args);this.addEventListener('message',e=>{
       const m=JSON.parse(e.data)
       if(m.type==='joined')stats.code=m.code
       if(m.type==='state')stats.count=m.players.length
     })}
   }
   const proto=WebGL2RenderingContext.prototype,del=proto.deleteTexture
   proto.deleteTexture=function(t){if(t&&this.isTexture(t))stats.deleted++;return del.call(this,t)}
 })
 await p.goto(base+(code?'?room='+code:''))
 await p.fill('#name',mobile?'青禾':'小榕')
 assert.deepEqual(requests,[])
 return [p,requests]
}
try{
 const port=await app.listen(0,'127.0.0.1')
 base='http://127.0.0.1:'+port+'/'
 browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--disable-renderer-backgrounding','--disable-background-timer-throttling','--enable-unsafe-swiftshader']})
 const [pc,pr]=await view()
 await click(pc,'#settings')
 await click(pc,pick(2))
 await click(pc,'#close')
 assert.equal((await pref(pc)).pack28,2)
 assert.deepEqual(pr,[])
 await click(pc,'#enter')
 await game(pc)
 assert.equal((await current(pc)).tier,2)
 assert.equal(pr.length,3)
 assert.ok(pr.every(f=>f.includes('/ultra/')))
 const code=await pc.evaluate(()=>s28.code)
 const [phone,mr]=await view(true,code)
 await phone.tap('#enter')
 await game(phone)
 await pc.waitForFunction(()=>s28.count===2)
 assert.equal((await current(phone)).tier,0)
 assert.equal(await phone.evaluate(()=>s28.code),code)
 assert.equal(mr.length,2)
 assert.ok(mr.every(f=>f.includes('/standard/')))
 console.log('PASS isolated lobby, Ultra desktop and standard phone in same room; no extra downloads')
 await room(pc)
 if(process.argv.includes('--shots'))await pc.screenshot({path:fileURLToPath(new URL('./pack28.jpg',import.meta.url)),quality:91})
 const deleted=await pc.evaluate(()=>s28.deleted)
 await click(pc,pick(0))
 await ready(pc,0)
 assert.ok((await pc.evaluate(()=>s28.deleted))>=deleted+2)
 const bad='**/packs28/ultra/students.glb'
 await pc.route(bad,r=>r.fulfill({body:'bad data'}))
 await click(pc,pick(2));await ready(pc,2)
 const down=await current(pc)
 assert.equal(down.tier,1)
 assert.ok(down.reason)
 assert.match(await pc.innerText('#packState28'),/回退.*HD/)
 await pc.unroute(bad)
 await click(pc,pick(2));await ready(pc,2)
 assert.equal((await current(pc)).tier,2)
 await click(pc,'[data-action=toggle][data-value=lips28]')
 assert.equal((await pref(pc)).lips28,false)
 console.log('PASS invalid Ultra -> HD, retry Ultra, mouth preference and old textures released')
 const last=await pc.evaluate(async()=>{
   const m=await import('./play.mjs')
   await Promise.all([m.selectPack28(0),m.selectPack28(1),m.selectPack28(2)])
   return m.currentPack28()
 })
 assert.equal(last.tier,2)
 assert.equal(last.phase,'ready')
 assert.equal((await current(phone)).tier,0)
 assert.equal(mr.length,2)
 await click(pc,'#close');await click(pc,'#menu');await click(pc,'[data-action=quit]')
 assert.equal(await current(pc),null)
 await pc.locator('#welcome').waitFor()
 let unblock
 const pending=new Promise(done=>{unblock=done})
 await pc.route(bad,async r=>{await pending;await r.abort().catch(()=>{})})
 const wait=pc.waitForRequest(bad)
 await click(pc,'#enter');await wait
 await click(pc,'#cancel')
 unblock()
 await pc.unroute(bad)
 assert.equal(await current(pc),null)
 await pc.route('**/packs28/*/students.glb',r=>r.fulfill({status:404,body:''}))
 await click(pc,'#enter')
 await game(pc)
 const none=await current(pc)
 assert.equal(none.tier,0)
 assert.match(none.reason,/内置/)
 // Force compilation failure on the touch device. The base shader must remain
 // playable without trying to compile the same rejected shader on each frame.
 await phone.evaluate(async()=>{
   const proto=WebGL2RenderingContext.prototype,source=proto.shaderSource
   s28.shaderAttempts=0
   proto.shaderSource=function(shader,code){
     if(code.includes('#define CAMPUS_PACK28')){
       s28.shaderAttempts++
       code+='\\n#error Simulated driver limit'
     }
     return source.call(this,shader,code)
   }
   await (await import('./play.mjs')).selectPack28(1)
 })
 await phone.waitForFunction(()=>s28.last?.terrainOff===true)
 await phone.evaluate(async()=>{for(let i=0;i<5;i++)await new Promise(requestAnimationFrame)})
 assert.equal(await phone.evaluate(()=>s28.shaderAttempts),1)
 assert.equal((await current(phone)).tier,1)
 await game(phone)
 console.log('PASS rejected terrain shader compiled once, HD character retained and game running')
 assert.deepEqual(errors,[])
 console.log('PASS rapid changes, leave, cancelled entry, missing all glb -> embedded model')
}finally{
 await browser?.close()
 await app.close()
}
