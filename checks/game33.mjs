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
   localStorage.setItem('fzu-look-23',JSON.stringify({quality:1,auto:false,sound:false}))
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
 const bad='**/bakes33/canteen/light.webp'
 await pc.route(bad,r=>r.fulfill({status:200,body:'corrupt'}))
 await click(pc,'#settings');await click(pc,pick(3));await click(pc,'#close')
 assert.equal((await pref(pc)).pack28,3)
 assert.deepEqual(pr,[])
 await click(pc,'#enter');await game(pc)
 assert.equal((await current(pc)).plus,true)
 await click(pc,'#mini')
 await click(pc,'.guide33 summary')
 assert.equal(await pc.locator('.guide33 p').count(),9)
 await click(pc,'[data-action=travel][data-value=food]')
 await pc.locator('#quick').filter({hasText:'进入紫荆园食堂'}).waitFor()
 const waitFor=async predicate=>{
   try{await pc.waitForFunction(predicate,null,{timeout:22000})}
   catch(e){console.log('state',await current(pc));throw e}
 }
 await waitFor(()=>s28.last?.focus?.failed?.includes('canteen'))
 await room(pc)
 assert.match(await pc.innerText('#packState28'),/部分回退/)
 await pc.unroute(bad)
 await click(pc,pick(3))
 await waitFor(()=>s28.last?.focus?.ready?.includes('canteen'))
 assert.match(await pc.innerText('#packState28'),/精细近景/)
 await click(pc,'#close')
 await pc.keyboard.press('e')
 await waitFor(()=>s28.last?.indoor==='lit')
 assert.equal((await current(pc)).focus.ready.length,0)
 await pc.keyboard.press('q')
 await waitFor(()=>s28.last?.focus?.ready?.includes('canteen'))
 await room(pc)
 await click(pc,pick(2))
 await waitFor(()=>!s28.last.plus&&s28.last.phase==='ready'&&s28.last.tier===2)
 const phone=(await view(true))[0]
 await click(phone,'#settings')
 const row=phone.locator('.pack28 nav')
 assert.equal(await row.locator('button').count(),4)
 assert.ok(await row.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
 await click(phone,pick(3))
 assert.equal((await pref(phone)).pack28,3)
 // Simulate a manifest response that will arrive too late for joining.
 let unblock
 const pending=new Promise(resolve=>{unblock=resolve})
 await phone.route('**/manifest33.mjs',async r=>{await pending;await r.continue().catch(()=>{})})
 await click(phone,'#close')
 try{
   await click(phone,'#enter');await game(phone)
   assert.equal((await current(phone)).tier,2)
   assert.equal((await current(phone)).plus,false)
 }finally{unblock()}
 await room(phone)
 assert.match(await phone.innerText('#packState28'),/回退/)
 await click(phone,pick(3))
 await phone.waitForFunction(()=>!!s28.last.plus)
 assert.deepEqual(errors,[])
 console.log('PASS desktop and touch Ultra+, nine map entries, failed checksum isolation, retry, indoor release and return to Ultra')
}finally{await browser?.close();await app.close()}
