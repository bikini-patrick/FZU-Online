// Smoothed, bounded RMS only. Nothing about speaking poses goes over the game socket.
export function envelope28(previous,energy){
 const target=Math.max(0,Math.min(1,(Math.sqrt(Math.max(0,energy))-.007)*9))
 return previous+(target-previous)*(target>previous?.78:.43)
}
// Voice is opt-in. Room WebSockets relay signalling only, never media.
export function createVoice(send,notify=()=>{}){
 const peers=new Map(),silenced=new Set(),meters=new Map()
 let joinSeq=0
 let me='',names=new Map(),members=new Map(),joined=false,session='',epoch=0
 let panel,hud,mic,pending=false,ctx,ticker,deadline,message=''
 const canSpeak=()=>!!(window.isSecureContext&&navigator.mediaDevices?.getUserMedia)
 const noMic=()=>window.isSecureContext?'浏览器无法使用麦克风，可只听或打字。':'开麦需受信任的 HTTPS 或本机 localhost。此链接可只听或打字。'
 const emit=(action,fields={})=>send({type:'voice',action,...fields})
 const live=p=>joined&&peers.get(p.id)===p
 const state=p=>p.failed?'failed':p.pc.connectionState||p.pc.iceConnectionState
 const blocked=()=>[...peers.values()].some(p=>p.blocked&&!p.audio.muted)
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
   return !!p&&!p.failed&&!p.blocked&&!p.audio.paused&&!p.audio.muted&&!silenced.has(id)&&members.get(id)?.muted===false
 }
 function levels(){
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
   if(!p.audio.srcObject||p.audio.muted)return
   p.audio.play().then(()=>{
     if(live(p)&&p.blocked){p.blocked=false;draw()}
   }).catch(()=>{if(live(p)&&!p.audio.muted){p.blocked=true;draw()}})
 }
 function resume(){
   try{
     ctx??=new (window.AudioContext||window.webkitAudioContext)()
     if(ctx.state!=='running')ctx.resume().catch(()=>{})
   }catch{}
   for(const p of peers.values())play(p)
 }
 function volume(p){
   p.audio.muted=silenced.has(p.id)||!!members.get(p.id)?.muted
   if(!p.audio.muted&&p.audio.paused)play(p)
 }
 function drop(p){
   peers.delete(p.id)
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
     p.pc.close()
     draw()
   })
 }
 function signal(p,fields){
   if(live(p))emit('signal',{to:p.id,session,toSession:p.session,...fields})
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
   const p={id,session:member.session,pc,audio,offerer:me<id,chain:Promise.resolve(),ice:[]}
   peers.set(id,p)
   volume(p)
   pc.ontrack=({track})=>{
     if(!live(p)||track.kind!=='audio'){track.stop();return}
     audio.srcObject=new MediaStream([track])
     monitor(id,audio.srcObject)
     play(p)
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
     if(!joined)return
     if(!session||data.message==='语音操作过于频繁')leave()
     return warn(data.message||'语音暂不可用，请稍后重试。')
   }
   if(data.action==='roster'){
     members=new Map(data.members.map(m=>[m.id,m]))
     const own=members.get(me)
     // A rapid leave/rejoin can overlap the acknowledgements of the last join.
     if(joined&&own&&own.joinSeq!==joinSeq)return
     if(joined&&own){
       if(session&&own.session!==session){leave();return warn('语音身份已更新，请重新加入。')}
       clearTimeout(deadline)
       const first=!session
       session=own.session
       if(first&&mic)emit('mute',{session,muted:false})
       for(const p of peers.values())if(members.get(p.id)?.session!==p.session)drop(p)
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
     if(p&&p.session===data.session&&(!data.toSession||data.toSession===session))incoming(p,data)
   }
 }
 function join(){
   if(joined)return true
   if(!me){warn('请先加入房间。');return false}
   if(!window.RTCPeerConnection){warn('当前浏览器不支持语音，可继续文字聊天。');return false}
   joined=true
   message=''
   resume()
   ticker=setInterval(levels,46)
   deadline=setTimeout(()=>{if(joined&&!session){leave();warn('未能加入语音，请检查网络后重试。')}},8000)
   emit('join',{muted:true,joinSeq:++joinSeq})
   draw()
   return true
 }
 function changeTrack(track){
   mic=track
   for(const p of peers.values())if(p.sender)queue(p,()=>p.sender.replaceTrack(mic))
   if(session)emit('mute',{session,muted:!mic})
   draw()
 }
 async function toggleMic(){
   if(pending)return
   if(mic){
     mic.stop()
     forget(me)
     changeTrack(null)
     return
   }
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
     if(request===epoch)warn(error.name==='NotAllowedError'?'未获麦克风权限，已切换到只听。可在网站权限中允许后重试。':'无法打开麦克风，已切换到只听。请检查设备或系统权限。')
   }finally{if(request===epoch){pending=false;draw()}}
 }
 function leave(tell=true){
   const active=joined
   epoch++
   joined=pending=false
   session=message=''
   clearInterval(ticker)
   clearTimeout(deadline)
   mic?.stop()
   mic=null
   forget(me)
   for(const p of peers.values())drop(p)
   ctx?.close().catch(()=>{})
   ctx=null
   members.delete(me)
   if(active&&tell)emit('leave')
   draw()
 }
 function reset(){
   leave(false)
   names.clear()
   members.clear()
   silenced.clear()
   me=''
   draw()
   if(!panel?.isConnected)panel=null
 }
 function update(id,players){
   if(me&&me!==id)reset()
   me=id
   let changed=false
   for(const p of players.values()){
     if(names.get(p.id)===p.name)continue
     names.set(p.id,p.name)
     changed=true
   }
   if(names.size>(players.length??players.size)){
     names=new Map(Array.from(players.values(),p=>[p.id,p.name]))
     for(const id of silenced)if(!names.has(id))silenced.delete(id)
     changed=true
   }
   if(changed&&joined)draw()
 }
 window.addEventListener('pagehide',()=>leave())
 function bindHud(button){
   hud=button
   button.classList.add('voiceHud26')
   button.type='button'
   button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.1" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-3 0h6"/><path class="off26" d="M2 2l20 20"/></svg>'
   button.onclick=()=>{if(joined)toggleMic()}
   draw()
 }
 function mount(host){
   panel=host
   panel.classList.add('voice26')
   panel.innerHTML='<div class="voiceBar26"><strong></strong><button type="button" data-voice="listen">只听加入</button><button type="button" data-voice="mic"></button><button type="button" data-voice="leave">退出语音</button></div><div class="voiceList26"></div><button type="button" data-voice="resume">点此恢复声音</button><small role="status"></small>'
   panel.onclick=e=>{
     const button=e.target.closest('button[data-voice]')
     if(!button)return
     e.stopPropagation()
     switch(button.dataset.voice){
       case 'listen':join();break
       case 'mic':toggleMic();break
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
   if(!panel?.isConnected)return
   for(const b of panel.querySelectorAll('[data-member]')){
     const id=b.dataset.member
     b.classList.toggle('speaking26',!!meters.get(id)?.talking&&!silenced.has(id)&&!members.get(id)?.muted)
   }
 }
 function draw(){
   const label=pending?'授权中…':mic?'关麦':'开麦'
   if(hud){
     hud.hidden=!joined
     hud.disabled=pending
     hud.setAttribute('aria-pressed',String(!!mic))
     hud.title=mic?'麦克风已开，点击关麦':'当前只听，点击开麦'
     hud.setAttribute('aria-label',hud.title)
   }
   if(!panel?.isConnected)return
   const find=key=>panel.querySelector('[data-voice="'+key+'"]')
   panel.querySelector('strong').textContent=joined&&!session?'连接中…':'语音 · '+members.size+' 人'
   find('listen').hidden=joined
   find('leave').hidden=!joined
   find('mic').textContent=label
   find('mic').disabled=pending||!canSpeak()
   find('mic').setAttribute('aria-pressed',String(!!mic))
   find('resume').hidden=!blocked()
   const list=panel.querySelector('.voiceList26'),top=list.scrollTop
   list.replaceChildren()
   let retry=false
   if(joined)for(const p of peers.values()){
     const button=document.createElement('button'),name=document.createElement('b'),info=document.createElement('span')
     const mute=silenced.has(p.id),s=state(p),connected=s==='connected'||s==='completed'
     const failed=!connected&&(s==='failed'||s==='disconnected'||p.slow)
     retry||=failed
     button.dataset.voice='mute'
     button.dataset.id=button.dataset.member=p.id
     button.type='button'
     button.setAttribute('aria-pressed',String(mute))
     name.textContent=names.get(p.id)||'同学'
     button.title=(mute?'恢复收听 ':'仅对我静音 ')+name.textContent
     info.textContent=failed?'断开':!connected?'连接中':mute?'已屏蔽':members.get(p.id)?.muted?'只听':'开麦'
     button.append(name,info)
     list.append(button)
   }
   list.scrollTop=top
   panel.querySelector('small').textContent=message||(retry?'部分语音未连通，请确认在同一局域网后退出语音重试。':!canSpeak()?noMic():joined?(peers.size?'点名字可为自己静音或恢复收听。':'等待同房同学加入。'):'同房直连，选择只听无需麦克风权限。')
   indicate()
 }
 function status(){
   return {joined,muted:!mic,pending,blocked:blocked(),peers:[...peers.values()].map(p=>({id:p.id,state:state(p),muted:silenced.has(p.id),speaking:!!meters.get(p.id)?.talking}))}
 }
 function mouth(id){
   if(!audible(id))return 0
   return meters.get(id)?.jaw||0
 }
 return {receive,reset,mount,bindHud,update,status,mouth}
}
