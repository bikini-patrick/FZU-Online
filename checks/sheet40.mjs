// Run from the project root with Node.js and Playwright/Chrome. No live game or profile is used.
import {createRequire} from 'node:module'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createLan} from '../server.mjs'
import assert from 'node:assert/strict'

const require=createRequire(import.meta.url)
const pw=require('playwright')
const path=join(process.cwd(),'.local','sheet40')
mkdirSync(path,{recursive:true})
const app=createLan(),errors=[]
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const origin='http://127.0.0.1:'+await app.listen(0,'127.0.0.1')
  const page=await browser.newPage({viewport:{width:2340,height:1650},deviceScaleFactor:process.env.SHEET_PREVIEW==='1'?.5:1})
  page.on('pageerror',err=>errors.push(err.stack))
  page.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()])})
  await page.route('**/sheet40',route=>route.fulfill({contentType:'text/html; charset=utf-8',
    body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><style>body{margin:0}canvas{display:block}</style><canvas id="paper"></canvas>'}))
  await page.goto(origin+'/sheet40')
  await page.evaluate(async()=>{
    const {createActors}=await import('/avatar.mjs')
    const {defaultLook,legacyLook,slots,WARDROBE}=await import('/wardrobe.mjs')
    const glCanvas=document.createElement('canvas')
    const gl=glCanvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true})
    if(!gl)throw Error('WebGL 2 unavailable')
    const draw=createActors(gl)
    const sheet=document.getElementById('paper'),c=sheet.getContext('2d')
    const blue='#143658',ink='#224869',mid='#416887',rule='#aac2d5',aqua='#05777b'
    const font='"Microsoft YaHei",sans-serif',latin='Bahnschrift,Arial,sans-serif'
    const text=(str,x,y,size,align='left',color=blue,weight=400,family=font,space=0)=>{
      c.font=weight+' '+size+'px '+family
      c.textAlign=align;c.textBaseline='middle';c.fillStyle=color
      c.letterSpacing=space+'px';c.fillText(str,x,y);c.letterSpacing='0px'
    }
    const line=(x,y,u,v,color=rule,w=1,dash=[])=>{
      c.beginPath();c.lineWidth=w;c.strokeStyle=color;c.setLineDash(dash)
      c.moveTo(x,y);c.lineTo(u,v);c.stroke();c.setLineDash([])
    }
    function frame(w,h,title,series,meta,number){
      sheet.width=w;sheet.height=h
      c.fillStyle='#fcfdff';c.fillRect(0,0,w,h)
      c.lineWidth=1.5;c.strokeStyle='#678bad';c.strokeRect(30,30,w-60,h-60)
      for(const i of [30,w-30])for(const j of [30,h-30]){
        line(i-16,j,i+16,j,mid);line(i,j-16,i,j+16,mid)
        c.beginPath();c.arc(i,j,8,0,2*Math.PI);c.stroke()
      }
      c.fillStyle=aqua;c.fillRect(82,74,8,74)
      text(title,116,98,45,'left',blue,700,font,1.4)
      text(series,118,142,19,'left',mid,600,latin,3.2)
      text('福大 Online',w-270,90,31,'right',blue,700)
      text(meta,w-270,135,22,'right',mid,400,font,1)
      line(w-229,70,w-229,150,rule,1.5)
      text(number,w-151,116,61,'center',aqua,600,latin,1.5)
      line(80,188,w-80,188,mid,1.6)
      line(80,h-111,w-80,h-111,mid,1.6)
      text('FZU ONLINE     /     V4.0',84,h-68,21,'left',ink,600,latin,2)
      text('游戏模型实渲    ·    WebGL 2',w-84,h-68,20,'right',mid,400)
    }
    function scale(x,y,ppm){
      const unit=ppm/10
      for(let i=0;i<5;i++){
        c.fillStyle=i%2?'#c5d6e3':ink
        c.fillRect(x+i*unit,y,unit,7)
      }
      text('0',x-13,y+5,18,'right',ink,500,latin)
      text('50 cm',x+5*unit+14,y+5,18,'left',ink,500,latin)
    }
    let actorNo=0
    // Looking along -X, +Y and +X respectively. Horizontal scale always equals vertical scale.
    function model(gender,cx,baseline,ppm,angle,action='',motion={}){
      const moving=!!action,ss=2
      const w=(moving?550:590)*ss,h=(moving?624:1120)*ss
      const foot=(moving?23:38)*ss
      if(glCanvas.width!==w||glCanvas.height!==h){glCanvas.width=w;glCanvas.height=h}
      const px=ppm*ss,sx=2*px/w,sz=2*px/h
      const a=Math.cos(angle),b=Math.sin(angle)
      const vp=[-b*sx,0,-.25*a,0,a*sx,0,-.25*b,0,0,sz,0,0,0,-1+2*foot/h,0,1]
      const eye=[5*a,5*b,.9],sunDir=[.69*a+.31*b,.69*b-.31*a,.83]
      const actor={id:gender+action,...legacyLook(defaultLook(gender)),x:0,y:0,z:0,az:0,...motion}
      const options={quality:3,sheet:!moving,sunDir,daylight:1}
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0)
      let t=.74
      if(moving){
        // Advance the real walk / sprint / pedal controller to a reproducible point in its cycle.
        const tau=Math.PI*2,rate=actor.bike?actor.speed/.321/2.68:actor.run?15:10
        const goal=actor.bike?1.01:actor.run?4.5:1.21
        const delta=((goal-2.4*(++actorNo))%tau+tau)%tau/rate
        gl.viewport(0,0,1,1)
        for(let i=0;i<delta;i+=.1)draw(vp,[actor],t+i,eye,options)
        t+=delta
      }
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      draw(vp,[actor],t,eye,options)
      const err=gl.getError()
      if(err!==gl.NO_ERROR)throw Error('WebGL error '+err)
      const pixels=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      let l=w,r=0,top=0,low=h
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        if(pixels[(y*w+x)*4+3]<250)continue
        if(x<l)l=x;if(x>r)r=x;if(y>top)top=y;if(y<low)low=y
      }
      if(l<1||r>=w-1||top>=h-1||low<1||low>=top)throw Error('Clipped or empty '+[gender,angle,action,l,r,low,top])
      c.imageSmoothingQuality='high'
      c.drawImage(glCanvas,cx-w/ss/2,baseline-(h-foot)/ss,w/ss,h/ss)
      return {gender,action,angle,topCm:+((top+1-foot)*100/px).toFixed(2),footCm:+((low-foot)*100/px).toFixed(2)}
    }
    // Compare an identical frame before and after every swap. Use the same
    // player ID and GL context so stale attachments or bad pose caches survive.
    window.checkSlots=gender=>{
      const w=340,h=640
      glCanvas.width=w;glCanvas.height=h
      gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
      const base=defaultLook(gender),diff={}
      function image(look){
        const actor={id:'swap-'+gender,...legacyLook(look),x:0,y:0,z:0,az:0}
        const pixels=new Uint8Array(w*h*4)
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        draw([1.24,0,-.18,0,1.35,0,.17,0,0,.95,0,0,0,-.88,0,1],[actor],1,[3.68,-3.38,.9],{sheet:true,quality:3})
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL swap error')
        return pixels
      }
      const reference=image(base)
      for(const slot of slots)for(const other of WARDROBE[slot]){
        if(other.id===base[slot]||slot==='hair'&&other.id[5]!==gender[0])continue
        const altered=image({...base,[slot]:other.id})
        const reset=image({...base})
        let changed=0
        for(let i=0;i<reset.length;i+=4){
          let different=false
          for(let k=i;k<i+4;k++){
            if(reference[k]!==reset[k])throw Error(gender+' '+other.id+' residual pixels after swap')
            if(reference[k]!==altered[k])different=true
          }
          if(different)changed++
        }
        if(!changed)throw Error(gender+' '+other.id+' had no visible effect')
        diff[other.id]=changed
      }
      return diff
    }
    window.renderSheet=gender=>{
      const female=gender==='female',target=female?160:168
      const ppm=570,baseline=1278,y=baseline-target*ppm/100
      const x=[460,1080,1700],stats=[]
      frame(2160,1510,(female?'女生':'男生')+'  /  角色三视图','CHARACTER TURNAROUND     •     '+(female?'F01':'M01'),
        '正交投影    ·    设定身高 '+target+' cm',female?'01':'02')
      for(let i=0;i<=target;i+=10){
        const t=baseline-ppm*i/100
        line(100,t,120,t,mid,i%40?1:1.7)
        if(i&&i%40===0&&i<target-9){
          line(120,t,2076,t,'#c3d4e2',1,[9,11]);text(i+'',89,t,19,'right',mid,500,latin)
        }
      }
      line(120,y,120,baseline,mid,1.5)
      line(101,y,2076,y,'#8eabc4',1.5,[9,7])
      line(101,baseline,2076,baseline,'#8eabc4',1.5)
      text(target+' cm',119,y-22,21,'left',aqua,600,latin)
      text('0',89,baseline,19,'right',mid,500,latin)
      for(const [i,angle] of [0,-Math.PI/2,Math.PI].entries()){
        line(x[i],y-12,x[i],baseline+10,'#d0deea',1,[13,7,3,7])
        stats.push(model(gender,x[i],baseline,ppm,angle))
        text(['正面','侧面','背面'][i],x[i],1325,27,'center',blue,700,font,3)
        text(['FRONT','RIGHT PROFILE','BACK'][i],x[i],1362,17,'center',mid,600,latin,2.7)
      }
      scale(920,1439,ppm)
      actorNo++
      return stats
    }
    window.motionSheet=()=>{
      const stats=[],ppm=250
      frame(2340,1650,'动作与关节检查','MOTION STUDY     •     F01   +   M01','正交投影    ·    默认搭配','03')
      const poses=[['步行','WALK',-.89,{moving:true}],['跑步','RUN',-Math.PI/2,{moving:true,run:true}],
        ['骑行','RIDE',-Math.PI/2,{bike:true,moving:true,pedal:true,speed:5}],['跳跃','JUMP',-.66,{moving:true,jump:.43}]]
      for(let i=0;i<4;i++){
        const x=348+i*548,[title,act,angle,pose]=poses[i]
        text(title,x,234,26,'center',blue,700,font,3)
        text(act,x,268,17,'center',mid,600,latin,2.7)
        if(i)line(x-274,230,x-274,1490,'#d0deea',1,[9,7])
        for(const [row,gender] of ['female','male'].entries()){
          const b=854+row*640
          line(x-259,b,x+259,b,rule)
          stats.push(model(gender,x,b,ppm,angle,act,pose))
        }
      }
      scale(1090,1579,ppm)
      return stats
    }
  })
  for(const name of ['female','male','motion']){
    const stats=await page.evaluate(s=>s==='motion'?window.motionSheet():window.renderSheet(s),name)
    console.log(name,stats.map(m=>[m.action||Math.round(m.angle*180/Math.PI)+'°',m.topCm,m.footCm]))
    await page.locator('#paper').screenshot({path:join(path,name+(process.env.SHEET_PREVIEW==='1'?'-preview':'')+'.png')})
  }
  if(process.argv.includes('--check-slots'))for(const gender of ['female','male']){
    console.log(gender,'changed pixels',await page.evaluate(g=>window.checkSlots(g),gender))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close();await app.close()}
