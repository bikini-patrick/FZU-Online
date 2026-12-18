import {WARDROBE, collections, canWear, isUnlocked, colorKey, defaultLook, normalizeLook, slots, legacyLook} from './wardrobe.mjs'
import {createActors} from './avatar.mjs'
import {icon} from './icons.mjs'
import {createPack28,packNames28} from './packs28.mjs'

const views=['全身','近看']
const labels=['发型','上衣','下装','鞋子','背包','配饰']
const hairTones=['墨黑','深棕','栗棕','奶茶','亚麻金','雾蓝']
const dyes=['原色','橘红','天蓝','金黄','薄荷','紫罗兰','樱粉','奶白','藏青']
const actions=['放松','挥手','比心','说话','比耶','盖章','坐下']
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

export function openFitting({gender,hair,outfit,color,tier=0,onApply,look,progress={}}){
  if(document.getElementById('fit28'))return
  let style=normalizeLook(look,{gender,hair,outfit,color},progress)
  const state={gender:Number(style.gender==='female'),frame:0,pose:0,tab:0}
  const choices=slot=>WARDROBE[slot].filter(it=>slot!=='hair'||it.id[5]===style.gender[0])
  const pick=items=>items[Math.floor(Math.random()*items.length)]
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
       ${group('tab','造型',labels)}
       <div class="fit-options fit-catalogue" role="group" aria-label="单品"></div>
       <div class="fit-options fit-dyes" role="group" aria-label="换色"></div>
       <div class="fit-block fit-collections"><b>限定配色</b><div class="fit-options"></div></div>
       ${group('pose','动作',actions)}
     </div>
     <div class="fit-foot">
      <button type="button" data-fit28="random">随机搭配</button>
      <button type="button" data-fit28="restore">恢复默认</button>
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
  const options=[...dialog.querySelectorAll('button[data-id]')].filter(b=>b.dataset.fit28!=='rotate')
  function sync(){
    for(const b of options)b.setAttribute('aria-pressed',String(state[b.dataset.fit28]===Number(b.dataset.id)))
    const slot=slots[state.tab],items=choices(slot),it=items.find(item=>item.id===style[slot])
    const key=colorKey(slot),active=document.activeElement
    const restoreFocus=active?.matches('#fit28 .fit-list [data-fit28]')?[active.dataset.fit28,active.dataset.id]:null
    one('.fit-catalogue').innerHTML=items.map((item,i)=>{
      const locked=!isUnlocked(item,progress)
      const note=locked?'<small>锁 · '+(item.id==='acc_3'?'食堂':'嘉锡大道')+'打卡</small>':''
      return '<button type="button" data-fit28="item" data-id="'+i+'" data-look="'+item.id+'" aria-pressed="'+(item===it)+'" '+(locked?'disabled':'')+'>'+item.name+note+'</button>'
    }).join('')
    one('.fit-dyes').innerHTML=(slot==='hair'?hairTones:dyes).map((title,i)=>
      '<button type="button" data-fit28="color" data-id="'+i+'" title="'+title+'" aria-label="'+title+'" style="background:'+it.colors[i]+'" aria-pressed="'+(style[key]===i)+'">'+icon('check')+'</button>').join('')
    one('.fit-dyes').hidden=it.id==='acc_0'
    one('.fit-collections .fit-options').innerHTML=collections.map((set,i)=>{
      const lock=!canWear(set,progress)
      const applied=slots.slice(1).every(s=>style[colorKey(s)]===i+9)
      return '<button type="button" data-fit28="palette" data-id="'+i+'" aria-pressed="'+applied+'" '+(lock?'disabled':'')+'><i style="background:'+set.colors[0]+'"></i>'+set.name+(lock?'<small>'+(set.item?'校园商店':'护照第 '+(i+1)+' 页')+'</small>':'')+'</button>'
    }).join('')
    if(restoreFocus)one('[data-fit28="'+restoreFocus[0]+'"][data-id="'+restoreFocus[1]+'"]')?.focus({preventScroll:true})
    stage.classList.toggle('close-up',!!state.frame)
    syncStatus()
  }
  const lifetime=new AbortController()
  const listen=(el,k,fn)=>el.addEventListener(k,fn,{signal:lifetime.signal})
  let gl,draw,packs,raf,ended=false,unavailable=false
  let angle=.34,target=angle,zoom=0,drag=null,previous=0,clock=1.12
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  function release(){
    cancelAnimationFrame(raf)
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
    if(commit)onApply(legacyLook(style))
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
    style={...style}
    if(key==='front')target=Math.round(angle/(Math.PI*2))*Math.PI*2
    else if(key==='rotate')target+=id*Math.PI/4
    else if(key==='restore'){style=defaultLook(style.gender);target=.34;state.pose=state.frame=0}
    else if(key==='random'){
      for(const slot of slots){
        const item=pick(choices(slot).filter(it=>isUnlocked(it,progress)))
        style[slot]=item.id
        style[colorKey(slot)]=Math.floor(Math.random()*(slot==='hair'?6:9))
      }
    }else if(key==='gender'){
      state.gender=id
      style.gender=id?'female':'male'
      style.hair=defaultLook(style.gender).hair
    }else if(key==='item'){
      const slot=slots[state.tab],item=choices(slot)[id]
      if(!isUnlocked(item,progress))return
      style[slot]=item.id
      style[colorKey(slot)]=0
    }else if(key==='color')style[colorKey(slots[state.tab])]=id
    else if(key==='palette'){
      if(!canWear(collections[id],progress))return
      for(const slot of slots.slice(1))style[colorKey(slot)]=id+9
    }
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
      const minRatio=[1.65,1.73,1.85][packs.active.tier]
      const ratio=Math.min(Math.max(devicePixelRatio||1,minRatio),2,1120/Math.max(canvas.clientWidth,canvas.clientHeight))
      const width=Math.max(1,Math.round(canvas.clientWidth*ratio)),height=Math.max(1,Math.round(canvas.clientHeight*ratio))
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
      const female=!!state.gender,c=Math.cos(angle),s=Math.sin(angle)
      const bounds=Math.max(female?2.016:2.118,(state.pose===1?1.45:1.02)*height/width)
      const floor=state.pose===6
      const center=(floor?.68:female?.801:.843)*(1-zoom)+(female?1.346:1.426)*zoom-(floor?.74*zoom:0)
      const k=2/(bounds*(1-zoom)+Math.max(.8,.67*height/width)*zoom),w=k*height/width
      const vp=new Float32Array([-s*w,0,-c*.25,0,c*w,0,-s*.25,0,0,k,0,0,0,-center*k,0,1])
      const actor={id:'fitting',...legacyLook(style),x:0,y:0,z:0,az:0,gesture:['','wave','heart','','peace','stamp','sit'][state.pose]}
      // Simulated articulation only. The fitting room never asks for audio permission.
      const mouth=state.pose===3?Math.max(0,.45+.30*Math.sin(14*clock)+.24*Math.sin(21*clock)+.12*Math.cos(3.2*clock)):0
      gl.viewport(0,0,width,height)
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LEQUAL)
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      draw(vp,[actor],clock,[c*2,s*2,center],{quality:3,fitting:true,sunDir:[.76,-.39,.91],pack28:packs.active,mouth28:()=>mouth})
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
    // Start with the local procedural meshes. The selected material pack may
    // still be in flight and must not leave the preview empty on first open.
    resource='轻量'
    syncStatus()
    animate(performance.now())
    if(unavailable)return
    packs.select(Math.min(2,tier)).then(()=>{
      if(ended||unavailable)return
      resource=packs.active.shapes?packNames28[packs.active.tier]:'轻量'
      syncStatus()
    }).catch(()=>{if(!ended&&!unavailable){resource='轻量';syncStatus()}})
  }catch{failed()}
}

