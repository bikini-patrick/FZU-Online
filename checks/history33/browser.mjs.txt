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
const desk=await b.newPage({viewport:{width:1366,height:768}})
const mobile=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1})
const errors=[]
let walked=false,jumped=false,lastXY
mobile.on('websocket',sock=>sock.on('framereceived',({payload})=>{
 const data=JSON.parse(payload)
 if(data.type!=='state')return
 const p=data.players.find(p=>p.name==='小旗')
 if(!p)return
 if(p.jump>0)jumped=true
 if(lastXY&&p.moving&&Math.hypot(p.x-lastXY.x,p.y-lastXY.y)>.05)walked=true
 lastXY=p
}))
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
try{
 await Promise.all([desk.goto(url),mobile.goto(url)])
 await shot(desk,'lobby');await shot(mobile,'phone')
 await desk.fill('#name','小榕')
 await desk.route('**/assets/world.bin',r=>r.fulfill({status:200,body:'broken'}),{times:1})
 await click(desk,'#enter');await expect(desk,'#toast','无法打开校园')
 await click(desk,'#enter')
 await opened(desk);assert(await desk.isHidden('#toast'));await shot(desk,'world')
 await desk.keyboard.press('f');await expect(desk,'#toast','小林')
 const code=(await desk.innerText('#roomLabel')).slice(0,6)
 assert.match(code,/^[0-9]{6}$/)
 await click(desk,'#invite');await expect(desk,'#content',code)
 if(lan)assert(await desk.locator('.qr svg').count())
 const invitation=await desk.locator('.url').first().inputValue()
 if(lan)assert(!invitation.includes('127.0.0.1'))
 console.log('Link test:',lan?'private IPv4':'localhost')
 await click(desk,'#close')
 await mobile.goto(invitation);await mobile.fill('#name','小旗')
 assert.equal(await mobile.inputValue('#code'),code)
 await mobile.tap('#colors button:nth-child(4)');await mobile.tap('#enter')
 await opened(mobile);await expect(desk,'#roomLabel','2/8');await shot(mobile,'phone-world')
 const downloaded=desk.waitForEvent('download')
 await click(desk,'#photo')
 const snap=await downloaded
 assert.match(snap.suggestedFilename(),/jpg$/)
 await snap.saveAs(path.join(dir,'campus-shot.jpg'))
 await click(desk,'#chat');await desk.fill('#speech','东门见 <3');await desk.press('#speech','Enter')
 await expect(desk,'#messages','东门见 <3');await click(desk,'#close')
 await mobile.tap('#chat');await expect(mobile,'#messages','东门见 <3')
 await mobile.tap('#close')
 console.log('PASS: retry, photograph, room chat')
 await mobile.setViewportSize({width:844,height:390})
 await shot(mobile,'phone-landscape')
 const cdp=await mobile.context().newCDPSession(mobile)
 const pad=await mobile.locator('#pad').boundingBox()
 const touch=(type,dy=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:pad.x+pad.width/2,y:pad.y+pad.height/2+dy,id:1}]})
 await mobile.tap('#sprint')
 await touch('touchStart');await touch('touchMove',-39);await wait(790);await touch('touchEnd')
 await mobile.tap('#jump');await wait(900)
 assert(walked&&jumped,'touch walk='+walked+' jump='+jumped)
 await mobile.setViewportSize({width:390,height:844})
 await click(desk,'#time');await act(desk,'hour','22');await expect(mobile,'#time','22:')
 await click(desk,'#time');await act(desk,'weather','rain');await expect(mobile,'#time','下雨')
 await shot(desk,'night')
 await click(desk,'#time');await act(desk,'hour','10');await expect(mobile,'#time','10:');await click(desk,'#time');await act(desk,'weather','sunny');await expect(mobile,'#time','晴天')
 await click(desk,'#menu');await act(desk,'mode','hide')
 await expect(mobile,'#tally','躲猫猫');await act(desk,'start');await expect(desk,'#blind','让大家先藏好')
 await shot(desk,'blind');await act(mobile,'prop','box');await expect(mobile,'#objective','已伪装为纸箱');await shot(mobile,'hidden')
 await desk.locator('#blind').waitFor({state:'hidden'})
 await expect(desk,'#objective','4 米')
 await act(desk,'catch');await expect(mobile,'#modal h2','寻找者获胜')
 await shot(desk,'result');await act(desk,'reset');await expect(mobile,'#objective','等待房主')
 await click(mobile,'#menu');await act(mobile,'quit');await expect(desk,'#roomLabel','1/8')
 await click(desk,'#menu');await act(desk,'mode','free');await expect(desk,'#life','体力')
 for(const place of ['study','food','dorm','class']){
   await click(desk,'#mini');await act(desk,'travel',place);await expect(desk,'#quick','进入');await act(desk,'enter',place)
   await expect(desk,'#objective','互动点')
   await shot(desk,'indoor-'+place)
   await desk.keyboard.down('w')
   try{await desk.locator('#quick [data-action="use"]').waitFor({timeout:6500})}finally{await desk.keyboard.up('w')}
   await act(desk,'use');await expect(desk,'#toast','完成')
   await act(desk,'exit');await expect(desk,'#quick','进入')
 }
 await click(desk,'#life');await expect(desk,'#content','学分 3');await shot(desk,'life')
 await click(desk,'#close')
 for(const v of ['gate','jinjiang','avenue','dial']){
   await click(desk,'#mini');await act(desk,'travel',v);await expect(desk,'#quick','打卡')
   if(v==='gate')await shot(desk,'eastgate')
   await act(desk,'use');await expect(desk,'#toast','打卡完成')
 }
 await click(desk,'#life');await expect(desk,'#content','旗山探索家');await expect(desk,'#content','¥68')
 await shot(desk,'award');await click(desk,'#close')
 assert.equal(await desk.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getError()),0)
 await click(desk,'#menu');await act(desk,'quit');await desk.locator('#setup').waitFor()
 await click(desk,'#enter');await opened(desk);await expect(desk,'#life','68')
 await desk.reload();await click(desk,'#enter');await opened(desk)
 await click(desk,'#life');await expect(desk,'#content','旗山探索家');await expect(desk,'#content','¥68')
 await click(desk,'#close');await click(desk,'#menu');await act(desk,'quit')
 console.log('PASS: reload and restore')
 assert.deepEqual(errors,[])
 console.log('PASS: two clients, touch entry, weather, disguise, capture, reset, four interiors, stamps, life')
}catch(e){
 console.error('FAIL',e.message)
 for(const [p,id] of [[desk,'desktop'],[mobile,'touch']]){
   console.error(id,(await p.locator('body').innerText()).slice(-510))
   await p.screenshot({path:path.join(dir,'failure-'+id+'.jpg')}).catch(()=>{})
 }
 process.exitCode=1
}finally{
 await b.close();await app.close()
 const file=path.join(saveDir,'campus.json')
 if(existsSync(file))unlinkSync(file)
 rmdirSync(saveDir)
}
