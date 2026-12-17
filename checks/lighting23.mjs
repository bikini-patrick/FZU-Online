// Isolated WebGL integration tests. Run from project root, no production save or port.
import {createLan} from '../server.mjs'
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}catch{pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const app=createLan()
const port=await app.listen(0,'127.0.0.1')
const url='http://127.0.0.1:'+port+'/'
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function client(touch=false){
 const p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1080,height:720},hasTouch:touch,isMobile:touch})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||/INVALID_/.test(m.text()))errors.push(m.text())})
 p.setDefaultTimeout(18000)
 await p.goto(url)
 return p
}
try{
 const p=await client()
 const result=await p.evaluate(async()=>{
   const {g,loadCampus}=await import('./world.mjs')
   const w=await loadCampus(()=>{})
   const {dateLight}=await import('./options.mjs')
   const post=(await import('./finish.mjs')).makeFinish(g)
   g.canvas.width=560;g.canvas.height=315
   const capture=new Set(),create=g.createFramebuffer.bind(g)
   g.createFramebuffer=()=>{const f=create();capture.add(f);return f}
   const check=g.checkFramebufferStatus.bind(g)
   let reject=0,skip=0
   g.checkFramebufferStatus=target=>{
     if(skip>0){skip--;return check(target)}
     if(reject>0){reject--;return g.FRAMEBUFFER_UNSUPPORTED}
     return check(target)
   }
   let count=0
   const alive=()=>[...capture].filter(f=>g.isFramebuffer(f)).length
   const draw=(quality,settings={},hour=10,x=258.051)=>{
     const o={...dateLight(hour),quality,weather:'sunny',time:13,hour,...settings}
     w.render([x,136.764,2.4],-2.8501,.2794,.96,.54,o.sunDir,false,o)
     post(quality,g.canvas.width,g.canvas.height,o)
     const e=g.getError()
     if(e||g.isContextLost()||g.getParameter(g.FRAMEBUFFER_BINDING)!==null||g.getParameter(g.ACTIVE_TEXTURE)!==g.TEXTURE0||
        !g.isEnabled(g.DEPTH_TEST)||!g.getParameter(g.DEPTH_WRITEMASK))throw Error('state after pass '+count+' '+e)
     count++
   }
   const pixels=()=>{
     const data=new Uint8Array(g.canvas.width*g.canvas.height*4)
     g.readPixels(0,0,g.canvas.width,g.canvas.height,g.RGBA,g.UNSIGNED_BYTE,data)
     return data
   }
   const delta=(a,b)=>a.reduce((n,c,i)=>n+(Math.abs(c-b[i])>1?1:0),0)
   const demand=(pass,msg)=>{if(!pass)throw Error(msg+': '+JSON.stringify({alive:alive(),stats:w.stats}))}
   // One low-cost far shadow remains active. Prepass, framebuffer and colour state must survive toggles.
   draw(2)
   demand(alive()===4&&w.stats.nearSize===1536,'missing high settings')
   const initial=pixels(),before=w.stats.nearUpdates
   draw(2,{film:false})
   const colour=delta(initial,pixels())
   demand(colour>15000&&w.stats.nearUpdates===before,'colour switch or cache')
   draw(2,{nearShadow:false})
   demand(alive()===3&&!w.stats.nearSize,'near framebuffer retained')
   draw(0)
   demand(alive()===1&&w.stats.farSize===768,'low did not discard bloom or near')
   draw(3,{bloom:false},21)
   const night=pixels()
   draw(3,{},21)
   const glow=delta(night,pixels())
   demand(glow>5,'no glow on bright areas')
   draw(3)
   demand(alive()===4&&w.stats.nearSize===2048,'ultra')
   draw(3,{},10,263)
   demand(w.stats.nearUpdates===before+2,'near cache did not refresh on movement')
   draw(0)
   // Fail a far allocation. The smaller substitute remains cached until the preset changes.
   reject=1;draw(2,{nearShadow:false,bloom:false})
   demand(w.stats.farSize===768&&alive()===1,'missing fallback')
   let mark=capture.size
   draw(2,{nearShadow:false,bloom:false})
   demand(mark===capture.size,'far map reallocated repeatedly')
   // Dual shading first resizes the far map to 1792. Fail the subsequent near map only.
   skip=1;reject=1;draw(2,{bloom:false})
   demand(w.stats.farSize===1792&&!w.stats.nearSize&&alive()===1,'near map failure did not fall back')
   mark=capture.size;draw(2,{bloom:false})
   demand(mark===capture.size,'failed maps retried')
   draw(1);draw(2)
   demand(w.stats.nearSize===1536&&alive()===4,'retry after quality change')
   g.canvas.width=321;g.canvas.height=569;draw(2)
   demand(alive()===4&&g.getParameter(g.VIEWPORT)[3]===569,'portrait resize')
   draw(0)
   draw(2,{nearShadow:false,bloom:false})
   reject=1
   // A new postprocessor sees a failed colour framebuffer and still draws the main pass.
   const second=(await import('./finish.mjs')).makeFinish(g)
   second(2,321,569,{})
   demand(!g.getError()&&g.getParameter(g.FRAMEBUFFER_BINDING)===null&&alive()===1,'glow fallback')
   return {count,colour,glow,active:alive()}
 })
 console.log('PASS shader switches, framebuffers, allocation fallback, resize, cache',result)
 await p.close()
 const desk=await client()
 const press=key=>desk.locator('[data-value="'+key+'"]').first().click()
 const on=key=>desk.locator('[data-value="'+key+'"]').first().getAttribute('aria-pressed')
 await desk.click('#settings')
 await press('3');await press('film');await press('nearShadow');await press('bloom');await press('meter')
 await desk.reload()
 await desk.click('#settings')
 for(const k of ['film','nearShadow','bloom'])assert.equal(await on(k),'false')
 assert.equal(await on('meter'),'true')
 for(const k of ['film','nearShadow','bloom'])await press(k)
 await press('1')
 assert(await desk.locator('[data-value="nearShadow"]').isDisabled())
 await press('2')
 assert.equal(await on('nearShadow'),'true')
 await desk.click('#close');await desk.fill('#name','小榕');await desk.click('#enter')
 await desk.locator('#meter23').filter({hasText:'FPS'}).waitFor()
 await desk.screenshot({path:'checks/meter23.jpg',quality:89})
 await desk.click('#menu');await desk.click('[data-action="settings"]')
 await press('meter');await desk.click('#close')
 await desk.locator('#meter23').waitFor({state:'hidden'})
 assert.equal(await desk.evaluate(()=>document.querySelector('#scene').getContext('webgl2').getError()),0)
 await desk.close()
 const touch=await client(true)
 await touch.tap('#settings')
 await touch.tap('[data-action="quality"][data-value="3"]')
 for(const key of ['bloom','nearShadow'])assert(await touch.locator('[data-value="'+key+'"]').isDisabled())
 assert.equal(await touch.locator('[data-value="film"]').getAttribute('aria-pressed'),'true')
 assert(await touch.evaluate(()=>document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth+1))
 await touch.screenshot({path:'checks/settings-touch23.jpg',quality:90})
 await touch.close()
 assert.deepEqual(errors,[])
 console.log('PASS desktop settings, restore, meter, phone layout and coarse-pointer limits')
}finally{await browser.close();await app.close()}
