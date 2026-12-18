// Real browser controls and authoritative WebSocket observations. No injected inputs or state.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtempSync,existsSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {homedir,tmpdir} from 'node:os'
import {setTimeout as delay} from 'node:timers/promises'
import {createLan} from '../server.mjs'
import {tracks} from '../public/race.mjs'

const require=createRequire(import.meta.url)
let runner
try{runner=require('playwright')}catch{runner=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const dir=fileURLToPath(new URL('.',import.meta.url))
const saveDir=mkdtempSync(join(tmpdir(),'bike-browser-'))
const app=createLan({saveDir})
const errors=[], track=tracks[0]
let browser,page,url,state,phase='',lastGate=0,topSpeed=0,history=[]
const capture=async id=>{
 await page.screenshot({path:join(dir,'bike-'+id+'.jpg'),quality:91})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
}
function watch(client){
 client.setDefaultTimeout(26000)
 client.on('pageerror',e=>errors.push(e.message))
 client.on('console',m=>{
   const text=m.text()
   if(m.type()==='error'||/INVALID_OPERATION|INVALID_VALUE|INVALID_ENUM|WebGL: GL_/.test(text)){
     if(errors.length<5)console.error('Browser:',text.slice(0,270))
     errors.push(text)
   }
 })
 client.on('websocket',socket=>socket.on('framereceived',({payload})=>{
   const s=JSON.parse(payload)
   if(s.type==='error'){errors.push(s.message);return}
   if(s.type!=='state')return
   state=s
   const p=s.players[0]
   if(!p)return
   if(s.phase!==phase){phase=s.phase;console.log('phase',phase)}
   if(p.cp>lastGate){lastGate=p.cp;history.push(p.cp);console.log('gate',p.cp,'at',s.elapsed,'ms')}
   topSpeed=Math.max(topSpeed,p.speed||0)
 }))
}
async function wait(fn,label,limit=18000){
 const start=Date.now()
 while(Date.now()-start<limit){
   if(state&&fn(state.players[0],state))return
   await delay(30)
 }
 const p=state?.players[0]
 throw Error('Timed out on '+label+' '+JSON.stringify({phase:state?.phase,x:p?.x,y:p?.y,az:p?.az,speed:p?.speed,cp:p?.cp,bike:p?.bike}))
}
const action=id=>'[data-action="'+id+'"]'
const expectText=(selector,text)=>page.locator(selector).filter({hasText:text}).first().waitFor({state:'visible'})
const checkGL=async()=>assert.equal(await page.evaluate(()=>document.querySelector('#scene').getContext('webgl2').getError()),0)
const quit=async()=>{
 await page.click('#menu')
 await page.click(action('quit'))
 await page.locator('#setup').waitFor()
 state=null
}
const enterRace=async()=>{
 await page.click('[data-mode="race"]')
 await page.click('[data-track="'+track.id+'"]')
 await page.click('#enter')
 await expectText('#quick','单人计时')
 await wait((p,s)=>s.mode==='race'&&s.phase==='lobby'&&s.track===track.id&&p.bike,'race lobby')
}
const record=ms=>[Math.floor(ms/60000),Math.floor(ms/1000)%60,Math.floor(ms/10)%100].map(n=>String(n).padStart(2,'0')).join(':').replace(/:(\d\d)$/,'.$1')
async function desktop(){
 page=await browser.newPage({viewport:{width:1120,height:690}})
 watch(page)
 await page.goto(url)
 await page.fill('#name','旗山骑手')
 await enterRace()
 await capture('grid')
 await page.click('#quick '+action('start'))
 await wait((p,s)=>s.phase==='countdown','countdown')
 await wait((p,s)=>s.phase==='racing','race start')
 await page.keyboard.down('Shift')
 await page.keyboard.down('w')
 try{
   await wait(p=>p.pedal&&p.speed>9,'sprint')
   await capture('sprint')
   await wait((p,s)=>s.phase==='end','finish',70000)
 }finally{
   await page.keyboard.up('w')
   await page.keyboard.up('Shift')
 }
 await expectText('#modal h2','冲线成功')
 const winner=state.players[0],best=winner.finish
 assert.equal(winner.rank,1)
 assert.equal(state.results[0].finish,best)
 assert(best>0&&best<track.limit*1000)
 assert.equal(winner.cp,track.checks.length)
 assert.deepEqual(history,track.checks.map((_,i)=>i+1))
 assert.equal(state.life.best[track.id],best)
 await expectText('#content','个人最佳')
 await expectText('#content',record(best))
 await capture('result')
 await checkGL()
 const code=state.code
 await page.click(action('reset'))
 await wait((p,s)=>s.phase==='lobby','reset')
 await quit()
 await page.reload()
 await enterRace()
 assert.notEqual(state.code,code)
 assert.equal(state.life.best[track.id],best)
 await expectText('#objective','最佳 '+record(best))
 console.log('PASS',track.name,'rank',winner.rank,'top speed',topSpeed,'m/s','saved after reload',record(best))
 await quit()
 await page.close()
}
async function mobile(){
 page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 watch(page)
 await page.goto(url)
 await page.fill('#name','小旗单车')
 await page.tap('[data-map="avenue"]')
 await page.tap('#enter')
 await expectText('#quick','租车')
 await wait((p,s)=>s.mode==='free'&&!p.bike&&s.life.coins===30,'free lobby')
 await page.tap('#quick '+action('bike'))
 await wait((p,s)=>p.bike&&s.life.coins===27,'rent')
 await expectText('#quick','还车')
 await expectText('#jump','刹')
 await delay(650)
 await capture('mobile')
 const cdp=await page.context().newCDPSession(page)
 const center=async selector=>{
   const b=await page.locator(selector).boundingBox()
   assert(b,selector)
   return {x:b.x+b.width/2,y:b.y+b.height/2,id:1}
 }
 const pad=await center('#pad'),brake=await center('#jump')
 const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]})
 const start=state.players[0]
 await touch('touchStart',pad)
 await touch('touchMove',{...pad,y:pad.y-43})
 await wait(p=>p.pedal&&p.speed>3,'touch pedal')
 await touch('touchMove',{...pad,x:pad.x+21,y:pad.y-36})
 await wait(p=>p.steer>.26&&Math.abs(p.az-start.az)>.065,'touch turn')
 const rider=state.players[0]
 assert(Math.hypot(rider.x-start.x,rider.y-start.y)>.35)
 await touch('touchEnd')
 await touch('touchStart',brake)
 await wait(p=>p.brake&&p.speed===0,'touch brake')
 await touch('touchEnd')
 await wait(p=>!p.brake&&p.speed===0,'brake release')
 await page.tap('#quick '+action('bike'))
 await wait((p,s)=>!p.bike&&s.life.coins===27,'return')
 await expectText('#quick','租车')
 await checkGL()
 console.log('PASS: mobile rent, movement, steer, brake, release and return')
 await quit()
}
try{
 const port=await app.listen(0,'127.0.0.1')
 url='http://127.0.0.1:'+port+'/'
 browser=await runner.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 await desktop()
 await mobile()
 assert.deepEqual(errors.slice(0,5),[])
 console.log('PASS: bike browser suite')
}catch(e){
 console.error(e.message)
 if(page&&!page.isClosed()){
   console.log((await page.locator('body').innerText()).slice(-640))
   await capture('failure').catch(()=>{})
 }
 process.exitCode=1
}finally{
 await browser?.close()
 await app.close()
 for(const name of ['campus.json','campus.json.tmp']){
   const file=join(saveDir,name)
   if(existsSync(file))unlinkSync(file)
 }
 rmdirSync(saveDir)
}
