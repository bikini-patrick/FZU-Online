import {createPack28,packNames28} from './packs28.mjs'
import {createFields,nearField} from './fields26.mjs'
import {frameBudget,smoothStep} from './motion25.mjs'
import {paddedArm,followArm} from './camera.mjs'
import {busLine} from './shuttle.mjs'
import {errandMarkers,trailGuide} from './errands.mjs'
import {gestures} from './campus.mjs'
import {roomById,catById} from './places22.mjs'
import {spots} from './spots.mjs'
import {prefs,dateLight} from './options.mjs'
import {raceCourse} from './course.mjs'
import {trackById} from './race.mjs'
import {makeFinish} from './finish.mjs'
import {ambience} from './ambience.mjs'
import {g,loadCampus,makeMatrix} from './world.mjs'
import {createActors,COLORS} from './avatar.mjs'
import {createSky} from './sky.mjs'
import {createRooms} from './indoors.mjs'
import {places,destinations,indoorHeight,npcs,wildlife} from './life.mjs'
import {entrances,librarySteps,doorAt,campusHeight,isDining,activityId,outside} from './entrances.mjs'
import {createSigns} from './signs.mjs'
import {maps,move} from './rules.mjs'
const $=s=>document.querySelector(s), cvs=$('#scene'), labels=$('#labels'),pad=$('#pad')
const {cos,sin,PI,hypot,min,max}=Math, clamp=(x,l,h)=>max(l,min(x,h)),dist=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const atlas=new Image()
let tile=atlas
atlas.onload=()=>{
 const bitmap=document.createElement('canvas')
 bitmap.width=bitmap.height=matchMedia('(pointer:coarse)').matches?1536:2304
 const ctx=bitmap.getContext('2d')
 if(ctx){ctx.drawImage(atlas,0,0,bitmap.width,bitmap.height);tile=bitmap}
}
atlas.src='assets/map.svg'
const mobile=matchMedia('(pointer:coarse)').matches
const mini=$('#radar').getContext('2d')
function radar(p,az,all,zone,track,pings,daily,goals,route){
 const range=zone?zone.r+15:110,k=160/range
 mini.fillStyle='#e2ead9';mini.fillRect(0,0,320,320)
 mini.save();mini.translate(160,160);mini.scale(k,k)
 if(p.inside){
   mini.scale(5,5);mini.translate(-p.x,p.y);mini.fillStyle='white';mini.fillRect(-7,-8,14,16)
   const floor=roomById(p.inside)
   mini.fillStyle='#a09476'
   if(floor)for(const [l,r,b,t] of floor.walls)mini.fillRect(l,-t,r-l,t-b)
   else{mini.fillRect(-7,-6,4.6,9);mini.fillRect(2.4,-6,4.6,9)}
   mini.fillStyle='#058971';mini.beginPath();mini.arc(0,-(floor?.point[1]??3),.6,0,7);mini.fill()
 }else{
   if(atlas.naturalWidth)mini.drawImage(tile,-1100-p.x,-1100+p.y,2200,2200)
   if(daily)for(const spot of spots){
     const x=spot.x-p.x,y=p.y-spot.y
     if(Math.hypot(x,y)>range)continue
     mini.fillStyle=spot.kind==='cat'?'#ed852b':'#098791'
     mini.beginPath();mini.arc(x,y,10/k,0,Math.PI*2);mini.fill()
     mini.lineWidth=3/k;mini.strokeStyle='#fff';mini.stroke()
   }
   if(track){
     mini.beginPath()
     for(const [x,y] of track.points)mini.lineTo(x-p.x,p.y-y)
     mini.lineJoin='round'
     mini.strokeStyle='#fff';mini.lineWidth=13/k;mini.stroke()
     mini.strokeStyle='#f16b20';mini.lineWidth=8/k;mini.stroke()
     const point=track.checks[p.cp]
     if(point){
       mini.beginPath();mini.arc(point[0]-p.x,p.y-point[1],track.radius,0,7)
       mini.fillStyle='#008af8a1';mini.fill();mini.lineWidth=3/k;mini.strokeStyle='#143785';mini.stroke()
     }
   }
   if(route.length){
     mini.beginPath()
     for(const [x,y] of route)mini.lineTo(x-p.x,p.y-y)
     mini.lineCap='round';mini.lineJoin='round'
     mini.strokeStyle='#fff';mini.lineWidth=12/k;mini.stroke()
     mini.strokeStyle=goals[0]?.kind==='lap'?'#058d88':'#e67520';mini.lineWidth=7/k;mini.stroke()
   }
   for(const goal of goals){
     const dx=goal.x-p.x,dy=p.y-goal.y,n=Math.min(1,(range*.84)/Math.max(1,Math.hypot(dx,dy)))
     mini.beginPath();mini.arc(dx*n,dy*n,14/k,0,PI*2);mini.fillStyle=goal.kind==='lap'?'#079b95':'#ef7122';mini.fill()
     mini.lineWidth=4/k;mini.strokeStyle='#fff';mini.stroke()
   }
   if(pings)for(const [x,y] of pings){
     mini.beginPath();mini.arc(x-p.x,p.y-y,16+4*Math.sin(performance.now()*.008),0,7)
     mini.fillStyle='#ffa60077';mini.fill();mini.lineWidth=4/k;mini.strokeStyle='#ff7328';mini.stroke()
   }
   if(zone){
     mini.lineWidth=4/k;mini.strokeStyle='#f36d25';mini.beginPath();mini.arc(zone.x-p.x,p.y-zone.y,zone.r,0,PI*2);mini.stroke()
   }else{
     for(const q of all)if(q.id!==p.id&&q.inside===p.inside){
       mini.beginPath();mini.arc(q.x-p.x,p.y-q.y,8/k,0,7);mini.fillStyle=COLORS[q.color];mini.fill()
       mini.strokeStyle='#fff';mini.lineWidth=3/k;mini.stroke()
     }
   }
 }
 mini.restore();mini.save();mini.translate(160,160);mini.rotate(-az)
 mini.beginPath();mini.moveTo(21,0);mini.lineTo(-15,-13);mini.lineTo(-9,0);mini.lineTo(-15,13);mini.closePath()
 mini.fillStyle='#0078c5';mini.strokeStyle='#fff';mini.lineWidth=4;mini.fill();mini.stroke();mini.restore()
}
function decoys(zone,height,seed){
 seed=(Math.abs(seed||331)%2147483646)+1
 const rand=()=>((seed=seed*16807%2147483647)/2147483647),a=[]
 for(let i=0;i<140&&a.length<28;i++){
   const th=rand()*PI*2,d=6+rand()*(zone.r-10),x=zone.x+cos(th)*d,y=zone.y+sin(th)*d,z=height(x,y)
   if(z<0||a.some(p=>hypot(p.x-x,p.y-y)<3))continue
   a.push({id:'prop'+i,x,y,z,az:rand()*2*PI,jump:0,prop:['box','bush','bin'][Math.floor(rand()*3)]})
 }
 return a
}
let court,world,draw,room,grade,loadTask,course,finish,signs
let packs,packState
export const currentPack28=()=>packState
export function selectPack28(tier){
 packs??=createPack28(g,s=>{
   if(s.phase==='focus'){
     if(!packState?.plus)return
     packState={...packState,focus:s.status}
   }else packState=s
   window.dispatchEvent(new CustomEvent('fzu-resources',{detail:packState}))
 })
 return packs.select(tier,prefs.bake29,prefs.all30)
}
export function releasePack28(){
 room?.release30?.()
 packs?.dispose()
 packs=packState=null
}
export async function ready(progress,current=()=>true){
 if(!loadTask)loadTask=loadCampus(progress).then(w=>{world=w;world.height=campusHeight(w.height);draw=createActors(g,world.actorLight);signs=createSigns(g);grade=createSky(g);room=createRooms(g);course=raceCourse(g);court=createFields(g);finish=makeFinish(g)}).catch(e=>{loadTask=null;throw e})
 await loadTask
 if(!current())return
 if(packState?.phase!=='ready'||packState.wanted!==prefs.pack28||packState.reason){
   progress('准备'+packNames28[prefs.pack28]+'角色与材质')
   await selectPack28(prefs.pack28)
 }
}
export function start(send,getState,myId,toast,getAudio,mouth28){
 const ambient=ambience(getAudio)
 const player=()=>getState()?.players.find(q=>q.id===myId)
 let brake=false,portraitView=null,restoreAt=0,sceneEye=null,studio=null,vertical=0,lastControl=0,prevBike=false
 function studioMode(enable){
   if(enable&&!studio)portraitView={az,pitch}
   if(!enable&&portraitView){az=portraitView.az;pitch=portraitView.pitch;portraitView=null}
   studio=enable&&sceneEye?[...sceneEye]:null
   $('#game').classList.toggle('framing',!!studio)
   $('#studio').hidden=!studio
   labels.hidden=!!studio;vertical=0;arm=null;release()
   if(studio)toast('自由摄影 · 移动取景，空格上升，C 下降，P 拍摄')
 }
 const unlock=()=>{if(document.pointerLockElement===cvs)document.exitPointerLock?.()}
 let az=0,pitch=-.16,zoom=4.65,first=false,virtualRun=false,touch=null,drag=null,stickX=0,stickY=0
 let turnKey='',arm=null,front=false
 function face(){
   const p=player()
   if(!p||studio||p.bike||p.shuttle||p.seat||p.fishing)return toast('请在步行时使用正面视角')
   first=false;front=!front;arm=null
   toast(front?'正面视角 · 按 K 或拖动画面退出':'已恢复跟随视角')
 }
 let shoot=false,active=true,last=performance.now(),lastMap=-1,frame,init='',previous,propMap,decor=[],friend=null,actors=new Map(),tags=[],pressed=new Set()
 const abort=new AbortController(),listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:abort.signal})
 const blocked=()=>$('#modal').open||document.hidden||!$('#load').hidden
 function centerPad(){
   stickX=stickY=0;touch=null;pad.firstElementChild.style.transform=''
   pad.style.left=pad.style.top=pad.style.bottom=''
 }
 const release=()=>{pressed.clear();drag=null;brake=false;vertical=0;centerPad();unlock();ambient.quiet()}
 const view=()=>{if(player()?.shuttle)return;front=false;first=!first;arm=null
   if(player()?.fishing){az=player().az+(first?0:.27);pitch=first?-.11:-.26}
   toast(first?'第一人称':'第三人称')}
 function controls(){
   const axis=(w,a)=>Number(pressed.has(w)||pressed.has(a))
   let f=axis('KeyW','ArrowUp')-axis('KeyS','ArrowDown')-stickY,r=axis('KeyD','ArrowRight')-axis('KeyA','ArrowLeft')+stickX
   const state=getState(),p=player()
   if(blocked()||studio||p?.fishing||p?.shuttle||p?.partner&&(!p.leading||!['hand','ride','follow'].includes(p.duo||'hand')))f=r=0
   let run=(!p?.partner||p.leading)&&(virtualRun||pressed.has('ShiftLeft')||pressed.has('ShiftRight'))
   if(run&&!p?.bike&&(state?.mode==='free'&&state.life.energy<=0||p?.penalty>0)){
     run=false
     if((r||f)&&performance.now()-lastControl>2800){
       lastControl=performance.now();toast(p.penalty?'空抓后暂时无法冲刺':'体力不足，去食堂用餐或回宿舍休息吧')
     }
   }
   if(p?.bike)return {type:'input',x:clamp(r,-1,1),y:clamp(f,-1,1),az:p.az,run,brake:!!(brake||pressed.has('Space')||blocked()||studio)}
   const a=max(1,hypot(f,r)),x=(cos(az)*f+sin(az)*r)/a,y=(sin(az)*f-cos(az)*r)/a
   return {type:'input',x,y,az:(f||r)?Math.atan2(y,x):az,run,pairRun:!!p?.partner}
 }
 let was=false
 function transmit(){
   const p=player()
   if(!p||p.role==='caught'||getState().phase==='end')return
   const m=controls(),moving=!!(m.x||m.y||p.bike)
   if(moving||was)send(m)
   was=moving
 }
 const net=setInterval(transmit,50)
 listen(window,'resize',()=>{lastMap=-1;centerPad()})
 listen(window,'blur',release);listen(document,'visibilitychange',release)
 listen(window,'keydown',e=>{
   if(blocked())return
   if(e.code==='Space'){
     e.preventDefault()
     if(!e.repeat&&!studio&&!player()?.partner&&!player()?.shuttle&&!player()?.bike&&!player()?.fishing)send({type:'jump'})
   }
   if(e.code==='KeyV'&&!e.repeat&&!studio)view()
   if(['Space','KeyC','KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)){
     e.preventDefault();pressed.add(e.code);if(!e.repeat)transmit()
   }
 })
 listen(window,'keyup',e=>{if(pressed.delete(e.code))transmit()})
 function shiftView(x,y,k){
   if(front){front=false;az=(player()?.az??az)+PI;pitch=-.07;arm=null}
   az-=x*k;pitch=clamp(pitch-y*k,studio?-1.5:-.87,studio?1.4:.72)
   restoreAt=performance.now()+950
 }
 listen(cvs,'pointerdown',e=>{
   if(blocked())return
   if(e.pointerType==='touch'&&prefs.floatPad&&touch===null&&e.clientX<innerWidth*.38&&e.clientY>innerHeight*.61){
     const w=pad.offsetWidth
     if(w){pad.style.left=clamp(e.clientX-w/2,9,innerWidth*.43-w)+'px';pad.style.top=clamp(e.clientY-w/2,innerHeight*.52,innerHeight-w-9)+'px';pad.style.bottom='auto'
       touch=e.pointerId;pad.setPointerCapture(e.pointerId);joy(e);return}
   }
   if(e.pointerType==='mouse'&&prefs.lock&&cvs.requestPointerLock&&!document.pointerLockElement){
     try{cvs.requestPointerLock()?.catch(()=>toast('无法锁定鼠标，仍可拖动环顾'))}catch{}
   }
   if(!drag){drag={x:e.clientX,y:e.clientY,id:e.pointerId};cvs.setPointerCapture(e.pointerId)}
 })
 listen(cvs,'pointermove',e=>{
   if(blocked())return
   if(document.pointerLockElement===cvs){shiftView(e.movementX,e.movementY,.0029);return}
   if(drag?.id!==e.pointerId)return
   shiftView(e.clientX-drag.x,e.clientY-drag.y,(e.pointerType==='touch'?3.5:2.8)/min(innerWidth,innerHeight))
   drag.x=e.clientX;drag.y=e.clientY
 })
 listen(document,'pointerlockchange',()=>{drag=null})
 listen(cvs,'lostpointercapture',e=>{if(drag?.id===e.pointerId)drag=null})
 listen(cvs,'wheel',e=>zoom=clamp(zoom+e.deltaY*.004,2.4,8))
 listen(pad,'pointerdown',e=>{if(touch!==null)return;touch=e.pointerId;pad.setPointerCapture(touch);joy(e)})
 function joy(e){
   if(e.pointerId!==touch)return
   const b=pad.getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2,k=max(36,hypot(x,y))
   stickX=x/k;stickY=y/k;pad.firstElementChild.style.transform='translate('+36*stickX+'px,'+36*stickY+'px)'
 }
 listen(pad,'pointermove',joy)
 listen(pad,'lostpointercapture',e=>{if(touch===e.pointerId){centerPad();transmit()}})
 listen($('#jump'),'pointerdown',e=>{
   if(player()?.bike){brake=true;e.currentTarget.setPointerCapture(e.pointerId);transmit()}
   else send({type:'jump'})
 })
 listen($('#jump'),'lostpointercapture',()=>{brake=false;transmit()})
 for(const [id,value] of [['#raise',1],['#lower',-1]]){
   listen($(id),'pointerdown',e=>{vertical=value;e.currentTarget.setPointerCapture(e.pointerId)})
   listen($(id),'lostpointercapture',()=>vertical=0)
 }
 listen($('#leaveStudio'),'click',()=>studioMode(false))
 listen($('#shutter'),'click',()=>shoot=true)
 listen($('#view'),'click',view)
 const sprint=$('#sprint');sprint.setAttribute('aria-pressed','false')
 listen(sprint,'click',()=>{virtualRun=!virtualRun;sprint.setAttribute('aria-pressed',virtualRun)})
 let tagCount=0
 function marker(vp,x,y,z,name,spot=false){
   const a=n=>vp[n]*x+vp[n+4]*y+vp[n+8]*z+vp[n+12],d=a(3)
   if(d<=.2||d>32)return
   const X=a(0)/d,Y=a(1)/d
   if(Math.abs(X)>.94||Math.abs(Y)>.93)return
   let tag=tags[tagCount++]
   if(!tag){tag=document.createElement('span');tags.push(tag);labels.append(tag)}
   tag.hidden=false;tag.className=spot?'spot':'';tag.textContent=name;tag.style.left=(50+50*X)+'%';tag.style.top=(50-50*Y)+'%'
 }
 const budget=frameBudget(prefs.quality,mobile)
 let seenNow=-1,seenAt=0
 const meter=$('#meter23')
 let meterAt=0,meterFrames=0,packDisplay=0
 function countFrame(t){
   if(!prefs.meter){
     if(!meter.hidden)meter.hidden=true
     meterAt=0;return
   }
   if(!meterAt||t-meterAt>2500){
     meterAt=t;meterFrames=0;meter.textContent='测量帧率中';meter.hidden=false;return
   }
   meterFrames++
   if(t-meterAt<850)return
   meter.textContent=Math.round(1000*meterFrames/(t-meterAt))+' FPS · '+cvs.width+' × '+cvs.height+' · '+packNames28[packDisplay]
   meterAt=t;meterFrames=0
 }
 function paint(t){
   if(!active)return
   frame=requestAnimationFrame(paint)
   const state=getState()
   if(!state||document.hidden)return
   const source=state.players.find(x=>x.id===myId)
   if(!source)return
   const elapsed=t-last;last=t
   const dt=clamp(elapsed*.001,.001,.12),zone=maps.find(a=>a.id===state.map)
   if(front&&(studio||source.bike||source.shuttle||source.seat||source.fishing||state.phase!=='lobby'))front=false
   if(source.partner!==previous?.partner){virtualRun=false;sprint.setAttribute('aria-pressed','false')}
   if(source.bike!==prevBike){virtualRun=false;prevBike=!!source.bike;sprint.setAttribute('aria-pressed','false')}
   if(studio&&(state.mode!=='free'||source.inside||source.bike))studioMode(false)
   if(state.now!==seenNow){seenNow=state.now;seenAt=t}
   const localTime=(state.now+Math.max(0,Math.min(t-seenAt,100)))/1000
   const {tier,scale}=budget(elapsed,prefs.quality,prefs.auto,shoot||blocked())
   if(tier!==prefs.quality){prefs.quality=tier;window.dispatchEvent(new Event('fzu-quality'))}
   const W=cvs.clientWidth,H=cvs.clientHeight
   if(!W||!H)return
   const capturing=shoot&&state.mode==='free',q=capturing?3:prefs.quality
   const maxSide=(mobile?[880,1190,1520,1920]:[1190,1540,1920,2560])[q]
   const ratio=capturing?(mobile?1920:2560)/max(W,H):min(max(devicePixelRatio,q===3?1.16:1),[1,1.28,1.55,2][q],maxSide/max(W,H))*scale
   const w=Math.round(W*ratio),h=Math.round(H*ratio)
   if(capturing||Math.abs(w-cvs.width)>24||Math.abs(h-cvs.height)>24||Math.abs(w/h-cvs.width/cvs.height)>.025){cvs.width=w;cvs.height=h}
   ambient.tick(state,source,blocked())
   const playing=['hide','seek','hunting'].includes(state.phase),blind=source.role==='seeker'&&state.phase==='hide'
   if(blind){labels.replaceChildren();tags=[];shoot=false;return}
   const aState=state.players.filter(u=>u.inside===source.inside&&Number.isFinite(u.x))
   for(const id of actors.keys())if(!aState.some(u=>u.id===id))actors.delete(id)
   const me=source.role==='caught'?state.players.find(x=>x.role==='seeker')||source:source
   const track=state.mode==='race'?trackById(state.track):null
   const daySpot=state.mode==='free'&&!me.inside?spots.find(s=>Math.hypot(s.x-me.x,s.y-me.y)<3.9):null
   const reset=[me.id,state.round,state.map,me.inside,state.phase==='lobby',state.mode,state.track].join(':')
   if(init!==reset||!previous||dist(previous,me)>(me.bike?14:6)){
     front=false
     az=me.az+(daySpot&&!first?(daySpot.kind==='cat'?1.07:.32):0)
     const facingDining=entrances.some(d=>isDining(d.id)&&dist(d,me)<31&&cos(az-d.az)>.8)
     pitch=me.inside?-.23:daySpot?-.38:facingDining?(first?.19:.076):-.16
     if(nearField(me)?.id==='hoop')pitch=.08
     arm=null;actors.clear();release();init=reset
   }
   if(me.duo==='picture'&&previous?.duo!=='picture'&&!studio){first=false;front=true;arm=null}
   if(state.sports?.aim&&!studio){front=false;az=me.az;pitch=nearField(me)?.id==='hoop'?.08:-.07}
   if(me.fishing&&!previous?.fishing&&!studio){az=me.az+(first?0:.27);pitch=first?-.11:-.26;release()}
   if(state.errand?.job&&!studio&&!me.inside){
     const task=state.errand.job
     const key=[task.kind,task.order,task.target,task.cp].join(':')
     if(key!==turnKey&&!me.bike&&!me.moving){
       const aim=trailGuide(task,me).aim
       if(aim){
         az=Math.atan2(aim[1]-me.y,aim[0]-me.x)
         pitch=first?-.14:-.24
       }
     }
     turnKey=key
   }else turnKey=''
   if(me.shuttle&&!previous?.shuttle){first=false;pitch=-.26;az=me.az;release()}
   if(me.seat&&!previous?.seat){
     portraitView={az,pitch}
     az=Math.atan2(me.seat.y*.62,me.seat.x);pitch=me.pose==='sleep'?-.18:-.37
     release()
   }else if(!me.seat&&previous?.seat&&portraitView){
     az=portraitView.az;pitch=portraitView.pitch;portraitView=null
   }
   previous=me
   const height=me.inside?(x,y)=>indoorHeight(x,y,me.inside):world.height
   for(const u of aState){
     const old=actors.get(u.id),p={...u}
     if(old&&dist(old,p)<2.5){
       const k=1-Math.exp(-dt*(u.partner?18:u.id===myId?14:21))
       if(u.id===myId&&!u.partner&&u.moving&&u.role!=='caught'){
         const input=controls()
         move(p,input,.046,height,playing?zone:null)
         p.moving=u.moving;p.run=u.run
       }
       smoothStep(old,p,k,height)
       p.jump=old.jump+(p.jump-old.jump)*k
       p.az=old.az+Math.atan2(sin(p.az-old.az),cos(p.az-old.az))*k
     }
     const ball=state.sports?.flights.find(s=>s.by===u.id)
     if(ball&&localTime*1000-ball.at<680&&!p.inside&&!p.bike&&!p.moving&&!p.partner){
       p.shot26=ball.field;p.follow26=Math.max(0,1-(localTime*1000-ball.at)/680)
     }
     actors.set(u.id,p)
   }
   const p=actors.get(me.id)
   if(!p)return
   if((p.bike||p.shuttle||p.passenger)&&!studio&&!drag&&t>restoreAt)az+=Math.atan2(sin(p.az-az),cos(p.az-az))*(1-Math.exp(-dt*7))
   const widthRatio=W/H,v=p.inside?(widthRatio<1?.78:.635):tanFov(widthRatio),u=v*widthRatio
   const posed=!!p.partner&&['hug','shake','highfive'].includes(p.duo)
   const yaw=front?p.az+(posed?PI/2:PI):az,tilt=front?-.07:pitch
   const f=[cos(yaw)*cos(tilt),sin(yaw)*cos(tilt),sin(tilt)],right=[sin(yaw),-cos(yaw),0],up=[-cos(yaw)*sin(tilt),-sin(yaw)*sin(tilt),cos(tilt)]
   const seated=p.seat&&!studio
   const focusPet=daySpot?.kind==='cat'&&!p.bike&&!studio&&!first&&!front&&!p.partner
   const target=[p.x,p.y,p.z+(first?(p.bike?1.75:1.57):p.bike?1.2:p.prop!=='none'?.8:1.1)+p.jump*.6]
   const peer=p.partner&&actors.get(p.partner)
   if(peer&&!first&&!studio){
     const k=.5*(1-clamp((dist(peer,p)-.88)/.58,0,1))
     target[0]+=(peer.x-p.x)*k
     target[1]+=(peer.y-p.y)*k
     target[2]+=(peer.z-p.z)*k
   }
   if(p.duo==='bench')target[2]-=.23
   if(front)target[2]-=.21
   if(focusPet){
     const weight=clamp(1-Math.hypot(p.x-daySpot.x,p.y-daySpot.y)/3.9,0,1)
     target[0]+=(daySpot.tx-p.x)*.49*weight
     target[1]+=(daySpot.ty-p.y)*.49*weight
     target[2]-=.28*weight
   }
   if(seated){
     target[0]=p.seat.x;target[1]=p.seat.y;target[2]=p.seat.z+(p.pose==='sleep'?.44:1)
   }
   let len=0
   if(seated){
     for(let l=.25;l<4.6;l+=.1){
       if(Math.abs(target[0]-l*f[0])>6.55||Math.abs(target[1]-l*f[1])>7.2||target[2]-l*f[2]>4.09||target[2]-l*f[2]<.45)break
       len=l
     }
   }else if(p.shuttle)len=6.8
   else if(!first&&!studio){
     const limit=front?(widthRatio<.78&&peer?3.38:2.94):p.inside?(roomById(p.inside)?3.1:3.65):p.bike?zoom+1.1:focusPet?Math.max(3,zoom+(widthRatio<.75?1.36:-.72)):zoom
     arm=followArm(arm,paddedArm(target,f,right,limit,height,p.inside),dt)
     len=arm.length
   }
   if(seated||p.shuttle||first||studio)arm=null
   const showSelf=studio||seated||p.shuttle||arm?.visible
   if(!seated&&!p.shuttle&&!studio){
     const eyeHeight=p.z+(p.bike?1.75:1.57)+p.jump
     target[2]+=(eyeHeight-target[2])*(arm?.eyeMix??1)
   }
   let eye=target.map((n,j)=>n-len*f[j])
   if(studio){
     const d=dt*(pressed.has('ShiftLeft')?17:6)
     const forward=+pressed.has('KeyW')-pressed.has('KeyS')-stickY,lateral=+pressed.has('KeyD')-pressed.has('KeyA')+stickX
     for(let j=0;j<3;j++)studio[j]+=d*(forward*f[j]+lateral*right[j])
     studio[2]=clamp(studio[2]+d*(vertical+Number(pressed.has('Space'))-Number(pressed.has('KeyC'))),.55,145)
     for(let j=0;j<2;j++)studio[j]=clamp(studio[j],-1000,1000)
     eye=studio.slice()
   }
   sceneEye=eye
   const hour=state.hour,opts={...dateLight(hour),hour,weather:state.weather,time:t*.001,quality:q,inside:!!p.inside,film:prefs.film,nearShadow:prefs.nearShadow,bloom:prefs.bloom}
   opts.pack28=packs?.active
   opts.bake29=prefs.bake29
   if(prefs.auto&&tier===0&&scale<.79&&!capturing&&opts.pack28?.tier){
     opts.pack28={tier:0,actor:null,terrain:null}
   }
   opts.bake30=opts.bakeGround30=!!(prefs.bake29&&prefs.all30&&opts.pack28?.tier)
   if(p.inside||!opts.bake30)packs?.active?.focus33?.clear()
   opts.mouth28=prefs.lips28?mouth28:undefined
   opts.heightAt=height
   opts.site=p.inside
   opts.decor=state.life.term?.decor||0
   opts.serverNow=localTime*1000
   opts.photo=!!studio&&prefs.depth25&&!mobile
   opts.shelf=state.lesson?.shelf
   opts.lamps=state.players.filter(q=>q.inside==='study'&&q.seat).map(q=>q.seat)
   const goals=errandMarkers(state,p)
   const guide=p.shuttle?{route:busLine(p.line).points,steps:[]}:trailGuide(p.inside?null:state.errand?.job,p)
   opts.beacons=state.phase==='hunting'?state.hunt.nearby:goals.filter(m=>dist(m,p)<78)
   for(const step of guide.steps){
     step.z=height(step.x,step.y)
     if(step.z>=0)opts.beacons.push(step)
   }
   let vp,roomBaked=false
   g.viewport(0,0,cvs.width,cvs.height);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL)
   if(p.inside){
     vp=makeMatrix(right,up,f,eye,u,v);roomBaked=room(activityId(p.inside),vp,eye,hour,opts)
   }else{
     room?.release30?.()
     vp=world.render(eye,yaw,tilt,u,v,opts.sunDir,false,opts)
     court(vp,eye,opts,state,p)
     signs(vp,eye,opts)
     if(track)course(vp,track,p.cp,height)
   }
   if(!capturing&&packState?.phase==='ready'){
     const reduced=opts.pack28?.tier<packState.tier
     const terrainOff=!p.inside&&!!opts.pack28?.terrain&&!world.stats.terrainTier
     const bakeOff=!p.inside&&!!packState.hasBake29&&prefs.bake29&&!world.stats.bakeTier29
     const zoneCount30=p.inside||reduced?packState.zoneCount30:world.stats.zoneCount30
     const indoor=p.inside?(roomBaked?'lit':'base'):null
     if(!!packState.reduced!==reduced||!!packState.terrainOff!==terrainOff||!!packState.bakeOff!==bakeOff||
       packState.zoneCount30!==zoneCount30||(packState.indoor??null)!==indoor){
       packState={...packState,reduced,terrainOff,bakeOff,zoneCount30,indoor}
       window.dispatchEvent(new CustomEvent('fzu-resources',{detail:packState}))
     }
   }
   const extra=p.inside||state.mode!=='free'?[]:npcs(localTime,height,{...opts,player:p,players:state.players}).filter(x=>dist(x,p)<47)
   friend=extra.find(x=>!x.ambient&&dist(x,p)<5)
   if(state.mode==='hide'&&propMap!==zone.id+state.seed){decor=decoys(zone,height,state.seed);propMap=zone.id+state.seed}
   const group=aState.map(x=>actors.get(x.id)).filter(x=>x.role!=='caught'&&(showSelf||x.id!==p.id))
   if(aState.some(q=>q.partner))opts.partners=aState.map(u=>actors.get(u.id))
   opts.now=state.now
   opts.cats=[]
   if(!p.inside&&state.mode==='free')opts.wildlife=wildlife(localTime,height,eye,opts)
   if(!p.inside&&state.mode==='free')for(const spot of spots){
     if(spot.kind!=='cat'||Math.hypot(eye[0]-spot.tx,eye[1]-spot.ty)>40)continue
     opts.cats.push({...state.cats.find(v=>v.id===spot.id),x:spot.tx,y:spot.ty,z:spot.tz,az:spot.az+PI})
   }
   if(!showSelf&&p.fishing&&!studio)opts.angler=p
   draw(vp,[...group,...(front?extra.filter(a=>dist(a,p)>4.5):extra),...(state.mode==='hide'?decor:[])],t*.001,eye,opts)
   grade(hour,state.weather,t*.001,!!p.inside,opts)
   finish(q,cvs.width,cvs.height,opts)
   if(!capturing){packDisplay=!p.inside&&opts.pack28?.focus33&&world.stats.focus33>0?3:opts.pack28?.tier||0;countFrame(t)}
   if(state.mode!=='free')shoot=false
   if(shoot){
     shoot=false
     const visible=group.filter(a=>{
       const {x,y,z}=a.seat||a,center=z+(a.pose==='sleep'?.46:.98)
       const clip=n=>vp[n]*x+vp[n+4]*y+vp[n+8]*center+vp[n+12]
       const w=clip(3)
       return w>.15&&Math.abs(clip(0))<w&&Math.abs(clip(1))<w
     }).map(a=>a.id)
     const check={type:'errand',action:'photo',az:yaw,pitch:tilt,visible,studio:!!studio}
     cvs.toBlob(blob=>{
       if(!active)return
       if(!blob)return toast('本次拍摄没有成功')
       const url=URL.createObjectURL(blob),a=document.createElement('a')
       a.download='旗山留影-'+Date.now()+'.jpg';a.href=url;a.click()
       setTimeout(()=>URL.revokeObjectURL(url),30000)
       toast('已拍摄校园照片');if(getState()?.mode==='free')send(check)
     },'image/jpeg',.96)
   }
   tagCount=0
   for(const m of opts.beacons){
     if(m.kind==='trail'||m.kind==='hunt'&&dist(p,m)>15)continue
     marker(vp,m.x,m.y,m.z+(m.kind==='lap'?3.85:2.35),m.kind==='hunt'?'校园卡':m.kind==='lap'?'跑步检查点':state.errand.job.parcel?'送达':'取件',true)
   }
   if(track&&track.checks[p.cp]){
     const [x,y]=track.checks[p.cp]
     const gap=Math.hypot(x-p.x,y-p.y),turn=Math.atan2(y-p.y,x-p.x)
     const heading=$('#turn')
     if(heading){
       heading.style.transform='rotate('+(az-turn)+'rad)'
       $('#gap').textContent=Math.round(gap)+' m'
     }
     marker(vp,x,y,height(x,y)+4.95,p.cp===track.checks.length-1?'终点':'第 '+(p.cp+1)+' 门',true)
   }
   if(!playing&&!front){
     for(const a of [...group,...extra]){
       if(a.ambient)continue
       if(a.id===p.id&&!a.emoji&&!a.bubble)continue
       const loc=a.seat||a,text=a.bubble||gestures.find(item=>item[0]===a.gesture)?.[2]
       marker(vp,loc.x,loc.y,loc.z+(a.pose==='sleep'?1.12:a.shuttle?2.64:a.bike?2.33:2.12)+a.jump,(a.emoji?a.emoji+' ':'')+(text?text+' · ':'')+a.name+(a.role==='npc'?' · NPC':''))
     }
     if(state.mode==='free'&&!p.inside){
       const here=doorAt(p)
       for(const d of entrances){
         const sign=d.id==='study'&&dist(d,p)>33?librarySteps:d
         if(here?.id===d.id||dist(sign,p)>33)continue
         const q=destinations.find(a=>a.id===d.id)
         const {x,y}=outside(sign)
         marker(vp,x,y,height(x,y)+2.25,q.name+' · 入口',true)
       }
       for(const q of places){
         if(isDining(q.id)||here?.id===q.id||dist(q,p)<=4.3)continue
         marker(vp,q.x,q.y,height(q.x,q.y)+1.7,q.name,true)
       }
     }
     if(p.inside){
       const r=roomById(p.inside)||destinations.find(a=>a.id===p.inside)
       const [ix,iy]=r.point||[0,3],d=hypot(p.x-ix,p.y-iy)
       if(d>(r.point?2.25:3))marker(vp,ix,iy,2.48,r.action+' · '+Math.ceil(d)+' m',true)
     }
     for(const cat of opts.cats)marker(vp,cat.x,cat.y,cat.z+1.46,catById(cat.id).name+(cat.eating?' · 用餐中':''),true)
     if(!p.inside&&state.mode==='free'&&!p.fishing)for(const s of spots){
       if(s.kind==='fish'&&dist(p,s)>3.6)marker(vp,s.x,s.y,height(s.x,s.y)+1.85,'垂钓 · '+s.name,true)
     }
   }
   for(let i=tagCount;i<tags.length;i++)tags[i].hidden=true
   if(t-lastMap>140){
     radar(p,yaw,state.players,playing?zone:null,track,state.phase==='hunting'?state.hunt.pulse:state.pings,state.mode==='free',goals,guide.route);lastMap=t
     $('#boundary').hidden=!playing||dist(zone,p)<zone.r-2.8
   }
 }
 function tanFov(r){return r>=1?.56:.72}
 frame=requestAnimationFrame(paint)
 return {face,facing:()=>front,friend:()=>friend,release,studio:()=>!!studio,studioMode,photo(){shoot=true},reset:()=>{init=''},stop(){active=false;meter.hidden=true;studioMode(false);ambient.stop();abort.abort();clearInterval(net);cancelAnimationFrame(frame);labels.replaceChildren()}}
}
