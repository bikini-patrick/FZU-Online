import './landscape40.mjs'
import {createVoice} from './voice26.mjs'
import {mountInvite} from './invite40.mjs'
import {openFitting} from './fitting28.mjs'
import {packNames28,packBytes28,lightBytes29,zoneBytes30} from './packs28.mjs'
import {WARDROBE,defaultLook,normalizeLook,legacyLook} from './wardrobe.mjs'
import {createPassport} from './passport.mjs'
import {createDecoder} from './network40.mjs'
import {hubBody} from './hub26.mjs'
import {teamHint} from './team26.mjs'
import {sportHud,sportNext,fields} from './fields26.mjs'
import {dailyGoals,badges,countFor,inShop} from './market26.mjs'
let tab26='today'
import {mountPortraits} from './portrait24.mjs'
import {handPanel} from './social24.mjs'
import {busLine} from './shuttle.mjs'
import {terminal,emoteWheel} from './terminal.mjs'
import {gestures,passActive,stateNotice} from './campus.mjs'
import {errandHud,errandMarkers,taskTrail} from './errands.mjs'
import {lessonPanel,lessonHud,lessonUpdate} from './lessons.mjs'
import {catById,fishById,roomById,stairs,FEED_MS,REEL_MS} from './places22.mjs'
import {journalTab,updateBook} from './notebook.mjs'
import {spots} from './spots.mjs'
import {prefs,adjust,titles,courseMap} from './options.mjs'
import {icon} from './icons.mjs'
import {maps} from './rules.mjs'
import {places,destinations} from './life.mjs'
import {guide33} from './community33.mjs'
import {doorAt,entryButton,isDining,nearStop} from './entrances.mjs'
import {COLORS} from './avatar.mjs'
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const html=(id,v)=>{const e=$(id);if(e._last!==v){e.innerHTML=v;e._last=v}}
const clock=s=>[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')
const choose=(a,b)=>a[Math.floor(Math.random()*a.length)]
const skies={sunny:'晴天',cloudy:'多云',rain:'下雨',auto:'自动'}
const modal=$('#modal')
let map='gate',state=null,meId='',play,runner,ws,session='',intent=0,panel='',retryTimer,waitTimer,toastTimer
let passport,progress={stamps:[]},look=defaultLook('male'),channel='world'
let deskPage='orders',autoQuiz='',stampTimer
let bookmark='angler',lastFishing='',noteRevision=''
let audio,on=prefs.sound,saved=false,saveError=false
const saveWarning='存档写入失败，进度暂留服务器内存，正在重试。'
function saveMessage(){
 if(saveError)return saveWarning
 return saved?'存档自动保存在房主电脑，使用同一浏览器和地址可续玩。':'当前为临时进度。'
}
function sound(notes=[580],duration=.095){
 if(!on)return
 try{
   audio??=new AudioContext()
   if(audio.state==='suspended')audio.resume()
   notes.forEach((f,i)=>{
     const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+i*duration
     o.frequency.value=f;o.type='sine';v.gain.setValueAtTime(.042,t);v.gain.exponentialRampToValueAtTime(.0001,t+duration*1.8)
     o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+duration*2)
   })
 }catch{}
}
function toast(msg,duration=2900){
 clearTimeout(toastTimer)
 if(modal.open){$('#feedback').textContent=msg;return}
 $('#toast').hidden=false;$('#toast').textContent=msg
 toastTimer=setTimeout(()=>$('#toast').hidden=true,duration)
}
function updateSound(){ $('#sound').innerHTML=icon(on?'sound':'mute');$('#sound').setAttribute('aria-pressed',on)}
updateSound()
$('#sound').onclick=()=>{on=!on;adjust('sound',on);updateSound();toast(on?'音效已开启':'音效已关闭')}
document.addEventListener('click',e=>{if(e.target.closest('button'))sound()})
function shuffle(){$('#name').value=choose(['旗山','西湖','橘子','晚风','晨跑','滨海','闽江'])+choose(['小榕','小熊','阿福','同学','芋泥','汽水','橘猫'])+String(Math.floor(Math.random()*90+10))}
shuffle()
// This cache is for the lobby only. Unlocks and the active look are verified on the server.
try{
 const user=JSON.parse(localStorage.fzuPlayer)
 if(user?.name)$('#name').value=user.name
 if(maps.some(m=>m.id===user?.map))map=user.map
 if(Array.isArray(user?.stamps))progress.stamps=user.stamps.filter(s=>typeof s==='string').slice(0,12)
 progress.mint=user?.mint===true
 look=normalizeLook(user?.look,user,progress)
}catch{}
const showPortraits=mountPortraits($('#portraits24'),{...legacyLook(look),onPick(value){
 if(look.gender!==value){look=defaultLook(value);update()}
}})
function remember(){
 try{localStorage.fzuPlayer=JSON.stringify({name:$('#name').value.trim(),map,...legacyLook(look),stamps:progress.stamps,mint:progress.mint})}catch{}
}
function fitting(){
 runner?.release()
 if(modal.open)modal.close()
 const active=!!runner
 openFitting({...legacyLook(me()?.look||look),tier:prefs.pack28,progress,onApply(value){
   if(active){
     if(runner)act('look',{look:value.look})
   }else{
     look=value.look;remember();update()
   }
 }})
}
$('#fitting28').onclick=fitting
$('#shuffle').onclick=shuffle
$('#locations').innerHTML=maps.map(s=>'<button type="button" data-map="'+s.id+'"><img alt="" src="assets/'+s.id+'.jpg">'+s.name+'</button>').join('')
function update(){
 const {gender,color,hair,outfit}=legacyLook(look)
 showPortraits(gender,color,hair,outfit,look)
 $('#outfit40').textContent=['hair','top'].map(slot=>WARDROBE[slot].find(v=>v.id===look[slot]).name).join(' · ')
 $('#collection40').textContent=progress.stamps.length+' / 12 章'
 $$('[data-map]').forEach(b=>b.setAttribute('aria-pressed',map===b.dataset.map))
}
$$('[data-map]').forEach(b=>b.onclick=()=>{map=b.dataset.map;update()})
update()
let checkId=0
async function online(){
 const current=++checkId
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6000)
 try{
   const response=await fetch('/health',{cache:'no-store',signal:controller.signal})
   if(!response.ok)throw Error()
   const v=await response.json()
   if(!v.ok||!Number.isInteger(v.online)||!Number.isInteger(v.capacity))throw Error()
   if(current===checkId){
     $('#online').textContent=(v.available===0?'校园已满 ':'校园在线 ')+v.online+' / '+v.capacity
     $('.status').classList.remove('down')
   }
   return v
 }catch{
   if(current===checkId){$('#online').textContent='服务未连接';$('.status').classList.add('down')}
   return null
 }finally{clearTimeout(timeout)}
}
online()
function send(v){if(ws?.readyState===1)ws.send(JSON.stringify(v))}
function act(type,params={}){send({type,...params})}
const voice=createVoice(send,toast)
voice.bindHud($('#voice40'),$('#talk40'),()=>show('voice'))
matchMedia('(orientation: portrait)').addEventListener('change',e=>{
 if(e.matches&&document.documentElement.classList.contains('phone40'))voice.quiet()
})
let lastText26=0
function unread(value){
 $('#chat').classList.toggle('unread26',value)
 $('#chat').setAttribute('aria-label',value?'校园聊天，有新消息':'校园聊天')
}
function quit(message,closing=false){
 voice.reset()
 passport?.stop();passport=null;unread(false);lastText26=0
 intent++;clearTimeout(retryTimer);clearTimeout(waitTimer)
 session='';outage=0;lastFishing='';runner?.stop();runner=null;play?.releasePack28()
 if(ws){act('leave');ws.close();ws=null}
 state=null;meId='';modal.close();$('#game').hidden=true;$('#welcome').hidden=false;$('#load').hidden=true;$('#toast').hidden=true
 $('#fit28')?.close();update();if(!closing)online()
 if(message)toast(message,message.startsWith('无法打开校园')?8000:2900)
}
$('#cancel').onclick=()=>quit()
window.addEventListener('pagehide',()=>{if(ws||!$('#load').hidden)quit('',true)})
window.addEventListener('pageshow',e=>{if(e.persisted)online()})
$('#setup').onsubmit=async e=>{
 e.preventDefault()
 const name=$('#name').value.trim()
 if(!name)return toast('请输入玩家昵称')
 remember()
 const token=++intent
 clearTimeout(toastTimer);$('#toast').hidden=true
 $('#load').hidden=false;$('#loading').textContent='正在查询校园空位'
 try{
   const status=await online()
   if(intent!==token)return
   if(!status||status.available===0||status.online>=status.capacity){
     $('#load').hidden=true
     return toast(status?'校园已满，稍后再点「进入校园」试试。':'暂时无法连接校园，请检查网络后重试。')
   }
   $('#loading').textContent='正在加载旗山校园'
   play=await import('./play.mjs')
   if(intent!==token)return
   await play.ready(text=>$('#loading').textContent=text,()=>intent===token)
   if(intent!==token)return
   $('#loading').textContent='正在进入旗山校园'
   let profile=''
   try{profile=localStorage.getItem('qishan-save')||''}catch{}
   connect({type:'create',name,...legacyLook(look),mode:'passport',map,restore:true,profile},token)
 }catch(err){if(intent===token)quit('无法打开校园 · '+err.message)}
}
let outage=0
function connect(message,token){
 const expandState=createDecoder()
 const sock=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/play')
 clearTimeout(waitTimer)
 waitTimer=setTimeout(()=>{if(ws===sock)sock.close()},6000)
 sock.onopen=()=>send(message)
 sock.onmessage=e=>{
   if(token!==intent||sock!==ws)return
   let data=JSON.parse(e.data)
   if(data.type==='joined'){clearTimeout(waitTimer);saved=false
     if(data.profile)try{localStorage.setItem('qishan-save',data.profile);saved=true}catch{toast('浏览器未能保存恢复凭证，离开后可能无法找回进度。')}
     saveError=!!data.profile&&data.storage==='write-failed'
     if(saveError)toast(saveWarning)
     if(data.temporary)toast(({'full':'存档名额已满。','unreadable':'服务器暂时无法读取存档。','write-failed':'服务器暂时无法写入存档。'}[data.storage]||'存档正在使用或暂不可用。')+'本次为临时进度。')
     session=data.token;meId=data.id;outage=0;return}
   if(data.type==='voice')return voice.receive(data)
   if(data.type==='storage'){
     const was=saveError
     saveError=data.storage==='write-failed'
     if(saveError||was)toast(saveError?saveWarning:'服务器已恢复写入，进度已保存。')
     if($('#saveNotice40'))$('#saveNotice40').textContent=saveMessage()
     return
   }
   if(data.type==='error'||data.type==='notice'){
     if(!state||outage)return quit(data.message)
     if(!data.message)return
     if(data.message.startsWith('明信片盖章')){
       const stamp=$('#stamp22');stamp.textContent=data.message;stamp.hidden=false
       sound([660,880,1320]);clearTimeout(stampTimer);stampTimer=setTimeout(()=>stamp.hidden=true,2800)
       return
     }
     return toast(data.message)
   }
   if(data.type!=='state')return
   const prev=state
   data=expandState(data);state=data
   if(!state||!me())return
   voice.update(meId,state.players,state.team?.mine)
   $('#load').hidden=true
   if(!runner){
     $('#welcome').hidden=true;$('#game').hidden=false
     runner=play.start(send,()=>state,meId,toast,()=>on?audio:null,()=>passport?.target())
     passport=createPassport({getState:()=>state,me,send,toast,canvas:$('#scene'),openFitting:fitting,
       photo:options=>runner?.photo(options),warp:id=>command('travel',id)})
     sound([523,659,784])
     $('#scene').focus()
   }
   const p=me()
   if(p.look&&(p.look!==look||progress.stamps.length!==state.passport.stamps.length)){
     const changed=!prev||JSON.stringify(p.look)!==JSON.stringify(look)||progress.stamps.length!==state.passport.stamps.length
     look=p.look
     progress={stamps:state.passport.stamps,mint:state.life.items.includes('mint')}
     if(saved&&changed)remember()
   }
   if(modal.open&&panel==='room')html('#roster40',roster())
   passport.update(state)
   if(data.bell&&prev&&data.bell!==prev.bell)sound([659,587,523,392,523],.25)
   if(modal.open&&panel==='terminal'&&(
      prev?.life.coins!==data.life.coins||prev.errand?.rush.round!==data.errand?.rush.round||
      prev.errand?.rush.closed!==data.errand?.rush.closed||prev.errand?.job?.kind!==data.errand?.job?.kind||
      deskPage==='orders'&&prev.errand?.rush.seconds!==data.errand?.rush.seconds
   )){
     const top=modal.scrollTop
     if(deskPage==='orders'&&prev.life.coins===data.life.coins&&prev.errand?.rush.round===data.errand?.rush.round&&prev.errand?.rush.closed===data.errand?.rush.closed&&prev.errand?.job?.kind===data.errand?.job?.kind){
       const timer=$('#rushClock22')
       if(timer)timer.textContent=clock(data.errand.rush.seconds)
     }else{show('terminal');modal.scrollTop=top}
   }
   if(prev){
     if(modal.open&&panel==='hub'){
       if(tab26==='shop'&&!inShop(p))modal.close()
       else{
         const node=$('#live26')
         const body=hubBody(tab26,state,p,{btn,esc})
         if(node&&node._last!==body){const top=modal.scrollTop;html('#live26',body);modal.scrollTop=top}
       }
     }
   }
   let chatNotice=''
   const latest=data.messages?.at(-1)
   if(latest&&latest.seq!==prev?.messages?.at(-1)?.seq){
     if(modal.open&&panel==='chat')messages()
     else if(prev){
       const incoming=data.messages.findLast(m=>m.seq>(prev.messages?.at(-1)?.seq||0)&&m.id!==meId)
       if(incoming){unread(true);chatNotice=incoming.name+'　'+incoming.text}
     }
   }
   // Clear pre-invitation input immediately. A late animation frame must not
   // consume movement that was pressed after the invitation was accepted.
   if(me()?.partner!==prev?.players.find(p=>p.id===meId)?.partner)runner.release()
   if(data.hand?.kind!==prev?.hand?.kind){
     if(data.hand?.kind==='incoming')sound([784,988,784],.16)
     if(data.hand?.kind==='linked')sound([523,784,1047],.18)
   }
   hud()
   const notice=stateNotice(prev,data,chatNotice)
   if(notice)toast(notice)
 }
 sock.onclose=()=>{
   if(token!==intent||sock!==ws)return
   voice.reset()
   runner?.release()
   if(modal.open&&(panel==='chat'||panel==='voice'))modal.close()
   if(!session)return quit('暂时无法连接校园，请稍后重试')
   outage||=Date.now()
   if(Date.now()-outage>10500)return quit('连接超时，请重新加入')
   $('#load').hidden=false;$('#loading').textContent='连接中断，正在重连'
   retryTimer=setTimeout(()=>{if(token===intent)connect({type:'resume',token:session},token)},850)
 }
}
const me=()=>state?.players.find(x=>x.id===meId)
const place=id=>destinations.find(x=>x.id===id)
function time(){return clock(Math.floor(state.hour*60))}
const btn=(action,label,style='',data='')=>'<button data-action="'+action+'" data-value="'+esc(data)+'" class="'+style+'">'+label+'</button>'
const quick=(action,label,key='',hot=false,val='')=>btn(action,(key?'<span>'+key+'</span>':'')+label,hot?'hot':'',val)
function near(){
 const p=me()
 if(p.inside)return roomById(p.inside)||place(p.inside)
 const door=doorAt(p)
 if(door)return place(door.id)
 return spots.find(s=>s.kind==='fish'?Math.hypot(p.x-s.x,p.y-s.y)<=3.6:Math.hypot(p.x-s.tx,p.y-s.ty)<=4.25)||places.find(a=>nearStop(p,a))
}
function showHands(p){
 const active=state.phase==='lobby',linked=state.hand?.kind==='linked'
 const box=$('#together24')
 const widgets={btn,esc,icon}
 const banner=active&&!$('#sports26').hasChildNodes()?handPanel(state,p,widgets):''
 box.hidden=!banner
 html('#together24',banner)
 if(modal.open&&panel==='emotes'&&$('#peerList24')){
   html('#peerList24',handPanel(state,p,widgets,true))
   $('#modal').classList.toggle('holding24',linked)
 }
 if(state.hand?.until){
   const seconds=Math.max(0,Math.ceil((state.hand.until-state.now)/1000))+'s'
   for(const node of $$('.timer24'))if(node.textContent!==seconds)node.textContent=seconds
 }
 $('#hud').classList.toggle('linked24',linked)
 $('#hud').classList.toggle('following24',linked&&(!state.hand.leading||!['hand','follow','ride'].includes(p.duo||'hand')))
 $('#hud').classList.toggle('mobilePair25',linked&&p.leading&&['hand','follow','ride'].includes(p.duo||'hand'))
 return linked
}
function hud(){
 const p=me(),a=state.life,q=near()
 const term=a.term
 $('#hub26').classList.toggle('has26',dailyGoals.some(([k,,,n])=>term.daily[k]>=n&&!term.claimed.includes(k))||badges.some(([k,,,n])=>countFor(a,k,false)>=n&&!term.badges.includes(k)))
 const teamText=teamHint(state,p)
 if($('#teamHint26').textContent!==teamText)$('#teamHint26').textContent=teamText
 $('#roomLabel').textContent=state.online+' / '+state.capacity
 const fishing=p.fishing
 const phase=fishing?.phase||''
 if(phase!==lastFishing){
   if(phase==='bite'){
     if(modal.open&&panel==='journal')modal.close()
     sound([784,1175,1568],.115)
   }
   if(phase==='caught')sound([523,659,784,1047],.15)
   if(lastFishing==='bite'&&!phase&&!p.inside)toast('鱼游走了，可以再次抛竿')
   lastFishing=phase
 }
 $('#bite22').hidden=phase!=='bite'
 if(phase==='bite')$('#bite22 b').style.transform='scaleX('+Math.max(0,1-(state.now-fishing.since)/REEL_MS)+')'
 $('#centerHud').classList.toggle('nibble22',phase==='bite')
 if(modal.open&&panel==='journal'){
   if(noteRevision!==revision())show('journal')
   updateBook(state)
 }
 $('#photo').hidden=!!p.shuttle
 $('#view').hidden=!!p.shuttle
 $('#touch').hidden=!!p.shuttle||!!fishing
 html('#time',icon('sun')+' '+time()+' · '+skies[state.weather])
 html('#life','<b>¥ '+a.coins+'</b><span>体力 '+a.energy+'</span><span>饱腹 '+a.hunger+'</span>')
 $('#keys').hidden=!!p.shuttle||!!state.lesson?.kind||!!p.fishing
 $('#speed').hidden=!p.bike
 if(p.bike){
   if(!$('#velocity'))$('#speed').innerHTML='<b id="velocity"></b> km/h'
   $('#velocity').textContent=Math.round((p.speed||0)*3.6)
 }
 const bike=!!p.bike,borrow=passActive(a,state.now)?'日卡借车':'租车 ¥3'
 const job=errandHud(state,p,quick),lesson=lessonHud(state,p,quick)
 if(lesson?.auto==='quiz'){
   if(autoQuiz!==state.lesson.quiz){autoQuiz=state.lesson.quiz;show('lesson:quiz')}
   if(modal.open&&panel==='lesson:quiz')lessonUpdate(state,p)
 }else{
   autoQuiz=''
   if(modal.open&&panel==='lesson:quiz')modal.close()
 }
 if($('#jump').dataset.bike!==String(bike)){
   $('#jump').dataset.bike=String(bike);$('#jump').innerHTML=bike?'刹':icon('jump')
   $('#jump').setAttribute('aria-label',bike?'刹车':'跳跃');$('#sprint').textContent=bike?'加速':'跑'
   $('#keys').textContent=bike?'W 踩踏　 ·　 A / D 转向　 ·　 Shift 加速　 ·　 S 或空格 刹车　 ·　 V 视角':'WASD 移动　 ·　 Shift 跑　 ·　 空格 跳　 ·　 N 动作　 ·　 M 地图　 ·　 V 视角　 ·　 K 正面看'
 }
 let hint='',bar=''
 if(p.shuttle){
   hint='小白车 → '+busLine(p.line).to.name+'　·　剩余 '+p.busLeft+' m'
   bar=quick('offBus','下车','Q',true)
 }else if(job){
   hint=job.hint;bar=job.bar
   if(!p.inside&&state.errand.job.kind!=='lap')bar+=quick('bike',bike?'还车':borrow,'B')
 }else if(lesson){
   hint=lesson.hint;bar=lesson.bar
   if(!state.lesson.kind){
     if(stairs(p.inside))bar+=quick('floor',stairs(p.inside).stairs,'T')
     bar+=quick('exit','出门','Q')
   }
 }else if(fishing){
   if(phase==='caught'){
     hint='钓到了 '+fishById(fishing.kind).name+' · '+fishing.size+' cm · 已放流'
   }else{
     hint=phase==='bite'?'咬钩了，快收竿！':'静候浮漂下沉…'
     bar=quick('reel',phase==='bite'?'立即收竿':'收竿','E',phase==='bite')+quick('cancelCast','收起鱼竿','Q')
   }
 }else if(q&&p.inside){
   const [x,y]=q.point||[0,3],ready=Math.hypot(p.x-x,p.y-y)<=(q.point?2.25:3)
   const lift=stairs(p.inside)
   hint=q.name+'　·　'+(ready?'已到互动点':'靠近前方互动点')
   if(ready){
     if(inShop(p))bar+=quick('hub',q.action,'E',true,'shop')
     else if(p.inside==='stacks'&&a.journal.loan)bar+=quick('reading','阅读借书','E',true)
     else bar+=quick('use',q.action+(isDining(p.inside)?' ¥6':''),'E',true,q.id)
   }
   if(lift)bar+=quick('floor',lift.stairs,'T')
   bar+=quick('exit','出门','Q')
 }else if(q?.kind&&!bike){
   if(q.kind==='fish'){
     hint=q.name+' · 垂钓点'
     bar=quick('cast','抛竿','E',true,q.id)+quick('angler','鱼册','F')
   }else{
     const cat=catById(q.id),record=a.journal.cats[q.id],cd=record.feeds?Math.ceil((record.last+FEED_MS-state.now)/1000):0
     hint=cat.name+'　♥ '+record.bond+'/5　·　猫粮 '+a.journal.food+' 份'
     if(cd>0)hint+='　'+cd+' 秒后可再喂'
     bar=(a.journal.food?quick('feed','喂猫','E',cd<=0,q.id):quick('refill','补猫粮 ¥3','E',true))+quick('pet','摸摸','F',false,q.id)+quick('pets','猫册','G')
   }
   bar+=quick('bike',borrow,'B')
 }else{
   if(q?.kind)hint='还车后可'+(q.kind==='cat'?'喂猫':'钓鱼')
   if(q&&!q.kind){
     const stamped=a.stamps.includes(q.id),entry=entryButton(q,stamped,bike)
     const label=doorAt(p)?'正门入口':'集合点 · 可直接进入'
     hint=q.name+'　·　'+(q.inside?label:stamped?'已留足迹':'校园足迹点')
     if(entry)bar+=quick(entry.action,entry.label,entry.key,true,q.id)
     if(!q.inside&&!stamped)bar+=quick('use','留足迹 +¥3','E',true,q.id)
   }
   if(runner.friend())bar+=quick('talk','交谈','F')
   bar+=quick('bike',bike?'还车':borrow,'B',bike)
   if(!bike&&!q)bar+=quick('map','去其他地点','M')
   if(!bike&&(runner.friend()||['food','avenue','study'].includes(q?.id)&&nearStop(p,q)))bar+=quick('terminal','接单与跑步','H',false,'orders')
   if(!bike&&q&&!q.kind&&nearStop(p,q)&&busLine(q.id))bar+=quick('shuttle','小白车','Z',false,q.id)
   if(runner.friend()?.id==='npc-study'&&!a.textbook&&!state.lesson.shelf)bar+=quick('lesson','寻书委托','L',false,JSON.stringify({action:'find'}))
   if(bike&&(q?.inside||q?.id==='jinjiang'))hint=q.name+' · 进楼将自动还车'
 }
 if(p.shortUntil)hint+=' · 短租 '+Math.max(0,Math.ceil((p.shortUntil-state.now)/1000))+' 秒'
 if(p.inside==='dorm'&&!state.lesson.kind)bar+=quick('hub','衣橱与布置','U',false,'closet')
 const sport=!state.hand?sportHud(state,p,{btn,esc}):''
 html('#sports26',sport)
 if(state.sports?.aim){
   const needle=$('.s26bar i')?.getAnimations?.()[0],elapsed=state.now-state.sports.aim.at
   if(needle&&Math.abs((needle.currentTime||0)-elapsed)>75)needle.currentTime=elapsed
 }
 if(sport){hint='';bar='';$('#keys').hidden=true}
 if(showHands(p)){
   hint='';bar=''
   $('#keys').hidden=true
 }
 $('#objective').hidden=!hint;$('#objective').textContent=hint
 html('#quick',bar)
}
const choice=(k,v,label,selected)=>'<button class="choice" aria-pressed="'+selected+'" data-action="'+k+'" data-value="'+v+'">'+label+'</button>'
const row=v=>'<div class="row">'+v+'</div>'
function roster(){
 return state.players.map(p=>'<div class="line"><span><i class="dot" style="background:'+COLORS[p.color]+'"></i>'+esc(p.name)+'</span><b>'+(p.id===meId?'我':'附近')+'</b></div>').join('')
}
function life(){
 const a=state.life
 return (a.stamps.length+a.done.length===8?'<div class="award">★　旗山探索家　★</div>':'')+'<div class="line"><b>校园卡 ¥'+a.coins+'</b><b>学分 '+a.credits+'</b></div><p>体力 '+a.energy+'　饱腹 '+a.hunger+'　心情 '+a.mood+'</p><h3>校园足迹　'+(a.done.length+a.stamps.length)+' / 8</h3>'+places.map(v=>'<div class="line"><span>'+(v.id==='food'?'紫荆园 / 玫瑰园':v.name)+' · '+v.action+'</span>'+((v.inside?a.done:a.stamps).includes(v.id)?'<b>✓ 已完成</b>':btn('travel','前往','choice',v.id))+'</div>').join('')+'<p>上课和自习可获学分与补贴。和同学在 3 秒内完成同一处学习或用餐，双方心情 +1。宿舍休息恢复体力，集齐八处足迹奖励 ¥20。<span id="saveNotice40">'+saveMessage()+'</span></p>'
}
function messages(){
  const el=$('#messages')
  if(!el)return
  unread(false)
  const bottom=!el.hasChildNodes()||el.scrollTop+el.clientHeight+16>=el.scrollHeight||state.messages.at(-1)?.id===meId
  el.innerHTML=state.messages.map(m=>'<p class="'+(m.id===meId?'mine26':'')+'"><b>'+(m.channel==='nearby'?'附近':'世界')+' · '+esc(m.name)+'</b><span>'+esc(m.text)+'</span></p>').join('')||'<p class="empty26">和同学打声招呼吧</p>'
  if(!bottom)return
  el.scrollTop=el.scrollHeight
}
$('#lanInvite').onclick=()=>show('invite')
$('#settings').onclick=()=>show('settings')
$('#emotes').onclick=()=>show('emotes')
$('#photo').onclick=()=>runner.photo()
$('#chat').onclick=()=>show('chat')
function revision(){
 const j=state.life.journal
 return [j.tours.length,j.books.length,j.loan?.id,j.food,me().bike,me().fishing?.phase].join(':')
}
$('#journal').onclick=()=>show('journal')
window.addEventListener('fzu-quality',()=>{
 if(!modal.open||!$('#content .display23'))return
 const top=modal.scrollTop
 show('settings')
 modal.scrollTop=top
})
function packDescription(){
 const st=play?.currentPack28()
 if(!runner||!st)return '进入时加载'
 if(st.phase==='loading')return '正在加载 '+packNames28[st.tier]
 if(st.reduced)return '自动调节 · 暂用标准'
 if(st.terrainOff)return '人物 '+packNames28[st.tier]+' · 校园标准'
 if(st.tier&&st.indoor)return packNames28[st.tier]+(st.indoor==='lit'?' · 室内烘焙':' · 室内基础光照')
 if(st.plus&&!st.bakeOff){
   const s=st.focus
   if(s?.failed.length)return 'Ultra+ · 部分回退'
   if(s?.pending.length)return 'Ultra+ · 载入近景'
   if(s?.ready.length)return 'Ultra+ · 精细近景 ×'+s.ready.length
   return st.zoneCount30===2&&st.ground30?'Ultra+ · 全校园':'Ultra+ · 部分区域'
 }
 if(st.wanted===3&&!st.plus&&prefs.bake29&&prefs.all30)return packNames28[st.tier]+' · 已回退'
 if(st.tier&&!st.reason)return packNames28[st.tier]+(prefs.bake29&&st.hasBake29&&!st.bakeOff?(!prefs.all30?' · 地标烘焙':st.zoneCount30===2&&st.ground30?' · 全校园烘焙':' · 部分区域烘焙'):' · 基础光照')
 return (st.reason?'已回退 · ':'当前 · ')+packNames28[st.tier]
}
window.addEventListener('fzu-resources',({detail:s})=>{
 const text=$('#packState28')
 if(text)text.textContent=packDescription()
 if(s.phase==='ready'&&s.reason&&s.reduced===undefined)toast(s.reason+' · '+packNames28[s.tier])
})
function packPanel(){
 return '<section class="pack28"><div class="display23-head"><b>人物与校园资源</b><span role="status" id="packState28">'+packDescription()+'</span></div><nav aria-label="资源包">'+
  packNames28.map((n,i)=>'<button data-action="pack28" data-value="'+i+'" aria-pressed="'+(prefs.pack28===i)+'"><b>'+n+'</b><small>'+(i===3?'分区加载':[1,2,4][i]+'K · '+((packBytes28[i]+(prefs.bake29?lightBytes29[i]+(prefs.all30?zoneBytes30[i]:0):0))/1e6).toFixed(1)+' MB')+'</small></button>').join('')+
  '</nav><p>手机建议标准包。Ultra+ 使用 Ultra 底图，靠近图书馆、日晷、紫荆园或 64 号楼时额外加载精细光照。</p></section>'
}
function renderSettings(){
 const desktop=!matchMedia('(pointer:coarse)').matches
 const high=desktop&&prefs.quality>=2
 const toggle=(id,title,desc,available=true)=>{
   const enabled=available&&prefs[id]
   return '<button class="switch23" data-action="toggle" data-value="'+id+'" aria-pressed="'+enabled+'"'+(available?'':' disabled')+'><span><b>'+title+'</b><small>'+desc+'</small></span><i aria-hidden="true"></i></button>'
 }
 const tip=high?'':desktop?'选择高清或极致可开启':'触屏端保留单层阴影，减少显存占用'
 return '<section class="display23"><div class="display23-head"><span>画质预设</span><strong>'+titles[prefs.quality]+(prefs.auto?' · 自动':'')+'</strong></div>'+
   row(choice('quality','auto','自动',prefs.auto)+titles.map((s,i)=>choice('quality',i,s,!prefs.auto&&prefs.quality===i)).join(''))+
   packPanel()+'<div class="switches23">'+
   toggle('bake29','地标烘焙','图书馆、东门、晋江楼与日晷的环境遮蔽和反光',prefs.pack28>0)+
   toggle('all30','全校园扩展','增加教学区、生活区、地表与室内光影，关闭可节省显存',prefs.pack28>0&&prefs.bake29)+
   toggle('film','日光室外色彩','保留石材高光和阴影里的层次')+
   toggle('nearShadow','近景柔影',high?'细化身边 25 米的树影和建筑投影':tip,high)+
   toggle('bloom','灯光泛光',high?'柔化夜间窗户与路灯的亮边':desktop?tip:'仅在电脑高清或极致档可用',high)+
   toggle('depth25','摄影景深','仅在电脑高清以上的自由摄影中柔化远景',high)+
   toggle('meter','显示帧率','在游戏中查看 FPS 和实际渲染分辨率')+'</div></section>'+
   '<h3>视角与摇杆</h3>'+row(choice('toggle','lock','鼠标锁定 '+(prefs.lock?'开':'关'),prefs.lock)+choice('toggle','floatPad','浮动摇杆 '+(prefs.floatPad?'开':'关'),prefs.floatPad))+
   '<p>锁定鼠标后，点击画面环顾，按 Esc 释放。触屏可按住左下区域移动。</p>'
}
function show(key){
 if(!runner&&!['help','settings','invite'].includes(key))return
 let title='',body=''
 modal.classList.toggle('roomChat26',key==='chat')
 modal.classList.toggle('holding24',key==='emotes'&&state?.hand?.kind==='linked')
 modal.classList.toggle('book22',key==='journal')
 modal.classList.toggle('campus22',key==='terminal'||key==='emotes'||key.startsWith('lesson:'))
 modal.classList.toggle('hubModal26',key==='hub')
 if(key==='hub'){
   title=tab26==='shop'?'柜台结账':'我的校园生活'
   body='<div id="live26">'+hubBody(tab26,state,me(),{btn,esc})+'</div>'
 }else if(key==='terminal'){
   title=me().inside==='dorm'?'64 号楼 · 宿舍电脑':'校园终端'
   body=terminal(deskPage,state,me(),btn)
 }else if(key.startsWith('lesson:')){
   const dialog=lessonPanel(key.slice(7),state,me(),btn)
   title=dialog.title;body=dialog.body
 }else if(key==='journal'){
   title='旗山手帐'
   body=journalTab(bookmark,state,me(),btn)+btn('terminal','校园终端　跑腿 / 校园跑 / 商店 / 明信片','terminalLink','orders')
   noteRevision=revision()
 }else if(key==='settings'){
   title='画质与操作'
   body=renderSettings()
   if(runner)body+=btn('room','返回校园菜单','primary')
 }else if(key==='emotes'){
   title='动作与互动'
   body='<section class="social24"><h3>双人互动</h3><div id="peerList24">'+handPanel(state,me(),{btn,esc,icon},true)+'</div></section>'+emoteWheel(btn,runner.facing())
 }else if(key==='voice'){
   title='校园语音'
   body='<section id="voicePanel40"></section>'
 }else if(key==='chat'){
   title='校园聊天'
   body='<div id="messages" role="log" aria-label="校园消息"></div><form id="talk"><select aria-label="发送频道" id="channel40"><option value="world">世界</option><option value="nearby">附近</option></select><input id="speech" class="url" aria-label="消息内容" autocomplete="off" maxlength="96" placeholder="和同学聊聊…" required><button class="primary">发送</button></form><small>每条最多 48 字。世界消息全校可见，附近消息只发给身边的同学。</small>'
 }else if(key==='invite'){
   title='邀请同学'
   body='<div id="invite40">正在获取同网地址…</div>'
 }else if(key==='help'){
   title='怎么玩'
   body='<h3>福大护照 · O</h3><p>选择出发地即可进入同一个校园。打开左上角的福大护照，按提示探索十二个地点、收集印章、解锁穿搭，保存校园明信片。想随意走走，也可以先不接任务。</p><h3>移动与聊天</h3><p>电脑用 WASD 移动、Shift 跑、空格跳、拖动环顾、E 互动、M 地图、V 切换视角。手机横屏游玩，左手摇杆移动，右手滑动环顾。按 Enter 或点聊天气泡，选世界或附近频道发送文字。点左上角麦克风，选附近或小队语音。选「按住说话」后，按住 Y 或屏幕按钮发言。按 P 保存无界面照片。</p><h3>入楼与换装</h3><p>沿台阶走近正门，按 E 互动或 T 进楼，按 Q 出门。按 I 开试衣间。校园菜单里还有画质设置和一键脱困。室内为玩法示意场景。</p>'
   body+='<h3>交通</h3><p>室外按 B 借还单车。W 踩踏，A / D 转向，Shift 加速，S 或空格刹车。手机前推摇杆踩踏，左右转向。到小白车站按 Z 乘车，Q 中途下车。</p>'
   body+='<h3>旗山手帐 · J</h3><p>在校园生活点击左上角的手帐，前往湖边钓鱼、给三只校园猫喂食，或到晋江楼和图书馆探索第二层。靠近目标按 E 互动，T 可切换楼层，Q 出楼。建筑内部按玩法设计。</p>'
   body+='<h3>校园终端 · H</h3><p>接单后亲自跑腿，或从嘉锡大道、图书馆报名校园跑。小卖部出售雨伞、挂件、短租单车和日卡。明信片页列出六个取景任务。按 1–8 做动作，点击左上角笑脸或按 N 查看全部动作。按 K 可从正面查看人物。</p><h3>双人互动</h3><p>校园生活中，两位空手步行的玩家走到 3 米内，点击“牵手”再等对方同意。按 N 可选择握手、击掌、拥抱、合照、同坐、跟随和双人骑行。邀请方控制步伐，牵手可用 Shift 或“跑”加速，另一位可以转动视角。任何一方都能结束互动。遇到地形卡住，请先结束活动并在校园菜单选择“一键脱困”。断线、换场地或前方太窄会自动松手。</p><h3>室内生活</h3><p>在食堂窗口点餐、退到餐桌落座。教室可选前后排并限时答题。图书馆可开灯自习、找书，宿舍能上床、卧谈和复习。E 互动，G 快速体验。</p>'
   body+='<h3>生活与组队 · U</h3><p>生活页可领每日和成就奖励，也能和同学组队共钓、慢跑和打卡。地图里选篮球场或足球场，按 E 起手，再趁指针接近中央按两次 E 锁定方向和力度。手机直接点屏幕按钮。</p><p>进紫荆园、玫瑰园按 T 上楼，走近二楼柜台按 E 购买。进 64 号楼按 U 换装或布置宿舍。二楼商品区与装潢是游戏设计。</p>'
 }
 else if(key==='life'){title='我的校园卡';body=btn('terminal','校园终端 · 成绩单与相册','terminalLink','report')+life()}
 else if(key==='map'){
   title='旗山校园地图'
   const p=me(),origin=p.inside?place(roomById(p.inside)?.site||p.inside):p
   body='<div class="atlas"><img src="assets/map.svg" alt="校园地图"><i style="left:'+((origin.x+1100)/22)+'%;top:'+((1100-origin.y)/22)+'%"></i></div><p>蓝点为当前位置　·　<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></p>'
   const destination=passport?.target()
   if(!p.inside&&destination&&!destination.inside&&Number.isFinite(destination.x)&&Number.isFinite(destination.y)){
     body=body.replace('<i style=','<span class="destination40" style="left:'+((destination.x+1100)/22)+'%;top:'+((1100-destination.y)/22)+'%"></span><i style=')+
       '<p>红点为护照目标 · '+esc(destination.name)+'　'+Math.ceil(Math.hypot(destination.x-p.x,destination.y-p.y))+' m</p>'
   }
   if(p.shuttle){
     body=body.replace('<i style=',courseMap(busLine(p.line))+'<i style=')+'<p>小白车正在驶往'+busLine(p.line).to.name+'。这是一条游戏路线。</p>'
   }else if(state.errand?.job){
     const route=taskTrail(state.errand.job)
     body=body.replace('<i style=',(route.length?courseMap({points:route}):'')+errandMarkers(state,p).map(s=>'<span class="blip22" style="left:'+((s.x+1100)/22)+'%;top:'+((1100-s.y)/22)+'%"></span>').join('')+'<i style=')
     body+='<p>目标已标出。取件后和参跑时可沿路线前进，任务中不能传送。</p>'+btn('terminal','查看任务','primary','orders')
   }else if(me().bike)body+='<p>还车后可快速前往其他地点。</p>'
   else if(p.fishing)body+='<p>请先收起鱼竿，再前往其他地点。</p>'
   else{
     body+=row(destinations.map(v=>btn('travel',v.name,'choice',v.id)).join(''))
     body+='<details class="guide33"><summary>沿途看点 · 共创导览</summary>'+destinations.map(v=>'<p><b>'+esc(v.name)+'</b>　'+esc(guide33[v.id]||'')+'</p>').join('')+'</details>'
     body+='<h3>运动场与生活区</h3>'+row(fields.map(v=>btn('travel',v.name,'choice',v.id)).join('')+btn('hub','组队任务','choice','team'))+'<p>旗山茶铺在紫荆园二楼，便利店在玫瑰园二楼。进入食堂后按 T 上楼。</p>'
     body+='<h3>湖畔与校园猫</h3>'+row(spots.map(s=>btn('travel',s.kind==='cat'?catById(s.id).name+' · '+s.name:s.name,'choice',s.id)).join(''))
     body=body.replace('<i style=',[...spots,...fields].map(s=>'<span class="blip22 '+s.kind+'" style="left:'+((s.x+1100)/22)+'%;top:'+((1100-s.y)/22)+'%"></span>').join('')+'<i style=')
   }
 }else if(key==='sky'){
   title='校园时间与天气'
   body='<p>'+time()+'　'+skies[state.weather]+'　·　20 分钟一个昼夜</p>'
   body+='<p>全校共享同一时刻与天气。夜间探索可在 22 时后进行。</p>'
 }else {
   key='room';title='校园菜单'
   body=row(btn('passport','福大护照','choice')+btn('fitting','试衣间','choice')+btn('settings','画质与操作','choice'))
   body+=row(btn('help','玩法说明','choice')+btn('sound',on?'关闭音效':'开启音效','choice')+btn('sky','时间天气','choice'))
   body+=row(btn('terminal','校园终端','choice','orders')+btn('journal','旗山手帐','choice')+btn('life','校园卡','choice'))
   body+=row(btn('spawn','回出生点','choice')+btn('unstuck','一键脱困','choice')+(!me().shuttle&&!state.errand?.job&&!me().inside&&!me().bike&&!me().fishing?btn('studio','自由摄影','choice'):''))
   body+=btn('voice','校园语音','choice')+btn('invite','邀请同学','choice')+btn('quit','离开校园','choice danger')+'<h3>附近同学</h3><div id="roster40">'+roster()+'</div>'
 }
 voice.releaseHold()
 panel=key;runner?.release();$('#toast').hidden=true
 $('#modal h2').textContent=title;$('#content').innerHTML=body+'<p id="feedback"></p>'
 if(key==='chat'){
   $('#channel40').value=channel
   $('#channel40').onchange=e=>channel=e.target.value
   $('#talk').onsubmit=e=>{
     e.preventDefault()
     const input=$('#speech'), text=input.value.trim()
     if(!text||[...text].length>48)return toast('请输入 1 至 48 个字')
     if(ws?.readyState!==1)return toast('连接恢复后再试')
     if(Date.now()-lastText26<900)return toast('请稍后再发')
     $('#feedback').textContent=''
     lastText26=Date.now();act('chat',{text,channel});input.value='';input.focus()
   }
 }
 if(key==='voice')voice.mount($('#voicePanel40'))
 if(key==='invite')mountInvite($('#invite40'))
 if(key==='journal')updateBook(state)
 if(!modal.open)modal.showModal()
 if(key==='chat'){messages();if(matchMedia('(pointer:fine)').matches)$('#speech').focus()}
 modal.scrollTop=0
}
async function command(action,value){
 if(action==='hub'){tab26=value||'today';return show('hub')}
 if(action==='market'||action==='team')return act(action,JSON.parse(value))
 if(action==='sport')return act('sport',{action:value})
 if(action.startsWith('hand-')){
   modal.close()
   return act('hand',{action:action.slice(5),...JSON.parse(value)})
 }
 if(action==='emotes')return show('emotes')
 if(action==='voice')return show('voice')
 if(action==='face24'){modal.close();return runner.face()}
 if(action==='shuttle'&&value){
   modal.close()
   return act('shuttle',{place:value})
 }
 if(action==='offBus')return act('shuttle',{action:'off'})
 if(action==='lessonPanel')return show('lesson:'+value)
 if(action==='journal')return show('journal')
 if(action==='terminal'){deskPage=value||'orders';return show('terminal')}
 if(action==='buy'){
   if(value==='short')modal.close()
   return act('buy',{item:value})
 }
 if(action==='errand'||action==='lesson'){
   modal.close()
   return act(action,JSON.parse(value))
 }
 if(['bookTab','angler','pets','reading'].includes(action)){
   bookmark=action==='bookTab'?value:action==='reading'?'visit':action
   return show('journal')
 }
 if(['refill','read'].includes(action)&&modal.open&&panel==='journal')return act(action)
 if(action==='cancelCast')lastFishing=''
 if(['invite','map','room','help','life','sky','settings'].includes(action))return show(action)
 if(action==='fitting')return fitting()
 if(action==='passport'){modal.close();runner.release();return passport.open()}
 if(action==='sound'){on=!on;adjust('sound',on);updateSound();return show('room')}
 if(action==='pack28'){
   const choice=Number(value),top=modal.scrollTop
   if(![0,1,2,3].includes(choice))return
   if(choice===3){adjust('bake29',true);adjust('all30',true)}
   adjust('pack28',choice)
   if(runner)play.selectPack28(choice)
   show('settings');modal.scrollTop=top
   return
 }
 if(action==='quality'||action==='toggle'){
   const top=modal.scrollTop
   if(action==='quality')adjust(action,value)
   else adjust(value,!prefs[value])
   if(runner&&action==='toggle'&&(value==='bake29'||value==='all30'))play.selectPack28(prefs.pack28)
   show('settings')
   modal.scrollTop=top
   return
 }
 modal.close()
 if(action==='studio'){voice.quiet();return runner.studioMode(true)}
 if(action==='parkEnter'){runner.reset();return act('enter',{place:value,returnBike:true})}
 if(action==='bike')return act('bike',{action:me().bike?'return':'rent'})
 if(action==='emote')return act('emote',{id:gestures.find(r=>r[1]===value)?.[0]})
 if(action==='quit')return quit()
 if(action==='talk'){const n=runner.friend();return n&&toast(n.name+'　'+n.line)}
 if(['travel','exit','spawn','enter','floor','unstuck'].includes(action))runner.reset()
 act(action,{place:value})
}
const home26=()=>command('hub',me().inside==='dorm'?'closet':'today')
$('#hub26').onclick=home26
$('#teamHint26').onclick=()=>command('hub','team')
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{
 if(e.target!==modal)return
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
}
document.addEventListener('click',e=>{const b=e.target.closest('#modal [data-action],#hud [data-action]');if(b)command(b.dataset.action,b.dataset.value)})
for(const [key,val] of Object.entries({menu:'room',roomBtn:'room',time:'sky',life:'life',mini:'map',help:'help'}))$('#'+key).onclick=()=>show(val)
$('#passport40').addEventListener('click',()=>runner?.release(),true)
window.addEventListener('keydown',e=>{
 if(!runner||document.querySelector('dialog[open]')||passport?.blocked()||e.repeat||e.defaultPrevented)return
 if(e.code==='KeyY'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&!runner.studio())return voice.hold('key')
 if(e.code==='KeyO')return command('passport')
 if(e.code==='KeyI')return fitting()
 if(e.key==='Enter'&&!e.isComposing&&!e.target.closest?.('button,input')){e.preventDefault();return show('chat')}
 if(e.code==='Escape'){
   e.preventDefault()
   if(state.sports?.aim)return command('sport','cancel')
   if(runner.studio())runner.studioMode(false)
   else if(document.pointerLockElement)document.exitPointerLock()
   else show('room')
   return
 }
 if(runner.studio()){if(e.code==='KeyP')runner.photo();return}
 if(e.code==='KeyP'&&!me().shuttle)runner.photo()
 if(e.code==='KeyU')return home26()
 if(e.code==='KeyE'&&sportNext(state,me()))return command('sport',sportNext(state,me()))
 if(e.code==='KeyJ')return show('journal')
 if(e.code==='KeyM'&&!$('#mini').hidden)return show('map')
 if(e.code==='KeyH')return command('terminal','orders')
 if(state.phase==='lobby'&&e.code==='KeyN')return show('emotes')
 if(state.phase==='lobby'&&e.code==='KeyK')return runner.face()
 if(state.phase==='lobby'&&/^[1-8]$/.test(e.key))return command('emote',gestures[Number(e.key)-1][1])
 if(e.code==='KeyR'&&!me().inside)return command('spawn')
 // 晋江楼留下足迹后 E 进楼，旧版 T 仍有效。室内 T 继续切换楼层。
 for(const b of $$('#quick button')){
   const oldKey=e.code==='KeyT'&&b.dataset.value==='jinjiang'&&['enter','parkEnter'].includes(b.dataset.action)
   if(oldKey||b.querySelector('span')?.textContent===e.key.toUpperCase()){b.click();break}
 }
})
