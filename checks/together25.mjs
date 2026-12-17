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
 await click(desk,'#hair25');await click(desk,'#outfit25');await click(desk,'#outfit25');await shot(desk,'start25')
 await click(desk,'#enter');await opened(desk)
 await click(desk,'#time');await act(desk,'hour','10')
 await click(desk,'#time');await act(desk,'weather','sunny')
 await keyboard.press('n');await expect(desk,'#modal','动作与互动')
 await shot(desk,'actions25')
 await act(desk,'face24');await keyboard.press('6')
 await until(()=>main().gesture==='heart')
 await shot(desk,'heart25')
 await click(desk,'#invite')
 const invitation=await desk.locator('.url').first().inputValue()
 if(lan)assert(!invitation.includes('127.0.0.1'))
 const link=lan?invitation:url+'?room='+shotState().code
 await click(desk,'#close')
 await mobile.goto(link);await mobile.fill('#name','小旗')
 await mobile.tap('[data-gender=female]');await mobile.tap('#colors button:nth-child(2)')
 await pressed(mobile,'female');await mobile.tap('#hair25');await mobile.tap('#hair25');await mobile.tap('#outfit25');await shot(mobile,'touch25')
 await mobile.tap('#enter');await opened(mobile)
 await until(()=>shotState().players.length===2)
 const user=await mobile.evaluate(()=>JSON.parse(localStorage.fzuPlayer))
 assert.equal(user.gender,'female');assert.equal(user.color,1)
 assert.equal(shotState().players.find(p=>p.name==='小旗').gender,'female')
 assert.equal(fromTouch.at(-1).players.find(p=>p.name==='小榕').gender,'male')
 console.log('PASS real lobby cards, storage, join, gender and color')

 await keyboard.press('k')
 assert.equal(main().hair,1);assert.equal(main().outfit,2)
 assert.equal(other().hair,2);assert.equal(other().outfit,1)
 for(const kind of ['shake','highfive','hug','picture','bench','hand','follow','ride']){
   await until(()=>main().canHold && other().canHold)
   await keyboard.press('n')
   await click(desk,'#peerList24 .duo25-'+kind)
   await until(()=>fromTouch.at(-1).hand?.kind==='incoming')
   await mobile.tap(handAction('accept'))
   await until(()=>main().duo===kind&&other().duo===kind&&!main().pairing)
   if(['picture','bench','hug'].includes(kind)){
     if(kind!=='picture')await keyboard.press('k');await wait(500);await shot(desk,kind+'25')
     await keyboard.press('k')
   }
   if(kind==='ride'||kind==='hand'||kind==='follow'){
     const before={...main()}
     await keyboard.down('Shift');await keyboard.down('w')
     try{await until(()=>Math.hypot(main().x-before.x,main().y-before.y)>.9,5500)}
     finally{await keyboard.up('w');await keyboard.up('Shift')}
     if(kind==='ride'){assert(main().bike&&other().passenger);await shot(mobile,'ride25')}
     if(kind==='hand')assert(fromDesk.slice(-22).some(s=>s.players.some(p=>p.run)))
   }
   await mobile.tap(handAction('leave'))
   await until(()=>!main()?.partner&&!other()?.partner)
   assert(!main().bike&&!other().passenger)
   console.log('PASS PC invite + touch accept + leave',kind)
 }
 const a={...main()}
 await click(desk,'#menu');await act(desk,'unstuck')
 await until(()=>Math.hypot(a.x-main().x,a.y-main().y)>.2)
 await glOK(desk);await glOK(mobile)
 assert.deepEqual(errors,[])
 console.log('PASS new styles and unstuck')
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
