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
  if(!(await import('./rig25.mjs')).loaded25)throw Error('student GLB was not loaded')
  const draw=createActors(gl)

  let uploads=[]
  const buffer=gl.bufferData.bind(gl)
  gl.bufferData=(target,src,usage,offset=0,size=src.length)=>{
    if(usage===gl.STREAM_DRAW){
      if(!src.subarray(offset,offset+size).every(Number.isFinite)){const k=src.findIndex(v=>!Number.isFinite(v));throw Error('Non-finite palette '+[src.length,size,k,...src.slice(Math.max(k-13,0),k+16)])}
      if(src.length%52===0&&size%52===0)uploads.push(size/52)
    }
    buffer(target,src,usage,offset,size)
  }
  const a={id:'boy',gender:'male',x:0,y:-.41,z:0,az:0,color:0}
  const b={id:'girl',gender:'female',x:0,y:.41,z:0,az:0,color:1}
  const pair=[{...a,partner:b.id,leading:true,handSide:1},
    {...b,partner:a.id,leading:false,handSide:-1}]
  const frames={}
  let t=1
  function shot(name,students,angle=0,center=.892,height=2,tier=2,y=0,step=false) {
    const c=Math.cos(angle),s=Math.sin(angle),k=2/height,w=k*cvs.height/cvs.width
    const vp=new Float32Array([-s*w,0,-c*.25,0, c*w,0,-s*.25,0, 0,k,0,0, -w*y,-k*center,0,1])
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
    gl.clearColor(.79,.854,.89,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    uploads=[]
    draw(vp,students,t,[c*2.2,s*2.2,center],{quality:2,pack28:{tier},heightAt:step?(x=>x>.08?.18:0):()=>0})
    if(gl.getError()!==0||gl.isEnabled(gl.BLEND)||!gl.getParameter(gl.DEPTH_WRITEMASK))throw Error(name+': GL state')
    if(!uploads.includes(10*students.length))throw Error(name+' missing ten digits '+JSON.stringify(uploads))
    frames[name]=cvs.toDataURL('image/jpeg',.95).split(',')[1]
    t+=.18
  }
  for(let tier=0;tier<=2;tier++)shot('quality'+tier,[a,b],0,.88,1.96,tier)
  shot('walking',pair.map(x=>({...x,duo:'hand',moving:true})),.23)
  shot('hands',pair.map(x=>({...x,duo:'hand'})),.35,.835,.296)
  shot('running',pair.map((x,i)=>({...x,hair:i+1,duo:'hand',run:true,moving:true,outfit:i+1})),2.84)
  shot('jacket',[{...a,y:0}],.4,1.17,.755)
  shot('back',[{...a,y:0}],2.8,1.13,.81)
  shot('fingers',[{...b,y:0,gesture:'wave'}],0,1.63,.63,2,-.375)
  shot('stairs',[{...a,y:0,moving:true,run:true}],1.42,.78,1.99,1,0,true)
  shot('riding',[{...a,id:'cyclist',bike:true,speed:5,y:0}],1.04,.84,1.9)
  shot('crew',pair.map((x,i)=>({...x,duo:'picture',hair:i+1,outfit:i+1})),.19,1.23,1.37)
  shot('salute',[{...a,gesture:'salute'},{...b,gesture:'salute'}],.02,1.28,1.28)
  shot('stretch',[{...a,gesture:'stretch'},{...b,gesture:'stretch'}],.04,1.23,1.6)
  return frames
 })
 const folder=new URL('body28/',import.meta.url)
 mkdirSync(folder,{recursive:true})
 assert.equal(new Set(Object.values(result)).size,Object.keys(result).length)
 for(const [k,img] of Object.entries(result))writeFileSync(new URL(k+'.jpg',folder),Buffer.from(img,'base64'))
 console.log('PASS',Object.keys(result).length,'WebGL body frames, individual digit palettes and GL state')
}finally{await browser.close()}
