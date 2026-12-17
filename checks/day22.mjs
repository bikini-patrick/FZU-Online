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
const travel=async(p,tab,site)=>{
 await click(p,'#journal');await act(p,'bookTab',tab);await act(p,'travel',site)
}
const walk=async()=>{
 await wait(480)
 await keyboard.down('w')
 try{await desk.locator('#quick [data-action="use"]').waitFor({timeout:8000})}finally{await keyboard.up('w')}
 await wait(200)
}
const book=()=>shotState()?.life.journal
try{
 await desk.goto(url);await desk.fill('#name','小榕');await click(desk,'#enter');await opened(desk)
 await click(desk,'#invite');const link=await desk.locator('.url').first().inputValue();await click(desk,'#close')
 if(lan)assert(!link.includes('127.0.0.1'))
 await mobile.goto(link);await mobile.fill('#name','小旗');await mobile.tap('#enter');await opened(mobile)
 await until(()=>shotState()?.players.length===2)
 await travel(desk,'pets','ginger');await expect(desk,'#quick','喂猫')
 await travel(mobile,'pets','ginger');await expect(mobile,'#quick','喂猫')
 await until(()=>fromTouch.at(-1)?.players.every(p=>p.x< -403))
 assert.notEqual(shotState().players[0].x,shotState().players[1].x)
 await act(desk,'feed')
 await until(()=>fromTouch.at(-1)?.cats.find(c=>c.id==='ginger').eating)
 assert.equal(fromTouch.at(-1).life.journal.food,3)
 await shot(desk,'cat-feeding')
 await act(mobile,'pet');await shot(mobile,'cat-touch')
 assert.equal(book().cats.ginger.bond,1);assert.equal(book().food,2)
 await keyboard.press('j');await expect(desk,'#modal','校园猫友会')
 await act(desk,'refill');await until(()=>book().food===5)
 await shot(desk,'cat-book');await click(desk,'#close')
 await travel(mobile,'pets','snow');await expect(mobile,'#objective','雪团')
 await mobile.tap('#quick [data-action=feed]');await until(()=>fromTouch.at(-1).life.journal.cats.snow.bond===1)
 await travel(desk,'angler','lake');await expect(desk,'#quick','抛竿')
 await act(desk,'cast');await until(()=>fromTouch.at(-1).players.some(p=>p.fishing?.phase==='wait'))
 await shot(desk,'fishing')
 await expect(desk,'#quick','立即收竿');await keyboard.press('e');await expect(desk,'#objective','钓到了')
 await shot(desk,'catch');await expect(desk,'#quick','抛竿')
 assert.equal(Object.values(book().fish).reduce((a,b)=>a+b.count,0),1)
 await travel(mobile,'angler','pond');await expect(mobile,'#quick','抛竿')
 await mobile.tap('#quick [data-action=cast]');await expect(mobile,'#quick','立即收竿')
 await mobile.tap('#quick [data-action=reel]');await expect(mobile,'#objective','钓到了');await shot(mobile,'catch-touch')
 await travel(desk,'visit','jinjiang');await expect(desk,'#quick','进入晋江楼')
 await act(desk,'enter','jinjiang');await expect(desk,'#objective','一层门厅')
 await walk();await act(desk,'use');await until(()=>book().tours.includes('foyer'));await shot(desk,'foyer')
 await keyboard.press('t');await expect(desk,'#objective','二层展厅');await walk();await act(desk,'use');await until(()=>book().tours.includes('gallery'));await shot(desk,'gallery')
 await act(desk,'exit');await expect(desk,'#quick','进入晋江楼')
 await travel(desk,'visit','study');await expect(desk,'#quick','进入图书馆')
 await act(desk,'enter','study');await expect(desk,'#quick','上楼借书');await act(desk,'floor');await expect(desk,'#objective','二层书库')
 await shot(desk,'stacks');await walk();await act(desk,'use')
 await expect(desk,'#quick','阅读借书');await act(desk,'reading');await expect(desk,'#modal','旗山的风')
 await shot(desk,'reading')
 await mobile.setViewportSize({width:390,height:844});await mobile.tap('#journal')
 await shot(mobile,'journal-portrait');await act(mobile,'bookTab','pets');await shot(mobile,'pets-portrait')
 await act(mobile,'travel','tux');await expect(mobile,'#objective','墨点');await shot(mobile,'cat-portrait')
 await desk.locator('.story22 button:enabled').waitFor();await act(desk,'read');await until(()=>book().books.length===1)
 assert.equal(book().tours.length,3);assert.equal(shotState().life.credits,1)
 await click(desk,'#close');await act(desk,'exit');await expect(desk,'#quick','进入图书馆')
 await glOK(desk);await glOK(mobile);assert.deepEqual(errors,[])
 console.log('PASS same-room fishing, cats, personal progress, 3 indoor quests, reading, mobile portrait')
}catch(e){
 console.log(e.stack);console.log('desktop',(await desk.locator('body').innerText()).slice(-350));console.log('touch',(await mobile.locator('body').innerText()).slice(-180))
 process.exitCode=1
}finally{
 await b.close();await app.close()
 const file=path.join(saveDir,'campus.json')
 if(existsSync(file))unlinkSync(file)
 rmdirSync(saveDir)
}
