// Run with node checks/lighting29.mjs. A real room on loopback, no player save.
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createLan} from '../server.mjs'

const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}
catch{pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}

const app=createLan(),errors=[],requests=[]
const expand='[data-action=toggle][data-value=all30]'
const asset=/\/(?:bakes29|bakes30|rooms30)\/[^?]+\.(?:bin|webp)(?:\?.*)?$/
const pick=t=>'[data-action=pack28][data-value="'+t+'"]'
const toggle='[data-action=toggle][data-value=bake29]'
let browser,page
const click=s=>page.locator(s).click()
async function settings(){
  await click('#menu')
  await click('[data-action=settings]')
}
async function leave(){
  await click('#close')
  await click('#menu')
  await click('[data-action=quit]')
  await page.locator('#welcome').waitFor({state:'visible'})
  assert.equal(await page.evaluate(async()=>(await import('./play.mjs')).currentPack28()),null)
  await checkGL()
}
async function checkGL(){
  assert.deepEqual(await page.evaluate(()=>{
    const gl=document.querySelector('#scene').getContext('webgl2')
    return [gl.isContextLost(),gl.getError()]
  }),[false,0])
  assert.deepEqual(errors,[])
}
async function rendered(pack,baked=pack){
  // The requested setting can change before the texture reaches a rendered frame.
  // Wait for a fresh frame after the pack manager has acknowledged this selection.
  await page.waitForFunction(t=>seen29.state?.phase==='ready'&&seen29.state.wanted===t,pack)
  const start=await page.evaluate(()=>seen29.frame)
  try{
    await page.waitForFunction(({start,pack,baked})=>seen29.frame>=start+2&&
      seen29.state?.tier===pack&&seen29.terrain===pack&&seen29.baked===baked,{start,pack,baked})
  }catch(e){
    console.error('Wanted', {pack,baked},'observed',await page.evaluate(()=>window.seen29),requests,errors)
    throw e
  }
  await checkGL()
}

try{
  const port=await app.listen(0,'127.0.0.1')
  browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-renderer-backgrounding']})
  page=await browser.newPage({viewport:{width:1100,height:710},deviceScaleFactor:1,serviceWorkers:'block'})
  page.setDefaultTimeout(45000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
    if(/INVALID_|OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE|GL_INVALID|WebGL: CONTEXT_LOST/.test(m.text()))errors.push(m.text())
  })
  page.on('request',r=>{if(asset.test(r.url()))requests.push(new URL(r.url()).pathname)})
  await page.addInitScript(()=>{
    localStorage.setItem('fzu-look-23',JSON.stringify({quality:2,auto:false,sound:false}))
    window.seen29={frame:0}
    window.addEventListener('fzu-resources',e=>{
      const {tier,wanted,phase}=e.detail
      seen29.state={tier,wanted,phase,indoor:e.detail.indoor,zones:e.detail.zoneCount30,ground:e.detail.ground30}
    })
  })
  // Instrument only this temporary page. Observe the end of the actual campus
  // pass, never modify the renderer, the resource decision or the network state.
  await page.route('**/world.mjs',async route=>{
    const response=await route.fetch()
    const src=await response.text()
    const body=src.replace(/^([ \t]*)return vp\b/m,(_line,indent)=>indent+
      'window.seen29.frame++;window.seen29.zones=stats.zoneCount30;window.seen29.baked=stats.bakeTier29;window.seen29.terrain=stats.terrainTier;return vp')
    if(body===src)errors.push('Cannot find the end of world.render')
    await route.fulfill({response,body})
  })
  await page.goto('http://127.0.0.1:'+port+'/')
  await page.fill('#name','榕树')
  await click('#settings')
  await click(pick(1))
  await click('#close')
  await click('#fitting28')
  await page.locator('#fit28 .fit-info span').filter({hasText:'实时预览 · HD'}).waitFor()
  await click('#fit28 [data-fit28=close]')
  await page.locator('#fit28').waitFor({state:'detached'})
  await click('#settings')
  await click(pick(0))
  await click('#close')
  await click('#enter')
  await page.locator('#game').waitFor({state:'visible'})
  await rendered(0)
  assert.deepEqual(requests,[])
  console.log('PASS lobby, HD fitting and standard room make no lightmap or UV requests')

  await settings()
  await click(pick(1))
  await rendered(1)
  assert.deepEqual([...new Set(requests)].sort(),['/bakes29/hd.webp','/bakes29/uv.bin','/bakes30/east/hd.webp','/bakes30/east/uv.bin','/bakes30/ground.webp','/bakes30/west/hd.webp','/bakes30/west/uv.bin'])
  async function areas(count,ground){
    await rendered(1)
    assert.deepEqual(await page.evaluate(()=>[seen29.zones,seen29.state.zones,seen29.state.ground]),[count,count,ground])
  }
  await areas(2,true)
  assert.match(await page.innerText('#packState28'),/全校园/)
  const initial=requests.length
  await click(expand)
  await areas(0,false)
  assert.equal(requests.length,initial)
  const missing=/\/bakes30\/(west\/hd|ground)\.webp$/
  await page.route(missing,r=>r.fulfill({status:404,body:''}))
  await click(expand)
  await areas(1,false)
  assert.match(await page.innerText('#packState28'),/部分区域/)
  await page.unroute(missing)
  await click(expand)
  await areas(0,false)
  await click(expand)
  await areas(2,true)
  assert.ok(requests.slice(initial).every(s=>s.startsWith('/bakes30/')))
  console.log('PASS standard and fitting request no zone maps, partial region outage retains east and base, expansion toggles reuse landmark assets')
  assert.match(await page.innerText(toggle),/地标烘焙/)
  assert.equal(await page.getAttribute(toggle,'aria-pressed'),'true')
  for(const enabled of [false,true]){
    await click(toggle)
    assert.equal(await page.getAttribute(toggle,'aria-pressed'),String(enabled))
    await rendered(1,+enabled)
    assert.equal(await page.isDisabled(expand),!enabled)
    assert.equal(await page.evaluate(()=>seen29.zones),enabled?2:0)
  }
  await click('#close')
  await click('#mini')
  await click('[data-action=travel][data-value=food]')
  await page.locator('#quick').filter({hasText:'进入紫荆园食堂'}).waitFor()
  await page.keyboard.press('e')
  const indoor=async mode=>page.waitForFunction(m=>seen29.state?.phase==='ready'&&seen29.state.indoor===m,mode)
  await indoor('lit')
  assert.deepEqual(requests.filter(s=>s.startsWith('/rooms30/')),['/rooms30/food.bin'])
  await settings()
  assert.match(await page.innerText('#packState28'),/室内烘焙/)
  await click(expand)
  await indoor('base')
  assert.match(await page.innerText('#packState28'),/室内基础光照/)
  await click(expand)
  await indoor('lit')
  await checkGL()
  await click('#close')
  await page.keyboard.press('q')
  await indoor(null)
  await areas(2,true)
  console.log('PASS real campus travel, HD food room, indoor switch, return to full campus')
  await settings()
  await click(pick(2))
  await rendered(2)
  assert.ok(requests.includes('/bakes29/ultra.webp'))
  console.log('PASS HD enabled by default, off and on in the same room, Ultra loaded')

  // Change one byte without changing the size. The original HD terrain must
  // survive a failed integrity check of the independent lighting layer.
  const bad=/\/bakes29\/hd\.webp(?:\?.*)?$/
  let damaged=0
  await page.route(bad,async route=>{
    const response=await route.fetch()
    const body=Buffer.from(await response.body())
    body[body.length>>1]^=1
    damaged++
    await route.fulfill({response,body})
  })
  await click(pick(1))
  await rendered(1,0)
  assert.ok(damaged>0)
  assert.match(await page.innerText('#packState28'),/基础光照/)
  await page.unroute(bad)
  await leave()
  console.log('PASS damaged lightmap retains HD, fallback is visible, clean exit')

  await click('#enter')
  await page.locator('#game').waitFor({state:'visible'})
  await rendered(1)
  await settings()
  await click(pick(0))
  await rendered(0)
  await leave()
  console.log('PASS recovered HD on re-entry, standard reset and WebGL state')

  // The optional request never finishes on its own. Only accelerate its 18 s
  // deadline on this page. Leave the main pack and connection timers intact.
  await click('#settings')
  await click(pick(1))
  await click('#close')
  await page.evaluate(()=>{
    const fetch0=window.fetch,timer0=window.setTimeout
    const stalled=seen29.stalled={requested:false,expired:false,aborted:false}
    window.setTimeout=(fn,ms,...args)=>{
      if(ms!==18000)return timer0(fn,ms,...args)
      return timer0(()=>{stalled.expired=true;fn(...args)},200)
    }
    window.fetch=(input,options)=>{
      if(new URL(input.url??input,location.href).pathname!=='/bakes29/hd.webp')return fetch0(input,options)
      stalled.requested=true
      return new Promise((_,reject)=>{
        options.signal.addEventListener('abort',()=>{
          stalled.aborted=true
          reject(new DOMException('Simulated stalled lightmap','AbortError'))
        },{once:true})
      })
    }
    window.restore29=()=>{window.fetch=fetch0;window.setTimeout=timer0}
  })
  try{
    await click('#enter')
    await page.locator('#game').waitFor({state:'visible'})
    await rendered(1,0)
    assert.deepEqual(await page.evaluate(()=>seen29.stalled),{requested:true,expired:true,aborted:true})
    await settings()
    assert.match(await page.innerText('#packState28'),/基础光照/)
    await leave()
    console.log('PASS timed-out lightmap aborts independently, HD room stays playable and exits cleanly')
  }finally{
    await page.evaluate(()=>window.restore29())
  }
}finally{
  await browser?.close()
  await app.close()
}
