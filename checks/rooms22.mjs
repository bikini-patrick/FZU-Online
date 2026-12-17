// Offline render validation. No game server, storage or user browser profile.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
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
 const result=await page.evaluate(async preview=>{
   const c=document.querySelector('canvas')
   const g=c.getContext('webgl2',{preserveDrawingBuffer:true,antialias:true})
   const {createRooms}=await import('./indoors.mjs')
   let bytes=0
   const send=g.bufferData.bind(g)
   g.bufferData=(k,a,...rest)=>{bytes+=a.byteLength;return send(k,a,...rest)}
   const room=createRooms(g),images={}
   g.getParameter=()=>{throw Error('blocking state query during draw')}
   const {sin,cos,PI}=Math
   for(const name of ['foyer','gallery','stacks','study','food','dorm','class']){
     for(const key of ['wide','touch','close','dark']){
       const touch=key==='touch',close=key==='close',dark=key==='dark'
       c.width=touch?390:960;c.height=touch?844:540
       const w=(touch?.78:.635)*c.width/c.height
       const eye=close?[-2.08,.12,2.02]:[0,-6.95,1.82]
       const az=close?1.118:PI/2,alt=close?-.097:-.23
       const f=[cos(az)*cos(alt),sin(az)*cos(alt),sin(alt)]
       const r=[sin(az),-cos(az),0],u=[-cos(az)*sin(alt),-sin(az)*sin(alt),cos(alt)]
       const vp=new Float32Array(16)
       for(let j=0;j<3;j++){
         vp[j*4]=r[j]/w;vp[j*4+1]=u[j]*c.width/c.height/w
         vp[j*4+2]=f[j]*6500.12/6499.88;vp[j*4+3]=f[j]
       }
       for(let j=0;j<4;j++)vp[12+j]=-vp[j]*eye[0]-vp[j+4]*eye[1]-vp[j+8]*eye[2]
       vp[14]-=.24
       room(name,vp,eye,dark?22:10,{weather:dark?'rain':'sunny'})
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
       images[label]=Math.round(avg*4/pixels.length)
       if(preview===label)return c.toDataURL('image/jpeg',.94)
     }
   }
   return {bytes,images}
 },process.argv[2])
 assert.deepEqual(errors,[])
 if(typeof result==='string')console.log(result)
 else{
   assert.equal(Object.keys(result.images).length,28)
   for(const id of ['foyer','gallery','stacks']){
     assert(result.images[id+'-wide']>result.images[id+'-dark'])
   }
   console.log('PASS 7 indoor rooms × 4 camera/light combinations',result)
 }
}finally{await browser.close()}

