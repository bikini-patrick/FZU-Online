import {spots} from './spots.mjs'
import {catById,cats,fishes,books,interiors,FEED_MS,BOOK_MS} from './places22.mjs'
const pic=(id,c='#ed9d42')=>{
 const fish='<path d="M19 18 Q9 10 6 13 Q5 20 10 24 Q5 28 6 35 Q11 36 19 30" fill="'+c+'"/><path d="M15 24Q25 6 39 19Q46 25 36 31Q23 39 15 24" fill="'+c+'"/><path d="M30 16 Q24 12 20 15L22 19M26 32l-5 4 1-6" fill="#274252"/><circle cx="35" cy="22" r="2.3" fill="#183449"/>'
 const face='<path fill="'+c+'" stroke="#415264" stroke-width="1.9" d="M7 22L9 7l10 7q5-2 10 0L39 7l2 16c4 24-38 24-34-1Z"/><path fill="#fff3db" d="M14 32q0-7 10-7t10 7q-10 11-20 0"/><path d="M14 24q2-4 5 0m10 0q3-4 5 0m-13 7 3 1 3-1" stroke="#182e3b" fill="none" stroke-width="2.2" stroke-linecap="round"/><circle cx="24" cy="28" r="2" fill="#d67c7c"/>'
 const point='<path fill="#f9ab4f" d="M6 21h36v18H6z"/><path d="M4 19L24 8l20 11Z" fill="#206365"/><path d="M12 22v14m8-14v14m8-14v14m8-14v14" stroke="#fff2ce" stroke-width="4"/><path d="M5 38h38" stroke="#285459" stroke-width="4"/>'
 return '<svg viewBox="0 0 48 48" aria-hidden="true">'+(id==='cat'?face:id==='fish'?fish:point)+'</svg>'
}
export function journalTab(section,state,player,btn){
 const j=state.life.journal
 const fishCount=fishes.filter(f=>j.fish[f.id].count).length
 const friendCount=cats.filter(c=>j.cats[c.id].bond).length
 const where=(id,label)=>player.shuttle?'<small>请先下车</small>':state.errand?.job?'<small>任务期间不可传送</small>':player.bike?'<small>还车后出发</small>':player.fishing?'<small>请先收竿</small>':btn('travel',label,'visit22',id)
 const menu=[['angler','湖边钓鱼'],['pets','校园猫咪'],['visit','进楼探索']]
 let s='<nav class="tabs22">'+menu.map(([k,name])=>btn('bookTab',name,section===k?'chosen':'',k)).join('')+'</nav>'
 const item=(symbol,title,desc,extra)=>'<div class="entry22">'+symbol+'<div><strong>'+title+'</strong><small>'+desc+'</small></div>'+extra+'</div>'
 const heading=(name,progress,extra)=>'<header class="cover22"><div><b>'+name+'</b><small>'+progress+'</small></div>'+extra+'</header>'
 if(section==='angler'){
   s+=heading('湖畔鱼册','收集 '+fishCount+' / 4 种 · 钓起后自动放流',pic('fish','#ffc45f'))
   for(const spot of spots.filter(q=>q.kind==='fish'))s+=item(pic('fish',spot.id==='lake'?'#e59435':'#49a69a'),spot.name,spot.id==='lake'?'金鲫较多，偶遇锦鲤':'草鱼较多，也有银鲫',where(spot.id,'去钓鱼'))
   s+='<p>站在岸边抛竿。等浮漂下沉、按钮亮起后，3.2 秒内按 E 或点收竿。首次钓到每种鱼奖励 ¥3。</p><div class="species22">'
   for(const f of fishes){
     const data=j.fish[f.id]
     s+='<div class="'+(data.count?'':'muted22')+'">'+pic('fish',f.color)+'<b>'+f.name+'</b><small>'+(data.count?data.count+' 尾 · 最长 '+data.max+' cm':'等你发现')+'</small></div>'
   }
   s+='</div>'
 }else if(section==='pets'){
   s+=heading('校园猫友会','已结识 '+friendCount+' / 3 只 · 背包猫粮 '+j.food+' 份',pic('cat','#fdc374'))
   for(const spot of spots.filter(q=>q.kind==='cat')){
     const cat=catById(spot.id),a=j.cats[cat.id]
     s+=item(pic('cat',cat.id==='snow'?'#fff8ed':cat.color),cat.name+' · '+spot.name,'<span class="hearts22">'+'♥'.repeat(a.bond)+'♡'.repeat(5-a.bond)+'</span>　投喂 '+a.feeds+' 次',where(spot.id,'去找它'))
   }
   s+='<p>靠近后可以摸摸小猫，或喂一份猫粮。每只猫吃完后等 '+FEED_MS/1000+' 秒再喂，亲密度最多五颗心。</p>'
   s+='<div class="pocket22"><strong>余额 ¥'+state.life.coins+'</strong>'+(player.bike||player.fishing?'步行时可补给':btn('refill','¥3 补充 3 份猫粮','visit22'))+'</div>'
 }else{
   s+=heading('校园探访','探索 '+j.tours.length+' / '+interiors.length+' 个新空间 · 已读 '+j.books.length+' / 3 本',pic('room'))
   s+=item(pic('room'),'晋江楼','1F 门厅签到 · 2F 参观沙盘',where('jinjiang','去入口'))
   s+=item(pic('room'),'图书馆','1F 自习 · 2F 借阅短篇',where('study','去入口'))
   s+=item(pic('room'),'紫荆园食堂','2F 旗山茶铺 · 在柜台点单',where('food','去入口'))
   s+=item(pic('room'),'玫瑰园食堂','2F 便利店 · 在柜台结账',where('rose','去入口'))
   s+='<p>在楼前点进入，沿通道走到互动点。按 T 或点楼层按钮切换，按 Q 出楼。室内为游戏创作。</p>'
   s+='<div class="badges22">'+interiors.map(r=>'<span class="'+(j.tours.includes(r.id)?'done22':'')+'">'+(j.tours.includes(r.id)?'✓ ':'○ ')+r.action+'</span>').join('')+'</div>'
   if(j.loan){
     const book=books[j.loan.id]
     s+='<article class="story22"><b>《'+book.title+'》</b><p>'+book.line+'</p>'+btn('read','阅读中','visit22')+'</article>'
   }else if(!j.books.length)s+='<p>在图书馆二层借书后，可在这里阅读。每读完一本可获 1 学分。</p>'
   for(const id of j.books)s+='<details><summary>已读 · 《'+books[id].title+'》</summary><p>'+books[id].line+'</p></details>'
 }
 return '<div class="pages22">'+s+'</div>'
}
export function updateBook(state){
 const b=document.querySelector('.story22 button'),j=state.life.journal
 if(!b||!j.loan)return
 const left=Math.ceil((j.loan.at+BOOK_MS-state.now)/1000)
 const txt=left>0?'阅读中 · '+left+' 秒后可归还':'读完归还 · 学分 +1'
 if(b.textContent!==txt)b.textContent=txt
 b.disabled=left>0
}
