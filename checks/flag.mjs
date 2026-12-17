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

// 使用正常的地图入口、相机拖动和键盘控制。取服务器广播的位置校验各级踏步。
const angle=32*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
function local(p){
  const {x,y,z}=p
  return {u:(x+17)*c-(y-225)*s-61.3,v:(x+17)*s+(y-225)*c,z}
}
const walk=async(key,test,timeout=11000)=>{
  await keyboard.down(key)
  try{await until(()=>test(local(main())),timeout)}finally{await keyboard.up(key)}
  await wait(350)
}
try{
  await desk.goto(url)
  await desk.fill('#name','小榕')
  await click(desk,'#enter')
  await opened(desk)
  await click(desk,'#time');await act(desk,'hour','10')
  await click(desk,'#time');await act(desk,'weather','sunny')
  await click(desk,'#mini');await act(desk,'travel','class')
  await until(()=>Math.abs(main()?.x-46.286)<.05);await wait(800)
  const drag=(main().az-(Math.PI-angle))*710/2.8
  await desk.mouse.move(650,350);await desk.mouse.down()
  await desk.mouse.move(650+drag,350,{steps:5});await desk.mouse.up()
  await walk('w',p=>p.u<9.7)
  await walk('d',p=>p.v> -2.25)
  console.log('from plaza',local(main()))
  await shot(desk,'flag-approach')
  const start=fromDesk.length
  await walk('w',p=>p.u<2.7)
  assert.equal(main().z,.93)
  console.log('on platform',local(main()))
  await shot(desk,'flag-on-stage')
  await glOK(desk)
  await walk('w',p=>p.u< -7)
  const samples=fromDesk.slice(start).map(q=>q.players.find(p=>p.name==='小榕').z)
  const levels=samples.filter((z,i)=>z!==samples[i-1]&&z>=.42)
  assert.deepEqual(levels,[.42,.67,.93,.67,.42])
  assert(main().z<=.2)
  console.log('PASS three steps in both directions',levels)
  await walk('w',p=>p.z>3.85)
  await expect(desk,'#quick','进入公共教学楼')
  await shot(desk,'flag-class')
  await keyboard.press('e');await until(()=>main()?.inside==='class')
  await expect(desk,'#objective','互动点');await glOK(desk)
  assert.deepEqual(errors,[])
  console.log('PASS continue to teaching building, ascend stairs and press E')

  // 第二个客户端通过邀请加入同一个房间，从集合点只用触控摇杆上台。
  await click(desk,'#invite')
  const link=await desk.locator('.url').first().inputValue()
  await click(desk,'#close')
  await mobile.goto(link);await mobile.fill('#name','小旗');await mobile.tap('#enter')
  await opened(mobile)
  const hand=()=>fromTouch.at(-1)?.players.find(p=>p.name==='小旗')
  await mobile.tap('#mini');await mobile.tap('[data-action="travel"][data-value="class"]')
  await until(()=>Math.abs(hand()?.x-46.286)<.05)
  await wait(700)
  const cdp=await mobile.context().newCDPSession(mobile)
  const pad=await mobile.locator('#pad').boundingBox()
  const touch=(type,dx=0,dy=0)=>cdp.send('Input.dispatchTouchEvent',{type,
    touchPoints:type==='touchEnd'?[]:[{x:pad.x+pad.width/2+dx,y:pad.y+pad.height/2+dy,id:1}]})
  const forward=async(limit)=>{
    await touch('touchStart')
    try{await touch('touchMove',6,-39);await until(()=>local(hand()).u<limit,11000)}
    finally{await touch('touchEnd')}
    await wait(400)
  }
  await forward(1.4)
  console.log('touch position',local(hand()))
  assert.equal(hand().z,.93)
  await until(()=>shotState()?.players.some(p=>p.name==='小旗'&&p.z===.93))
  await glOK(mobile);await shot(mobile,'flag-touch')
  await forward(-7)
  assert.ok(hand().z<=.2)
  assert.deepEqual(errors,[])
  console.log('PASS mobile joystick, remote player height, step off platform')
}catch(error){
  console.error(error,main()&&local(main()))
  console.log((await desk.locator('body').innerText()).slice(-230))
  process.exitCode=1
}finally{
  await b.close();await app.close()
  const file=path.join(saveDir,'campus.json')
  if(existsSync(file))unlinkSync(file)
  rmdirSync(saveDir)
}
