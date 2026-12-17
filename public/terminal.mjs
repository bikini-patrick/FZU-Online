import {interiors} from './places22.mjs'
import {goods,owns,gestures} from './campus.mjs'
import {cards,errandPanel,lapTime} from './errands.mjs'
const pages=[['orders','接单与校园跑'],['store','小卖部'],['report','成绩单'],['album','明信片']]
export function terminal(key,state,p,btn){
 const a=state.life
 let html='<nav class="deskTabs22">'+pages.map(([id,label])=>btn('terminal',label,key===id?'chosen':'',id)).join('')+'</nav>'
 if(key==='store'){
   html+='<div class="card22"><b>校园卡　¥'+a.coins+'</b><small>消费使用游戏余额</small></div>'
   for(const item of goods){
     const short=item.id==='short',price=short&&owns(a,'day',state.now)?0:item.price
     const action=owns(a,item.id,state.now)?'<b>已拥有</b>':short&&(p.inside||p.bike||p.shuttle)?'<small>室外步行时可租</small>':price>a.coins?'<small>余额不足</small>':btn('buy',price?'¥'+price+' 购买':'免费借车','visit22',item.id)
     html+='<div class="line"><div><b>'+item.name+'</b><small>'+item.desc+'</small></div>'+action+'</div>'
   }
   html+='<p>单车短租的最高速度为 9.5 米/秒。室外按 B 可租不限时单车，每次 ¥3，持日卡免费。</p>'
 }else if(key==='album'){
   html+='<div class="card22"><b>旗山六景　'+a.postcards.length+' / 6</b><small>按 P 或点相机记录当前视角，自由摄影不计入</small></div><div class="stamps22">'
   html+=cards.map((c,i)=>'<article class="'+(a.postcards.includes(c.id)?'printed':'')+'"><i>FZU　0'+(i+1)+'</i><strong>'+c.name+'</strong><small>'+c.hint+'</small></article>').join('')+'</div>'
 }else if(key==='report'){
   html+='<div class="card22"><b>学分 '+a.credits+'　体育学分 '+a.peCredits+'</b><small>校园足迹 '+(a.stamps.length+a.done.length)+' / 8</small></div>'
   const j=a.journal
   for(const [label,value] of [['校园跑最佳',a.lapBest?lapTime(a.lapBest):'未参跑'],['跑腿送达',a.deliveries+' 单'],['室内探访',j.tours.length+' / '+interiors.length],['阅读短篇',j.books.length+' / 3'],['明信片',a.postcards.length+' / 6'],['鱼册',Object.values(j.fish).filter(x=>x.count>0).length+' / 4'],['认识的猫咪',Object.values(j.cats).filter(x=>x.bond>0).length+' / 3']])html+='<div class="line"><span>'+label+'</span><b>'+value+'</b></div>'
   html+='<p>07:30–08:00 进入公共教学楼听课可获早八全勤奖，20:30 起食堂夜宵半价。雨天与持伞同学结伴可以避雨。</p>'
   if(a.textbook)html+='<p>寻书委托已完成。到宿舍电脑桌旁可复习教材。</p>'
   for(const [key,label] of [['warmUntil','热汤 · 跑步体力消耗减半'],['focusUntil','专注 · 下次学习多得一学分']])if(state.buff[key]>state.now)html+='<p>'+label+' · 剩 '+Math.ceil((state.buff[key]-state.now)/1000)+' 秒</p>'
 }else html+=errandPanel(state,p,btn)
 return '<div class="terminal22">'+html+'</div>'
}
export function emoteWheel(btn,front=false){
 const tiles=gestures.map(([id,emoji,word],i)=>
   btn('emote','<b>'+emoji+'</b><small>'+word+'</small>'+(i<8?'<kbd>'+(i+1)+'</kbd>':''),'',emoji)).join('')
 return '<div class="motion24">'+tiles+btn('face24','<b>📸</b><small>'+(front?'恢复视角':'正面看')+'</small><kbd>K</kbd>','mirror24')+'</div>'
}
