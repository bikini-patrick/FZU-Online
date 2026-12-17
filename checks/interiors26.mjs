// Offline render validation. No game server, storage or user browser profile.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}catch{pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{
   const name=new URL(r.request().url()).pathname
   if(name==='/')return r.fulfill({contentType:'text/html',body:'<canvas></canvas>'})
   if(['/indoors.mjs','/buildings.mjs'].includes(name))return r.fulfill({contentType:'text/javascript',body:readFileSync(new URL('../public'+name,import.meta.url))})
   return r.abort()
 })
 await page.goto('http://localhost/')
 const result=await page.evaluate(async previews=>{
   const c=document.querySelector('canvas')
   const g=c.getContext('webgl2',{preserveDrawingBuffer:true,antialias:true})
   const {createRooms}=await import('./indoors.mjs')
   let bytes=0
   const send=g.bufferData.bind(g)
   g.bufferData=(k,a,...rest)=>{bytes+=a.byteLength;return send(k,a,...rest)}
   const room=createRooms(g),images={},shots={},total=bytes
   g.getParameter=()=>{throw Error('blocking state query during draw')}
   const {sin,cos,PI}=Math
   for(const name of ['tea','mart','dorm','food']){
     for(const key of (name==='dorm'?['0','1','2','3']:name==='food'?['food','rose']:['wide','touch','close','dark'])){
       const touch=key==='touch',close=key==='close',dark=key==='dark'
       c.width=touch?390:960;c.height=touch?844:540
       const w=(touch?.78:.635)*c.width/c.height
       const eye=close?[-2.08,.12,2.02]:[0,-6.95,1.82]
       const az=close?1.212:PI/2,alt=name==='food'?0:close?-.097:-.096
       const f=[cos(az)*cos(alt),sin(az)*cos(alt),sin(alt)]
       const r=[sin(az),-cos(az),0],u=[-cos(az)*sin(alt),-sin(az)*sin(alt),cos(alt)]
       const vp=new Float32Array(16)
       for(let j=0;j<3;j++){
         vp[j*4]=r[j]/w;vp[j*4+1]=u[j]*c.width/c.height/w
         vp[j*4+2]=f[j]*6500.12/6499.88;vp[j*4+3]=f[j]
       }
       for(let j=0;j<4;j++)vp[12+j]=-vp[j]*eye[0]-vp[j+4]*eye[1]-vp[j+8]*eye[2]
       vp[14]-=.24
       room(name,vp,eye,dark?22:10,{weather:dark?'rain':'sunny',decor:Number(key),site:key})
       const label=name+'-'+key
       if(g.getError())throw Error('WebGL '+label)
       const pixels=new Uint8Array(c.width*c.height*4)
       g.readPixels(0,0,c.width,c.height,g.RGBA,g.UNSIGNED_BYTE,pixels)
       let min=255,max=0,avg=0
       for(let i=0;i<pixels.length;i+=4){
         const l=(pixels[i]+pixels[i+1]+pixels[i+2])/3
         min=Math.min(min,l);max=Math.max(max,l);avg+=l
       }
       if(max-min<72)throw Error('insufficient contrast '+label)
       images[label]={light:Math.round(avg*4/pixels.length),fingerprint:pixels.reduce((k,n)=>Math.imul(k^n,16777619),2166136261)>>>0}
       if(previews)shots[label]=c.toDataURL('image/jpeg',.95).split(',')[1]
     }
   }
   if(total!==bytes)throw Error('Style change uploaded geometry')
   return {bytes,images,shots}
 },!!process.argv[2])
 assert.deepEqual(errors,[])
 assert.equal(Object.keys(result.images).length,14)
 for(const id of ['tea','mart'])assert(result.images[id+'-wide'].light>result.images[id+'-dark'].light)
 assert.equal(new Set(Object.values(result.images).map(a=>a.fingerprint)).size,14)
 if(process.argv[2]){
   mkdirSync(process.argv[2],{recursive:true})
   for(const [label,data] of Object.entries(result.shots))writeFileSync(join(process.argv[2],label+'.jpg'),Buffer.from(data,'base64'))
 }
 console.log('PASS 14 distinct indoor frames · WebGL · two shops, four dorm styles, two canteens · static bytes',result.bytes)
}finally{await browser.close()}
