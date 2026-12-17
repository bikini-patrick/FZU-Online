// Offline WebGL regression. No screenshots, network traffic or server needed.
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const req=createRequire(import.meta.url)
const pw=(()=>{try{return req('playwright')}catch{return req(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}})()
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try {
 const p=await browser.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',route=>{
   const u=new URL(route.request().url())
   if(u.origin!=='http://localhost')return route.abort()
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<canvas width="420" height="420"></canvas>'})
   if(!/^\/[a-zA-Z0-9_-]+\.mjs$/.test(u.pathname))return route.abort()
   return route.fulfill({contentType:'text/javascript',body:readFileSync(new URL('../public'+u.pathname,import.meta.url))})
 })
 await p.goto('http://localhost/')
 const out=await p.evaluate(async()=>{
   const {createActors}=await import('./avatar.mjs')
   const g=document.querySelector('canvas').getContext('webgl2',{antialias:true,preserveDrawingBuffer:true})
   g.enable(g.DEPTH_TEST)
   g.depthFunc(g.LEQUAL)
   const draw=createActors(g)
   const upload=g.bufferData.bind(g)
   let soles,palms,lids
   const eq=(a,b)=>Math.abs(a-b)<.00001
   g.bufferData=function(target,data,usage,start,size){
     if(usage===g.STREAM_DRAW&&data instanceof Float32Array&&size%20===0){
       for(let i=start;i<start+size;i+=20){
         const dims=(x,y,z)=>eq(data[i+3],x)&&eq(data[i+7],y)&&eq(data[i+11],z)
         if(dims(.143,.0705,.02))soles.push({x:data[i+12],y:data[i+13],tilt:data[i+2]})
         if(dims(.043,.024,.0435))palms.push(Array.from(data.subarray(i+12,i+15)))
         if(data[i+15]<-3.5)lids.push(-4-data[i+15])
       }
     }
     return upload(...arguments)
   }
   const a={id:'a',gender:'male',x:0,y:0,z:0,az:0,color:0,stair:0}
   function frame(t,list,heightAt){
     soles=[];palms=[];lids=[]
     const k=list.length===1?2/.38:.8,h=list.length===1?1.596:.86
     const vp=new Float32Array([0,0,-.25,0,k,0,0,0,0,k,0,0,0,-h*k,0,1])
     g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
     draw(vp,list,t,[2,0,h],{quality:2,sunDir:[.69,-.28,.79],pack28:{tier:2},heightAt})
     return {soles,palms,lids}
   }
   const eye=[]
   for(const dt of [-.04,.037,.09,.24]){
     const {lids}=frame(8.14-2.4*1.73+dt,[a])
     const px=new Uint8Array(240*64*4)
     g.readPixels(90,178,240,64,g.RGBA,g.UNSIGNED_BYTE,px)
     let dark=0
     for(let i=0;i<px.length;i+=4)if(px[i]+px[i+1]+px[i+2]<210&&px[i+3])dark++
     eye.push({dark,lids})
   }
   const slope=frame(5,[{...a,z:1}],x=>1+.25*x).soles
   const pair=[{...a,duo:'hand',partner:'b',y:-.41,moving:true,leading:true,handSide:1},
     {...a,id:'b',duo:'hand',partner:'a',gender:'female',y:.41,moving:true,leading:false,handSide:-1}]
   frame(5.1,pair)
   const samples=[5.18,5.24,5.36].map((t,i)=>frame(t,i===1?[...pair].reverse():pair))
   return {eye,slope,samples,err:g.getError()}
 })
 assert.deepEqual(errors,[])
 assert.equal(out.err,0)
 const [open,part,closed,again]=out.eye
 assert.ok(part.lids.some(n=>Math.abs(n-.5)<1e-4),JSON.stringify(out.eye))
 assert.ok(open.dark>part.dark&&part.dark>closed.dark&&again.dark>part.dark,JSON.stringify(out.eye))
 assert.equal(out.slope.length,2)
 for(const s of out.slope)assert.ok(Math.abs(s.tilt-.25/Math.hypot(1,.25))<.001,JSON.stringify(out.slope))
 for(const {soles,palms} of out.samples){
   assert.equal(soles.length,4)
   soles.sort((a,b)=>a.y-b.y)
   assert.ok(Math.abs(soles[0].x-soles[3].x)<1e-4&&Math.abs(soles[1].x-soles[2].x)<1e-4,JSON.stringify(soles))
   assert.equal(palms.length,2)
   assert.ok(Math.hypot(...palms[0].map((x,i)=>x-palms[1][i]))<.031)
 }
 assert.ok(out.samples.some(({soles})=>Math.abs(soles[0].x-soles[1].x)>.1))
 console.log('WebGL actor checks passed',out.eye.map(x=>x.dark),out.slope.map(x=>x.tilt))
}finally{await browser.close()}
