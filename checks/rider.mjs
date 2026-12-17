// Render isolated frames in Chromium. All requests are served from memory.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync,existsSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {animateRide,pedalPoint} from '../public/rider.mjs'
const require=createRequire(import.meta.url)
let lib
try {lib=require('playwright')}catch{lib=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const pose={seed:0}
animateRide(pose,{bike:false},0)
assert.equal(pose.mounted,0)
const actor={bike:true,steer:1,speed:6,pedal:true}
animateRide(pose,actor,.2)
assert.equal(pose.mounted,.5)
animateRide(pose,actor,.2)
assert.equal(pose.mounted,1)
assert(pose.turn<0&&pose.lean>0)
const crank=pose.crank,wheel=pose.wheel
assert(Math.abs(crank-.4*6/.321/2.68)<1e-6)
animateRide(pose,{...actor,brake:true},.1)
assert.equal(pose.crank,crank)
assert.notEqual(pose.wheel,wheel)
animateRide(pose,{...actor,pedal:false},.1)
assert.equal(pose.crank,crank)
for(let i=0;i<180;i++) {
  const left=pedalPoint(pose,1),right=pedalPoint(pose,-1)
  assert(Math.abs(left[0]+right[0]+.18)<1e-6&&Math.abs(left[2]+right[2]-.692)<1e-6)
  for(const [x,y,z] of [left,right]) {
    assert(z>.2)
    assert(Math.hypot(x-.034+.185,z+.116-.798)<.476)
  }
  animateRide(pose,actor,.01)
}
animateRide(pose,{bike:false},.4)
assert.equal(pose.mounted,0)
const browser=await lib.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 const files=new Map(['skin28','body28','face28','avatar','rider','sky','indoors','animals','buildings','props22'].filter(f=>existsSync(new URL('../public/'+f+'.mjs',import.meta.url))).map(f=>['/'+f+'.mjs',readFileSync(new URL('../public/'+f+'.mjs',import.meta.url))]))
 await page.route('**/*',r=>{
  const asset25=new URL(r.request().url()).pathname
  if(['/rig25.mjs','/assets/students25.glb'].includes(asset25))return r.fulfill({contentType:asset25.endsWith('.mjs')?'text/javascript':'model/gltf-binary',body:readFileSync(new URL('../public'+asset25,import.meta.url))})
  const f=new URL(r.request().url()).pathname
  if(files.has(f))return r.fulfill({contentType:'text/javascript',body:files.get(f)})
  if(f==='/')return r.fulfill({contentType:'text/html',body:'<canvas width="660" height="590"></canvas>'})
  return r.abort()
 })
 await page.goto('http://localhost/')
 const result=await page.evaluate(async preview=>{
  const {createActors}=await import('./avatar.mjs'),{createSky}=await import('./sky.mjs'),{createRooms}=await import('./indoors.mjs')
  const cvs=document.querySelector('canvas')
  const gl=cvs.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true})
  const draw=createActors(gl),grade=createSky(gl),room=createRooms(gl)
  const get=gl.getParameter.bind(gl)
  gl.getParameter=()=>{throw Error('synchronous state query during frame')}
  const {sin,cos}=Math
  function matrix(eye,az,alt,width=.48){
   const f=[cos(az)*cos(alt),sin(az)*cos(alt),sin(alt)]
   const r=[sin(az),-cos(az),0],u=[-cos(az)*sin(alt),-sin(az)*sin(alt),cos(alt)]
   const vp=new Float32Array(16), depth=6500.12/6499.88
   for(let j=0;j<3;j++){
     vp[j*4]=r[j]/width;vp[j*4+1]=u[j]*660/590/width
     vp[j*4+2]=f[j]*depth;vp[j*4+3]=f[j]
   }
   for(let i=0;i<4;i++)vp[12+i]=-vp[i]*eye[0]-vp[i+4]*eye[1]-vp[i+8]*eye[2]
   vp[14]-=.24
   return vp
  }
  const outputs={}
  let clock=0
  const sample=(id,az=-Math.PI/2,opt={})=>{
   const inside=opt.inside||false, d=opt.seat?2.72:inside?5.5:2.98, pitch=opt.seat?-.348:inside?-.052:-.174
   const actor={id:'a',x:0,y:0,z:0,bike:!inside,color:0,az:0,prop:'none',speed:0,...opt}
   const at=opt.seat||actor
   const eye=[at.x-d*cos(az)*cos(pitch),at.y-d*sin(az)*cos(pitch),at.z+(opt.pose==='sleep'?.33:1.055)-d*sin(pitch)]
   const vp=matrix(eye,az,pitch,inside?.82:.48)
   const options={inside,quality:opt.quality??3,daylight:opt.daylight??1,weather:opt.weather||'sunny',hour:opt.daylight===0?22:12,sunDir:[.68,-.48,1]}
   gl.viewport(0,0,cvs.width,cvs.height)
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
   gl.clearColor(.74,.81,.84,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   if(inside)room(inside,vp,eye,options.hour,options)
   const roomPixels=opt.seat?new Uint8Array(cvs.width*cvs.height*4):null
   if(roomPixels)gl.readPixels(0,0,cvs.width,cvs.height,gl.RGBA,gl.UNSIGNED_BYTE,roomPixels)
   clock+=.1
   draw(vp,[actor],clock,eye,options)
   if(roomPixels){
     const occupied=new Uint8Array(roomPixels.length)
     gl.readPixels(0,0,cvs.width,cvs.height,gl.RGBA,gl.UNSIGNED_BYTE,occupied)
     let visible=0
     for(let i=0;i<occupied.length;i+=4)if(Math.abs(occupied[i]-roomPixels[i])>24)visible++
     if(visible<1900)throw Error('seated actor hidden in '+id)
   }
   grade(options.hour,options.weather,clock,inside,options)
   if(gl.getError()!==0||get(gl.DEPTH_FUNC)!==gl.LEQUAL||!get(gl.DEPTH_WRITEMASK)||gl.isEnabled(gl.BLEND))throw Error('invalid state after '+id)
   if(!id)return
   const pixels=new Uint8Array(cvs.width*cvs.height*4)
   gl.readPixels(0,0,cvs.width,cvs.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   let total=0,n=0
   for(let k=0;k<pixels.length;k+=4)if(Math.abs(pixels[k]-189)>4||Math.abs(pixels[k+1]-207)>4||Math.abs(pixels[k+2]-214)>4){n++;total+=pixels[k]+pixels[k+1]+pixels[k+2]}
   outputs[id]={n,avg:total/n}
   if(preview===id)outputs.preview=cvs.toDataURL('image/jpeg',.92)
  }
  sample('side',Math.PI/2)
  sample('night',Math.PI/2,{daylight:0})
  sample('three',2.42)
  sample('rear',-.39)
  sample('turn',2.5,{speed:7,steer:.96,pedal:true})
  sample('brake',.14,{brake:true,steer:.22})
  sample('rain',2.61,{weather:'rain'})
  for (let i=0;i<4;i++)sample(i===1?'dismount':'',Math.PI/2,{bike:false})
  sample('walk',Math.PI/2,{bike:false})
  sample('prop',Math.PI/2,{bike:false,prop:'box'})
  for (let i=0;i<4;i++)sample(i===1?'mount':'',Math.PI/2,{bike:true,quality:i})
  for(const id of ['dorm','food','class','study'])sample(id,Math.PI/2,{inside:id,az:Math.PI/2,daylight:id==='class'?0:1})
  for (let i=0;i<4;i++)sample(i===3?'umbrella':'',2.25,{weather:'rain',umbrella:true,parcel:true,charm:true})
  for(const [inside,pose,x,y,z,az,view] of [
    ['food','eat',3.53,-2.626,0,Math.PI/2,.42],
    ['class','sit',3.21,.922,0,Math.PI/2,.1],
    ['study','sit',3.197,-.76,0,0,1.28],
    ['dorm','sleep',4.49,-.923,2.34,-Math.PI/2,.08],
    ['dorm','sit',0,6.31,0,-Math.PI/2,2.22]
  ])sample(inside+'-'+pose,view,{inside,pose,seat:{x,y,z,az},dish:'fishball'})
  return outputs
 },process.argv[2]||'')
 if(process.argv[2])console.log(result.preview)
 else{
   assert(result.side.n>result.walk.n)
   assert(result.night.avg<result.side.avg*.79)
   for(const {n} of Object.values(result))assert(n>8000)
   console.log('PASS: cadence, coasting, braking, steering, reach, transitions, four interiors, WebGL state, no frame queries')
   console.log(JSON.stringify(result))
 }
}finally{await browser.close()}
