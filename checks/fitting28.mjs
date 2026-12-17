import {createLan} from '../server.mjs'
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import path from 'node:path'
const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}catch{pw=require(path.join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const output=fileURLToPath(new URL('./fitting28/',import.meta.url))
mkdirSync(output,{recursive:true})
const app=createLan(),errors=[]
let browser
try{
 const port=await app.listen(0,'127.0.0.1')
 browser=await pw.chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-swiftshader']})
 for(const [tier,pack] of ['标准','HD','Ultra'].entries()){
   const phone=tier===1
   const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1350,height:810},isMobile:phone,hasTouch:phone})
   page.setDefaultTimeout(16000)
   page.on('pageerror',e=>errors.push(e.message))
   const fetched=[]
   page.on('response',r=>{if(r.url().includes('/packs28/')&&!r.url().endsWith('.mjs'))fetched.push(r.url())})
   await page.addInitScript(tier=>{
     localStorage.setItem('fzu-look-23',JSON.stringify({pack28:tier}))
     window.calls28={mic:0,contexts:[],draws:0,loads:[]}
     navigator.mediaDevices.getUserMedia=async()=>{calls28.mic++;throw Error('Unwanted microphone access')}
     const get=HTMLCanvasElement.prototype.getContext
     HTMLCanvasElement.prototype.getContext=function(...args){
       if(this.closest('#fit28')&&window.blockGL28)return null
       const gl=get.apply(this,args)
       if(gl&&this.closest('#fit28')&&args[0]==='webgl2'&&!calls28.contexts.includes(gl)){
         calls28.contexts.push(gl)
         const draw=gl.drawElementsInstanced.bind(gl)
         gl.drawElementsInstanced=(...a)=>{calls28.draws++;return draw(...a)}
       }
       return gl
     }
     const fetch0=window.fetch
     window.fetch=function(url,options){
       if(String(url).includes('/packs28/')&&options?.signal)calls28.loads.push(options.signal)
       return fetch0.call(this,url,options)
     }
   },tier)
   await page.goto('http://127.0.0.1:'+port+'/')
   const modal=page.locator('#fit28')
   const control=(k,i)=>modal.locator('[data-fit28="'+k+'"]'+(i===undefined?'':'[data-id="'+i+'"]'))
   const press=b=>phone?b.tap():b.click()
   const click=(k,i)=>press(control(k,i))
   const check=async(k,i)=>assert.equal(await control(k,i).getAttribute('aria-pressed'),'true',k)
   const enter=()=>press(page.locator('#fitting28'))
   const closed=async()=>{
     await modal.waitFor({state:'detached'})
     await page.waitForFunction(()=>calls28.contexts.every(c=>c.isContextLost()))
     assert.equal(await page.evaluate(()=>calls28.mic),0)
   }
   const screenshot=async name=>{
     await page.waitForTimeout(480)
     const fits=await modal.evaluate(d=>{
       const list=d.querySelector('.fit-list'),rect=d.getBoundingClientRect()
       return [rect.left>=0&&rect.top>=0&&rect.right<=innerWidth+1&&rect.bottom<=innerHeight+1,list.scrollWidth<=list.clientWidth+1,list.scrollHeight<=list.clientHeight+1,!d.querySelector('.fit-failed').hidden]
     })
     assert.deepEqual(fits,[true,true,true,false],name)
     await page.screenshot({path:path.join(output,name+'.jpg'),quality:92})
   }
   await enter()
   await page.waitForFunction(()=>calls28.draws>0&&!document.querySelector('#fit28 .fit-info span').textContent.includes('正在'))
   assert.equal(await modal.locator('.fit-info span').textContent(),'实时预览 · '+pack)
   assert.equal(await page.evaluate(()=>calls28.contexts[0].getError()),0)
   if(tier)await page.waitForFunction(()=>calls28.contexts[0].canvas.width>calls28.contexts[0].canvas.clientWidth)
   assert.ok(fetched.some(s=>s.endsWith('/students.glb'))&&fetched.some(s=>s.endsWith('/actor.webp')),fetched.join(','))
   assert.ok(!fetched.some(s=>s.endsWith('/terrain.webp')))
   await check('gender',0)
   if(tier===2){
     await click('outfit',2)
     await click('color',1)
     await screenshot('desk')
     const canvas=modal.locator('canvas'),box=await canvas.boundingBox()
     const before=await canvas.screenshot()
     await page.mouse.move(box.x+box.width*.31,box.y+box.height*.5)
     await page.mouse.down()
     await page.mouse.move(box.x+box.width*.84,box.y+box.height*.5,{steps:4})
     await page.mouse.up()
     await page.waitForTimeout(150)
     assert.ok(!before.equals(await canvas.screenshot()))
     await click('front')
     await click('frame',1)
     await screenshot('detail')
   }
   await click('gender',1)
   assert.equal(await control('hair',2).textContent(),'双丸子')
   await click('hair',2)
   await click('color',3)
   await click('outfit',1)
   await click('pose',3)
   await check('frame',1)
   assert.equal(await modal.locator('.fit-info span').textContent(),'口型演示 · '+pack)
   if(phone)await screenshot('phone')
   await click('pose',2)
   await check('frame',0)
   if(phone){
     await page.setViewportSize({width:844,height:390})
     await screenshot('horiz')
     await page.setViewportSize({width:320,height:568})
     await screenshot('small')
     await page.setViewportSize({width:390,height:844})
   }
   await click('pose',1)
   await click('frame',1)
   await check('frame',1)
   await click('restore')
   for(const k of ['frame','gender','hair','color','outfit','pose'])await check(k,0)
   for(const [k,i] of [['gender',1],['hair',2],['color',3],['outfit',1]])await click(k,i)
   await click('apply')
   await closed()
   const lobby=async()=>{
     assert.equal(await page.locator('[data-gender=female]').getAttribute('aria-pressed'),'true')
     assert.equal(await page.locator('#hair25 b').textContent(),'双丸子')
     assert.equal(await page.locator('#outfit25 b').textContent(),'运动')
     assert.equal(await page.locator('#colors button').nth(3).getAttribute('aria-pressed'),'true')
   }
   await lobby()
   await enter()
   await check('hair',2)
   await click('gender',0)
   await page.keyboard.press('Escape')
   await closed()
   await lobby()
   if(!tier){
     // Simulate an outstanding request, cancel before its body can reach the renderer.
     await page.route('**/students.glb',r=>new Promise(resolve=>setTimeout(resolve,800)).then(()=>r.continue()).catch(()=>{}))
     await enter()
     await click('close')
     await closed()
     assert.ok(await page.evaluate(()=>calls28.loads.slice(-2).every(signal=>signal.aborted)))
     await page.evaluate(()=>window.blockGL28=true)
     await enter()
     assert.ok(await modal.locator('.fit-failed').isVisible())
     await click('close')
     await closed()
   }
   console.log(pack,await page.evaluate(()=>({draws:calls28.draws,released:calls28.contexts.length,mic:calls28.mic})))
   await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('OK • 试衣间 · 3 档资源、桌面和触控、保存/还原/取消、口型无麦克风、加载取消、显存释放及无 WebGL 退化')
}finally{
 await browser?.close()
 await app.close()
}
