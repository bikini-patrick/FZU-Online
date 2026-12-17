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
const main=()=>shotState()?.players?.find(p=>p.name==='小榕')
const hand=()=>fromTouch.at(-1)?.players?.find(p=>p.name==='小旗')
const walk=async(test,limit=12000)=>{
 await keyboard.down('w')
 try{await until(test,limit)}finally{await keyboard.up('w')}
 await wait(430)
}
try{
 // 仅测试页面持有自己的连接，模拟断线。服务和客户端均使用正常联机协议。
 await desk.addInitScript(()=>{
   const Native=window.WebSocket
   window.WebSocket=class extends Native{
     constructor(...args){super(...args);window.dropForCheck=()=>this.close()}
   }
 })
 await desk.goto(url);await desk.fill('#name','小榕');await click(desk,'#enter');await opened(desk)
 await click(desk,'#time');await act(desk,'hour','10')
 await click(desk,'#mini');await act(desk,'travel','food')
 await until(()=>main()?.y< -620);await expect(desk,'#quick','进入紫荆园食堂')
 await wait(730)
 // 从原集合点徒步穿过道路，在截图所示人行道停住，再经过台阶、平台，直达玻璃门。
 await walk(()=>main().y> -608.5)
 assert(main().y< -605 && main().z<.3)
 await expect(desk,'#objective','正门入口')
 await expect(desk,'#quick','进入紫荆园食堂')
 await shot(desk,'entrance-bauhinia')
 const begin=fromDesk.length
 await walk(()=>main().y> -597.8)
 assert.equal(main().z,2)
 const progress=fromDesk.slice(begin).map(q=>q.players.find(p=>p.name==='小榕').z)
 assert(progress.some(z=>z>.6&&z<1.7))
 await expect(desk,'#quick','进入紫荆园食堂')
 await shot(desk,'entrance-landing');await glOK(desk)
 await keyboard.press('e');await until(()=>main().inside==='food')
 await expect(desk,'#objective','紫荆园')
 await keyboard.press('q');await until(()=>!main().inside)
 assert(main().z===2 && main().y> -599 && main().az<0)
 await wait(800)
 await walk(()=>main().y< -605.5)
 assert(main().z<=.2)
 await keyboard.press('e');await until(()=>main().inside==='food')
 await expect(desk,'#objective','紫荆园');await glOK(desk)
 console.log('PASS desktop street / sidewalk / steps / landing / E enter / Q return / walk down / E enter',progress.length)
 await click(desk,'#invite');const link=await desk.locator('.url').first().inputValue();await click(desk,'#close')
 await mobile.goto(link);await mobile.fill('#name','小旗');await mobile.tap('#enter');await opened(mobile)
 await mobile.tap('#mini');await mobile.tap('[data-action="travel"][data-value="rose"]')
 await until(()=>hand()?.y< -600)
 await expect(mobile,'#quick','进入玫瑰园食堂')
 await wait(2400);await shot(mobile,'entrance-rose');await glOK(mobile)
 await mobile.tap('#quick [data-action="enter"]')
 await until(()=>hand().inside==='rose')
 await expect(mobile,'#objective','玫瑰园')
 await glOK(mobile);assert.equal(main().inside,'food')
 await mobile.tap('#quick [data-action="exit"]')
 await until(()=>!hand().inside)
 assert(hand().x> -325&&hand().z===2)
 await expect(mobile,'#quick','进入玫瑰园食堂')
 console.log('PASS touch sign / enter / separate rooms / exit / WebGL2')
 await mobile.tap('#quick [data-action="bike"]')
 await expect(mobile,'#quick','还车并进入玫瑰园食堂')
 await mobile.tap('#quick [data-action="parkEnter"]')
 await until(()=>hand().inside==='rose'&&!hand().bike)
 console.log('PASS explicit bike return and enter')
 await keyboard.press('q');await until(()=>!main().inside)
 await click(desk,'#mini');await act(desk,'travel','jinjiang')
 await expect(desk,'#quick','进入晋江楼')
 const key=()=>desk.locator('#quick [data-action="enter"] span').innerText()
 assert.equal(await key(),'T')
 await keyboard.press('e')
 await until(()=>shotState().life.stamps.includes('jinjiang'))
 assert.equal(await key(),'E')
 for(const letter of ['e','t']){
   await keyboard.press(letter);await expect(desk,'#objective','一层门厅')
   await keyboard.press('q');await expect(desk,'#quick','进入晋江楼')
 }
 await glOK(desk);await glOK(mobile)
 assert.deepEqual(errors,[])
 console.log('PASS Jinjiang stamp E / enter E or T / exit Q')
 await click(desk,'#mini');await act(desk,'travel','rose')
 await expect(desk,'#quick','进入玫瑰园食堂');await keyboard.press('e')
 await expect(desk,'#objective','玫瑰园');await wait(620)
 await walk(()=>main().y>2.7)
 await expect(desk,'#quick','点餐');await keyboard.press('e')
 await expect(desk,'#modal','玫瑰园 · 四味窗口')
 await desk.locator('.dishes22 button').nth(1).click()
 await expect(desk,'#quick','落座');await keyboard.press('e')
 await until(()=>shotState().lesson?.kind==='eat')
 const identity=main().id,finish=shotState().lesson.until,coins=shotState().life.coins
 await wait(Math.max(0,finish-Date.now()-470))
 assert.equal(shotState().lesson?.kind,'eat')
 await desk.evaluate(()=>window.dropForCheck())
 await until(()=>shotState().now>=finish&&shotState().lesson?.kind==='',9000)
 assert.equal(main().id,identity)
 assert.equal(shotState().life.coins,coins-8)
 assert.deepEqual(shotState().life.done,['food'])
 await expect(desk,'#toast','鱼丸面')
 await shot(desk,'entrance-resume')
 await desk.locator('#toast').waitFor({state:'hidden',timeout:5000})
 const last=shotState().now
 await desk.evaluate(()=>window.dropForCheck())
 await until(()=>shotState().now>last+700,9000)
 assert.equal(main().id,identity)
 assert(await desk.locator('#toast').isHidden())
 assert.deepEqual(errors,[])
 console.log('PASS rose menu, real websocket reconnect during settlement, correct charge and no notification replay')
}catch(e){
 console.log('FAIL',e,'desk',main(),'touch',hand())
 for(const p of [desk,mobile])console.log((await p.locator('body').innerText()).slice(-360))
 process.exitCode=1
}finally{await b.close();await app.close()
 const file=path.join(saveDir,'campus.json')
 if(existsSync(file))unlinkSync(file)
 rmdirSync(saveDir)
}
