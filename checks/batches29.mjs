// Probe actual draw calls, independently of the selected resource tier.
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createLan} from '../server.mjs'
const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}
catch{pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const app=createLan()
let browser
try{
  const port=await app.listen(0,'127.0.0.1')
  browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  for(const touch of [false,true]){
    const page=await browser.newPage(touch?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{})
    await page.route('**/__batch29__',r=>r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,"><canvas id="scene" width="640" height="360"></canvas>'}))
    await page.goto('http://127.0.0.1:'+port+'/__batch29__')
    const result=await page.evaluate(async()=>{
      const {g,loadCampus}=await import('./world.mjs')
      const {createPack28}=await import('./packs28.mjs')
      const {dateLight}=await import('./options.mjs')
      const w=await loadCampus(()=>{}),manager=createPack28(g)
      await manager.select(1)
      const draw=g.drawArrays.bind(g),use=g.useProgram.bind(g),src=g.shaderSource.bind(g)
      let active=false,draws=0,other=0,attempts=0
      const known=new Map()
      g.useProgram=function(p){
        if(p&&!known.has(p))known.set(p,g.getAttribLocation(p,'bakedUV')===5)
        active=known.get(p)
        use(p)
      }
      g.drawArrays=function(...args){
        if(active){
          if(!g.getVertexAttrib(5,g.VERTEX_ATTRIB_ARRAY_ENABLED))throw Error('Missing UV')
          draws++
        }else other++
        draw(...args)
      }
      const library=[253.04,134.42,2.5,-2.82,.292],remote=[-950,900,10,2.5,0]
      function render([x,y,z,a,p],enabled,q=2){
        draws=other=0
        const o={...dateLight(10),hour:10,time:12,quality:q,weather:'sunny',pack28:manager.active,bake29:enabled}
        w.render([x,y,z],a,p,.99555,.56,o.sunDir,false,o)
        if(g.getError()!==g.NO_ERROR||g.isContextLost()||w.stats.terrainTier!==1)throw Error('GL or terrain fallback')
        return {img:g.canvas.toDataURL(),draws,other}
      }
      const far=render(remote,true),farBase=render(remote,false)
      const near=render(library,true),base=render(library,false)
      const noUV=await manager.select(1,false)
      const reset=render(library,true)
      if(noUV.bake29||noUV.tier!==1)throw Error('Toggle did not release lightmap')
      await manager.select(1,true)
      const again=render(library,true)
      g.shaderSource=function(shader,code){
        if(code.includes('#define CAMPUS_BAKED29')){
          attempts++
          code+='\n#error Simulated GPU rejection'
        }
        src(shader,code)
      }
      const rejected=render(library,true,1)
      render(library,true,1)
      const lowBase=render(library,false,1)
      g.shaderSource=src
      await manager.select(1,true,false)
      const noExtras=render(library,true)
      if(manager.active.zones30.length||manager.active.ground30||!noExtras.draws)throw Error('Did not unload extension')
      await manager.select(1,true,true)
      const west=manager.active.zones30.find(v=>v.zone==='west')
      const tex=west.texture,first=west.parts[0].slice()
      west.parts[0]=[first[0],first[1]+1,first[2]]
      render(library,true)
      west.parts[0]=first
      if(manager.active.zones30.length!==1||w.stats.zoneCount30!==1||g.isTexture(tex))throw Error('Failed zone not retired')
      await manager.select(1,true,true)
      const restored=render(library,true)
      if(w.stats.zoneCount30!==2||restored.img!==near.img)throw Error('Same tier repair failed')
      await manager.select(1,true,false)
      const interrupted=manager.select(1,true,true)
      await manager.select(1,true,false)
      await interrupted
      if(manager.active.ground30||manager.active.zones30.length||render(library,true).img!==noExtras.img)throw Error('Superseded loads leaked')
      manager.dispose()
      return {coarse:matchMedia("(pointer:coarse)").matches,far:far.draws,near:near.draws,other:near.other,disabled:base.draws,
        farEqual:far.img===farBase.img,nearDifferent:near.img!==base.img,
        reset:!reset.draws&&reset.img===base.img,reloaded:again.img===near.img&&again.draws===near.draws,
        fallback:rejected.img===lowBase.img&&rejected.draws===0,attempts}
    })
    console.log(result)
    assert.equal(result.coarse,touch)
    assert.ok(result.near>0&&result.near<=238&&result.other>0)
    assert.equal(result.far+result.disabled,0)
    for(const id of ['farEqual','nearDifferent','reset','reloaded','fallback'])assert.equal(result[id],true,id)
    assert.equal(result.attempts,1)
    await page.close()
    console.log(touch?'touch':'desktop','PASS receiver draws, distance culling, UV teardown and reload, shader rejection, region mismatch, retry and cancellation')
  }
}finally{await browser?.close();await app.close()}
