// 这里只负责展示与选人。通行、距离、是否空手等条件最终由服务端判定。
export const duoLabels=Object.freeze({
 hand:'牵手',highfive:'击掌',shake:'握手',hug:'拥抱',picture:'合照',bench:'同坐',follow:'跟随',ride:'双人骑行'
})
export function nearby(state,p) {
 if(state.mode!=='passport'||!p.canHold||state.hand)return []
 return state.players.filter(q=>q.id!==p.id&&q.canHold&&q.inside===p.inside&&
   Math.abs(p.z-q.z)<=.65&&Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)<=3)
}

export function handPanel(state,p,{btn,esc,icon},expanded=false) {
 const hand=state.hand
 const button=(key,who,label,style='',kind=undefined)=>btn('hand-'+key,label,style,JSON.stringify({to:who.id,until:hand?.until,kind}))
 const name=q=>{
   const label=esc(q.name)
   return '<strong title="'+label+'">'+(q.name.match(/·\d{1,2}$/)&&[...q.name].length>6?esc([...q.name].slice(0,3).join('')+'…'+q.name.slice(q.name.lastIndexOf('·'))):label)+'</strong>'
 }
 if(hand){
   const q=state.players.find(q=>q.id===hand.peer)
   if(!q)return ''
   const duo=hand.duo||'hand',label=duoLabels[duo]
   const cancel=button('decline',q,hand.kind==='incoming'?'婉拒':'取消')
   const timer='<small class="timer24"></small>'
   const task=duo==='hand'?'牵手同行':duo==='follow'?'跟随对方':duo==='ride'?'搭乘后座':duo==='bench'?'坐长椅':label
   const linked=duo==='hand'?(hand.leading?'你带路 · 与'+name(q)+'同行':'跟随'+name(q)+' · 可转动视角'):
     duo==='follow'?(hand.leading?name(q)+'正跟随你':'跟随'+name(q)):
     duo==='ride'?(hand.leading?'搭载'+name(q):'乘坐'+name(q)+'的后座'):
     '与'+name(q)+label
   const invite=hand.kind==='incoming'?name(q)+'邀你'+task:label+' · 等待'+name(q)+'回应'
   const text=hand.kind==='linked'?linked:invite+timer
   const controls=hand.kind==='linked'?button('leave',q,duo==='hand'?'松手':duo==='ride'?'下车':'结束','release24'):
      hand.kind==='incoming'?cancel+button('accept',q,'同意','accept24'):cancel
   return '<div class="pair24"><span>'+icon('users')+text+'</span>'+controls+'</div>'
 }
 const people=nearby(state,p)
 if(!expanded){
   if(!people.length)return ''
   return people.length===1?'<div class="near25">'+button('invite',people[0],icon('users')+'牵手 · '+name(people[0]),'offer24','hand')+
     btn('emotes','更多互动','offer24 extra25')+'</div>':btn('emotes',icon('users')+'同学互动 · '+people.length+' 人','offer24')
 }
 if(!p.canHold)return '<p>双方空手步行时可以互动。先结束手上的活动吧。</p>'
 if(!people.length)return '<p>和校园里的同学走到 3 米内，即可邀请牵手、拥抱或合照。</p>'
 const actions=Object.entries(duoLabels).filter(([kind])=>kind!=='ride'||!p.inside)
 return '<div class="duos25">'+people.map(q=>'<section><div class="peer25">'+name(q)+'</div><div class="choices25">'+
   actions.map(([kind,label])=>button('invite',q,label,'duo25-'+kind,kind)).join('')+'</div></section>').join('')+'</div>'+
   '<p>同意后由你带路，双方可随时结束。'+(p.inside?'':'双人骑行由你租车 ¥3，日卡免费，下车自动归还。')+'</p>'
}
