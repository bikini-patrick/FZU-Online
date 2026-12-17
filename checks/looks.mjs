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
try{
 await desk.goto(url)
 await desk.fill('#name','小榕')
 for(const xy of [[30,300],[1090,300],[540,5],[540,640]]){
   await click(desk,'#settings')
   await desk.mouse.click(...xy)
   await desk.locator('#modal').waitFor({state:'hidden',timeout:3000})
 }
 await click(desk,'#settings')
 await shot(desk,'options')
 await act(desk,'quality','2')
 assert.equal(await selected('[data-action="quality"][data-value="2"]'),'true')
 await click(desk,'#close')
 await click(desk,'#enter')
 await opened(desk)
 for(const i of [0,1,2,3]){
   await click(desk,'#menu');await act(desk,'settings');await act(desk,'quality',String(i))
   await click(desk,'#close');await wait(480);await glOK(desk)
   console.log('Quality',i,'buffer',await desk.locator('#scene').getAttribute('width'))
 }
 await click(desk,'#menu');await act(desk,'studio')
 await desk.locator('#studio').waitFor()
 await keyboard.down('Space');await keyboard.down('w');await wait(1250)
 await keyboard.up('Space');await keyboard.up('w')
 const download=desk.waitForEvent('download')
 await click(desk,'#shutter')
 await (await download).saveAs(path.join(dir,'photo-high.jpg'))
 await glOK(desk)
 await click(desk,'#leaveStudio')
 await desk.locator('#studio').waitFor({state:'hidden'})
 console.log('PASS backdrop, four quality levels and free camera')
 await click(desk,'#invite')
 const invite=await desk.locator('.url').first().inputValue()
 if(lan)assert(!invite.includes('127.0.0.1'))
 await click(desk,'#close')
 await mobile.goto(invite);await mobile.fill('#name','小旗');await mobile.tap('#enter')
 await opened(mobile)
 await expect(desk,'#roomLabel','2/8')
 await mobile.tap('#emotes');await act(mobile,'emote','👋')
 await until(()=>shotState().players.some(p=>p.emoji==='👋'))
 await expect(desk,'#labels','👋')
 await click(desk,'#menu');await act(desk,'mode','race')
 await until(()=>shotState().mode==='race')
 for(const track of ['loop','east','avenue']){
   await click(desk,'#menu');await act(desk,'track',track)
   await until(()=>fromTouch.at(-1)?.track===track)
   await click(mobile,'#mini');await mobile.locator('.route').waitFor()
   if(track==='loop')await shot(mobile,'loop-course')
   await click(mobile,'#close')
 }
 console.log('PASS LAN emote and race course sync')
 await act(desk,'start')
 await until(()=>shotState().phase==='countdown')
 await until(()=>shotState().phase==='racing')
 await keyboard.down('Shift')
 await keyboard.down('w')
 const cdp=await mobile.context().newCDPSession(mobile)
 const fire=(type,dy=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:171,y:318+dy,id:1}]})
 await fire('touchStart');await fire('touchMove',-44)
 await until(()=>shotState().players.every(p=>p.speed>3),6000)
 await shot(mobile,'race-touch')
 await shot(desk,'race-duo')
 await until(()=>shotState().phase==='end',61000)
 await keyboard.up('w');await keyboard.up('Shift');await fire('touchEnd')
 const s=shotState()
 console.log('Race standings',s.results)
 assert.equal(s.results.length,2)
 assert(s.results.every(p=>p.finish>0&&p.cp===8))
 assert(s.results[0].finish<s.results[1].finish)
 await expect(mobile,'#modal','冲线成功')
 await expect(desk,'#modal','个人最佳')
 await shot(desk,'race-end')
 await act(desk,'reset')
 await expect(mobile,'#objective','等待房主')
 await Promise.all([glOK(desk),glOK(mobile)])
 await click(desk,'#menu');await act(desk,'mode','free')
 await expect(mobile,'#life','体力')
 await click(desk,'#menu');await act(desk,'quit')
 await expect(mobile,'#roomLabel','1/8')
 await click(mobile,'#menu');await act(mobile,'quit')
 assert.deepEqual(errors,[])
 console.log('PASS LAN two finishers and ranks, return to room, switch to life, exit')
}catch(err){
 console.error('FAIL',err)
 console.error('Mode',shotState()?.mode,shotState()?.phase,shotState()?.results)
 console.error('desktop',(await desk.locator('body').innerText()).slice(-340))
 console.error('mobile',(await mobile.locator('body').innerText()).slice(-340))
 process.exitCode=1
}finally{await b.close();await app.close()
 const file=path.join(saveDir,'campus.json')
 if(existsSync(file))unlinkSync(file)
 rmdirSync(saveDir)
}
