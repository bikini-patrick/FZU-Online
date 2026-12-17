// Run from project root. No real save, LAN address or player information used.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {createLan} from '../server.mjs'

const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}catch{pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const app=createLan(),errors=[],requests=[]
const shots=process.argv.includes('--shots')
let browser
try{
 const port=await app.listen(0,'127.0.0.1')
 browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1080,height:648}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'||/INVALID_|WebGL: CONTEXT_LOST/.test(m.text()))errors.push(m.text())})
 page.on('request',r=>{if(r.url().includes('/packs28/'))requests.push(new URL(r.url()).pathname)})
 await page.route('**/__terrain__',r=>r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,"><canvas id="scene"></canvas>'}))
 await page.goto('http://127.0.0.1:'+port+'/__terrain__')
 await page.evaluate(async shots=>{
   const {g,loadCampus}=await import('./world.mjs')
   const {dateLight}=await import('./options.mjs')
   const world=await loadCampus(()=>{})
   const [width,height]=shots?[1080,648]:[700,420]
   g.canvas.width=width;g.canvas.height=height
   const textures=[null]
   async function load(tier){
     const name=tier===1?'hd':'ultra'
     const response=await fetch('./packs28/'+name+'/terrain.webp')
     if(!response.ok||response.headers.get('Content-Type')!=='image/webp')throw Error('Bad package')
     const bitmap=await createImageBitmap(await response.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
     if(bitmap.width!==2048*tier||bitmap.height!==bitmap.width)throw Error('Bad size')
     g.activeTexture(g.TEXTURE15)
     const texture=g.createTexture()
     g.bindTexture(g.TEXTURE_2D,texture)
     g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,bitmap)
     bitmap.close();g.generateMipmap(g.TEXTURE_2D)
     g.bindTexture(g.TEXTURE_2D,null);g.activeTexture(g.TEXTURE0)
     textures[tier]=texture
   }
   const scenes=[
    ['plaza',[266.371,136.993,1.46,.2893,-.57],10,'sunny',3],
    ['gate',[639.941,244.02,2.1,-2.8523,.025],9,'sunny',2],
    ['library',[251.8,134.8,3.2,-2.85,.1],8.5,'sunny',3],
    ['road',[361,183,1.73,-2.816,-.29],14,'rain',2],
    ['night',[388,178,2.72,-2.8425,-.23],21,'cloudy',1],
    ['low',[-384.6,-614.8,2.02,1.492056,-.12],12.12,'sunny',0],
    ['lawn',[350,85,1.58,2.87,-.41],16.5,'sunny',3]
   ]
   function frame([label,eye,hour,weather,quality],tier){
     const o={...dateLight(hour),quality,weather,time:14,hour,pack28:{tier,terrain:textures[tier]}}
     world.render(eye.slice(0,3),eye[3],eye[4],.96,.576,o.sunDir,false,o)
     if(world.stats.terrainTier!==(textures[tier]?tier:0))throw Error('Unexpected shader branch')
     if(g.getParameter(g.FRAMEBUFFER_BINDING)||g.isContextLost()||g.getParameter(g.ACTIVE_TEXTURE)!==g.TEXTURE0)throw Error('Bad graphics state')
     g.activeTexture(g.TEXTURE15)
     if(g.getParameter(g.TEXTURE_BINDING_2D)!==null)throw Error('Texture not released')
     g.activeTexture(g.TEXTURE0)
     const data=new Uint8Array(width*height*4)
     g.readPixels(0,0,width,height,g.RGBA,g.UNSIGNED_BYTE,data)
     const err=g.getError();if(err)throw Error(label+': '+err)
     return {data,jpg:shots?g.canvas.toDataURL('image/jpeg',.94).split(',')[1]:null}
   }
   function diff(a,b){
     let changed=0,delta=0
     for(let i=0;i<a.data.length;i+=4){
       const d=Math.max(Math.abs(a.data[i]-b.data[i]),Math.abs(a.data[i+1]-b.data[i+1]),Math.abs(a.data[i+2]-b.data[i+2]))
       if(d>1)changed++
       delta+=d
     }
     return {changed,delta:+(delta/width/height).toFixed(2)}
   }
   const base=frame(scenes[0],0),missing=frame(scenes[0],1)
   if(diff(base,missing).changed>0)throw Error('Unavailable resource pack must match base')
   window.sample=async()=>{
     await load(1);await load(2)
     return scenes.map(s=>{
       const a=frame(s,0),b=frame(s,1),c=frame(s,2),d=frame(s,0)
       return {name:s[0],hd:diff(a,b),ultra:diff(a,c),extra:diff(b,c),reset:diff(a,d),jpg:[a.jpg,b.jpg,c.jpg]}
     })
   }
 },shots)
 assert.deepEqual(requests,[])
 const rows=await page.evaluate(()=>window.sample())
 assert.deepEqual(requests,['/packs28/hd/terrain.webp','/packs28/ultra/terrain.webp'])
 assert.deepEqual(errors,[])
 if(shots)mkdirSync('checks/terrain28',{recursive:true})
 for(const {name,hd,ultra,extra,reset,jpg} of rows){
   console.log(name,{hd,ultra,extra,reset})
   if(shots)jpg.forEach((data,i)=>writeFileSync('checks/terrain28/'+name+'-'+i+'.jpg',Buffer.from(data,'base64')))
   assert.equal(reset.changed,0)
   assert(hd.changed>50&&ultra.changed>50&&extra.changed>20,name+' has little visible difference')
 }
 console.log('PASS 7 cameras, three terrain tiers, missing texture fallback, weather, day/night, WebGL state')
}finally{
 await browser?.close()
 await app.close()
}

