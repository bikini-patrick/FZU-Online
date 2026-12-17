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
const desk=await b.newPage({viewport:{width:1240,height:710}})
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
const glOK=async p=>assert.equal(await p.evaluate(()=>document.querySelector('#scene').getContext('webgl2').getError()),0)
const shotState=()=>fromDesk.at(-1)
const keyboard=desk.keyboard
const main=()=>shotState()?.players?.find(p=>p.name==='小榕')

const other=()=>fromTouch.at(-1)?.players.find(p=>p.name==='小旗')
const gap=()=>Math.hypot(main().x-other().x,main().y-other().y)
const handAction=a=>'#together24 [data-action="hand-'+a+'"]'
const near=()=>Math.abs(gap()-.82)<.009
async function pressed(p,sex){
 assert.equal(await p.locator('[data-gender='+sex+']').getAttribute('aria-pressed'),'true')
 await p.waitForFunction(()=>[...document.querySelectorAll('#portraits24 img')].every(i=>i.naturalWidth>0))
}
try{
 await desk.goto(url)
 await desk.fill('#name','小榕')
 await click(desk,'[data-gender=female]');await pressed(desk,'female')
 await click(desk,'[data-gender=male]');await pressed(desk,'male')
 await shot(desk,'lobby24')
 await click(desk,'#enter');await opened(desk)
 await click(desk,'#time');await act(desk,'hour','10')
 await click(desk,'#time');await act(desk,'weather','sunny')
 await keyboard.press('n');await expect(desk,'#modal','动作与互动')
 await shot(desk,'actions24')
 await act(desk,'face24');await keyboard.press('6')
 await until(()=>main().gesture==='heart')
 await shot(desk,'heart24')
 await click(desk,'#invite')
 const invitation=await desk.locator('.url').first().inputValue()
 if(lan)assert(!invitation.includes('127.0.0.1'))
 const link=lan?invitation:url+'?room='+shotState().code
 await click(desk,'#close')
 await mobile.goto(link);await mobile.fill('#name','小旗')
 await mobile.tap('[data-gender=female]');await mobile.tap('#colors button:nth-child(2)')
 await pressed(mobile,'female');await shot(mobile,'join-touch24')
 await mobile.tap('#enter');await opened(mobile)
 await until(()=>shotState().players.length===2)
 const user=await mobile.evaluate(()=>JSON.parse(localStorage.fzuPlayer))
 assert.equal(user.gender,'female');assert.equal(user.color,1)
 assert.equal(shotState().players.find(p=>p.name==='小旗').gender,'female')
 assert.equal(fromTouch.at(-1).players.find(p=>p.name==='小榕').gender,'male')
 console.log('PASS real lobby cards, storage, join, gender and color')
 await click(desk,handAction('invite'))
 await expect(mobile,'#together24','同意')
 assert.equal(fromTouch.at(-1).hand.kind,'incoming')
 assert(!other().partner)
 await shot(mobile,'request-touch24');await mobile.tap(handAction('decline'))
 await until(()=>!shotState().hand&&!fromTouch.at(-1).hand)
 await mobile.tap('#emotes');await shot(mobile,'actions-touch24')
 await mobile.tap('#peerList24 .duo25-hand')
 await click(desk,handAction('accept'))
 await until(()=>main()?.partner===other().id&&other()?.partner===main().id&&near())
 await wait(880)
 assert.equal(shotState().hand.leading,false)
 await glOK(mobile);await glOK(desk)
 await shot(desk,'together24');await shot(mobile,'pair-touch24')
 const start={...main()}
 await keyboard.down('w');await wait(360);await keyboard.up('w')
 assert(Math.hypot(start.x-main().x,start.y-main().y)<.01)
 const cdp=await mobile.context().newCDPSession(mobile)
 const pad=await mobile.locator('#pad').boundingBox()
 const touch=(type,dx=0,dy=0)=>cdp.send('Input.dispatchTouchEvent',{type,
  touchPoints:type==='touchEnd'?[]:[{x:pad.x+pad.width/2+dx,y:pad.y+pad.height/2+dy,id:1}]})
 const pos=fromDesk.length
 await touch('touchStart')
 try{
   await touch('touchMove',0,-40)
   await until(()=>Math.hypot(start.x-main().x,start.y-main().y)>1.25)
   await touch('touchMove',26,-31)
   await until(()=>Math.abs(Math.sin(main().az-start.az))>.42)
 }finally{await touch('touchEnd')}
 await until(()=>!main().moving&&!other().moving&&near())
 const phases=fromDesk.slice(pos)
 assert(phases.some(s=>s.players.every(p=>p.moving)))
 assert(phases.every(s=>s.players.every(p=>p.partner)&&Math.abs(Math.hypot(s.players[0].x-s.players[1].x,s.players[0].y-s.players[1].y)-.82)<.001))
 console.log('PASS decline / accept / follower / joystick / turn / gap',phases.length)
 await click(desk,handAction('leave'))
 await until(()=>!main().partner&&!other().partner)
 await keyboard.press('7');await until(()=>main().gesture==='stretch')
 await wait(1600);await keyboard.press('8');await until(()=>main().gesture==='salute')
 await until(()=>shotState().now>fromDesk.find(s=>s.hand?.kind==='outgoing').now+5200)
 await keyboard.press('k')
 await click(desk,handAction('invite'))
 await mobile.tap(handAction('accept'));await until(()=>near()&&main().leading)
 await wait(600)
 const next={...main()}
 await keyboard.down('w')
 try{await until(()=>Math.hypot(main().x-next.x,main().y-next.y)>1)}finally{await keyboard.up('w')}
 await until(()=>!main().moving&&near())
 await shot(desk,'walk24');await keyboard.press('v');await wait(360)
 await glOK(desk);await keyboard.press('v')
 await mobile.setViewportSize({width:390,height:844});await wait(400)
 await shot(mobile,'pair-portrait24')
 await mobile.reload();await until(()=>!main().partner)
 await pressed(mobile,'female')
 assert.deepEqual(errors,[])
 console.log('PASS three new gestures, PC leads, first-person, rotation, disconnect, persistence')
}catch(error){
 console.error(error,main(),other())
 console.log((await desk.locator('body').innerText()).slice(-350),(await mobile.locator('body').innerText()).slice(-180))
 process.exitCode=1
}finally{
 await b.close();await app.close()
 const file=path.join(saveDir,'campus.json')
 if(existsSync(file))unlinkSync(file)
 rmdirSync(saveDir)
}
