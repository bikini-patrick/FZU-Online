import {isDining} from './entrances.mjs'
const diningName=id=>id==='rose'?'玫瑰园':'紫荆园'
// Interaction reach is shared between the HUD and the authoritative room.
export const dishes = [
  { id:'lychee', window:'闽味小炒', name:'荔枝肉', price:9, hunger:55, mood:12, energy:10, note:'招牌闽味 · 大份' },
  { id:'fishball', window:'鲜汤面馆', name:'鱼丸面', price:8, hunger:45, mood:8, energy:15, note:'暖胃 120 秒 · 奔跑省一半体力，雨天心情再 +8' },
  { id:'shaomai', window:'现蒸点心', name:'烧卖', price:5, hunger:30, mood:3, energy:8, note:'赶早八的热腾腾小点' },
  { id:'salad', window:'轻食沙拉', name:'果蔬碗', price:7, hunger:35, mood:6, energy:10, note:'专注 120 秒 · 下次上课或自习多 1 学分' },
]
export const supper = hour => hour>=20.5 && hour<24
export const priceOf = (d,hour) => supper(hour)?Math.floor(d.price/2):d.price
export function reach(p,shelf=0){
  const x=Math.abs(p.x),y=p.y,aisle=x<=2.35&&y>=-3&&y<=5.8
  return {
    counter:aisle&&y>=2.5, table:aisle&&y<=5.15,
    row:!aisle||y< -2.5?'':y>=1.5?'front':'back',
    desk:aisle&&y<=4.95, service:aisle&&y>=3,
    shelf:aisle&&y>=4.4&&p.x*shelf>=1.15,
    bed:aisle&&y<=4.7, sofa:aisle&&y>=3,
    simple:Math.hypot(p.x,y-3)<=3
  }
}
const escape = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const payload = (action,fields)=>JSON.stringify({action,...fields})
const remaining=(state,l)=>Math.max(0,Math.ceil((l.until-state.now)/1000))
const side=l=>l.shelf<0?'左':'右'
const basic={rose:'简餐 ¥6',food:'简餐 ¥6',class:'快速听课',study:'快速自习',dorm:'快速休息'}

export function lessonHud(state,p,quick){
  if(!Object.hasOwn(basic,p.inside))return null
  const l=state.lesson||{},a=reach(p,l.shelf)
  const press=(action,label,key='E',fields)=>quick('lesson',label,key,key==='E',payload(action,fields))
  const popup=(key,label,hotkey='E')=>quick('lessonPanel',label,hotkey,hotkey==='E',key)
  let hint='',bar=''
  const peers=state.players.filter(q=>q.inside===p.inside&&q.id!==p.id)
  const react=()=>press('cheer','👏 鼓掌','C',{emoji:'👏'})+press('cheer','😂 吃瓜','X',{emoji:'😂'})
  const watch=peers.some(q=>q.pose==='sit')
  if(l.kind){
    const names={eat:'坐下享用',quiz:l.roll?'陈老师点名':'随堂小测',study:'开灯自习',sleep:'上床休息',sofa:'沙发小憩',review:'复习课本'}
    hint=names[l.kind]+' · '+remaining(state,l)+' 秒'
    if(l.kind==='eat'){
      hint+=' · '+(l.shared?'拼桌干饭，心情 +6':'欢迎拼桌')
      const friend=peers.find(q=>q.table===p.table&&q.pose==='eat'&&!q.treated)
      if(friend)bar=press('treat','请 '+escape(friend.name)+' 吃饭 ¥'+friend.bill,'F',{id:friend.id})
    }else if(l.kind==='quiz'){
      bar=popup('quiz','答题')+(watch?react():'')
      return {hint,bar,auto:'quiz'}
    }else if(l.kind==='study'&&peers.length)hint+=' · 卷王光环 × '+peers.length
    return {hint,bar}
  }
  if(isDining(p.inside)){
    if(l.tray){
      hint=l.tray.name+' · '+(a.table?'靠近同一排餐桌可以拼桌':'端盘返回餐桌旁')
      bar=(a.table?press('eat','落座用餐'):'')+press('cancelTray','退餐','F')
      return {hint,bar}
    }
    hint=diningName(p.inside)+' · '+(a.counter?'任选窗口':'走到前方窗口点餐')+(supper(state.hour)?' · 夜宵半价':'')
    if(a.counter)bar=popup('menu','点餐')
  }else if(p.inside==='class'){
    const front=a.row==='front'
    hint=!a.row?'走到课桌旁选座 · 前排加分，后排省体力':front?'前排 · 2 学分 / ¥8 · 体力 −16，饱腹 −8':'后排 · 1 学分 / ¥5 · 体力 −8，饱腹 −5 · 可能点名'
    if(a.row)bar=press('class',front?'前排听课':'后排听课')
    if(watch)bar+=react()
  }else if(p.inside==='study'){
    hint=l.shelf?'找《'+l.book+'》 · 面朝服务台，靠近'+side(l)+'侧发光书架':state.life.textbook?'已借《'+state.life.textbook+'》，可回宿舍复习':'自习 4 秒 · 前方服务台可接寻书委托'
    if(l.shelf&&a.shelf)bar=press('borrow','取书')
    else{
      if(a.desk)bar=press('study','开灯自习')
      if(!l.shelf&&!state.life.textbook&&a.service)bar+=press('find','寻书委托',a.desk?'F':'E')
    }
  }else{
    hint=(state.hour>=23||state.hour<6?'熄灯了 · ':'')+'两侧是床铺和电脑，前方是沙发'
    if(a.sofa)bar=press('sofa','沙发小憩')
    else if(a.bed)bar=press('sleep','上床休息')
    if(a.bed)bar+=quick('terminal','电脑','F')
    if(state.life.textbook&&a.bed)bar+=press('review','复习','R')
  }
  if(p.y < -3)hint='前方互动点 · '+hint
  if(a.simple)bar+=quick('use',basic[p.inside],'G',false,p.inside)
  return {hint,bar}
}

export function lessonPanel(key,state,p,btn){
  const l=state.lesson||{}
  if(key==='menu'&&isDining(p.inside)){
    const half=supper(state.hour)
    const cards=dishes.map((d,i)=>{
      const price=priceOf(d,state.hour)
      const order=state.life.coins>=price?btn('lesson','点餐 ¥'+price,'choice',payload('order',{dish:d.id,price})):'<small>余额不足</small>'
      return '<div class="dish22"><small>0'+(i+1)+'　'+d.window+'</small><b>'+d.name+'</b><span>饱腹 +'+d.hunger+'　心情 +'+d.mood+'　体力 +'+d.energy+'</span><span>'+d.note+'</span>'+order+'</div>'
    })
    return {title:diningName(p.inside)+' · 四味窗口',body:'<div class="lesson22"><header><b>'+(half?'夜宵半价 · 至午夜':'20:30 起夜宵半价')+'</b><span>校园卡 ¥'+state.life.coins+'</span></header><div class="dishes22">'+cards.join('')+'</div><p>点好餐后，端盘走到餐桌旁坐下。和同学拼桌能增加心情。</p></div>'}
  }
  if(key==='quiz'&&l.kind==='quiz'){
    const answers=l.choices.map((v,i)=>btn('lesson','<i>'+String.fromCharCode(65+i)+'</i>'+escape(v),'choice',payload('answer',{index:i,quiz:l.quiz}))).join('')
    return {title:l.roll?'陈老师点名！':'随堂小测',body:'<div class="lesson22"><header><b>'+(l.row==='front'?'前排学霸座':'后排轻松座')+'</b><strong id="quizSeconds22">'+remaining(state,l)+' 秒</strong></header><progress id="quizTime22" max="10000" value="'+Math.max(0,l.until-state.now)+'"></progress><h3>'+escape(l.question)+'</h3><div class="answers22">'+answers+'</div><p>答对另得 ¥2 奖学金'+(l.roll?'，化解点名再加 8 点心情':'')+'。答错或超时也有保底奖励。</p></div>'}
  }
  return {title:'室内互动',body:'<p>本次互动已结束。</p>'}
}
export function lessonUpdate(state,p){
  const time=document.getElementById('quizTime22'),l=state.lesson
  if(!time)return
  if(p.inside!=='class'||l?.kind!=='quiz'){
    time.closest('dialog')?.close()
    return
  }
  time.value=Math.max(0,l.until-state.now)
  document.getElementById('quizSeconds22').textContent=remaining(state,l)+' 秒'
}
