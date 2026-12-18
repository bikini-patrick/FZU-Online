import {CHECKINS,checkinById,missionTarget,atTarget,distance,snacks,quiz,pageDone,pageColors,dailyLimit,dailyBonus,books} from './checkin.mjs'

const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pad=n=>String(n).padStart(2,'0')
const clock=ms=>{const s=Math.ceil(Math.max(0,ms)/1000);return pad(Math.floor(s/60))+':'+pad(s%60)}
const button=(key,text,value='',cls='',disabled=false)=>'<button type="button" data-p40="'+key+'" data-id="'+value+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+text+'</button>'
const heading=(p,t)=>'↑↗→↘↓↙←↖'.at((Math.round((p.az-Math.atan2(t.y-p.y,t.x-p.x))*4/Math.PI)%8+8)%8)
const nextStop=a=>a.attempt?a.route[a.attempt.index]:null
const captions=['初遇旗山','生活速写','星夜归途']
const verbs={gate:'与校名合影',library:'拾取书目',avenue:'开始骑行',jinjiang:'晋江楼盖章',canteen:'抢限量菜',dorm:'设早八闹钟',stadium:'开始绕场',cat:'收录橘猫',class:'坐下专注 30 秒',snacks:'购买小吃',history:'回答校史题',night:'拍摄夜景'}

// The scene must be copied before WebGL discards the drawing buffer. Only the copy is quantized.
export function postcard(canvas,q,player,now,hour,pixel){
 const out=document.createElement('canvas')
 const wide=canvas.width>canvas.height
 out.width=wide?1440:960
 const w=out.width,m=36,h=Math.round((w-2*m)*canvas.height/canvas.width)
 out.height=h+2*m+160
 const g=out.getContext('2d')
 g.fillStyle='#fffbef';g.fillRect(0,0,w,out.height)
 let image=canvas
 if(pixel){
   const small=document.createElement('canvas')
   small.width=Math.round(w/6);small.height=Math.max(1,Math.round(small.width*h/(w-2*m)))
   const c=small.getContext('2d')
   c.drawImage(canvas,0,0,small.width,small.height)
   const data=c.getImageData(0,0,small.width,small.height)
   for(let i=0;i<data.data.length;i+=4)for(let j=i;j<i+3;j++)data.data[j]=Math.round(data.data[j]/24)*24
   c.putImageData(data,0,0);g.imageSmoothingEnabled=false;image=small
 }
 g.drawImage(image,m,m,w-2*m,h)
 const y=h+m
 g.fillStyle='#153f3b';g.font='bold 48px "Microsoft YaHei",sans-serif'
 g.fillText(q.name,m,y+72,w-250)
 const date=new Date(now+8*3600000).toISOString().slice(0,10).replaceAll('-','.')
 const stamp=date+'   /   校园 '+pad(Math.floor(hour))+':'+pad(Math.floor(hour%1*60))
 g.fillStyle='#66736e';g.font='26px "Microsoft YaHei",sans-serif'
 g.fillText('福大 Online   ·   '+player+'    '+stamp,m,y+128,w-228)
 g.translate(w-122,y+86);g.rotate(-.13);g.strokeStyle=g.fillStyle='#b34a32';g.lineWidth=4
 g.beginPath();g.arc(0,0,76,0,Math.PI*2);g.stroke()
 g.lineWidth=1.5;g.beginPath();g.arc(0,0,68,0,Math.PI*2);g.stroke()
 g.textAlign='center';g.font='bold 17px system-ui';g.fillText('Q I S H A N',0,-32)
 g.font='bold 47px "Microsoft YaHei",sans-serif';g.fillText(q.glyph,0,17)
 g.font='bold 17px "Microsoft YaHei",sans-serif';g.fillText(q.reward,0,47,94)
 return out
}

export function createPassport({getState,me,send,toast,canvas,openFitting,photo,warp}){
 const launch=document.getElementById('passport40'),quick=document.getElementById('stamp40')
 const book=document.createElement('dialog'),seal=document.createElement('div')
 book.id='book40';book.setAttribute('aria-label','福大护照')
 seal.id='seal40';seal.setAttribute('role','status');seal.hidden=true
 document.body.append(book,seal)
 const collection=new Map()
 let page=0,selection='gate',tracking='',tab='book',pixel=false,chosen='',board=null
 let seen=false,lastCard=0,warning=0,sealTimer,alive=true,stampTarget=null,guided=null,previousTask,alarm=false,lastDay,lastRoute
 const current=()=>getState()?.passport
 const act=(action,fields)=>send({type:'passport',action,...fields})
 const close=()=>book.close()
 function open(which='book',id){
   const a=current()
   if(!a)return
   tab=which
   if(id){selection=id;page=Math.floor(CHECKINS.findIndex(q=>q.id===id)/4)}
   if(!book.open){document.exitPointerLock?.();book.showModal()}
   paint()
 }
 function choosePage(n){
   page=n
   const options=CHECKINS.slice(n*4,n*4+4)
   selection=(options.find(q=>!current().stamps.includes(q.id))||options[0]).id
 }
 function renderBook(a){
   const q=checkinById(selection),t=missionTarget(q,a),done=a.stamps.includes(q.id)
   const detail=q.id==='class'?'本次：'+t.name:q.id==='library'?'书目：'+t.name:
     q.id==='stadium'&&a.lap?'个人最快 '+clock(a.lap):q.id==='cat'&&done?'图鉴 01　橘猫 · 喜欢在湖岸草地晒太阳。':''
   const unlocked=pageDone(a.stamps,page)
   const tabs=captions.map((name,i)=>button('page','0'+(i+1)+' '+name,i,i===page?'active':'')).join('')
   const grid=CHECKINS.slice(page*4,page*4+4).map((v,i)=>{
     const checked=a.stamps.includes(v.id)
     const status=nextStop(a)===v.id?'今日下一站':checked?'已盖章':'待探索'
     return button('select','<i>'+v.glyph+'</i><span><small>'+pad(page*4+i+1)+'　'+status+'</small><b>'+v.name+'</b>'+v.reward+'</span>',v.id,
       'p40stamp'+(v.id===q.id?' chosen':'')+(checked?' filled':''))
   }).join('')
   const hint=done&&nextStop(a)!==q.id?'已收入护照。每日路线可以再次挑战。':q.hint
   const cmds=(done&&nextStop(a)!==q.id?
      (collection.has(q.id)?button('card','查看明信片',q.id,'main40'):'')+button('go','回访拍照',q.id):
      button('go','前往起点',q.id,'main40')+button('guide','只开指引',q.id))+
      (tracking?button('clear','关闭指引'):'')
   return '<div class="p40pages">'+tabs+'</div><div class="p40spread"><div class="p40grid">'+grid+
     '</div><div class="p40detail"><small>'+q.name+'　/　'+q.reward+'</small><h3>'+verbs[q.id]+'</h3><p>'+hint+'</p>'+
     (detail?'<p>'+detail+'</p>':'')+'<div class="p40buttons">'+cmds+'</div></div></div>'+
     '<div class="p40foot"><span>'+(unlocked?'已解锁':'本页集齐解锁')+' · '+pageColors[page]+'</span>'+button('fit','试衣间 ↗')+'</div>'
 }
 function renderDay(a){
   const today=a.today===a.day
   return '<h3>每日三站　<small id="routeTime40"></small></h3><p>25 分钟内依次完成三站。首枚章各得 10 分，当日首次跑完再奖 '+dailyBonus+' 分。已盖章的站点需重做任务。北京时间零点换线。</p>'+
     '<div class="p40route">'+a.route.map((id,i)=>button('route',((a.attempt?.index??0)>i?'✓':'0'+(i+1))+'　'+checkinById(id).name,id,nextStop(a)===id?'active':'')).join('')+'</div>'+
     '<div class="p40buttons">'+(a.attempt?button('go','前往下一站',nextStop(a),'main40')+button('abandon','退出路线'):button('daily',today?'再次计时':'开始路线','','main40'))+
     (today?'个人最快 '+clock(a.best):'')+'</div><h3>今日在线榜 '+button('board','刷新')+'</h3>'+
     (board?.length?'<ol>'+board.map(([name,ms])=>'<li>'+escape(name)+'<b>'+clock(ms)+'</b></li>').join('')+'</ol>':'<p>暂无在线同学完成路线。</p>')
 }
 function renderCards(){
   const c=collection.get(chosen)
   return '<div class="p40buttons">'+button('pixel',pixel?'✓ 俯视像素':'普通模式 · 切换俯视像素','','',false)+button('shot','当前位置拍照','','main40')+'</div>'+
     (c?'<img class="p40photo" alt="校园明信片" src="'+c.url+'"><div class="p40buttons">'+button('download','保存图片','','main40')+button('share','分享图片')+'</div>':
     '<p>每次打卡会自动生成一张明信片。拍照时可切换俯视像素风，常规游戏视角保持不变。</p>')+
     '<div class="p40buttons">'+[...collection.keys()].map(id=>button('card',collection.get(id).name,id,chosen===id?'active':'')).join('')+'</div>'+
     '<p>本次游玩的明信片保留在此窗口，离开游戏前请保存到设备。</p>'
 }
 function paint(){
   const a=current()
   if(!book.open||!a)return
   const compact=['history','snacks'].includes(tab)
   const head='<div class="p40head"><div><small>FZU ONLINE　 /　 QISHAN</small><h2>福大护照</h2></div><div class="p40score"><b>'+a.stamps.length+' / 12 章　'+a.points+' 分</b><small>'+a.title+'</small></div>'+button('close','关闭')+'</div>'
   const nav='<div class="p40nav">'+[['book','我的印章'],['day','每日路线'],['cards','明信片']].map(([key,title])=>button('tab',title,key,key===tab?'active':'')).join('')+'</div>'
   let body=''
   if(tab==='history')body='<h3>'+quiz.question+'</h3><div class="p40buttons">'+quiz.choices.map((name,i)=>button('answer',name,i)).join('')+'</div>'
   else if(tab==='snacks')body='<h3>福州三味 · 校园卡 ¥'+getState().life.coins+'</h3><p>集齐三种小吃即可盖章，再次前来仍保留已购记录。</p><div class="p40buttons">'+
      snacks.map((name,i)=>button('snack',name+(a.snacks.includes(i)?' ✓':'　¥2'),i,'',a.snacks.includes(i))).join('')+'</div>'
   else body=tab==='day'?renderDay(a):tab==='cards'?renderCards():renderBook(a)
   book.innerHTML=head+(compact?'':nav)+'<div class="p40body">'+body+'</div>'+
     (a.task?'<div class="p40buttons p40cancel">'+button('cancel','取消挑战')+'</div>':'')
   updateTimer(getState())
 }
 function updateTimer(state){
   const t=book.querySelector('#routeTime40'),r=state.passport.attempt
   if(t)t.textContent=r?'剩 '+clock(r.start+dailyLimit-state.now):''
 }
 function capture(id,manual=false){
   const q=checkinById(id)||{name:'旗山校园',glyph:'福',reward:'校园漫游'}
   const state=getState(),player=me()
   if(!state||!player)return
   const name=player.name,style=pixel
   const key=id||'campus'
   const {hour,now}=state
   photo({pixel:style,portrait:true,callback:source=>{
     if(!alive)return
     try{
       const card=postcard(source||canvas,q,name,now,hour,style)
       card.toBlob(blob=>{
         if(!alive||!blob)return
         const old=collection.get(key)
         if(old)URL.revokeObjectURL(old.url)
         collection.set(key,{name:q.name,blob,url:URL.createObjectURL(blob)})
         chosen=key
         if(manual)open('cards')
         else if(book.open&&(tab==='cards'||tab==='book'))paint()
       },'image/jpeg',.94)
     }catch{toast('本次拍摄失败，请在护照里重拍')}
   }})
 }
 function download(){
   const item=collection.get(chosen)
   if(!item)return
   const a=document.createElement('a')
   a.download='福大护照-'+item.name+'.jpg';a.href=item.url;a.click()
 }
 async function share(){
   const item=collection.get(chosen)
   if(!item)return
   try{
     const files=[new File([item.blob],item.name+'.jpg',{type:item.blob.type})]
     if(navigator.canShare?.({files}))return await navigator.share({files,title:'福大护照 · '+item.name})
   }catch(e){if(e.name==='AbortError')return}
   download()
 }
 function guide(id,go){
   tracking=id
   const q=checkinById(id),p=me(),a=current()
   close()
   if(go){
     if(a.task)return toast('请先在护照里取消当前挑战，或继续走向路标')
     if(p.bike)return toast('请先还车，再前往其他起点')
     warp(q.warp)
   }
   if(a.stamps.includes(id)&&nextStop(a)!==id)toast('到达后点「重拍明信片」')
   else toast(q.hint)
 }
 book.onclick=e=>{
   const b=e.target.closest('[data-p40]');if(!b||b.disabled)return
   const {p40:key,id}=b.dataset
   if(key==='close')return close()
   if(key==='page')choosePage(+id)
   if(key==='select')selection=id
   if(key==='tab'){tab=id;if(tab==='day')act('board')}
   if(key==='route')return open('book',id)
   if(key==='board'){act('board');return}
   if(key==='daily'||key==='abandon'||key==='cancel'){tracking='';close();act(key);return}
   if(key==='fit'){close();return openFitting()}
   if(key==='clear'){tracking='';close();return}
   if(key==='guide'||key==='go')return guide(id,key==='go')
   if(key==='card'){chosen=id;tab='cards'}
   if(key==='download')return download()
   if(key==='share')return share()
   if(key==='pixel')pixel=!pixel
   if(key==='shot'){close();capture('',true);return}
   if(key==='answer'||key==='snack'){
     close();act('check',key==='answer'?{id:'history',answer:+id}:{id:'snacks',item:+id});return
   }
   paint()
 }
 launch.onclick=()=>open()
 seal.onclick=()=>open('cards')
 quick.onclick=()=>{
   const q=stampTarget,a=current(),p=me()
   if(!q||!a||!p)return
   if(a.task){
     if(a.task.id==='dorm'&&getState().now>=a.task.alarm&&p.inside==='dorm')return send({type:'exit'})
     return open('book',q.id)
   }
   if(p.bike&&q.id!=='avenue'&&atTarget(p,missionTarget(q,a)))return send({type:'bike',action:'return'})
   if(q.id==='avenue'&&!p.bike&&atTarget(p,q.at)&&(!a.stamps.includes('avenue')||nextStop(a)==='avenue'))return send({type:'bike',action:'rent'})
   const t=missionTarget(q,a)
   if(t.inside&&!p.inside&&distance(p,q)<=6)return send({type:'enter',place:q.warp,returnBike:!!p.bike})
   if(q.id==='snacks'&&p.inside==='rose')return send({type:'floor'})
   if(!atTarget(p,t))return open('book',q.id)
   if(a.stamps.includes(q.id)&&nextStop(a)!==q.id)return capture(q.id,true)
   if(['history','snacks'].includes(q.id))return open(q.id)
   act(['gate','night'].includes(q.id)?'photo':'check',{id:q.id})
 }
 function announce(card){
   const q=checkinById(card.id)
   tracking=''
   clearTimeout(sealTimer)
   seal.innerHTML='<i>'+q.glyph+'</i><span><b>'+q.reward+'</b><small>'+(card.bonus?'每日路线完成 · +'+card.bonus+' 分':card.first?'已盖章 · +10 分':'再次到访')+'　查看明信片 ↗</small></span>'
   seal.hidden=false
   seal.getAnimations().forEach(a=>{a.cancel();a.play()})
   sealTimer=setTimeout(()=>seal.hidden=true,3900)
   capture(q.id)
 }
 function update(state){
   const a=state?.passport,p=me()
   if(!a||!p)return
   if(seen){
     if(a.card&&a.card.at!==lastCard)announce(a.card)
     if(a.warning&&a.warning.n!==warning){toast(a.warning.text);tracking=''}
   }
   lastCard=a.card?.at||0;warning=a.warning?.n||0;seen=true
   if(lastDay!==a.day){board=null;lastDay=a.day;if(tab==='day')paint()}
   if(lastRoute!==a.attempt?.index){lastRoute=a.attempt?.index;if(tab==='day')paint()}
   if(a.board&&JSON.stringify(board)!==JSON.stringify(a.board)){board=a.board;if(tab==='day')paint()}
   if(book.open){
     updateTimer(state)
     if(previousTask!==a.task?.id)paint()
   }
   previousTask=a.task?.id
   const n='福大护照　'+a.stamps.length+'/12'
   if(launch.textContent!==n)launch.textContent=n
   const selected=a.task?.id||tracking||nextStop(a)
   const q=checkinById(selected)??CHECKINS.find(v=>!a.stamps.includes(v.id)&&atTarget(p,missionTarget(v,a)))??
     (!p.inside&&CHECKINS.find(v=>['library','cat'].includes(v.id)&&!a.stamps.includes(v.id)&&distance(p,v)<18))
   guided=null;stampTarget=q
   if(!q||p.shuttle||p.fishing||p.partner||state.lesson?.kind||state.sports?.aim||state.errand?.job){
     quick.hidden=true;return
   }
   const t=missionTarget(q,a),task=a.task,now=state.now
   const near=atTarget(p,t),done=a.stamps.includes(q.id)&&nextStop(a)!==q.id
   let label=verbs[q.id]
   const same=(p.inside??null)===(t.inside??null)
   if(same)guided=t
   else if(!p.inside)guided={x:q.x,y:q.y,name:q.name,inside:null}
   if(task){
     if(task.id==='class')label='专注中　'+clock(task.end-now)+'　移动离座'
     else if(task.id==='dorm'){
       label=now<task.alarm?'等待闹钟 '+clock(task.alarm-now):'铃响了！点此出门 '+clock(task.end-now)
       if(!alarm&&now>=task.alarm){alarm=true;toast('早八闹钟响了，快出门！')}
     }else label=heading(p,t)+' '+t.name+' · '+Math.ceil(distance(p,t))+' m　'+clock(task.end-now)
   }else{
     alarm=false
     if(!same)label=!p.inside&&distance(p,q)<=6?(q.id==='snacks'?'进入玫瑰园':'进入'+q.name):
       q.id==='snacks'&&p.inside==='rose'?'上二楼 · 前往小吃铺':'前往'+q.name+' ↗'
     else if(!near)label=heading(p,t)+' '+t.name+' · '+Math.ceil(distance(p,t))+' m'
     else if(done)label='重拍明信片'
     else if(q.id==='avenue')label=p.bike?'开始骑行 · 90 秒':'借车 · 嘉锡大道'
     else if(p.bike)label='先还车 · '+label
     else if(q.id==='library')label='拾取《'+books[a.book]+'》'
     else if(q.id==='canteen')label=now%30000<20000&&a.left?'抢限量菜 · 剩 '+a.left+' 份':'下轮限量菜 '+clock(30000-now%30000)
     else if(q.id==='night'&&state.hour<22)label='等校园时钟 22:00 · 夜景合影'
   }
   quick.hidden=false
   quick.classList.toggle('guide40',!near||!!task)
   if(quick.textContent!==label)quick.textContent=label
 }
 function stop(){
   alive=false;clearTimeout(sealTimer);launch.onclick=quick.onclick=null;quick.hidden=true
   book.remove();seal.remove()
   for(const item of collection.values())URL.revokeObjectURL(item.url)
   collection.clear()
 }
 return {update,open,stop,blocked:()=>book.open,target:()=>guided}
}
