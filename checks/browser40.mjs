import {pathToFileURL} from 'node:url'
const {createLan}=await import(pathToFileURL(process.cwd()+'/server.mjs'))
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {mkdtempSync,mkdirSync,rmSync,statSync} from 'node:fs'
import {join} from 'node:path'
const {createDecoder}=await import(pathToFileURL(process.cwd()+'/public/network40.mjs'))
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const {chromium}=require('playwright')
const saveDir=mkdtempSync(join(tmpdir(),'public-v4-joint-'))
const out=join(process.cwd(),'.local','browser40'); mkdirSync(out,{recursive:true})
const app=createLan({saveDir})
const url='http://127.0.0.1:'+await app.listen(0)+'/'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const mobile=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1})
const desk=await b.newPage({viewport:{width:1366,height:768}})
const errs=[],blocked=[]
const scene='/api/scene/401/'
const core=['world','nav','landscape','facade','daylight33'].map(name=>scene+'assets/'+name).sort()
const legacy=path=>/\.(bin|glb)$/i.test(path)
const redact=text=>text.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g,'[IP]')
for(const p of [desk,mobile]){
 p.setDefaultTimeout(30000)
 p.coreResponses=[]
 // Simulate a download manager taking over binary URLs, even with a query string.
 await p.route(u=>legacy(u.pathname),route=>{
   blocked.push(new URL(route.request().url()).pathname)
   return route.abort('blockedbyclient')
 })
 p.on('pageerror',e=>{if(errs.length<4)console.log('PAGE',redact(e.stack||e.message));errs.push(redact(e.message))})
 p.on('response',r=>{
   const path=new URL(r.url()).pathname,headers=r.headers(),type=headers['content-type']
   if(r.status()>=400)errs.push([path,r.status()])
   if(/^application\/octet-stream\b/i.test(type))errs.push([path,type])
   if(core.includes(path))p.coreResponses.push({path,status:r.status(),type,disposition:headers['content-disposition']})
 })
 p.on('websocket',s=>{const expand=createDecoder(); s.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.type==='joined')p.me=m.id;if(m.type==='state'){p.s=expand(m);p.pose=p.s.players.find(u=>u.id===p.me)}if(m.type==='error')console.log('server',redact(m.message))})})
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const shot=async(p,id)=>{await p.screenshot({path:join(out,id+'.jpg'),quality:92,timeout:35000});console.log(id,await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]))}
const until=async fn=>{for(let i=0;i<200&&!fn();i++)await wait(100);assert(fn())}
try{
 await Promise.all([desk.goto(url),mobile.goto(app.urls[0]||url)])
 await desk.waitForSelector('#locations button')
 await mobile.waitForSelector('#rotate40[open]')
 await mobile.setViewportSize({width:844,height:390})
 await mobile.waitForSelector('#rotate40[open]',{state:'hidden'})
 await desk.click('#lanInvite')
 if(app.urls.length){
   await desk.waitForSelector('#invite40 svg')
   assert(await desk.inputValue('#invite40 input')===app.urls[0])
   await desk.click('#invite40 button')
   await desk.waitForFunction(()=>document.querySelector('#invite40 small').textContent.includes('复制'))
 }else await desk.waitForFunction(()=>document.querySelector('#invite40').textContent.includes('没有可分享'))
 await desk.click('#close')
 await mobile.click('[data-gender="female"]');await wait(600)
 await shot(desk,'desk');await shot(mobile,'mobile')
 await mobile.tap('#fitting28')
 await mobile.waitForSelector('[data-fit28=apply]')
 await wait(600)
 await shot(mobile,'female')
 for(let i=0;i<6;i++)await mobile.tap('[data-fit28=tab][data-id="'+i+'"]')
 await mobile.tap('[data-look=acc_2]')
 await mobile.tap('[data-fit28=color][data-id="3"]')
 await mobile.tap('[data-fit28=apply]')
 await desk.click('#fitting28')
 await desk.waitForSelector('[data-fit28=apply]')
 await wait(600)
 await shot(desk,'wardrobe')
 for(let i=0;i<6;i++)await desk.click('[data-fit28=tab][data-id="'+i+'"]')
 assert(await desk.isDisabled('[data-look=acc_4]'))
 assert(await desk.isDisabled('[data-look=acc_3]'))
 await desk.click('[data-fit28=tab][data-id="1"]')
 await desk.click('[data-look=top_4]')
 await desk.click('[data-fit28=apply]')
 // A stale lobby can still say "open" when the world has filled up.
 let campusDownloads=0
 const watch=req=>{
   const path=new URL(req.url()).pathname
   if(path.startsWith(scene)||legacy(path)||path==='/play.mjs')campusDownloads++
 }
 desk.on('request',watch)
 await desk.route('**/health',route=>route.fulfill({json:{ok:true,capacity:50,online:49,available:0}}))
 await desk.click('#enter')
 await desk.waitForFunction(()=>document.querySelector('#toast').textContent.includes('已满'))
 assert(await desk.isVisible('#welcome'))
 assert.equal(campusDownloads,0)
 desk.off('request',watch)
 await desk.unroute('**/health')
 console.log('满员预检，校园文件下载次数',campusDownloads)
 await desk.click('#enter')
 await desk.waitForSelector('#roomLabel:not(:empty)')
 await shot(desk,'game')
 await mobile.click('#enter');await mobile.waitForSelector('#roomLabel:not(:empty)')
 await until(()=>mobile.s?.players.length===2&&desk.s.players.length===2)
 assert.deepEqual(blocked,[])
 for(const [label,p] of [['桌面',desk],['手机横屏',mobile]]){
   assert.deepEqual(p.coreResponses.map(r=>r.path).sort(),core,label+'核心资源应各加载一次')
   for(const r of p.coreResponses){
     assert.equal(r.status,200,r.path)
     assert.equal(r.type,'application/vnd.fzu-online.resource',r.path)
     assert.equal(r.disposition,'inline',r.path)
   }
   console.log(label+'核心资源响应数',p.coreResponses.length)
 }
 assert.equal(mobile.s.players.find(p=>p.id===desk.me).look.top,'top_4')
 const friend=desk.s.players.find(p=>p.id===mobile.me)
 assert.equal(friend.look.gender,'female')
 assert.equal(friend.look.accessory,'acc_2')
 assert.equal(friend.look.accColor,3)
 await desk.click('#stamp40')
 await until(()=>desk.s.passport.stamps.includes('gate'))
 console.log('stamp',desk.s.passport.stamps)
 await until(()=>mobile.s.event.text.includes('盖了'))
 await shot(mobile,'mobileGame')
 await mobile.click('#chat');await mobile.selectOption('#channel40','nearby')
 await mobile.fill('#speech','测试');await mobile.click('#talk button')
 await until(()=>desk.s.messages.at(-1)?.text==='测试')
 console.log('chat',desk.s.messages.at(-1)?.channel)
 await mobile.click('#close')
 const box=await mobile.locator('#pad').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2
 const start={...mobile.pose}
 const cdp=await mobile.context().newCDPSession(mobile)
 const touch=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:y+dy}]})
 await touch('touchStart',0);await touch('touchMove',-38);await wait(590);await touch('touchEnd',0)
 await cdp.detach()
 const step=Math.hypot(start.x-mobile.pose.x,start.y-mobile.pose.y)
 assert(step>.1);console.log('移动距离',step)
 await mobile.click('#passport40')
 await shot(mobile,'mobilePass')
 await mobile.click('[data-p40=close]')
 const sameId=mobile.me
 await mobile.setViewportSize({width:390,height:844})
 await mobile.waitForSelector('#rotate40[open]')
 await mobile.setViewportSize({width:844,height:390})
 await mobile.waitForSelector('#rotate40[open]',{state:'hidden'})
 await wait(380)
 assert.equal(mobile.me,sameId)
 await mobile.tap('#roomBtn')
 await mobile.tap('[data-action=invite]')
 if(app.urls.length)await mobile.waitForSelector('#invite40 svg')
 await mobile.tap('#close')
 await shot(mobile,'landscape')
 for(const id of ['pad','passport40','roomBtn','chat'])assert(await mobile.locator('#'+id).isVisible(),id)
 await desk.click('#passport40');await wait(300)
 await shot(desk,'passport')
 await desk.click('[data-p40=tab][data-id=cards]')
 await desk.waitForSelector('.p40photo')
 await shot(desk,'postcard')
 const download=desk.waitForEvent('download')
 await desk.click('[data-p40=download]')
 const file=await download
 await file.saveAs(join(out,'gate.jpg'))
 assert(statSync(join(out,'gate.jpg')).size>6000)
 await desk.click('[data-p40=pixel]')
 await desk.click('[data-p40=shot]')
 await desk.waitForSelector('#book40[open] .p40photo')
 await shot(desk,'pixel')
 await desk.click('[data-p40=close]')
 await mobile.tap('#stamp40')
 await until(()=>mobile.s.passport.stamps.includes('gate'))
 const oldId=desk.me
 await desk.reload()
 await desk.waitForSelector('#locations button')
 // Hold the old response through cancellation. A new click must not wait for it.
 let held,worldRequests=0,fallbackRequests=0
 const isWorld=u=>u.pathname===scene+'assets/world'
 const intercept=route=>{
   if(++worldRequests===1){held=route;return}
   return route.continue()
 }
 desk.on('request',r=>{if(new URL(r.url()).pathname===scene+'assets/world/text')fallbackRequests++})
 await desk.route(isWorld,intercept)
 await desk.click('#enter')
 await until(()=>held)
 await desk.click('#cancel')
 await desk.click('#enter')
 await until(()=>worldRequests===2)
 await held.fulfill({body:''}).catch(()=>{}) // The cancelled request may have closed already.
 await until(()=>desk.me!==oldId&&desk.pose.id===desk.me)
 assert.equal(fallbackRequests,0)
 await desk.unroute(isWorld,intercept)
 console.log('取消未完成的资源加载后可重新进入，旧请求未触发备用下载')
 assert.deepEqual(desk.s.passport.stamps,['gate'])
 assert.equal(desk.pose.look.top,'top_4')
 assert.deepEqual(blocked,[])
 assert.deepEqual(errs,[])
 console.log('PASS desktop, mobile emulation, outfit, book, stamp, download, pixel, restore')
}catch(error){
 // Playwright navigation errors can include the full invitation URL.
 console.error(redact(error.stack||String(error)))
 process.exitCode=1
}finally{
 console.log('模拟下载器拦截次数',blocked.length)
 console.log('Error count',errs.length)
 await b.close();await app.close();rmSync(saveDir,{recursive:true,force:true})
}
