// 小尺寸离屏检查。无需创建正式房间、保存档案或下载资源。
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
let browser
try{
 browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const p=await browser.newPage({viewport:{width:640,height:400}})
 await p.route(url,route=>route.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="./fields26.css"><canvas id="scene" width="640" height="400"></canvas><div id="sports26"></div>'}))
 await p.goto(url)
 const counts=await p.evaluate(async()=>{
   const {g,makeMatrix}=await import('./world.mjs')
   const {fields,createFields,sportHud}=await import('./fields26.mjs')
   const render=createFields(g)
   g.viewport(0,0,640,400)
   g.clearColor(0,0,0,1)
   const result=[]
   for(const f of fields){
     const c=Math.cos(f.az),s=Math.sin(f.az)
     const eye=[f.x-2.2*c,f.y-2.2*s,2.1]
     const vp=makeMatrix([s,-c,0],[0,0,1],[c,s,0],eye,.91,.57)
     const player={id:'p',x:f.x,y:f.y,z:.2,az:f.az}
     const frame=(time,show)=>{
       g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
       const shot={...player,by:'p',side:0,power:0,field:f.id,at:0,hit:true}
       const sports={flights:show?[shot]:[],ready:2500}
       render(vp,eye,{serverNow:time,daylight:1},{mode:'free',now:time,sports},player)
       if(g.getError()!==g.NO_ERROR||g.isContextLost()||!g.getParameter(g.DEPTH_WRITEMASK))throw Error('运动场 WebGL 状态异常')
       const data=new Uint8Array(640*400*4)
       g.readPixels(0,0,640,400,g.RGBA,g.UNSIGNED_BYTE,data)
       return new Uint32Array(data.buffer)
     }
     const base=frame(0,false),a=frame(160,true),b=frame(690,true)
     let props=0,ball=0,move=0
     for(let i=0;i<a.length;i++){
       if(base[i]!==0xff000000)props++
       if(a[i]!==base[i])ball++
       if(a[i]!==b[i])move++
     }
     const element=document.getElementById('sports26')
     element.innerHTML=sportHud({mode:'free',now:700,players:[],sports:{aim:{stage:'lock',at:5},scores:[],flights:[],ready:0}},player,{btn:(k,text)=>'<button>'+text+'</button>',esc:text=>text})
     const meter=element.querySelector('.s26bar i')
     if(!meter||getComputedStyle(meter).animationName!=='s26sweep')throw Error('瞄准控制未启动')
     result.push({field:f.id,props,ball,move})
   }
   return result
 })
 for(const r of counts){console.log(r);assert.ok(r.props>150&&r.ball>50&&r.move>50)}
 console.log('PASS: basketball and soccer meshes, moving balls, timing control')
}finally{
 await browser?.close()
 await app.close()
}

