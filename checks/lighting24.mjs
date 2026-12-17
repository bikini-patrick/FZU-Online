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
   const draw=(await import('./avatar.mjs')).createActors
   const field=draw(g,w.actorLight),plain=draw(g)
   g.canvas.width=448;g.canvas.height=320
   const W=g.canvas.width,H=g.canvas.height
   function render(q,hour,x,y,inside=false){
     const opt={...dateLight(hour),quality:q,weather:'sunny',time:14,hour,inside}
     const z=Math.max(0,w.height(x,y))
     const eye=[x+2.41,y,z+1.05]
     g.viewport(0,0,W,H)
     const vp=w.render(eye,Math.PI,-.066,.78,.56,opt.sunDir,false,opt)
     const map=w.actorLight(),fb=g.getParameter(g.FRAMEBUFFER_BINDING)
     if(!map||!g.isTexture(map.atlas)||!g.isTexture(map.depth)||fb!==null)throw Error('no valid campus light field')
     // Clear the campus color/depth but retain its shadow maps and light atlas.
     // No geometry difference can contribute to this comparison.
     function read(draw){
       g.clearColor(.25,.25,.25,1)
       g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
       draw(vp,[{id:'p',color:0,x,y,z,az:0,gender:'male',jump:0}],.75,eye,opt)
       if(g.getError()!==g.NO_ERROR||g.isContextLost()||g.getParameter(g.ACTIVE_TEXTURE)!==g.TEXTURE0||
          !g.getParameter(g.DEPTH_WRITEMASK)||g.isEnabled(g.BLEND))throw Error('actor WebGL state')
       const data=new Uint8Array(W*H*4)
       g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,data)
       return data
     }
     const a=read(field),b=read(plain)
     let change=0,dark=0,light=0
     for(let i=0;i<a.length;i+=4){
       const d=a[i]-b[i]+a[i+1]-b[i+1]+a[i+2]-b[i+2]
       if(Math.abs(d)>3)change++
       if(d < -3)dark++
       if(d > 3)light++
     }
     return {q,hour,x,y,change,dark,light}
   }
   const result=[]
   for(const [x,y] of [[269.129,137.814],[248,129],[230,128],[253.6,147.2],[639.94,244],[388,178],[237.5,117.4]]){
     result.push(render(2,10,x,y),render(2,22,x,y))
   }
   return {result,low:render(0,10,230,128),interior:render(2,10,230,128,true),
     restored:render(1,10,230,128)}
 })
 console.log(result)
 assert.equal(result.low.change,0)
 assert.equal(result.interior.change,0)
 assert(result.result.some(v=>v.hour===10&&v.dark>100),'No receive shadow')
 assert(result.result.some(v=>v.hour===22&&v.light>100),'No lamp bounce')
 assert.deepEqual(errors,[])
 console.log('PASS daylight attenuation, lamp spill, indoor & economy fallback and GL state')
}finally{await browser.close();await app.close()}
