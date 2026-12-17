import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {join,resolve} from 'node:path'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../public/',import.meta.url)),output=fileURLToPath(new URL('./face28/',import.meta.url))
const req=createRequire(import.meta.url)
const pw=(()=>{try{return req('playwright')}catch{return req(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}})()
mkdirSync(output,{recursive:true})
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try {
 const p=await browser.newPage({viewport:{width:1140,height:840}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',async route=>{
   const url=new URL(route.request().url())
   if(url.origin!=='http://localhost')return route.abort()
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><style>body{background:#e2e7eb;margin:0}canvas{display:block}</style><canvas width="1140" height="840"></canvas>'})
   const f=resolve(root,'.'+url.pathname)
   if(!f.startsWith(root)||!existsSync(f))return route.abort()
   const body=readFileSync(f)
   return route.fulfill({contentType:f.endsWith('.mjs')?'text/javascript':f.endsWith('.webp')?'image/webp':'application/octet-stream',body})
 })
 await p.goto('http://localhost/')
 const out=await p.evaluate(async()=>{
  const {createActors}=await import('./avatar.mjs')
  const cvs=document.querySelector('canvas')
  const g=cvs.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true})
  g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL)
  const draw=createActors(g)
  function paint(style,center,angle,gender,pos,smile,mouth,other={}){
    const s=Math.sin(angle),c=Math.cos(angle),k=2/.38,w=k*420/380
    const vp=new Float32Array([-s*w,0,-c*.25,0,c*w,0,-s*.25,0,0,k,0,0,0,-center*k,0,1])
    g.viewport(pos%3*380,pos>2?0:420,380,420)
    const actor={id:'p'+gender,gender,x:0,y:0,z:0,az:0,color:gender==='male'?0:1,hair:style,outfit:style,gesture:smile?'heart':''}
    // Sample a zero crossing of the voice nod, so the only difference is lip motion.
    draw(vp,[actor],2*Math.PI/6.8,[2*c,2*s,center],{quality:3,sunDir:[.69,-.28,.79],pack28:{tier:2},mouth28:()=>mouth,...other})
  }
  const frames={}
  for(const kind of ['styles','angles','voice','tiers']){
    g.clearColor(.82,.86,.87,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
    for(let i=0;i<6;i++){
      const female=i>=3,style=kind==='styles'?i%3:0,angle=kind==='angles'?[.48,1.4,2.86][i%3]:kind==='styles'?[.1,-.42,.31][i%3]:.01
      paint(style,female?1.517:1.596,angle,female?'female':'male',i,kind==='angles',kind==='voice'?(i%3)*.5:0,kind==='tiers'?{pack28:{tier:i%3}}:{})
    }
    if(kind==='voice'){
      // Read the actual eye/mouth regions, independent of cache or matrix counters.
      for(const y of [0,420]){
        const sample=(i,row)=>{
          const pixels=new Uint8Array(104*56*4)
          g.readPixels(i*380+138,y+row,104,56,g.RGBA,g.UNSIGNED_BYTE,pixels)
          return pixels
        }
        const diff=(a,b)=>a.reduce((n,x,i)=>n+Number(i%4!==3&&Math.abs(x-b[i])>12),0)
        for(let i=0;i<2;i++){
          if(diff(sample(i,114),sample(i+1,114))<80)throw Error('No visible lip motion')
          if(diff(sample(i,192),sample(i+1,192))>60)throw Error('Voice changed the eye region '+diff(sample(i,192),sample(i+1,192))+' vs '+diff(sample(i,114),sample(i+1,114))+' at '+i+','+y)
        }
      }
    }
    if(g.getError()!==g.NO_ERROR)throw Error('WebGL error')
    frames[kind]=cvs.toDataURL().split(',')[1]
  }
  return frames
 })
 assert.deepEqual(errors,[])
 for(const [k,body] of Object.entries(out))writeFileSync(join(output,k+'.png'),Buffer.from(body,'base64'))
 console.log('PASS WebGL / six styles, smile and profile angles, lip-only voice animation, three geometry tiers')
}finally{await browser.close()}
