// Pure browser render test. Optional snapshot is sent to stdout as a data URI.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
const require=createRequire(import.meta.url)
let pw
try {pw=require('playwright')}catch{pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 const files=new Map(['skin28','body28','face28','avatar','rider','animals','props22'].map(k=>['/'+k+'.mjs',readFileSync(new URL('../public/'+k+'.mjs',import.meta.url))]))
 await page.route('**/*',r=>{
  const asset25=new URL(r.request().url()).pathname
  if(['/rig25.mjs','/assets/students25.glb'].includes(asset25))return r.fulfill({contentType:asset25.endsWith('.mjs')?'text/javascript':'model/gltf-binary',body:readFileSync(new URL('../public'+asset25,import.meta.url))})
  const file=new URL(r.request().url()).pathname
  if(files.has(file))return r.fulfill({contentType:'text/javascript',body:files.get(file)})
  if(file==='/')return r.fulfill({contentType:'text/html',body:'<canvas width="840" height="520"></canvas>'})
  return r.abort()
 })
 await page.goto('http://localhost/')
 const result=await page.evaluate(async inspect=>{
  const {createActors}=await import('./avatar.mjs')
  const cvs=document.querySelector('canvas'),gl=cvs.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true})
  const draw=createActors(gl)
  const upload=gl.bufferData.bind(gl)
  gl.bufferData=(target,src,usage,offset=0,size=src.length)=>{
    if(usage===gl.STREAM_DRAW&&!src.subarray(offset,offset+size).every(Number.isFinite))throw Error('non-finite actor geometry')
    upload(target,src,usage,offset,size)
  }
  const {sin,cos,PI}=Math
  const seen={}
  function sample(name,actors,cats,at,az,alt,d,clock,angler,options={}){
   const f=[cos(az)*cos(alt),sin(az)*cos(alt),sin(alt)]
   const r=[sin(az),-cos(az),0],u=[-cos(az)*sin(alt),-sin(az)*sin(alt),cos(alt)]
   const vp=new Float32Array(16),eye=at.map((x,i)=>x-d*f[i])
   for(let j=0;j<3;j++){
    vp[j*4]=r[j]/.66;vp[j*4+1]=u[j]*840/520/.66
    vp[j*4+2]=f[j]*1.0002;vp[j*4+3]=f[j]
   }
   for(let i=0;i<4;i++)vp[12+i]=-vp[i]*eye[0]-vp[i+4]*eye[1]-vp[i+8]*eye[2]
   vp[14]-=.24
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
   gl.clearColor(.43,.68,.71,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   draw(vp,actors,clock/1000,eye,{cats,now:clock,quality:3,angler,...options})
   if(gl.isEnabled(gl.BLEND)||!gl.getParameter(gl.DEPTH_WRITEMASK))throw Error(name+': state leak')
   const raw=new Uint8Array(cvs.width*cvs.height*4)
   gl.readPixels(0,0,cvs.width,cvs.height,gl.RGBA,gl.UNSIGNED_BYTE,raw)
   if(gl.getError()!==0)throw Error(name+': glError')
   let key=0,area=0
   for(let j=0;j<raw.length;j+=4){
     if(Math.abs(raw[j]-110)>3)area++
     key=(key*31+raw[j])>>>0
   }
   if(area<400)throw Error(name+': nothing on-screen '+area)
   const wheelKey=name.startsWith('wheel-')?raw.subarray(0,4*cvs.width*190).reduce((a,v)=>(a*31+v)>>>0,0):undefined
   seen[name]={area,key,wheelKey}
   if(name===inspect)seen.img=cvs.toDataURL('image/jpeg',.93)
  }
  const cats=['ginger','snow','tux'].map((id,i)=>({id,x:0,y:(i-1)*1.21,z:0,az:0}))
  const front=(id,t)=>sample(id,[],cats,[.07,0,.52],PI,-.195,3.1,t)
  front('idle',1000);front('tail',1390)
  for(const c of cats)c.eating=c.happy=true
  front('mid',1530);front('feed',1990)
  sample('side',[],cats.slice(0,1),[.04,-1.21,.54],PI*.36,-.22,1.77,2550)
  const actor={id:'a',x:0,y:0,z:0,az:0,prop:'none',color:0}
  for(const [i,phase] of ['wait','bite','caught'].entries()){
    actor.fishing={kind:'koi',target:[5.7,0,-.16],phase,since:4000+i*3900}
    const t=actor.fishing.since
    sample(phase,[actor],[],[2.61,0,1.1],PI*.47,-.19,5.74,t+1410)
    sample('rear-'+phase,[actor],[],[1,-.53,1.3],0,-.13,5.35,t+1870)
    sample('fp-'+phase,[],[],[1,0,1.46],0,-.11,1,t+1960,actor)
  }
  actor.fishing=null
  const preview=(name,p={},az=2.61,t=17501)=>sample(name,[{...actor,...p}],[],[0,0,1.12],az,-.208,3.17,t)
  preview('front')
  preview('mint',{mint:true})
  for(const gesture of ['wave','sit','cheer','eat','photo','clap','laugh'])preview(gesture,{gesture})
  preview('wave2',{gesture:'wave'},2.61,17763)
  preview('rain',{umbrella:true})
  preview('back',{},.43)
  preview('star',{charm:true},.43)
  preview('delivery',{parcel:true,charm:true},.43)
  for(const dish of ['lychee','fishball','shaomai','salad'])preview(dish,{holding:'tray',dish})
  const seat={x:0,y:0,z:0,az:0}
  for(const [inside,pose] of [['class','sit'],['food','eat'],['dorm','sit'],['study','sit'],['dorm','sleep']]){
    const p={...actor,x:17,y:64,pose,inside,seat,dish:'salad'}
    sample(inside+'-'+pose,[p],[],[0,0,pose==='sleep'?.36:.92],PI*.603,-.27,pose==='sleep'?1.89:2.76,18001,null,{inside:true})
  }
  for(const kind of ['hunt','delivery','shelf','lap']){
    const projection={beacons:[{kind,x:0,y:0,z:0}],daylight:.22}
    sample('marker-'+kind,[],[],[0,0,kind==='hunt'?1:1.51],PI*.67,-.286,kind==='hunt'?2.98:4.66,19001,null,projection)
  }
  const cart=(name,az,t,extra={})=>{
    const driver=Object.freeze({...actor,mint:true,shuttle:true,speed:0,...extra})
    sample(name,[driver],[],[-.21,0,1.14],az,-.163,4.26,t)
  }
  const instant={...actor,id:'late-join',speed:4}
  sample('late-shuttle',[{...instant,shuttle:true}],[],[0,0,1.1],2.27,-.19,5.5,19800)
  sample('late-walk',[instant],[],[0,0,1.1],2.27,-.19,5.5,19880)
  sample('late-bike',[{...instant,bike:true,pedal:true}],[],[0,0,1.1],2.27,-.19,5.5,19950)
  cart('shuttle',2.27,20000)
  cart('sheltered',2.27,20000,{umbrella:true})
  cart('bus-side',PI/2,20000,{parcel:true})
  cart('bus-back',.39,20000,{brake:true})
  cart('turn',2.27,20000,{steer:.88})
  cart('started',2.27,20071,{speed:6.75})
  cart('parked',2.27,20071)
  cart('wheel-rest',PI/2,20071)
  cart('wheel-test',PI/2,20150,{speed:1.94})
  cart('wheel-back',PI/2,20229,{speed:-1.94})
  preview('alighted',{mint:true},2.61,20071)
  preview('walk-again',{mint:true},2.61,20071)
  return seen
 },process.argv[2])
 assert.notEqual(result.idle.key,result.tail.key)
 assert.notEqual(result.wait.key,result.bite.key)
 assert.notEqual(result.caught.key,result.bite.key)
 assert(new Set(['front','wave','sit','cheer','eat','photo','clap','laugh','wave2'].map(k=>result[k].key)).size===9)
 assert(new Set(['lychee','fishball','shaomai','salad'].map(k=>result[k].key)).size===4)
 assert(result.rain.area>1.25*result.front.area)
 assert.notEqual(result.star.key,result.back.key)
 assert(result.delivery.area>result.star.area)
 assert.notEqual(result.front.key,result.mint.key)
 assert(result.shuttle.area>1.75*result.mint.area)
 assert.equal(result.shuttle.key,result.sheltered.key)
 assert.notEqual(result.shuttle.key,result.turn.key)
 assert.notEqual(result.shuttle.key,result.started.key)
 assert.equal(result.started.key,result.parked.key)
 assert.notEqual(result['wheel-test'].wheelKey,result['wheel-back'].wheelKey)
 assert.equal(result['wheel-rest'].wheelKey,result['wheel-back'].wheelKey)
 assert.equal(result.alighted.key,result['walk-again'].key)
 assert(result.alighted.area<result.shuttle.area*.57)
 if(process.argv[2])console.log(result.img)
 else console.log('PASS: cats and fishing, gestures, four dishes, seats, bed, umbrella, star, delivery, beacons, mint and shuttle',Object.keys(result).length,'WebGL snapshots')
}finally{await browser.close()}
