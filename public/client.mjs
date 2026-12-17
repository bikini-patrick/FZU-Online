import {openFitting} from './fitting28.mjs'
import {packNames28,packBytes28,lightBytes29,zoneBytes30} from './packs28.mjs'
import {createVoice} from './voice26.mjs'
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
import {prefs,adjust,titles,timerText,courseMap} from './options.mjs'
import {tracks,trackById} from './race.mjs'
import {icon} from './icons.mjs'
import {maps} from './rules.mjs'
import {places,destinations} from './life.mjs'
import {guide33} from './community33.mjs'
import {doorAt,entryButton,isDining,nearStop} from './entrances.mjs'
import {COLORS} from './avatar.mjs'
import qr from './qr.mjs'
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const html=(id,v)=>{const e=$(id);if(e._last!==v){e.innerHTML=v;e._last=v}}
const clock=s=>[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')
const choose=(a,b)=>a[Math.floor(Math.random()*a.length)]
const colorNames=['橘红','天蓝','金黄','薄荷','紫罗兰','樱粉']
const skies={sunny:'晴天',cloudy:'多云',rain:'下雨',auto:'自动'}
const propNames={box:'纸箱',bush:'灌木',bin:'垃圾桶',none:'解除'}
const roles={rider:'骑手',seeker:'寻找者',hider:'躲藏者',caught:'已被找到',free:'同学'}
const modal=$('#modal')
let track=tracks[0].id,mode='free',map='library',color=0,gender='male',hair=0,outfit=0,join=false,info={urls:[]},state=null,meId='',play,runner,ws,session='',intent=0,panel='',retryTimer,waitTimer,toastTimer
let deskPage='orders',autoQuiz='',stampTimer
let bookmark='angler',lastFishing='',noteRevision=''
let audio,on=prefs.sound,saved=false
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
function toast(msg){
 clearTimeout(toastTimer)
 if(modal.open){$('#feedback').textContent=msg;return}
 $('#toast').hidden=false;$('#toast').textContent=msg
 toastTimer=setTimeout(()=>$('#toast').hidden=true,2900)
}
function updateSound(){ $('#sound').innerHTML=icon(on?'sound':'mute');$('#sound').setAttribute('aria-pressed',on)}
updateSound()
$('#sound').onclick=()=>{on=!on;adjust('sound',on);updateSound();toast(on?'音效已开启':'音效已关闭')}
document.addEventListener('click',e=>{if(e.target.closest('button'))sound()})
function shuffle(){$('#name').value=choose(['旗山','西湖','橘子','晚风','晨跑','滨海','闽江'])+choose(['小榕','小熊','阿福','同学','芋泥','汽水','橘猫'])+String(Math.floor(Math.random()*90+10))}
shuffle()
try{const user=JSON.parse(localStorage.fzuPlayer);if(user?.name){$('#name').value=user.name;color=COLORS[user.color]?Number(user.color):0;gender=user.gender==='female'?'female':'male';hair=[1,2].includes(user.hair)?user.hair:0;outfit=[1,2].includes(user.outfit)?user.outfit:0}}catch{}
const showPortraits=mountPortraits($('#portraits24'),{gender,color,hair,outfit,onPick(value){gender=value;update()}})
$('#fitting28').onclick=()=>openFitting({gender,hair,outfit,color,tier:prefs.pack28,onApply(value){
  ;({gender,hair,outfit,color}=value)
  update()
}})
$('#hair25').onclick=()=>{hair=(hair+1)%3;update()}
$('#outfit25').onclick=()=>{outfit=(outfit+1)%3;update()}
$('#shuffle').onclick=shuffle
$('#colors').innerHTML=COLORS.map((c,i)=>'<button title="'+colorNames[i]+'" type="button" aria-label="'+colorNames[i]+'" style="background:'+c+'">'+icon('check')+'</button>').join('')
$('#locations').innerHTML=maps.map(s=>'<button type="button" data-map="'+s.id+'"><img alt="" src="assets/'+s.id+'.jpg">'+s.name+'</button>').join('')
$('#tracks').innerHTML=tracks.map(t=>'<button class="choice" type="button" data-track="'+t.id+'"><b>'+t.name.replace('赛','')+'</b><small>'+t.length+' m</small></button>').join('')
$$('[data-track]').forEach(b=>b.onclick=()=>{track=b.dataset.track;update()})
function update(){
 showPortraits(gender,color,hair,outfit)
 $('#hair25 b').textContent=(gender==='female'?['马尾','短发','双丸子']:['短发','侧分','卷发'])[hair]
 $('#outfit25 b').textContent=['校服','运动','休闲'][outfit]
 $('#locations').hidden=mode==='race';$('#tracks').hidden=mode!=='race'
 $('#locTitle').textContent=mode==='race'?'选择赛道':'出发地点'
 $$('[data-track]').forEach(b=>b.setAttribute('aria-pressed',track===b.dataset.track))
 $('#newRoom').setAttribute('aria-pressed',!join);$('#joinRoom').setAttribute('aria-pressed',join)
 $('#creation').hidden=join;$('#joining').hidden=!join;$('#code').required=join
 $('#enter b').textContent=join?'加入房间':'创建并进入'
 $$('#colors button').forEach((b,i)=>b.setAttribute('aria-pressed',i===color))
 $$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.mode))
 $$('[data-map]').forEach(b=>b.setAttribute('aria-pressed',map===b.dataset.map))
}
$('#newRoom').onclick=()=>{join=false;update()}
$('#joinRoom').onclick=()=>{join=true;update();$('#code').focus()}
$$('#colors button').forEach((b,i)=>b.onclick=()=>{color=i;update()})
$$('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;update()})
$$('[data-map]').forEach(b=>b.onclick=()=>{map=b.dataset.map;update()})
let inviteCode=new URLSearchParams(location.search).get('room')
if(/^\d{6}$/.test(inviteCode)){join=true;$('#code').value=inviteCode}
update()
fetch('/api/info').then(r=>r.json()).then(v=>{info=v;$('#online').textContent=v.urls.length?'局域网已连接':'本机服务已连接'}).catch(()=>{$('#online').textContent='服务未连接';$('.status').classList.add('down')})
function send(v){if(ws?.readyState===1)ws.send(JSON.stringify(v))}
function act(type,params={}){send({type,...params})}
let lastText26=0
const voice=createVoice(send,text=>{if(!modal.open||panel!=='chat')toast(text)})
voice.bindHud($('#mic26'))
function unread(value){
 $('#chat').classList.toggle('unread26',value)
 $('#chat').setAttribute('aria-label',value?'房间聊天，有新消息':'房间聊天')
}
function quit(message){
 voice.reset();unread(false);lastText26=0
 intent++;clearTimeout(retryTimer);clearTimeout(waitTimer)
 session='';outage=0;lastFishing='';runner?.stop();runner=null;play?.releasePack28()
 if(ws){act('leave');ws.close();ws=null}
 state=null;meId='';modal.close();$('#game').hidden=true;$('#welcome').hidden=false;$('#load').hidden=true;$('#toast').hidden=true
 if(message)toast(message)
}
$('#cancel').onclick=()=>quit()
window.addEventListener('pagehide',()=>{if(ws||!$('#load').hidden)quit()})
$('#setup').onsubmit=async e=>{
 e.preventDefault()
 const name=$('#name').value.trim(),code=$('#code').value
 if(!name)return toast('请输入玩家昵称')
 if(join&&!/^\d{6}$/.test(code))return toast('请输入六位数字房间号')
 try{localStorage.fzuPlayer=JSON.stringify({name,color,gender,hair,outfit})}catch{}
 const token=++intent
 clearTimeout(toastTimer);$('#toast').hidden=true
 $('#load').hidden=false;$('#loading').textContent='正在加载旗山校园'
 try{
   play=await import('./play.mjs')
   if(intent!==token)return
   await play.ready(text=>$('#loading').textContent=text,()=>intent===token)
   if(intent!==token)return
   $('#loading').textContent='正在进入房间'
   let profile=''
   try{profile=localStorage.getItem('qishan-save')||''}catch{}
   connect({type:join?'join':'create',name,color,gender,hair,outfit,mode,map,track,code,restore:true,profile},token)
 }catch(err){if(intent===token)quit('无法打开校园 · '+err.message)}
}
let outage=0
function connect(message,token){
 const sock=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/play')
 clearTimeout(waitTimer)
 waitTimer=setTimeout(()=>{if(ws===sock)sock.close()},6000)
 sock.onopen=()=>send(message)
 sock.onmessage=e=>{
   if(token!==intent||sock!==ws)return
   const data=JSON.parse(e.data)
   if(data.type==='voice')return voice.receive(data)
   if(data.type==='joined'){clearTimeout(waitTimer);saved=false
     if(data.profile)try{localStorage.setItem('qishan-save',data.profile);saved=true}catch{}
     if(data.temporary)toast('存档已在使用或不可用，本次为临时进度。可关闭旧页面，稍后重新进入。')
     session=data.token;meId=data.id;outage=0;return}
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
   const prev=state;state=data
   voice.update(meId,data.players)
   $('#load').hidden=true
   if(!runner){
     $('#welcome').hidden=true;$('#game').hidden=false
     runner=play.start(send,()=>state,meId,toast,()=>on?audio:null,voice.mouth);sound([523,659,784])
     $('#scene').focus()
   }
   if(prev&&prev.phase!==data.phase)$('#toast').hidden=true
   if(!prev||prev.phase!==data.phase||prev.mode!==data.mode||prev.map!==data.map||prev.track!==data.track){
     if(runner.studio())runner.studioMode(false)
     if(modal.open&&panel==='map'&&prev?.phase==='lobby'&&data.phase==='lobby')show('map')
     else if(modal.open&&panel!=='chat')modal.close()
     if(data.phase==='end'){show('results');sound([659,784,1047])}
     else if(data.phase==='hide'||data.phase==='seek')sound([440,440,880],.18)
   }else if(modal.open&&['room','results'].includes(panel)&&(prev.host!==data.host||prev.players.length!==data.players.length))show(panel)
   if(data.bell&&prev?.mode==='free'&&data.bell!==prev.bell)sound([659,587,523,392,523],.25)
   if(modal.open&&panel==='terminal'&&free()&&(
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
   if(free()&&prev&&me()){
     const p=me(),before=prev.players.find(x=>x.id===meId)
     if(before&&['color','hair','outfit'].some(k=>before[k]!==p[k])){
       color=p.color;hair=p.hair;outfit=p.outfit
       try{localStorage.fzuPlayer=JSON.stringify({name:$('#name').value,gender,color,hair,outfit})}catch{}
       update()
     }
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
   if(data.phase==='countdown'&&prev?.remaining!==data.remaining)sound([494],.17)
   if(data.phase==='racing'&&prev?.phase==='countdown')sound([784,1047],.2)
   if(data.mode==='race'&&prev&&prev.players.find(x=>x.id===meId)?.cp<me().cp)sound([784,988],.1)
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
   if(modal.open&&panel==='chat')modal.close()
   if(!session)return quit('无法连接房主，请检查局域网')
   outage||=Date.now()
   if(Date.now()-outage>10500)return quit('连接超时，请重新加入')
   $('#load').hidden=false;$('#loading').textContent='连接中断，正在重连'
   retryTimer=setTimeout(()=>{if(token===intent)connect({type:'resume',token:session},token)},850)
 }
}
const me=()=>state.players.find(x=>x.id===meId),host=()=>state.host===meId
const free=()=>state.mode==='free'
const active=()=>['hide','seek','hunting','countdown','racing'].includes(state.phase)
const race=()=>state.mode==='race'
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
 const active=free()&&state.phase==='lobby',linked=state.hand?.kind==='linked'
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
 const p=me(),a=state.life,q=near(),seeker=p.role==='seeker',caught=p.role==='caught',blind=seeker&&state.phase==='hide'
 $('#hub26').hidden=!free()
 if(free()){
   const term=a.term
   $('#hub26').classList.toggle('has26',dailyGoals.some(([k,,,n])=>term.daily[k]>=n&&!term.claimed.includes(k))||badges.some(([k,,,n])=>countFor(a,k,false)>=n&&!term.badges.includes(k)))
 }
 const teamText=free()?teamHint(state,p):''
 if($('#teamHint26').textContent!==teamText)$('#teamHint26').textContent=teamText
 $('#blind').hidden=!blind;$('#hud').classList.toggle('blinded',blind)
 $('#blind b').textContent=clock(state.remaining)
 $('#roomLabel').textContent=state.code+' · '+state.players.length+'/8'
 $('#emotes').hidden=state.phase!=='lobby';$('#journal').hidden=!free()
 const fishing=p.fishing
 const phase=fishing?.phase||''
 if(phase!==lastFishing){
   if(phase==='bite'){
     if(modal.open&&panel==='journal')modal.close()
     sound([784,1175,1568],.115)
   }
   if(phase==='caught')sound([523,659,784,1047],.15)
   if(lastFishing==='bite'&&!phase&&free()&&!p.inside)toast('鱼游走了，可以再次抛竿')
   lastFishing=phase
 }
 $('#bite22').hidden=phase!=='bite'
 if(phase==='bite')$('#bite22 b').style.transform='scaleX('+Math.max(0,1-(state.now-fishing.since)/REEL_MS)+')'
 $('#centerHud').classList.toggle('nibble22',phase==='bite')
 if(free()&&modal.open&&panel==='journal'){
   if(noteRevision!==revision())show('journal')
   updateBook(state)
 }
 $('#photo').hidden=!free()||p.shuttle;$('#invite').hidden=active();$('#mini').hidden=blind;$('#view').hidden=caught||blind||p.shuttle;$('#touch').hidden=p.shuttle||caught||blind||state.phase==='end'||!!fishing
 const trail=race()?trackById(state.track):null
 const racing=state.phase==='racing',waiting=state.phase==='countdown'
 const best=a.best?.[state.track]
 const hunt=state.mode==='hunt'
 const when=state.phase==='hunting'?'寻宝　'+clock(state.remaining):active()?(race()?timerText(p.finish??state.elapsed):roles[p.role]+'　'+clock(state.remaining)):icon('sun')+' '+time()+' · '+skies[state.weather]
 html('#time',when)
 $('#life').hidden=!free();$('#tally').hidden=free();$('#hud').classList.toggle('hiding',!free())
 $('#hud').classList.toggle('racing',race())
 $('#startSign').hidden=!waiting
 if(waiting)$('#startSign').textContent=Math.max(1,state.remaining)
 if(free())html('#life','<b>¥ '+a.coins+'</b><span>体力 '+a.energy+'</span><span>饱腹 '+a.hunger+'</span>')
 else html('#tally','<div>'+(hunt?(state.phase==='hunting'?'已找 '+p.found+' 张　·　剩余 '+state.hunt.left+' 张':'校园寻宝'):trail?(racing?'第 '+p.rank+' 名　·　'+p.cp+' / '+trail.checks.length+' 门':trail.name):active()?'剩余躲藏者 '+state.players.filter(i=>i.role==='hider').length+' 人':maps.find(m=>m.id===state.map).name+' · 躲猫猫')+'</div>')
 $('#keys').hidden=!!p.shuttle||!!state.lesson?.kind||!!p.fishing
 $('#speed').hidden=!p.bike
 if(p.bike){
   const cycling=trail&&p.cp<trail.checks.length
   if(!$('#velocity')||!!$('#turn')!==!!cycling)$('#speed').innerHTML='<b id="velocity"></b> km/h'+(cycling?'<span id="turn">↑</span><span id="gap"></span>':'')
   $('#velocity').textContent=Math.round((p.speed||0)*3.6)
 }
 const bike=!!p.bike,borrow=passActive(a,state.now)?'日卡借车':'租车 ¥3'
 const job=free()&&errandHud(state,p,quick),lesson=free()&&lessonHud(state,p,quick)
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
 if(free()){
   hint=a.stamps.length+a.done.length===8?'旗山探索家　·　已集齐全部足迹':'校园足迹 '+(a.done.length+a.stamps.length)+'/8　·　集齐奖励 ¥20'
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
       hint=q.name+'　·　'+(q.inside?label:stamped?'已打卡':'校园打卡点')
       if(entry)bar+=quick(entry.action,entry.label,entry.key,true,q.id)
       if(!q.inside&&!stamped)bar+=quick('use','打卡 +¥3','E',true,q.id)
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
 }else if(hunt&&state.phase==='hunting'){
   const near=state.hunt.nearby.some(c=>Math.hypot(p.x-c.x,p.y-c.y)<=2.5)
   hint=near?'发现校园卡！':state.hunt.pulse.length?'注意小地图上的橙色脉冲':'寻找发光校园卡，靠近后拾取'
   bar=quick('pickup','拾取','E',near)
 }else if(trail){
   if(state.phase==='lobby'){
     hint=(innerHeight<490?trail.name+' · ':'')+trail.length+' 米 · '+trail.checks.length+' 道门'+(best?' · 最佳 '+timerText(best):'')+(host()?'':' · 等待房主')
     bar=quick('invite','邀请好友','')
     if(host())bar+=quick('start',state.players.length>1?'开始比赛':'单人计时','E',true)
   }else if(state.phase==='end'){
     bar=quick('results','查看成绩','E',true)
   }else if(p.finish!=null){
     hint='冲线 '+timerText(p.finish)+' · 等待其他骑手'
   }else if(waiting)hint='沿蓝色箭头依次穿过检查门'
   else{
     hint='第 '+p.rank+' 名 · '+p.cp+'/'+trail.checks.length+' 门 · 剩余 '+clock(state.remaining)
     bar=quick('recover','回到赛道','R')
   }
 }else if(state.phase==='lobby'){
   hint=state.players.length<2?'邀请同一局域网的朋友，至少 2 人可开局':host()?(hunt?'3 分钟内寻找 5 张校园卡':'第一局由房主寻找，之后轮换'):'等待房主开始游戏'
   bar=quick('invite','邀请好友','',true)
   if(host()&&state.players.length>=2)bar+=quick('start','开始游戏','E',true)
 }else if(state.phase==='end'){
   bar=quick('results','查看结算','E',true)
 }else if(caught){
   hint='已被找到 · 正在跟随寻找者观战'
 }else if(!blind&&seeker){
   hint=p.penalty>0?'空抓 · '+(p.penalty/1000).toFixed(1)+' 秒后恢复冲刺':'靠近可疑物品，4 米内可抓捕'
   bar=quick('catch','抓捕','E',true)
 }else if(!blind){
   hint=p.prop==='none'?'找个好位置，选择伪装物品':'已伪装为'+propNames[p.prop]+' · 移动即解除'
   bar=Object.keys(propNames).map((k,i)=>quick('prop',propNames[k],String(i+1),p.prop===k,k)).join('')
 }
 if(free()&&p.inside==='dorm'&&!state.lesson.kind)bar+=quick('hub','衣橱与布置','U',false,'closet')
 const sport=free()&&!state.hand?sportHud(state,p,{btn,esc}):''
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
 return [...state.players].sort((a,b)=>b.score-a.score).map(p=>'<div class="line"><span><i class="dot" style="background:'+COLORS[p.color]+'"></i>'+esc(p.name)+(p.id===meId?' (我)':'')+'</span><b>'+(p.id===state.host?'房主 · ':'')+(p.role==='free'?'':roles[p.role]+' · ')+p.score+' 分</b></div>').join('')
}
function share(secure=false){
 const urls=secure&&info.secureUrls?.length?info.secureUrls:info.urls
 const switcher=location.protocol==='http:'&&info.secureUrls?.length?
    '<div class="switch26">'+btn('shareMode','常规邀请','choice '+(!secure?'selected':''),'http')+btn('shareMode','语音邀请','choice '+(secure?'selected':''),'https')+'</div><p>'+(secure?'开麦需受信任的 HTTPS。先按 README 核对房主证书，遇到安全警告请停止。':'手机需要开麦时，请改用语音邀请。')+'</p>':''
 const chosen=urls.find(v=>v.startsWith(location.origin+'/'))||urls[0]||location.origin+'/'
 const url=chosen+'?room='+state.code
 const qrCode=qr(0,'M');qrCode.addData(url);qrCode.make()
 return switcher+'<div class="code">'+state.code+'</div>'+(urls.length?'<div class="qr">'+qrCode.createSvgTag({scalable:true,margin:8})+'</div><p>手机和房主电脑连接同一局域网，扫码或打开下方链接即可加入。</p>':'<p>仅检测到本机地址。连接同一路由器后重启游戏服务，即可显示可分享的地址。</p>')+'<input class="url" readonly aria-label="邀请链接" value="'+esc(url)+'">'+btn('copy','复制邀请链接','primary')+urls.filter(v=>v!==chosen).map(v=>'<p>备用链接</p><input class="url" readonly value="'+esc(v+'?room='+state.code)+'">').join('')
}
function life(){
 const a=state.life
 return (a.stamps.length+a.done.length===8?'<div class="award">★　旗山探索家　★</div>':'')+'<div class="line"><b>校园卡 ¥'+a.coins+'</b><b>学分 '+a.credits+'</b></div><p>体力 '+a.energy+'　饱腹 '+a.hunger+'　心情 '+a.mood+'</p><h3>校园足迹　'+(a.done.length+a.stamps.length)+' / 8</h3>'+places.map(v=>'<div class="line"><span>'+(v.id==='food'?'紫荆园 / 玫瑰园':v.name)+' · '+v.action+'</span>'+((v.inside?a.done:a.stamps).includes(v.id)?'<b>✓ 已完成</b>':btn('travel','前往','choice',v.id))+'</div>').join('')+'<p>上课和自习可获学分与补贴。和同学在 3 秒内完成同一处学习或用餐，双方心情 +1。宿舍休息恢复体力，集齐八处足迹奖励 ¥20。'+(saved?'存档自动保存在房主电脑，使用同一浏览器和地址可续玩。':'当前为临时进度。')+'</p>'
}
function messages(){
  const el=$('#messages')
  if(!el)return
  unread(false)
  const bottom=!el.hasChildNodes()||el.scrollTop+el.clientHeight+16>=el.scrollHeight||state.messages.at(-1)?.id===meId
  el.innerHTML=state.messages.map(m=>'<p class="'+(m.id===meId?'mine26':'')+'"><b>'+esc(m.name)+'</b><span>'+esc(m.text)+'</span></p>').join('')||'<p class="empty26">和同学打声招呼吧</p>'
  if(!bottom)return
  el.scrollTop=el.scrollHeight
}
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
 if(!runner||!st)return '进房时加载'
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
   toggle('lips28','语音嘴型','按同房语音音量驱动近景嘴型，不会开启麦克风')+
   toggle('meter','显示帧率','在游戏中查看 FPS 和实际渲染分辨率')+'</div></section>'+
   '<h3>视角与摇杆</h3>'+row(choice('toggle','lock','鼠标锁定 '+(prefs.lock?'开':'关'),prefs.lock)+choice('toggle','floatPad','浮动摇杆 '+(prefs.floatPad?'开':'关'),prefs.floatPad))+
   '<p>锁定鼠标后，点击画面环顾，按 Esc 释放。触屏可按住左下区域移动。</p>'
}
function show(key){
 if(!runner&&!['help','settings'].includes(key))return
 let title='',body=''
 modal.classList.toggle('roomChat26',key==='chat')
 modal.classList.toggle('holding24',key==='emotes'&&state?.hand?.kind==='linked')
 modal.classList.toggle('book22',key==='journal')
 modal.classList.toggle('campus22',key==='terminal'||key==='emotes'||key.startsWith('lesson:'))
 modal.classList.toggle('hubModal26',key==='hub')
 if(key==='hub'){
   if(!free())return
   title=tab26==='shop'?'柜台结账':'我的校园生活'
   body='<div id="live26">'+hubBody(tab26,state,me(),{btn,esc})+'</div>'
 }else if(key==='terminal'){
   if(!free())return
   title=me().inside==='dorm'?'64 号楼 · 宿舍电脑':'校园终端'
   body=terminal(deskPage,state,me(),btn)
 }else if(key.startsWith('lesson:')){
   if(!free())return
   const dialog=lessonPanel(key.slice(7),state,me(),btn)
   title=dialog.title;body=dialog.body
 }else if(key==='journal'){
   if(!free())return
   title='旗山手帐'
   body=journalTab(bookmark,state,me(),btn)+btn('terminal','校园终端　跑腿 / 校园跑 / 商店 / 明信片','terminalLink','orders')
   noteRevision=revision()
 }else if(key==='settings'){
   title='画质与操作'
   body=renderSettings()
   if(runner)body+=btn('room','返回房间菜单','primary')
 }else if(key==='emotes'){
   title='动作与互动'
   body=(free()?'<section class="social24"><h3>双人互动</h3><div id="peerList24">'+handPanel(state,me(),{btn,esc,icon},true)+'</div></section>':'')+emoteWheel(btn,runner.facing())
 }else if(key==='chat'){
   title='房间聊天 · '+state.code
   body='<div id="voicePanel26"></div><div id="messages" role="log" aria-label="房间消息"></div><form id="talk"><input id="speech" class="url" aria-label="消息内容" autocomplete="off" maxlength="96" placeholder="和房间里的同学聊聊…" required><button class="primary">发送</button></form><small>每条最多 48 字，房间保留最近 12 条，后来加入的同学也能看到。</small>'
 }else if(key==='help'){
   title='怎么玩'
   body='<h3>校园生活 · 1–8 人</h3><p>在同一张校园地图自由走动。从正面沿台阶走到门口，按 E 或点屏幕下方的“进入”。晋江楼先按 E 打卡，之后按 E 进楼，也可随时按 T 进入。按 Q 出门。按 M 打开地图也能直接前往。点击左上角校园卡查看生活目标。</p><h3>试衣间与画质</h3><p>大厅可试穿、近看或转动人物。设置里选标准、HD 或 Ultra 资源包。电脑和手机可用不同档位进同一房间。语音嘴型只跟随能听见的声音，开关位于画质与操作。</p><h3>房间聊天 · Enter</h3><p>点左上角聊天气泡，打字、只听或主动开麦。点名字可以单独静音。关闭面板会继续通话，左上角可关麦。其他设备开麦需使用受信任的 HTTPS 语音邀请。同房可见最近 12 条消息。</p><h3>躲猫猫 · 2–8 人</h3><p>房主邀请朋友加入后开局。躲藏者有 60 秒寻找位置，按 1–3 变成纸箱、灌木或垃圾桶，移动解除。寻找者有 5 分钟，靠近目标 4 米内按 E 抓捕。每找到一人得 1 分，超时仍藏好的玩家各得 1 分。</p><h3>操作</h3><p>电脑用 WASD 移动、Shift 跑、空格跳、拖动视角，E 互动，M 地图，V 切换视角。手机用左手摇杆、右手滑动，点跑步或跳跃。横屏视野更宽。校园生活中点相机或按 P 保存无界面截图。</p><p>同一局域网内打开房主分享的链接。非官方校园模型，室内为示意场景。</p>'
   body+='<h3>校园单车 · 骑行竞速</h3><p>在公共教学楼与晋江楼、嘉锡大道与图书馆之间，按 Z 搭乘免费小白车，Q 中途下车。室外按 B 租借或归还，租车一次 ¥3。到门前可选“还车并进入”。地图传送前先还车。单人计时和多人竞速免费。依次穿过赛道的检查门，用时最短者获胜。</p><p>W 踩踏、A / D 转向、Shift 加速、S 或空格刹车，R 返回上一检查点。手机前推摇杆踩踏，左右转向，可按住刹车。房间菜单可调整画质、视角和摇杆。</p><p>躲猫猫空抓后暂停冲刺 2 秒。可由房主开启最后 45 秒的模糊范围提示。校园生活中可在房间菜单打开自由摄影。</p>'
   body+='<h3>旗山手帐 · J</h3><p>在校园生活点击左上角的手帐，前往湖边钓鱼、给三只校园猫喂食，或到晋江楼和图书馆探索第二层。靠近目标按 E 互动，T 可切换楼层，Q 出楼。建筑内部按玩法设计。</p>'
   body+='<h3>校园终端 · H</h3><p>接单后亲自跑腿，或从嘉锡大道、图书馆报名校园跑。小卖部出售雨伞、挂件、短租单车和日卡。明信片页列出六个取景任务。按 1–8 做动作，点击左上角笑脸或按 N 查看全部动作。按 K 可从正面查看人物。</p><h3>双人互动</h3><p>校园生活中，两位空手步行的玩家走到 3 米内，点击“牵手”再等对方同意。按 N 可选择握手、击掌、拥抱、合照、同坐、跟随和双人骑行。邀请方控制步伐，牵手可用 Shift 或“跑”加速，另一位可以转动视角。任何一方都能结束互动。遇到地形卡住，请先结束活动并在房间菜单选择“一键脱困”。断线、换场地或前方太窄会自动松手。</p><h3>室内生活</h3><p>在食堂窗口点餐、退到餐桌落座。教室可选前后排并限时答题。图书馆可开灯自习、找书，宿舍能上床、卧谈和复习。E 互动，G 快速体验。</p><h3>校园寻宝 · 2–8 人</h3><p>在圈内寻找 5 张发光校园卡，走到 2.5 米内按 E 拾取。收齐或 3 分钟到时按本局数量排名。</p>'
   body+='<h3>生活与组队 · U</h3><p>生活页可领每日和成就奖励，也能和同学组队共钓、慢跑和打卡。地图里选篮球场或足球场，按 E 起手，再趁指针接近中央按两次 E 锁定方向和力度。手机直接点屏幕按钮。</p><p>进紫荆园、玫瑰园按 T 上楼，走近二楼柜台按 E 购买。进 64 号楼按 U 换装或布置宿舍。二楼商品区与装潢是游戏设计。</p>'
 }else if(key==='invite'){title='邀请好友';body=share()}
 else if(key==='life'){title='我的校园卡';body=btn('terminal','校园终端 · 成绩单与相册','terminalLink','report')+life()}
 else if(key==='map'){
   title='旗山校园地图'
   const p=me(),origin=p.inside?place(roomById(p.inside)?.site||p.inside):p
   body='<div class="atlas"><img src="assets/map.svg" alt="校园地图"><i style="left:'+((origin.x+1100)/22)+'%;top:'+((1100-origin.y)/22)+'%"></i></div><p>蓝点为当前位置　·　<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></p>'
   if(race()){
     const t=trackById(state.track)
     body=body.replace('<i style=',courseMap(t)+'<i style=')+'<p>'+t.name+' · '+t.length+' 米 · '+t.checks.length+' 道门</p>'
   }else if(free()&&p.shuttle){
     body=body.replace('<i style=',courseMap(busLine(p.line))+'<i style=')+'<p>小白车正在驶往'+busLine(p.line).to.name+'。这是一条游戏路线。</p>'
   }else if(free()&&state.errand?.job){
     const route=taskTrail(state.errand.job)
     body=body.replace('<i style=',(route.length?courseMap({points:route}):'')+errandMarkers(state,p).map(s=>'<span class="blip22" style="left:'+((s.x+1100)/22)+'%;top:'+((1100-s.y)/22)+'%"></span>').join('')+'<i style=')
     body+='<p>目标已标出。取件后和参跑时可沿路线前进，任务中不能传送。</p>'+btn('terminal','查看任务','primary','orders')
   }else if(me().bike)body+='<p>还车后可快速前往其他地点。</p>'
   else if(free()&&p.fishing)body+='<p>请先收起鱼竿，再前往其他地点。</p>'
   else if(free()){
     body+=row(destinations.map(v=>btn('travel',v.name,'choice',v.id)).join(''))
     body+='<details class="guide33"><summary>沿途看点 · 共创导览</summary>'+destinations.map(v=>'<p><b>'+esc(v.name)+'</b>　'+esc(guide33[v.id]||'')+'</p>').join('')+'</details>'
     body+='<h3>运动场与生活区</h3>'+row(fields.map(v=>btn('travel',v.name,'choice',v.id)).join('')+btn('hub','组队任务','choice','team'))+'<p>旗山茶铺在紫荆园二楼，便利店在玫瑰园二楼。进入食堂后按 T 上楼。</p>'
     body+='<h3>湖畔与校园猫</h3>'+row(spots.map(s=>btn('travel',s.kind==='cat'?catById(s.id).name+' · '+s.name:s.name,'choice',s.id)).join(''))
     body=body.replace('<i style=',[...spots,...fields].map(s=>'<span class="blip22 '+s.kind+'" style="left:'+((s.x+1100)/22)+'%;top:'+((1100-s.y)/22)+'%"></span>').join('')+'<i style=')
   }
   else body+='<p>寻宝和躲猫猫仅限橙色圈内。对局中禁止快速传送。</p>'
 }else if(key==='sky'){
   title='校园时间与天气'
   body='<p>'+time()+'　'+skies[state.weather]+'　·　20 分钟一个昼夜</p>'
   if(host()&&state.phase==='lobby')body+='<h3>调整时间</h3>'+row(['清晨','早八','上午','傍晚','夜间','深夜'].map((v,i)=>btn('hour',v,'choice',[6,7.5,10,18,22,23][i])).join(''))+'<h3>天气</h3>'+row(Object.keys(skies).map(k=>choice('weather',k,skies[k],state.forecast===k)).join(''))+'<p>自动模式每 3 分钟更换天气，房间内所有玩家同步。</p>'
   else body+='<p>房主可以在对局外调整校园时钟和天气。</p>'
 }else if(key==='results'){
   if(state.mode==='hunt'){
     const tied=!state.winner&&state.results.some(v=>v.id===meId&&v.found===state.results[0]?.found)
     title=state.winner===meId?'寻宝冠军！':tied?'并列第一':'寻宝结束'
     body='<h3>第 '+state.round+' 局　·　校园卡 / 房间积分</h3>'+state.results.map(v=>'<div class="line"><b>'+esc(v.name)+'</b><span>'+v.found+' 张　·　'+v.score+' 分</span></div>').join('')+(host()?btn('start','再来一局','primary')+btn('reset','返回房间','choice'):'<p>等待房主开局</p>')
   }else if(race()){
     const list=state.results||state.players
     title=list.some(p=>p.id===meId&&p.finish!=null)?'冲线成功！':'比赛结束'
     body='<h3>'+trackById(state.track).name+' · 第 '+state.round+' 场</h3>'+list.slice().sort((a,b)=>a.rank-b.rank).map(u=>'<div class="line"><span>'+u.rank+'. '+esc(u.name)+'</span><b>'+(u.finish!=null?timerText(u.finish):u.cp+' 门 · 未完赛')+'</b></div>').join('')+'<p>个人最佳　'+(state.life.best?.[state.track]?timerText(state.life.best[state.track]):'暂无完赛记录')+'</p>'+(host()?btn('reset','返回房间','primary'):'<p>等待房主返回房间</p>')
   }else{
   title=state.winner==='seeker'?'寻找者获胜！':'躲藏者获胜！'
   body='<h3>第 '+state.round+' 局 · 房间累计得分</h3>'+roster()+(host()?(state.players.length>1?btn('start','轮换角色，再来一局','primary'):'')+btn('reset','返回房间','choice'):'<p>等待房主开始下一局</p>')
   }
 }else {
   key='room';title='房间 '+state.code
   body=roster()
   if(host()&&state.phase==='lobby'){
     body+='<h3>游戏模式</h3>'+row(choice('mode','free','校园生活',free())+choice('mode','hide','躲猫猫',state.mode==='hide')+choice('mode','race','骑行竞速',race())+choice('mode','hunt','校园寻宝',state.mode==='hunt'))
     if(race()){
       body+='<h3>选择赛道</h3>'+row(tracks.map(t=>choice('track',t.id,t.name,state.track===t.id)).join(''))+btn('start',state.players.length===1?'单人计时':'开始比赛','primary')
     }else{
       body+='<h3>出发地点</h3>'+row(maps.map(m=>choice('location',m.id,m.name,state.map===m.id)).join(''))
       if(state.mode==='hide')body+=row(choice('hint','toggle','终局范围提示 '+(state.hint?'开':'关'),state.hint))
       if(!free()&&state.players.length>1)body+=btn('start',state.mode==='hunt'?'开始寻宝':'开始躲猫猫','primary')
     }
   }else if(host())body+=btn('reset',active()?'结束本局，返回房间':'返回房间','primary')
   body+=row(btn('settings','画质与操作','choice')+(!active()?btn('invite','邀请好友','choice'):'')+btn('help','玩法说明','choice')+btn('sound',on?'关闭音效':'开启音效','choice'))
   if(state.phase==='lobby')body+=row((!race()?btn('spawn','回出生点','choice'):'')+btn('sky','时间天气','choice')+(free()?btn('life','校园卡','choice'):''))
   if(free())body+=row(btn('terminal','校园终端','choice','orders')+btn('journal','旗山手帐','choice')+btn('unstuck','一键脱困','choice'))
   if(free()&&!me().shuttle&&!state.errand?.job&&!me().inside&&!me().bike&&!me().fishing)body+=row(btn('studio','自由摄影','choice'))
   body+=btn('quit','离开房间','choice danger')
 }
 panel=key;runner?.release();$('#toast').hidden=true
 $('#modal h2').textContent=title;$('#content').innerHTML=body+'<p id="feedback"></p>'
 if(key==='chat'){
   voice.mount($('#voicePanel26'))
   $('#talk').onsubmit=e=>{
     e.preventDefault()
     const input=$('#speech'), text=input.value.trim()
     if(!text||[...text].length>48)return toast('请输入 1 至 48 个字')
     if(ws?.readyState!==1)return toast('连接恢复后再试')
     if(Date.now()-lastText26<900)return toast('请稍后再发')
     $('#feedback').textContent=''
     lastText26=Date.now();act('say',{text});input.value='';input.focus()
   }
 }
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
 if(['map','room','help','life','invite','results','sky','settings'].includes(action))return show(action)
 if(action==='shareMode'){$('#content').innerHTML=share(value==='https')+'<p id="feedback"></p>';modal.scrollTop=0;return}
 if(action==='copy'){
   const a=$('.url')
   if(navigator.clipboard?.writeText)try{await navigator.clipboard.writeText(a.value);return toast('已复制到剪贴板')}catch{}
   a.select()
   try{if(document.execCommand('copy'))return toast('已复制到剪贴板')}catch{}
   return toast('长按或按 Ctrl+C 复制上方链接')
 }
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
 if(action==='studio')return runner.studioMode(true)
 if(action==='track')return act('settings',{track:value})
 if(action==='hint')return act('settings',{hint:!state.hint})
 if(action==='parkEnter'){runner.reset();return act('enter',{place:value,returnBike:true})}
 if(action==='bike')return act('bike',{action:me().bike?'return':'rent'})
 if(action==='emote')return act('emote',{id:gestures.find(r=>r[1]===value)?.[0]})
 if(action==='quit')return quit()
 if(action==='talk'){const n=runner.friend();return n&&toast(n.name+'　'+n.line)}
 if(action==='mode')return act('settings',{mode:value})
 if(action==='location')return act('settings',{map:value})
 if(action==='prop')return act('prop',{prop:value})
 if(action==='weather'||action==='hour')return act('sky',{[action]:action==='hour'?Number(value):value})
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
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b)command(b.dataset.action,b.dataset.value)})
for(const [key,val] of Object.entries({menu:'room',roomBtn:'room',time:'sky',life:'life',invite:'invite',mini:'map',help:'help'}))$('#'+key).onclick=()=>show(val)
window.addEventListener('keydown',e=>{
 if(!runner||modal.open||e.repeat)return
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
 if(e.code==='KeyP'&&free()&&!me().shuttle)runner.photo()
 if(e.code==='KeyU'&&free())return home26()
 if(e.code==='KeyE'&&sportNext(state,me()))return command('sport',sportNext(state,me()))
 if(e.code==='KeyJ'&&free())return show('journal')
 if(e.code==='KeyM'&&!$('#mini').hidden)return show('map')
 if(e.code==='KeyH'&&free())return command('terminal','orders')
 if(state.phase==='lobby'&&e.code==='KeyN')return show('emotes')
 if(state.phase==='lobby'&&e.code==='KeyK')return runner.face()
 if(state.phase==='lobby'&&/^[1-8]$/.test(e.key))return command('emote',gestures[Number(e.key)-1][1])
 if(e.code==='KeyR'&&state.phase==='lobby'&&!race()&&!me().inside)return command('spawn')
 // 晋江楼打卡后 E 进楼，旧版 T 仍有效。室内 T 继续切换楼层。
 for(const b of $$('#quick button')){
   const oldKey=e.code==='KeyT'&&b.dataset.value==='jinjiang'&&['enter','parkEnter'].includes(b.dataset.action)
   if(oldKey||b.querySelector('span')?.textContent===e.key.toUpperCase()){b.click();break}
 }
})
