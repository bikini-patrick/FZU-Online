import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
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
  if(file==='/')return r.fulfill({contentType:'text/html',body:'<canvas width="830" height="740"></canvas>'})
  return r.abort()
 })
 await page.goto('http://localhost/')
 const result=await page.evaluate(async ()=>{
  const {createActors}=await import('./avatar.mjs')
  const cvs=document.querySelector('canvas'),gl=cvs.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true})
  const draw=createActors(gl)
  const upload=gl.bufferData.bind(gl)
  const palms=[]
  // Check actual instanced palm centres, after the animated rig, not only state.
  const palmHalfSize=[.043,.024,.0435]
  gl.bufferData=(target,src,usage,offset=0,size=src.length)=>{
    if(usage===gl.STREAM_DRAW&&!src.subarray(offset,offset+size).every(Number.isFinite))throw Error('non-finite actor geometry')
    if(usage===gl.STREAM_DRAW)for(let i=offset;i<offset+size;i+=20){
      if(palmHalfSize.every((v,j)=>Math.abs(src[i+3+4*j]-v)<1e-6))palms.push(src.slice(i+12,i+15))
    }
    upload(target,src,usage,offset,size)
  }

  const a={id:'boy',gender:'male',x:0,y:-.41,z:0,az:0,color:0}
  const b={id:'girl',gender:'female',x:0,y:.41,z:0,az:0,color:1}
  const pair=[{...a,partner:b.id,leading:true,handSide:1,moving:true},
    {...b,partner:a.id,leading:false,handSide:-1,moving:true}]
  const frames={}
  function shot(name,students,angle=0,center=.892,height=2,t=1) {
    const c=Math.cos(angle),s=Math.sin(angle),k=2/height,w=k*cvs.height/cvs.width
    const vp=new Float32Array([-s*w,0,-c*.25,0, c*w,0,-s*.25,0, 0,k,0,0, 0,-k*center,0,1])
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
    gl.clearColor(.79,.854,.89,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    palms.length=0
    draw(vp,students,t,[c*4,s*4,center],{quality:2})
    if(name==='hands'||name==='walking'||name==='umbrella'||name==='turn'){
      if(palms.length!==2||Math.hypot(...palms[0].map((v,i)=>v-palms[1][i]))>.031)
        throw Error(name+' disconnected hand poses '+JSON.stringify(palms))
    }else if(palms.length)throw Error(name+' unexpected linked hands')
    if(gl.getError()!==0||gl.isEnabled(gl.BLEND)||!gl.getParameter(gl.DEPTH_WRITEMASK))throw Error(name+': GL state')
    frames[name]=cvs.toDataURL('image/jpeg',.95).split(',')[1]
  }
  shot('front',[a,b])
  shot('close',[{...a,y:-.185,az:-.23},{...b,y:.185,az:.34}],0,1.52,.65)
  shot('back',[a,b],Math.PI)
  shot('side',[{...a,y:-.42,az:1.47},{...b,y:.42,az:-1.57}])
  shot('hands',pair,0,.89,2,1.14)
  shot('walking',pair,2.85,.89,2,1.26)
  for(const gesture of ['heart','stretch','salute','wave']){
    shot(gesture,[{...a,gesture},{...b,gesture}],0,1.2,1.78,1.44)
  }
  shot('umbrella',pair.map(p=>({...p,umbrella:true})),.14,1.2,2.7,1.55)
  shot('ride',[{...b,id:'rider',y:0,bike:true}],1.4,.92,2,1.6)
  shot('swapped',[{...a,gender:'female'},{...b,gender:'male'}],0,.892,2,1.61)
  shot('turn',pair.map((p,i)=>({...p,x:-p.y,y:0,az:Math.PI/2,z:.11*i})),1.3,.89,2,1.67)
  shot('approach',pair.map(p=>({...p,y:p.y*1.74})),0,.89,2,1.72)
  return frames
 })
 const folder=new URL('avatars24/',import.meta.url)
 mkdirSync(folder,{recursive:true})
 const keys=new Set(Object.values(result))
 assert.equal(keys.size,Object.keys(result).length)
 for(const [k,img] of Object.entries(result))writeFileSync(new URL(k+'.jpg',folder),Buffer.from(img,'base64'))
 console.log('PASS',keys.size,'distinct WebGL frames, clasp contact in four scenes, finite vertex data, depth and blend state intact')
}finally{await browser.close()}
