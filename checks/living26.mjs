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
 // 26
 await keyboard.press('u');await expect(desk,'#modal','今日')
 await shot(desk,'today26')
 await act(desk,'hub','team')
 await desk.locator('.team26 section').filter({hasText:'校园同行'}).locator('button').click()
 await until(()=>shotState().team.mine?.kind==='tour')
 await mobile.tap('#teamHint26');await useButton(mobile,'加入')
 await until(()=>shotState().team.mine?.members.length===2)
 await useButton(desk,'开始任务')
 await until(()=>shotState().team.mine?.active)
 await shot(mobile,'partners26')
 await endPanel(desk);await endPanel(mobile)
 for(const [stage,id] of ['gate','jinjiang','dial'].entries()){
   await Promise.all([go(desk,id),go(mobile,id)])
   await until(()=>stage===2?!shotState().team.mine:shotState().team.mine.stage===stage+1,9000)
 }
 assert.equal(shotState().life.term.teams,1)
 assert.equal(shotState().life.coins,39)
 await click(desk,'#hub26');await act(desk,'hub','badges')
 await useButton(desk,'领取')
 await until(()=>shotState().life.coins===45)
 await endPanel(desk)
 console.log('PASS group tour, co-op payout, reward claim')
 for(const [place,room,item] of [['food','tea','jasmine'],['rose','mart','kibble']]){
   await go(desk,place)
   await act(desk,'enter',place)
   await until(()=>main().inside===place)
   await keyboard.press('t')
   await until(()=>main().inside===room)
   await shot(desk,room+'26')
   await keyboard.down('w')
   try{await until(()=>main().y>1.08)}finally{await keyboard.up('w')}
   await wait(300);await keyboard.press('e')
   await expect(desk,'#modal','购买');await shot(desk,room+'-store26')
   await click(desk,'[data-action=market][data-value*="'+item+'"]')
   await until(()=>shotState().life.journal.tours.includes(room))
   await endPanel(desk);await keyboard.press('q')
   await until(()=>!main().inside)
 }
 assert.equal(shotState().life.coins,37);assert.equal(shotState().life.journal.food,5)
 await click(desk,'#hub26');await useButton(desk,'领取')
 await until(()=>shotState().life.coins===40);await endPanel(desk)
 console.log('PASS both stores, balance, pocket and daily reward')
 await go(desk,'dorm');await act(desk,'enter','dorm')
 await until(()=>main().inside==='dorm')
 await keyboard.press('u');await useButton(desk,'侧分');await useButton(desk,'运动')
 await until(()=>main().hair===1&&main().outfit===1)
 await useButton(desk,'¥16 解锁')
 await until(()=>shotState().life.term.decor===2&&shotState().life.coins===24)
 await shot(desk,'closet26');await endPanel(desk)
 await shot(desk,'room26')
 await keyboard.press('q');await until(()=>!main().inside)
 assert.equal(await desk.evaluate(()=>JSON.parse(localStorage.fzuPlayer).outfit),1)
 console.log('PASS dorm theme and wardrobe')
 for(const id of ['hoop','goal']){
   await Promise.all([go(desk,id),go(mobile,id)])
   const pg=id==='hoop'?desk:mobile
   await pg.locator('#sports26 .s26go').waitFor({state:'visible'})
   await shot(pg,id+'26')
   const press=()=>pg===desk?keyboard.press('e'):pg.tap('#sports26 .s26go')
   const view=()=>pg===desk?shotState():fromTouch.at(-1)
   await press()
   for(const stage of ['lock','shoot']){
     await until(()=>view().sports.aim?.stage===stage)
     await until(()=>view().now-view().sports.aim.at>=700)
     await press()
   }
   await until(()=>view().sports.flights.length===1,3600)
   await until(()=>shotState().sports.scores.length===1&&fromTouch.at(-1).sports.scores.length===1)
   assert.equal(view().life.term.shots,1)
   console.log('PASS shared',id,view().sports.scores)
   await shot(pg,id+'-ball26')
 }
 await glOK(desk);await glOK(mobile)
 await desk.reload();await click(desk,'#enter');await opened(desk)
 await until(()=>shotState()?.players?.length===1)
 assert.equal(main().outfit,1);assert.equal(shotState().life.term.decor,2);assert.equal(shotState().life.coins,24)
 await mobile.setViewportSize({width:390,height:844});await mobile.tap('#hub26')
 await expect(mobile,'#modal','今日');await shot(mobile,'today-touch26')
 console.log('PASS rejoin save and portrait view')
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
