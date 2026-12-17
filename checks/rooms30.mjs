// Compare the real game meshes on an isolated loopback server without joining a room.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {createLan} from '../server.mjs'
const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}
catch{pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const app=createLan(),requests=[],errors=[]
let browser
try{
  const port=await app.listen(0,'127.0.0.1')
  browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url().includes('/rooms30/'))requests.push(new URL(r.url()).pathname)})
  await page.route('**/__rooms30__',r=>r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,"><canvas width="960" height="540"></canvas>'}))
  await page.goto('http://127.0.0.1:'+port+'/__rooms30__')
  const shots=process.argv.includes('--shots')
  const rows=await page.evaluate(async shots=>{
    const {createRooms,rooms}=await import('./indoors.mjs')
    const canvas=document.querySelector('canvas')
    const gl=canvas.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true,antialias:true})
    const room=createRooms(gl)
    const eye=[0,-6.9,1.92],alt=-.19,h=.64,w=h*canvas.width/canvas.height
    const vp=new Float32Array(16),f=[0,Math.cos(alt),Math.sin(alt)],u=[0,-Math.sin(alt),Math.cos(alt)],r=[1,0,0]
    for(let j=0;j<3;j++){
      vp[j*4]=r[j]/w;vp[j*4+1]=u[j]/h
      vp[j*4+2]=f[j]*6500.12/6499.88;vp[j*4+3]=f[j]
    }
    for(let j=0;j<4;j++)vp[12+j]=-vp[j]*eye[0]-vp[j+4]*eye[1]-vp[j+8]*eye[2]
    vp[14]-=.24
    let maps=0,buffers=0
    for(const [api,delta] of [['createTexture',1],['deleteTexture',-1],['createBuffer',1],['deleteBuffer',-1]]){
      const original=gl[api].bind(gl)
      gl[api]=(...args)=>{
        if(api.endsWith('Texture'))maps+=delta
        else buffers+=delta
        return original(...args)
      }
    }
    const render=(name,enabled,extra={})=>{
      const active=room(name,vp,eye,extra.hour??10,{site:name,weather:'sunny',time:4,bake30:enabled,...extra})
      if(gl.getError()||gl.isContextLost()||gl.getParameter(gl.ACTIVE_TEXTURE)!==gl.TEXTURE0)throw Error('GL error: '+name)
      if(maps>1||buffers>1||maps<0||buffers<0)throw Error('Invalid resource lifetime')
      return active
    }
    const pixels=()=>{
      const data=new Uint8Array(canvas.width*canvas.height*4)
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data)
      return data
    }
    const snap=()=>shots?canvas.toDataURL('image/jpeg',.95).split(',')[1]:null
    const diff=(a,b)=>{
      let changed=0,darker=0,brighter=0,mean=0
      for(let i=0;i<a.length;i+=4){
        const delta=(b[i]+b[i+1]+b[i+2]-a[i]-a[i+1]-a[i+2])/3
        if(Math.abs(delta)>2)changed++
        mean+=delta
        if(delta< -10)darker++
        if(delta>10)brighter++
      }
      return {changed,darker,brighter,mean:mean*4/a.length}
    }
    const wait=async name=>{
      const start=performance.now()
      while(!render(name,true)){
        if(performance.now()-start>14000)throw Error('Room map failed to load: '+name)
        await new Promise(r=>setTimeout(r,50))
      }
    }
    const rows=[]
    for(const name of rooms){
      if(render(name,false))throw Error('Standard room loaded a map')
      const base=pixels(),before=snap()
      if(render(name,true))throw Error('Async room expected')
      if(!pixels().every((v,i)=>v===base[i]))throw Error('First frame before map must match fallback')
      await wait(name)
      const baked=pixels(),after=snap()
      if(maps!==1||buffers!==1)throw Error('Missing texture or UV')
      render(name,true,{hour:23,weather:'rain',lamps:[{x:4,y:3}],shelf:1,decor:3,site:'rose'})
      const night=diff(baked,pixels()).changed
      render(name,false)
      if(maps||buffers||!pixels().every((v,i)=>v===base[i]))throw Error('Toggle failed to restore '+name)
      rows.push({name,...diff(base,baked),night,before,after})
    }
    window.testRooms={render,wait,room,resources:()=>[maps,buffers]}
    return rows
  },shots)
  assert.equal(rows.length,9)
  assert.equal(requests.length,rows.length)
  if(shots)mkdirSync('checks/rooms30',{recursive:true})
  for(const {name,before,after,...metrics} of rows){
    console.log(name,metrics)
    assert(metrics.changed>7000&&metrics.darker>1500&&Math.abs(metrics.mean)<26&&metrics.night>10000,name)
    if(shots)for(const [key,image] of [['before',before],['after',after]])
      writeFileSync('checks/rooms30/'+name+'-'+key+'.jpg',Buffer.from(image,'base64'))
  }
  const target='**/rooms30/study.bin'
  await page.route(target,r=>r.fulfill({status:404,body:''}))
  await page.evaluate(async()=>{
    const {render,resources,room}=window.testRooms
    for(let i=0;i<12;i++){
      if(render('study',true)||resources().some(Boolean))throw Error('Missing asset must retain fallback')
      await new Promise(r=>setTimeout(r,35))
    }
    room.release30()
  })
  assert.equal(requests.length,10)
  await page.unroute(target)
  await page.route(target,async r=>{
    const response=await r.fetch()
    const data=Buffer.from(await response.body())
    data[data.length-5]^=1
    await r.fulfill({response,body:data})
  })
  await page.evaluate(async()=>{
    const {render,resources,room}=window.testRooms
    render('study',true)
    await new Promise(r=>setTimeout(r,550))
    if(render('study',true)||resources().some(Boolean))throw Error('CRC failure must retain fallback')
    room.release30()
  })
  await page.unroute(target)
  await page.evaluate(async()=>{
    const {render,resources,room,wait}=window.testRooms
    render('study',true)
    await wait('tea') // stale request must not replace the next room
    await wait('dorm')
    room.release30()
    room.release30()
    if(resources().some(Boolean))throw Error('Release left live GPU allocations')
  })
  assert.deepEqual(errors,[])
  console.log('PASS nine baked room meshes, unchanged fallback, day/night, CRC, missing map, cancellation and release')
}finally{await browser?.close();await app.close()}
