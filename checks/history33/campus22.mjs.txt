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
const goto=async(id)=>{
 await click(desk,'#mini');await act(desk,'travel',id);await expect(desk,'#quick','进入')
 await act(desk,'enter',id);await until(()=>me()?.inside===id);await wait(520)
}
const walk=async y=>{
 await keyboard.down('w')
 try{await until(()=>me()?.y>=y,7000)}finally{await keyboard.up('w')}
 await wait(160)
}
const leave=async()=>{
 await act(desk,'exit');await until(()=>!me().inside);await wait(380)
}
const press=async(text)=>desk.locator('#quick button').filter({hasText:text}).first().click({timeout:6000})
const tab=async v=>click(desk,'.deskTabs22 [data-value="'+v+'"]')
const close=async()=>click(desk,'#close')
try{
 await desk.goto(url);await desk.fill('#name','榕树');await click(desk,'#enter');await opened(desk)
 await click(desk,'#invite');const link=await desk.locator('.url').first().inputValue();await close()
 if(lan)assert(!link.includes('127.0.0.1'))
 await mobile.goto(link);await mobile.fill('#name','小海');await mobile.tap('#enter');await opened(mobile)
 await until(()=>shotState()?.players.length===2)
 await keyboard.press('h');await shot(desk,'orders22')
 await tab('store');await act(desk,'buy','umbrella');await until(()=>shotState()?.life.items.includes('umbrella'))
 await act(desk,'buy','charm');await until(()=>me().charm);await shot(desk,'shop22')
 await tab('report');await expect(desk,'#content','体育学分');await tab('album');await shot(desk,'cards22')
 await tab('store');await act(desk,'buy','short');await until(()=>me()?.shortUntil)
 await act(desk,'bike');await until(()=>!me()?.bike)
 await click(desk,'#time');await act(desk,'weather','rain');await until(()=>me()?.umbrella)
 await until(()=>fromTouch.at(-1).note?.text.includes('共撑'))
 await shot(desk,'umbrella22')
 await mobile.tap('#journal');await mobile.locator('#content .terminalLink').tap()
 await mobile.locator('.deskTabs22 [data-value="store"]').tap()
 await shot(mobile,'store-touch22')
 await mobile.locator('#content [data-action="buy"][data-value="charm"]').tap()
 await until(()=>fromTouch.at(-1).life.items.includes('charm'));await click(mobile,'#close')
 await click(desk,'#emotes');await shot(desk,'emotes22');await act(desk,'emote','🎉')
 await until(()=>fromTouch.at(-1).players.some(p=>p.gesture==='cheer'))
 await click(desk,'#mini');await act(desk,'travel','gate');await expect(desk,'#objective','东门');await wait(690)
 const photo=desk.waitForEvent('download');await keyboard.press('p');await photo
 await until(()=>shotState()?.life.postcards.includes('rain_gate'));await shot(desk,'postmark22')
 await keyboard.press('h')
 await desk.locator('.terminal22 .line').filter({hasText:'代取快递'}).locator('button').filter({hasText:'接单'}).first().click()
 await expect(desk,'#quick','取件');await press('取件');await until(()=>me()?.parcel);await wait(1300);await shot(desk,'parcel22');await click(desk,'#mini');await desk.locator('#content .route').waitFor();await shot(desk,'route22');await close()
 await press('放弃');await until(()=>!shotState()?.errand?.job)
 await click(desk,'#mini');await act(desk,'travel','avenue');await expect(desk,'#objective','嘉锡大道')
 await keyboard.press('h');await desk.locator('#content [data-action=errand]').filter({hasText:'开始校园跑'}).click()
 await until(()=>shotState()?.errand?.job?.kind==='lap');await shot(desk,'running22');await click(desk,'#mini');await desk.locator('#content .route').waitFor();await close();await press('放弃');await until(()=>!shotState()?.errand?.job)
 await click(desk,'#time');await act(desk,'hour','22');await goto('food');await walk(2.55)
 await press('点餐');await expect(desk,'#content','半价');await shot(desk,'menu22')
 await desk.locator('.dishes22 button').nth(1).click();await until(()=>me().holding==='tray');await shot(desk,'tray22')
 await press('落座');await until(()=>me().pose==='eat');await shot(desk,'dine22');await until(()=>shotState()?.buff.warmUntil>0);await leave()
 await goto('class');await walk(1.6)
 await click(desk,'#time');await act(desk,'hour','7.5')
 await press('前排听课');await expect(desk,'#modal','奖学金');await shot(desk,'quiz22')
 await desk.locator('.answers22 button').first().click();await until(()=>!me().pose&&shotState()?.life.credits>=2)
 await leave();await goto('study');await walk(.2)
 await press('开灯自习');await until(()=>me()?.pose==='sit');await shot(desk,'study22');await until(()=>!me()?.pose)
 await walk(3.15);await press('寻书委托');await until(()=>shotState()?.lesson?.shelf)
 const key=shotState().lesson.shelf<0?'a':'d'
 await walk(4.55);await keyboard.down(key)
 try{await until(()=>Math.abs(me().x)>1.28,4200)}finally{await keyboard.up(key)}
 await press('取书');await until(()=>shotState()?.life.textbook);await leave()
 await goto('dorm');await walk(-1)
 await press('电脑');await expect(desk,'#modal','宿舍电脑');await shot(desk,'pc22');await close()
 await press('复习');await until(()=>!shotState()?.life.textbook);await wait(520)
 await click(desk,'#time');await act(desk,'hour','23');await press('上床休息');await until(()=>me()?.pose==='sleep');await shot(desk,'bed22')
 await until(()=>!me()?.pose);await leave()
 await click(desk,'#menu');await act(desk,'mode','hunt');await expect(desk,'#tally','校园寻宝')
 await act(desk,'start');await until(()=>shotState()?.phase==='hunting')
 await shot(desk,'hunt22');await shot(mobile,'hunt-touch22');await mobile.tap('#quick [data-action=pickup]')
 await expect(mobile,'#toast','2.5')
 await click(desk,'#menu');await act(desk,'reset');await until(()=>shotState()?.phase==='lobby')
 await glOK(desk);await glOK(mobile);assert.deepEqual(errors,[])
 console.log('PASS shop, umbrella, emote, postcard, delivery, run, dinner, quiz, desk, shelf, review, dorm, hunt')
}catch(e){
 console.log(e.stack)
 console.log('desktop',(await desk.locator('body').innerText()).slice(-430));console.log('touch',(await mobile.locator('body').innerText()).slice(-190))
 console.log('actor',JSON.stringify(me()),'lesson',JSON.stringify(shotState()?.lesson))
 process.exitCode=1
}finally{
 await b.close();await app.close()
 const file=path.join(saveDir,'campus.json')
 if(existsSync(file))unlinkSync(file)
 rmdirSync(saveDir)
}
