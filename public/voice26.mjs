// Smoothed, bounded RMS only. Nothing about speaking poses goes over the game socket.
export function envelope28(previous,energy){
 const target=Math.max(0,Math.min(1,(Math.sqrt(Math.max(0,energy))-.007)*9))
 return previous+(target-previous)*(target>previous?.78:.43)
}
// The relay admits at most seven linked peers and sends metre updates.
export function voiceGain(channel,distance){
 if(channel==='team')return 1
 return 1-.92*Math.max(0,Math.min(1,((distance??0)-2)/18))
}
// Voice is opt-in. Room WebSockets relay signalling only, never media.
export function createVoice(send,notify=()=>{}){
 const peers=new Map(),silenced=new Set(),meters=new Map()
 let joinSeq=0,channel='nearby',teamId='',ptt=false,held=null,talk
 let lastState=0
 let me='',members=new Map(),joined=false,session='',epoch=0
 let panel,hud,mic,pending=false,ctx,ticker,deadline,message=''
 const canSpeak=()=>!!(window.isSecureContext&&navigator.mediaDevices?.getUserMedia)
 const noMic=()=>window.isSecureContext?'浏览器无法使用麦克风，可只听或打字。':'开麦需受信任的 HTTPS 或本机 localhost。此链接可只听或打字。'
 const emit=(action,fields={})=>send({type:'voice',action,...fields})
 const live=p=>joined&&peers.get(p.id)===p
 const state=p=>p.failed?'failed':p.pc.connectionState||p.pc.iceConnectionState
 const blocked=()=>[...peers.values()].some(p=>!p.silent&&(p.blocked||(p.gain&&ctx?.state!=='running')))
 function warn(text){
   message=text
   draw()
   notify(text)
 }
 // Analyse only for a short-lived level indicator. No recording or output bus.
 function forget(id){
   const m=meters.get(id)
   if(m){m.source.disconnect();m.analyser.disconnect();meters.delete(id)}
 }
 function monitor(id,stream){
   forget(id)
   if(!ctx)return
   try{
     const source=ctx.createMediaStreamSource(stream),analyser=ctx.createAnalyser()
     analyser.fftSize=512
     source.connect(analyser)
     meters.set(id,{source,analyser,buf:new Float32Array(analyser.fftSize),until:0,talking:false,jaw:0})
   }catch{} // A suspended/unavailable analyser must not prevent listening.
 }
 function audible(id){
   if(!joined||ctx?.state!=='running')return false
   if(id===me)return !!mic
   const p=peers.get(id)
   return !!p&&!p.failed&&!p.blocked&&!p.audio.paused&&!p.silent&&!silenced.has(id)&&members.get(id)?.muted===false
 }
 function levels(){
   const now=performance.now()
   // Direct audio must not outlive a lost game connection or a frozen page.
   if(joined&&lastState&&now-lastState>6500){
     leave()
     return warn('联机状态中断，语音已关闭。请重新加入。')
   }
   let changed=false
   for(const [id,m] of meters){
     const on=audible(id)
     if(on){
       m.analyser.getFloatTimeDomainData(m.buf)
       let power=0
       for(const value of m.buf)power+=value*value
       m.jaw=envelope28(m.jaw,power/m.buf.length)
       if(power>m.buf.length*.00016)m.until=performance.now()+360
     }else{m.jaw=0;m.until=0}
     const talking=on&&performance.now()<m.until
     if(m.talking!==talking){m.talking=talking;changed=true}
   }
   if(changed)indicate()
 }
 function play(p){
   if(!p.audio.srcObject||p.silent||p.failed)return
   p.audio.play().then(()=>{
     if(live(p)&&p.blocked){p.blocked=false;draw()}
   }).catch(()=>{if(live(p)&&!p.silent){p.blocked=true;draw()}})
 }
 function resume(){
   try{
     if(!ctx){
       ctx=new (window.AudioContext||window.webkitAudioContext)()
       ctx.onstatechange=()=>draw()
     }
     if(ctx.state!=='running')ctx.resume().catch(()=>{})
   }catch{}
   for(const p of peers.values())play(p)
 }
 function volume(p){
   const member=members.get(p.id)
   p.silent=silenced.has(p.id)||member?.muted!==false
   const level=voiceGain(channel,member?.distance)
   // Some mobile browsers lock element volume. Route those peers through
   // Web Audio instead, keeping the media element muted to prevent an echo.
   if(!p.gain){
     try{p.audio.volume=level}catch{}
     if(Math.abs(p.audio.volume-level)>.001&&meters.has(p.id)&&ctx){
       const gain=ctx.createGain()
       gain.gain.value=0
       meters.get(p.id).source.connect(gain).connect(ctx.destination)
       p.gain=gain
     }
   }
   p.audio.muted=p.silent||!!p.gain
   if(p.gain)p.gain.gain.value=p.silent?0:level
   if(!p.silent&&p.audio.paused)play(p)
 }
 function drop(p){
   peers.delete(p.id)
   p.gain?.disconnect()
   forget(p.id)
   clearTimeout(p.timer)
   p.pc.close()
   p.audio.pause()
   p.audio.srcObject=null
   p.audio.remove()
 }
 // Serialize SDP and ICE per member. Older promises cannot operate on a new room.
 function queue(p,work){
   p.chain=p.chain.then(()=>live(p)&&!p.failed&&work()).catch(()=>{
     if(!live(p))return
     p.failed=true
     p.gain?.disconnect()
     p.audio.pause()
     p.pc.close()
     draw()
   })
 }
 function signal(p,fields){
   if(live(p))emit('signal',{to:p.id,session,toSession:p.session,link:p.link,...fields})
 }
 async function describe(p){
   await p.pc.setLocalDescription()
   if(!live(p))return
   const {type,sdp}=p.pc.localDescription
   signal(p,{description:{type,sdp}})
 }
 function connect(member){
   const id=member.id,pc=new RTCPeerConnection({iceServers:[]})
   const audio=document.createElement('audio')
   audio.setAttribute('playsinline','')
   audio.hidden=true
   document.body.append(audio)
   const p={id,session:member.session,link:member.link,pc,audio,offerer:me<id,chain:Promise.resolve(),ice:[]}
   peers.set(id,p)
   volume(p)
   pc.ontrack=({track})=>{
     if(!live(p)||track.kind!=='audio'){track.stop();return}
     audio.srcObject=new MediaStream([track])
     monitor(id,audio.srcObject)
     volume(p)
     draw()
   }
   pc.onicecandidate=({candidate})=>{if(candidate)signal(p,{candidate:candidate.toJSON()})}
   pc.onconnectionstatechange=pc.oniceconnectionstatechange=()=>{if(live(p))draw()}
   p.timer=setTimeout(()=>{if(live(p)){p.slow=true;draw()}},12000)
   // A single stable offerer prevents glare. The answering browser creates its
   // transceiver from the remote offer, avoiding a second, unused audio section.
   if(p.offerer)queue(p,async()=>{
     p.sender=pc.addTransceiver('audio',{direction:'sendrecv'}).sender
     if(mic)await p.sender.replaceTrack(mic)
     if(live(p))await describe(p)
   })
 }
 function incoming(p,{description,candidate}){
   queue(p,async()=>{
     const pc=p.pc
     if(description){
       if(pc.remoteDescription||description.type!==(p.offerer?'answer':'offer'))return
       const media=description.sdp.split(/\r?\n/).filter(line=>line.startsWith('m='))
       if(media.length!==1||!media[0].startsWith('m=audio '))return
       await pc.setRemoteDescription(description)
       if(!live(p))return
       if(!p.offerer){
         const tr=pc.getTransceivers()[0]
         tr.direction='sendrecv'
         p.sender=tr.sender
         if(mic)await p.sender.replaceTrack(mic)
         if(live(p))await describe(p)
       }
       for(const c of p.ice)if(live(p))await pc.addIceCandidate(c)
       p.ice=[]
     }else if(candidate){
       if(pc.remoteDescription)await pc.addIceCandidate(candidate)
       else if(p.ice.length<64)p.ice.push(candidate)
     }
   })
 }
 function receive(data){
   if(data.type!=='voice')return
   if(data.action==='error'){
     if(!joined||(data.joinSeq&&data.joinSeq!==joinSeq))return
     if(data.fatal||!session||data.message==='语音操作过于频繁')leave()
     return warn(data.message||'语音暂不可用，请稍后重试。')
   }
   if(data.action==='roster'){
     if(!joined||(data.joinSeq&&data.joinSeq!==joinSeq)||(data.channel&&data.channel!==channel))return
     const next=new Map(data.members.map(m=>[m.id,m]))
     const own=next.get(me)
     // A rapid leave/rejoin can overlap the acknowledgements of the last join.
     if(joined&&own&&own.joinSeq!==joinSeq)return
     if(joined&&own){
       members=next
       if(session&&own.session!==session){leave();return warn('语音身份已更新，请重新加入。')}
       clearTimeout(deadline)
       const first=!session
       session=own.session
       if(first&&mic)emit('mute',{session,muted:false})
       for(const p of peers.values())if(members.get(p.id)?.session!==p.session||members.get(p.id)?.link!==p.link)drop(p)
       for(const member of members.values()){
         if(member.id===me)continue
         const p=peers.get(member.id)
         if(p)volume(p)
         else try{connect(member)}catch{leave();return warn('无法建立语音连接，请使用支持 WebRTC 的浏览器。')}
       }
     }else if(joined&&session){leave(false);return warn('语音已断开，请重新加入。')}
     draw()
   }else if(data.action==='signal'&&joined&&session){
     const p=peers.get(data.from)
     if(p&&p.link===data.link&&p.session===data.session&&(!data.toSession||data.toSession===session))incoming(p,data)
   }
 }
 function join(){
   if(joined)return true
   if(!me){warn('请先进入校园。');return false}
   if(channel==='team'&&!teamId){warn('请先发起或加入小队。');return false}
   if(!window.RTCPeerConnection){warn('当前浏览器不支持语音，可继续文字聊天。');return false}
   joined=true
   message=''
   resume()
   ticker=setInterval(levels,46)
   deadline=setTimeout(()=>{if(joined&&!session){leave();warn('未能加入语音，请检查网络后重试。')}},8000)
   emit('join',{muted:true,channel,joinSeq:++joinSeq})
   draw()
   return true
 }
 function changeTrack(track){
   mic=track
   for(const p of peers.values())if(p.sender)queue(p,()=>p.sender.replaceTrack(mic))
   if(session)emit('mute',{session,muted:!mic})
   draw()
 }
 // Invalidate even a pending permission request. If it resolves after a
 // release, switch or disconnect, its track is stopped before being attached.
 function stopMic(){
   epoch++
   pending=false
   if(mic){
     mic.stop()
     forget(me)
     changeTrack(null)
   }else draw()
 }
 function quiet(){
   held=null
   if(mic||pending)stopMic()
 }
 function hold(source){
   if(!joined||!ptt||held!==null||pending||mic)return
   held=source
   openMic()
 }
 function releaseHold(source){
   if(held===null||(source!==undefined&&held!==source))return
   held=null
   stopMic()
 }
 async function openMic(){
   if(!canSpeak())return warn(noMic())
   if(!join())return
   const request=epoch
   pending=true
   message=''
   draw()
   try{
     const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false})
     if(request!==epoch){for(const t of stream.getTracks())t.stop();return}
     const track=stream.getAudioTracks()[0]
     if(!track||track.readyState==='ended')throw new Error()
     track.onended=()=>{
       if(mic!==track)return
       forget(me)
       changeTrack(null)
       warn('麦克风已断开，已切换到只听。')
     }
     changeTrack(track)
     monitor(me,stream)
     resume()
   }catch(error){
     if(request===epoch){ptt=false;held=null;warn(error.name==='NotAllowedError'?'未获麦克风权限，已切换到只听。可在网站权限中允许后重试。':'无法打开麦克风，已切换到只听。请检查设备或系统权限。')}
   }finally{if(request===epoch){pending=false;draw()}}
 }
 function leave(tell=true){
   const active=joined,oldSession=session
   held=null;ptt=false
   epoch++
   joined=pending=false
   session=message=''
   clearInterval(ticker)
   clearTimeout(deadline)
   mic?.stop()
   mic=null
   forget(me)
   for(const p of peers.values())drop(p)
   if(ctx)ctx.onstatechange=null
   ctx?.close().catch(()=>{})
   ctx=null
   members.clear()
   silenced.clear()
   if(active&&tell)emit('leave',{session:oldSession,joinSeq})
   draw()
 }
 function reset(){
   leave(false)
   channel='nearby';teamId='';lastState=0
   members.clear()
   silenced.clear()
   me=''
   draw()
   if(!panel?.isConnected)panel=null
 }
 function update(id,_players,team){
   if(me&&me!==id)reset()
   me=id
   lastState=performance.now()
   const prior=teamId
   teamId=team?.id||''
   if(joined&&channel==='team'&&prior&&teamId!==prior){
     leave()
     warn('小队已变更，已退出小队语音。')
   }
   if(prior===teamId)return
   draw()
 }
 window.addEventListener('pagehide',()=>leave())
 window.addEventListener('blur',()=>releaseHold())
 window.addEventListener('keyup',e=>{if(e.code==='KeyY')releaseHold('key')})
 if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{
   if(!document.hidden||!joined)return
   held=null
   if(mic||pending){stopMic();warn('切到后台，麦克风已关闭。')}
 })
 function bindHud(button,holdButton,open){
   hud=button
   hud.classList.add('voiceHud26')
   hud.type='button'
   hud.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.1" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-3 0h6"/><path class="off26" d="M2 2l20 20"/></svg><span class="speaker40" hidden></span>'
   hud.onclick=open
   talk=holdButton
   talk.oncontextmenu=e=>e.preventDefault()
   talk.onpointerdown=e=>{
     if(e.button!==0||held!==null)return
     e.preventDefault()
     talk.setPointerCapture(e.pointerId)
     hold(e.pointerId)
   }
   for(const name of ['pointerup','pointercancel','lostpointercapture']){
     talk.addEventListener(name,e=>releaseHold(e.pointerId))
   }
   draw()
 }
 function mount(host){
   panel=host
   panel.classList.add('voice26')
   panel.innerHTML=`<div class="voiceBar26"><select aria-label="语音频道" id="voiceChannel40">
     <option value="nearby">附近语音</option><option value="team">小队语音</option></select>
     <strong></strong><button type="button" data-voice="leave">退出语音</button></div>
     <p class="voiceHint40"></p>
     <button type="button" data-action="hub" data-value="team">发起或加入小队</button>
     <div class="voiceControls40">
       <button type="button" data-voice="listen">只听加入</button>
       <button type="button" data-voice="mic">开麦</button>
       <button type="button" data-voice="ptt">按住说话</button>
     </div>
     <button type="button" data-voice="resume">点此恢复声音</button>
     <div class="voiceList26"></div><small role="status"></small>`
   panel.onchange=e=>{
     if(e.target.id!=='voiceChannel40')return
     const next=e.target.value
     leave()
     channel=next
     draw()
   }
   panel.onclick=e=>{
     const button=e.target.closest('button[data-voice]')
     if(!button)return
     e.stopPropagation()
     switch(button.dataset.voice){
       case 'listen':join();break
       case 'mic':
         held=null;ptt=false
         if(mic||pending)stopMic()
         else openMic()
         break
       case 'ptt':
         if(!canSpeak()||!join())break
         held=null
         ptt=!ptt
         stopMic()
         message=''
         draw()
         break
       case 'leave':leave();break
       case 'resume':resume();break
       case 'mute':{
         const id=button.dataset.id,p=peers.get(id)
         if(!p)return
         if(silenced.has(id))silenced.delete(id)
         else silenced.add(id)
         volume(p)
         draw()
       }
     }
   }
   draw()
 }
 function indicate(){
   hud?.classList.toggle('speaking26',!!mic&&!!meters.get(me)?.talking)
   if(hud){
     const talking=[...peers.values()].filter(p=>!p.silent&&meters.get(p.id)?.talking)
     const text=talking.length?members.get(talking[0].id)?.name||'同学':''
     const speaker=hud.querySelector('.speaker40')
     speaker.textContent=text+(talking.length>1?' +'+(talking.length-1):'')
     speaker.hidden=!text
   }
   if(!panel?.isConnected)return
   for(const b of panel.querySelectorAll('[data-member]')){
     const id=b.dataset.member
     b.classList.toggle('speaking26',!!meters.get(id)?.talking&&!silenced.has(id)&&!members.get(id)?.muted)
   }
 }
 function draw(){
   const mode=channel==='team'?'小队':'附近'
   const label=pending?'取消授权':mic?'关麦':'自由开麦'
   if(hud){
     hud.classList.toggle('joined40',joined)
     hud.setAttribute('aria-pressed',String(!!mic))
     hud.title=joined?mode+'语音 · '+(mic?'麦克风已开':ptt?'按住说话':'只听'):'校园语音'
     hud.setAttribute('aria-label',hud.title)
     talk.hidden=!ptt
     talk.setAttribute('aria-pressed',String(!!mic))
     talk.textContent=pending?'授权中…':mic?'松开结束':'按住说话'
   }
   if(!panel?.isConnected){indicate();return}
   const find=key=>panel.querySelector('[data-voice="'+key+'"]')
   const unavailable=channel==='team'&&!teamId
   panel.querySelector('select').value=channel
   panel.querySelector('strong').textContent=!joined?'未加入':!session?'连接中…':members.size+' 人 · '+(mic?'开麦':ptt?'按住模式':'只听')
   panel.querySelector('.voiceHint40').textContent=channel==='team'?'同一小队最多 8 人，距离不限。离队时自动退出语音。':'同一区域 20 米内，距离越远声音越小。最多连接 7 位同学。'
   panel.querySelector('[data-action="hub"]').hidden=!unavailable
   panel.querySelector('.voiceControls40').hidden=unavailable
   find('listen').hidden=joined
   find('leave').hidden=!joined
   find('mic').textContent=label
   find('mic').disabled=!canSpeak()
   find('mic').setAttribute('aria-pressed',String(!!mic))
   find('ptt').disabled=!canSpeak()
   find('ptt').setAttribute('aria-pressed',String(ptt))
   find('ptt').textContent=ptt?'退出按住模式':'按住说话'
   find('resume').hidden=!blocked()
   const list=panel.querySelector('.voiceList26')
   for(const button of [...list.children])if(!peers.has(button.dataset.id))button.remove()
   let retry=false
   if(joined)for(const p of peers.values()){
     let button=[...list.children].find(b=>b.dataset.id===p.id)
     if(!button){
       button=document.createElement('button')
       button.innerHTML='<b></b><span></span>'
       button.dataset.voice='mute'
       button.dataset.id=button.dataset.member=p.id
       button.type='button'
       list.append(button)
     }
     const [name,info]=button.children
     const mute=silenced.has(p.id),s=state(p),connected=s==='connected'||s==='completed'
     const failed=!connected&&(s==='failed'||s==='disconnected'||p.slow)
     retry||=failed
     button.setAttribute('aria-pressed',String(mute))
     const m=members.get(p.id)
     name.textContent=m?.name||'同学'
     button.title=(mute?'恢复收听 ':'仅对我静音 ')+name.textContent
     info.textContent=failed?'断开':!connected?'连接中':mute?'已屏蔽':(m?.muted?'只听':'开麦')+(channel==='nearby'?' · '+m.distance+'m':'')
   }
   panel.querySelector('small').textContent=message||(retry?'部分语音未连通，请检查局域网后退出语音重试。':!canSpeak()?noMic():ptt?'关闭面板后按住 Y 或屏幕按钮发言，松开关麦。':joined?(peers.size?'点名字可静音或恢复收听。切换频道将退出当前语音。':'等待其他同学加入。'):'仅在开麦时请求麦克风权限。音频由玩家设备直接传输。')
   indicate()
 }
 function status(){
   return {joined,muted:!mic,pending,blocked:blocked(),peers:[...peers.values()].map(p=>({id:p.id,state:state(p),muted:silenced.has(p.id),speaking:!!meters.get(p.id)?.talking}))}
 }
 function mouth(id){
   if(!audible(id))return 0
   return meters.get(id)?.jaw||0
 }
 return {receive,reset,mount,bindHud,update,status,mouth,hold,releaseHold,quiet}
}
