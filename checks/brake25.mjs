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
const enter=async(p,name)=>{
 if(p===mobile){await p.tap('[data-gender=female]')}
 await p.fill('#name',name)
 await click(p,'#enter');await opened(p)
}
const go=async(p,id)=>{
 await click(p,'#mini')
 await act(p,'travel',id)
 await p.locator('#modal').waitFor({state:'hidden'})
 await wait(300)
}
const useButton=(p,text)=>p.locator('#modal button').filter({hasText:text}).first().click()
const endPanel=p=>click(p,'#close')
async function brakeTest(){
 await mobile.tap('#emotes');await mobile.tap('#peerList24 .duo25-ride')
 await click(desk,handAction('accept'))
 await until(()=>other()?.bike&&main()?.passenger&&!main().pairing)
 await mobile.locator('#jump[data-bike=true]').waitFor({state:'visible'})
 await mobile.tap('#jump')
 await shot(mobile,'brake25')
 await click(desk,handAction('leave'))
 await until(()=>!main().passenger&&!other()?.bike)
 console.log('PASS touch driver brake visible, passenger dismount')
}
try{
 await desk.goto(url);await enter(desk,'小榕')
 await click(desk,'#invite')
 const invitation=await desk.locator('.url').first().inputValue()
 await endPanel(desk)
 if(lan)assert(!invitation.includes('127.0.0.1'))
 await mobile.goto(lan?invitation:url+'?room='+shotState().code);await enter(mobile,'小旗')
 await until(()=>shotState().players.length===2&&other())
 await brakeTest()
 assert.deepEqual(errors,[])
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
