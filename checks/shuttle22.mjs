import {createLan} from '../server.mjs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import path from 'node:path'
import {homedir,tmpdir} from 'node:os'
import {mkdtempSync,existsSync,unlinkSync,rmdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const require=createRequire(import.meta.url)
let runner
try { runner=require('playwright') }
catch {runner=require(path.join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const {chromium}=runner
const dir=fileURLToPath(new URL('.',import.meta.url))
const saveDir=mkdtempSync(path.join(tmpdir(),'fzu-browser-'))
const app=createLan({hideSeconds:10,seekSeconds:55,saveDir})
const lan=process.env.FZU_TEST_LAN==='1'
const port=await app.listen(0,lan?'0.0.0.0':'127.0.0.1'),url='http://127.0.0.1:'+port+'/'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const desk=await b.newPage({viewport:{width:1100,height:650}})
const mobile=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
const errors=[]
const wait=ms=>new Promise(r=>setTimeout(r,ms))
for(const p of [desk,mobile]){
 p.setDefaultTimeout(25000)
 p.on('pageerror',e=>{if(errors.length<5)console.log('ERROR',e.stack);errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'&&errors.length<5){errors.push(m.text());console.log('CONSOLE',m.text())}})
 p.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.url(),r.status())})
}
async function shot(p,id){
 await wait(500)
 await p.screenshot({path:path.join(dir,id+'.jpg'),quality:88,timeout:30000})
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
 console.log('screen',id)
}
const click=(p,id)=>p.locator(id).first().click({timeout:15000})
const act=(p,a,v)=>click(p,'[data-action="'+a+'"]'+(v?'[data-value="'+v+'"]':''))
async function expect(p,sel,txt){
 await p.locator(sel).filter({hasText:txt}).first().waitFor({state:'visible'})
}
async function opened(p){
 await p.locator('#game').waitFor({state:'visible'})
 await p.waitForFunction(()=>document.querySelector('#scene').width>310)
 await wait(450)
 assert.equal(await p.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getError()),0)
}
desk.on('console',m=>{if(m.type()==='warning'&&/INVALID|error/.test(m.text()))console.log('WARN',m.text())})
const fromDesk=[],fromTouch=[]
for(const [page,log] of [[desk,fromDesk],[mobile,fromTouch]]){
 page.on('websocket',sock=>sock.on('framereceived',({payload})=>{
   const s=JSON.parse(payload)
   if(s.type==='state')log.push(s)
 }))
}
const until=async(fn,ms=22000)=>{
 const limit=Date.now()+ms
 while(!fn()){if(Date.now()>limit)throw Error('Timeout: '+fn);await wait(50)}
}
const selected=(sel)=>desk.locator(sel).getAttribute('aria-pressed')
const glOK=async p=>assert.equal(await p.evaluate(()=>document.querySelector('#scene').getContext('webgl2').getError()),0)
const shotState=()=>fromDesk.at(-1)
const keyboard=desk.keyboard
const me=()=>shotState()?.players.find(p=>p.name==='榕树')
try{
 await desk.goto(url);await desk.fill('#name','榕树');await click(desk,'#enter');await opened(desk)
 await click(desk,'#invite');const link=await desk.locator('.url').first().inputValue();await click(desk,'#close')
 if(lan)assert(!link.includes('127.0.0.1'))
 await mobile.goto(link);await mobile.fill('#name','小海');await mobile.tap('#enter');await opened(mobile)
 await until(()=>shotState()?.players.length===2)
 await keyboard.press('h');await click(desk,'.deskTabs22 [data-value="store"]');await act(desk,'buy','mint')
 await until(()=>fromTouch.at(-1)?.players.some(p=>p.mint))
 await click(desk,'#close')
 await keyboard.press('z')
 await until(()=>me()?.shuttle);await until(()=>fromTouch.at(-1)?.players.some(p=>p.shuttle))
 await wait(1300);await shot(desk,'shuttle22');await click(desk,'#mini')
 await desk.locator('.route').waitFor();await click(desk,'#close')
 await until(()=>!me().shuttle,26000)
 assert(Math.hypot(me().x-387.65,me().y-177.789)<.02)
 await expect(desk,'#objective','嘉锡大道')
 await mobile.tap('#quick [data-action=shuttle]');await until(()=>shotState().players.some(p=>p.shuttle))
 await shot(mobile,'shuttle-touch22')
 await mobile.tap('#quick [data-action=offBus]');await until(()=>shotState().players.every(p=>!p.shuttle))
 await click(desk,'#menu');await act(desk,'mode','hunt');await expect(desk,'#tally','校园寻宝')
 for(let n=0;n<12;n++){
   await act(desk,'start');await until(()=>shotState()?.phase==='hunting')
   const target=shotState().hunt.nearby[0]
   if(!target){
     await click(desk,'#menu');await act(desk,'reset');await until(()=>shotState().phase==='lobby');await wait(300);continue
   }
   await wait(540)
   const az=me().az
   const held=new Set()
   const start=Date.now()
   while(Math.hypot(me().x-target.x,me().y-target.y)>2.12){
     if(Date.now()-start>12500)break
     const turn=Math.atan2(target.y-me().y,target.x-me().x)-az
     const desired=[['w',Math.cos(turn)>.37],['a',Math.sin(turn)>.37],['s',Math.cos(turn)<-.37],['d',Math.sin(turn)<-.37]]
     for(const [key,on] of desired){
       if(!on&&held.has(key)){await keyboard.up(key);held.delete(key)}
       if(on&&!held.has(key)){await keyboard.down(key);held.add(key)}
     }
     await wait(90)
   }
   for(const key of held)await keyboard.up(key)
   if(Math.hypot(me().x-target.x,me().y-target.y)>2.49){
     await click(desk,'#menu');await act(desk,'reset');await until(()=>shotState().phase==='lobby');await wait(300);continue
   }
   await expect(desk,'#objective','发现校园卡');await shot(desk,'pick22')
   await keyboard.press('e')
   // Both independent clients must receive the pickup before comparing scores.
   await until(()=>fromTouch.at(-1)?.hunt?.left===4&&me()?.found===1)
   assert.equal(me().found,1)
   await shot(mobile,'pulse22')
   break
 }
 assert.equal(me().found,1)
 await glOK(desk);await glOK(mobile);assert.deepEqual(errors,[])
 console.log('PASS LAN shuttle, mint, round-trip controls, WASD pickup, pulse and shared score')
}catch(e){
 console.log(e.stack);console.log((await desk.locator('body').innerText()).slice(-310));console.log((await mobile.locator('body').innerText()).slice(-220));process.exitCode=1
}finally{
 await b.close();await app.close()
 const file=path.join(saveDir,'campus.json')
 if(existsSync(file))unlinkSync(file)
 rmdirSync(saveDir)
}
