import {COLORS, createActors} from './avatar.mjs'
import {icon} from './icons.mjs'
import {createPack28,packNames28} from './packs28.mjs'

const views=['全身','近看']
const dyes=['橘红','天蓝','金黄','薄荷','紫罗兰','樱粉']
const hairNames=g=>g==='female'?['马尾','短发','双丸子']:['短发','侧分','卷发']
const actions=['放松','挥手','比心','说话']
const path=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>'
const group=(key,title,labels)=>
  '<div class="fit-block" role="group" aria-label="'+title+'"><b>'+title+'</b><div class="fit-options">'+labels.map((label,i)=>
    '<button type="button" data-fit28="'+key+'" data-id="'+i+'" aria-label="'+label+'">'+
    (key==='color'?icon('check'):label)+'</button>').join('')+'</div></div>'
// The skyline is a simple 2D scenic backdrop behind the transparent WebGL canvas.
const campus=`<svg class="fit-campus" viewBox="0 0 600 460" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
 <defs>
  <linearGradient id="fit-hill" x1="0" y1="0" x2="0" y2="1">
   <stop stop-color="#85bdb3"/><stop offset="1" stop-color="#c3e0c9"/>
  </linearGradient>
  <pattern id="fit-windows" width="11" height="14" patternUnits="userSpaceOnUse"><path fill="#7cadad" d="M2 0h6v11H2z"/></pattern>
 </defs>
 <path fill="#fff" opacity=".48" d="M0 92Q56 68 98 90Q159 68 174 97L232 102H0M592 156Q534 130 514 146Q493 122 454 147L405 158Z"/>
 <path fill="#a6d3cc" d="M0 236L64 214L100 219L158 190L231 213L242 210L321 253L433 206L460 209L507 173L535 189L563 184L600 203V360H0Z"/>
 <path fill="url(#fit-hill)" d="M0 216L51 235L84 226L109 231L196 260L370 268L435 236L496 240L519 224L562 248L600 225V400H0Z"/>
 <path d="M20 299V248H74V289H86V259H107V246H157V293H189V260H245V338H20ZM417 329V231H518V297H534V246H585V331Z" fill="#f3e8d4"/>
 <path d="M25 261H66V305H25ZM114 255H150V301H114ZM422 239H511V308H422ZM540 256H580V308H540Z" fill="url(#fit-windows)"/>
 <path fill="#f8f4db" d="M382 319V186L410 180V319H423V238H489V242H423V319Z"/>
 <circle cx="396" cy="201" r="9" fill="#9fc2b4"/><path d="M396 195V201L401 204" stroke="#fff" stroke-width="2" fill="none"/>
 <path d="M0 262Q44 240 60 284C79 250 121 265 124 284Q169 255 202 293C267 278 304 296 319 297Q391 259 401 280C434 238 478 275 490 284Q508 252 539 273Q558 252 600 256V371H0Z" fill="#89bd9e"/>
 <path d="M0 316Q128 279 215 319Q292 338 427 311Q518 304 600 283V460H0Z" fill="#b9daba"/>
 <path d="M-20 352Q179 322 292 337Q428 340 622 312" stroke="#f8f4d8" stroke-width="9" fill="none"/>
 <path d="M0 390Q236 326 623 352V460H0Z" fill="#e1ecd5"/>
</svg>`

export function openFitting({gender,hair=0,outfit=0,color=0,tier=0,onApply}){
  if(document.getElementById('fit28'))return
  const state={gender:gender==='female'?1:0,hair,outfit,color,frame:0,pose:0}
  const dialog=document.createElement('dialog')
  dialog.id='fit28'
  dialog.setAttribute('aria-labelledby','fit-title')
  dialog.innerHTML=`
    <div class="fit-stage">
      ${campus}
      <div class="fit-floor"></div>
      <canvas tabindex="0" aria-label="角色模型，左右拖动或按方向键旋转"></canvas>
      <div class="fit-info"><i></i><span role="status">正在试穿</span></div>
      <div class="fit-framing">${group('frame','景别',views)}</div>
      <div class="fit-turn"><button type="button" data-fit28="rotate" data-id="-1" aria-label="向左转">${path('M15 5l-7 7 7 7')}</button>
       <button type="button" data-fit28="front" title="恢复正面">${path('M19 5v5h-5M19 10a7.5 7.5 0 1 0 .3 4')}<span>拖动旋转</span></button>
       <button type="button" data-fit28="rotate" data-id="1" aria-label="向右转">${path('M9 5l7 7-7 7')}</button>
      </div>
      <div class="fit-failed" role="status" hidden>当前设备无法预览模型<br>仍可选择造型</div>
    </div>
    <div class="fit-controls">
     <div class="fit-heading"><div><small>FZU　/　CAMPUS</small><h2 id="fit-title">试衣间</h2></div>
      <button type="button" data-fit28="close" aria-label="取消试穿">${icon('x')}</button>
     </div>
     <div class="fit-list">
       ${group('gender','角色',['男生','女生'])}
       ${group('hair','发型',hairNames(gender))}
       ${group('outfit','穿搭',['校服','运动','休闲'])}
       ${group('color','配色',dyes)}
       ${group('pose','动作',actions)}
     </div>
     <div class="fit-foot">
      <button type="button" data-fit28="restore" title="还原试穿前的造型">还原</button>
      <button type="button" data-fit28="apply">使用造型 ${icon('check')}</button>
     </div>
    </div>`
  const one=sel=>dialog.querySelector(sel)
  const canvas=one('canvas'),stage=one('.fit-stage')
  const status=one('.fit-info span')
  let resource=''
  function syncStatus(){
    if(resource)status.textContent=(state.pose===3?'口型演示':'实时预览')+' · '+resource
  }
  const restore={...state}
  const options=[...dialog.querySelectorAll('button[data-id]')].filter(b=>b.dataset.fit28!=='rotate')
  for(const b of options)if(b.dataset.fit28==='color')b.style.backgroundColor=COLORS[b.dataset.id]
  function sync(){
    const labels=hairNames(state.gender?'female':'male')
    for(const b of options){
      const {fit28,id}=b.dataset
      b.setAttribute('aria-pressed',String(state[fit28]===Number(id)))
      if(fit28==='hair'){
        b.textContent=labels[id]
        b.setAttribute('aria-label',labels[id])
      }
    }
    stage.classList.toggle('close-up',!!state.frame)
    syncStatus()
  }
  const lifetime=new AbortController()
  const listen=(el,k,fn)=>el.addEventListener(k,fn,{signal:lifetime.signal})
  let gl,draw,packs,raf,startTimer,ended=false,unavailable=false
  let angle=-.25,target=angle,zoom=0,drag=null,previous=0,clock=1.12
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  function release(){
    cancelAnimationFrame(raf)
    clearTimeout(startTimer)
    packs?.dispose()
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    gl=draw=packs=null
  }
  function finish(commit=false){
    if(ended)return
    ended=true
    lifetime.abort()
    dialog.close()
    dialog.remove()
    release()
    if(commit)onApply({gender:state.gender?'female':'male',hair:state.hair,outfit:state.outfit,color:state.color})
  }
  function failed(){
    if(ended||unavailable)return
    unavailable=true
    one('.fit-failed').hidden=false
    one('.fit-info').hidden=one('.fit-turn').hidden=one('.fit-framing').hidden=true
    release()
  }
  listen(window,'pagehide',()=>finish())
  listen(dialog,'close',()=>finish())
  listen(dialog,'cancel',e=>{e.preventDefault();finish()})
  listen(dialog,'click',e=>{
    const button=e.target.closest('[data-fit28]')
    if(!button)return
    const key=button.dataset.fit28,id=Number(button.dataset.id)
    if(key==='close'||key==='apply')return finish(key==='apply')
    if(key==='front')target=Math.round(angle/(Math.PI*2))*Math.PI*2
    else if(key==='rotate')target+=id*Math.PI/4
    else if(key==='restore'){Object.assign(state,restore);target=-.25}
    else{
      state[key]=id
      if(key==='pose'&&id){
        state.frame=Number(id===3)
        target=Math.round(angle/(Math.PI*2))*Math.PI*2
      }
    }
    sync()
  })
  listen(canvas,'keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return
    target+=e.key==='ArrowRight'?.25:-.25
    e.preventDefault()
  })
  listen(canvas,'pointerdown',e=>{
    if(drag||e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    target=angle
    drag={id:e.pointerId,x:e.clientX,start:angle}
  })
  listen(canvas,'pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    angle=target=drag.start-(e.clientX-drag.x)*Math.PI*1.65/canvas.clientWidth
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture'])
    listen(canvas,event,e=>{if(drag?.id===e.pointerId)drag=null})
  function render(now){
    if(!previous||now-previous>=1000/32){
      const dt=Math.min(.1,(now-previous)/1000)
      previous=now
      const blend=reduced?1:1-Math.exp(-14*dt)
      zoom+=(state.frame-zoom)*blend
      angle+=(target-angle)*blend
      if(!reduced||state.pose)clock+=dt
      // Supersample on lower-density screens when the user opts into a larger pack.
      const minRatio=[1,1.35,1.7][packs.active.tier]
      const ratio=Math.min(Math.max(devicePixelRatio||1,minRatio),2,1120/Math.max(canvas.clientWidth,canvas.clientHeight))
      const width=Math.max(1,Math.round(canvas.clientWidth*ratio)),height=Math.max(1,Math.round(canvas.clientHeight*ratio))
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
      const female=!!state.gender,c=Math.cos(angle),s=Math.sin(angle)
      const bounds=Math.max(female?2.11:2.23,(state.pose===1?1.45:1.02)*height/width)
      const center=(female?.855:.89)*(1-zoom)+(female?1.442:1.525)*zoom
      const k=2/(bounds*(1-zoom)+Math.max(.63,.42*height/width)*zoom),w=k*height/width
      const vp=new Float32Array([-s*w,0,-c*.25,0,c*w,0,-s*.25,0,0,k,0,0,0,-center*k,0,1])
      const actor={id:'fitting',gender:female?'female':'male',hair:state.hair,outfit:state.outfit,color:state.color,x:0,y:0,z:0,az:0,gesture:['','wave','heart',''][state.pose]}
      // Simulated articulation only. The fitting room never asks for audio permission.
      const mouth=state.pose===3?Math.max(0,.45+.30*Math.sin(14*clock)+.24*Math.sin(21*clock)+.12*Math.cos(3.2*clock)):0
      gl.viewport(0,0,width,height)
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LEQUAL)
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      draw(vp,[actor],clock,[c*2,s*2,center],{quality:3,sunDir:[.76,-.39,.91],pack28:packs.active,mouth28:()=>mouth})
    }
  }
  function animate(now){
    if(ended||unavailable)return
    try{
      render(now)
      raf=requestAnimationFrame(animate)
    }catch{failed()}
  }
  sync()
  document.body.append(dialog)
  dialog.showModal()
  listen(canvas,'webglcontextlost',failed)
  try{
    gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
    if(!gl)return failed()
    packs=createPack28(gl,()=>{},{portrait:true})
    draw=createActors(gl)
    // Give the packed geometry a head start, but keep previews usable on a slow LAN.
    function start(){
      clearTimeout(startTimer)
      if(!previous)animate(performance.now())
    }
    startTimer=setTimeout(start,350)
    packs.select(Math.min(2,tier)).then(()=>{
      if(ended||unavailable)return
      resource=packs.active.shapes?packNames28[packs.active.tier]:'轻量'
      syncStatus()
      start()
    }).catch(()=>{if(!ended&&!unavailable){resource='轻量';syncStatus();start()}})
  }catch{failed()}
}

