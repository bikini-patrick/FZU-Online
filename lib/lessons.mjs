import {activityId,isDining} from '../public/entrances.mjs'
import {dishes,priceOf,reach} from '../public/lessons.mjs'
import {npcs} from '../public/life.mjs'

// The answer key stays server-side. Options are shuffled for each attempt.
const questions=[
  ['福州大学校训的后半句是？明德至诚，____。','博学远志','自强不息','格物致知'],
  ['旗山校区所在的城市是？','福州','厦门','泉州'],
  ['游戏里的紫荆园，哪扇窗口卖鱼丸面？','02 鲜汤面馆','03 现蒸点心','04 轻食沙拉'],
  ['在游戏中，谁会在图书馆门口给你寻书委托？','小林','小许','林师傅'],
  ['在游戏中，夜宵从什么时候开始半价？','20:30','19:00','22:00'],
  ['游戏中 64 号楼宿舍几点熄灯？','23:00','21:30','00:00'],
  ['游戏中，晋江楼的校园沙盘在哪一层？','二层','一层','五层'],
  ['定积分 ∫₀¹ x² dx 等于多少？','1/3','1/2','2/3'],
  ['函数 x³ 的导数是？','3x²','x²','3x'],
  ['圆的半径扩大到两倍，面积变为原来的几倍？','4 倍','2 倍','8 倍'],
  ['sin(π/2) 等于多少？','1','0','−1'],
  ['若 2x + 3 = 11，那么 x = ?','4','7','5'],
  ['二进制的 101 对应十进制的几？','5','3','6'],
  ['在平面上，直角三角形的两个锐角之和是？','90°','60°','180°'],
  ['抛一次均匀的六面骰子，得到偶数的概率是？','1/2','1/3','2/3'],
  ['直线 y = 2x − 1 的斜率是多少？','2','−1','1'],
  ['一本书有 180 页，每天读 15 页，需要几天读完？','12 天','10 天','15 天'],
  ['从 7:30 出发，路上走了 18 分钟，几点到达？','7:48','7:58','8:08']
]
const books=['高等数学','大学物理','线性代数','数据结构']
const topics=['明天早八谁叫我起床？','今天紫荆园的鱼丸面绝了！','周末去图书馆占座吗？','明天一起去日晷拍照吧！']
const choose=(list,rng)=>list[Math.floor(rng()*list.length)]
const clamp=n=>Math.max(0,Math.min(100,n))
const requireThat=(ok,text)=>{if(!ok)throw Error(text)}
const chair=(x,y,az=Math.PI/2,z=0)=>({x,y,z,az})
const bubble=(p,text,now)=>{p.lessonBubble={text,until:now+2900}}
const active=(p,now,kind)=>p.sessionLesson?.kind===kind&&p.sessionLesson.until>now
function award(p,changes){
  for(const [key,v] of Object.entries(changes)){
    const n=p.life[key]+v
    p.life[key]=key==='coins'||key==='credits'?n:clamp(n)
  }
}
function stamp(p,now){
  const {life,lifeClock}=p,inside=activityId(p.inside)
  lifeClock.last=inside
  lifeClock.readyAt=now+3000
  if(!life.done.includes(inside)){
    life.done.push(inside)
    if(life.done.length+life.stamps.length===8){
      life.coins+=20
      return ' · 集齐八处校园足迹，奖励 ¥20'
    }
  }
  return ''
}

// Furniture coordinates correspond to indoors.mjs, not navigation coordinates.
// Only the avatar moves to its chair, so a player is never trapped in a desk.
function nearest(p,seats,players){
  const used=players.filter(q=>q.inside===p.inside&&q.sessionLesson).map(q=>q.sessionLesson.seat)
  const d=s=>Math.hypot(s.x-p.x,s.y-p.y)
  const free=seats.filter(s=>!used.some(t=>t.x===s.x&&t.y===s.y&&t.z===s.z))
  requireThat(free.length,'座位已满，稍后再来吧')
  return free.sort((a,b)=>d(a)-d(b))[0]
}
function sit(p,ctx,kind,ms,seats,extra={}){
  const seat=nearest(p,seats,ctx.players)
  p.sessionLesson={kind,seat,until:ctx.now+ms,...extra}
  p.input=null;p.moving=false;p.run=false;p.jumpedAt=-Infinity
  p.lessonBubble=null
  return p.sessionLesson
}
function studyChairs(){
  const chairs=[]
  for(const s of [-1,1])for(const y of [-.76,3.42])for(const i of [-1,0,1])
    chairs.push(chair(s*3.197,y+i*1.137,s===1?0:Math.PI))
  return chairs
}
function classChairs(row){
  const chairs=[]
  for(const s of [-1,1])for(const i of [-1,0,1])for(const j of row==='front'?[2,3,4]:[0,1])
    chairs.push(chair(4.46*s+i*1.25,j*1.72-2.518))
  return chairs
}
function dormChairs(kind){
  if(kind==='sofa')return [-1,0,1].map(i=>chair(i*1.227,6.31,-Math.PI/2))
  const seats=[]
  for(const s of [-1,1])for(const y of [-.923,3.366])
    seats.push(kind==='sleep'?chair(s*4.49,y,-s*Math.PI/2,2.34):chair(s*3.413,y+.332*s,s===1?0:Math.PI))
  return seats
}
function order(p,msg,ctx,rng){
  const dish=dishes.find(d=>d.id===msg.dish)
  requireThat(dish,'没有这道菜')
  const price=priceOf(dish,ctx.hour)
  requireThat(msg.price==null||msg.price===price,'价格已更新，请重新打开菜单')
  requireThat(p.life.coins>=price,'校园卡余额不足')
  requireThat(ctx.now>=(p.nextOrder??0),'请稍等再点餐')
  const roll=rng()
  const event=roll<.12?'less':roll<.24?'extra':''
  p.tray={dish:dish.id,price,event}
  p.nextOrder=ctx.now+3000
  const text=event==='less'?'阿姨手别抖啊！':event==='extra'?'今天运气爆棚！':''
  if(text)bubble(p,text,ctx.now)
  return dish.name+' ¥'+price+' · 端盘到餐桌旁，餐后结账'+(event==='less'?' · 阿姨手抖，饱腹少 5':event?' · 多舀一块肉，心情额外 +10':'')
}
function eat(p,ctx){
  requireThat(p.life.coins>=p.tray.price,'余额不足，请先退餐')
  const row=Math.max(0,Math.min(2,Math.round((p.y+1.73)/2.86)))
  const side=p.x<0?-1:1,table=side*(row+1),seats=[]
  for(const j of [-1,1])for(const i of [-1,0,1])
    seats.push(chair(side*4.46+i*.93,row*2.86-1.73+j*.896,-j*Math.PI/2))
  const meal=sit(p,ctx,'eat',3000,seats,{table,...p.tray})
  p.tray=null
  const peers=ctx.players.filter(q=>q!==p&&q.inside===p.inside&&active(q,ctx.now,'eat')&&q.sessionLesson.table===table)
  if(peers.length){
    for(const q of [...peers,p])if(!q.sessionLesson.shared){
      q.sessionLesson.shared=true
      award(q,{mood:6})
      bubble(q,'拼桌干饭！心情 +6',ctx.now)
    }
  }
  return meal.shared?'拼桌干饭 · 双方心情 +6':'已落座，开饭啦'
}
function treat(p,msg,ctx){
  const q=ctx.players.find(a=>a.id===msg.id)
  requireThat(q&&q!==p&&isDining(p.inside)&&q.inside===p.inside&&active(p,ctx.now,'eat')&&active(q,ctx.now,'eat')&&
    p.sessionLesson.table===q.sessionLesson.table,'只可请同桌正在吃饭的同学')
  const mine=p.sessionLesson,other=q.sessionLesson
  requireThat(!other.treated,'这顿已经有人请了')
  requireThat(p.life.coins>=(mine.treated?0:mine.price)+other.price,'扣除自己的餐费后余额不足')
  other.treated=true
  award(p,{coins:-other.price,mood:10})
  award(q,{mood:10})
  bubble(q,'谢谢请客！心情 +10',ctx.now)
  bubble(p,'这顿我请！心情 +10',ctx.now)
  return '已代付 ¥'+other.price+' · 双方心情 +10'
}
function startQuiz(p,ctx,row,rng){
  const front=row==='front',energy=front?16:8
  requireThat(p.life.energy>=energy,'体力不足，先去休息吧')
  const roll=!front&&rng()<.25
  const [question,...choices]=choose(questions,rng)
  const correct=Math.floor(rng()*choices.length)
  ;[choices[0],choices[correct]]=[choices[correct],choices[0]]
  sit(p,ctx,'quiz',10000,classChairs(row),{quiz:(p.quizNo??0)+1,row,roll,question,choices,correct})
  p.quizNo=p.sessionLesson.quiz
  // Charge together with the result, so an interrupted session cannot consume energy.
  if(ctx.players.some(q=>q!==p&&q.inside==='class'&&active(q,ctx.now,'quiz')))
    ctx.notify?.(p.name+' 被陈老师请上台答题！')
  return roll?'陈老师突然点名！':'随堂小测 · 10 秒作答'
}
function endLesson(p,ctx,index){
  const {now,weather}=ctx,s=p.sessionLesson
  p.sessionLesson=null
  let text
  if(s.kind==='eat'){
    const d=dishes.find(a=>a.id===s.dish)
    const fee=s.treated?0:s.price
    if(p.life.coins<fee)return '余额不足，本餐已取消'
    const rain=d.id==='fishball'&&weather==='rain'
    award(p,{coins:-fee,hunger:d.hunger-(s.event==='less'?5:0),energy:d.energy,mood:d.mood+(s.event==='extra'?10:0)+(rain?8:0)})
    if(d.id==='fishball')p.buff.warmUntil=now+120000
    if(d.id==='salad')p.buff.focusUntil=now+120000
    text=d.name+' · '+(s.treated?'同学请客':'扣款 ¥'+fee)+(rain?' · 雨天心情 +8':'')+(d.id==='fishball'?' · 暖胃 120 秒':d.id==='salad'?' · 专注 120 秒':'')
  }else if(s.kind==='quiz'||s.kind==='study'){
    const focus=p.buff.focusUntil>now?1:0
    if(focus)p.buff.focusUntil=0
    if(s.kind==='quiz'){
      const good=index===s.correct,front=s.row==='front'
      const credits=(good&&front?2:1)+focus,coins=good?(front?10:7):2
      award(p,{credits,coins,mood:s.roll&&good?8:0,energy:front?-16:-8,hunger:front?-8:-5})
      text=good?'答对，含奖学金 ¥2'+(s.roll?' · 化解点名，心情 +8':''):(index===undefined?'超时':'答错')+' · 正解 '+s.choices[s.correct]
      text+=' · 学分 +'+credits+' · ¥'+coins
      bubble(p,good?'答对了！':'下次一定好好听课',now)
    }else{
      const count=ctx.players.filter(q=>q!==p&&q.inside==='study').length
      award(p,{credits:1+focus,coins:4+count*2,mood:4+count*3,energy:-8,hunger:-5})
      text='自习 · 学分 +'+(1+focus)+' · ¥'+(4+count*2)+(count?' · 卷王光环，心情额外 +'+count*3:'')
    }
    if(focus)text+=' · 含专注奖励'
  }else if(s.kind==='review'){
    if(!p.life.textbook)return '没有可复习的书'
    award(p,{credits:1,mood:4})
    text='已复习《'+p.life.textbook+'》并归还 · 学分 +1'
    p.life.textbook=''
    return text
  }else{
    const bed=s.kind==='sleep'
    award(p,{energy:bed?55:30,mood:bed?10:6})
    text=bed?'睡醒啦 · 体力 +55，心情 +10':'小憩结束 · 体力 +30，心情 +6'
  }
  return text+stamp(p,now)
}

function startRest(p,ctx,kind,rng){
  sit(p,ctx,kind,kind==='sleep'?3500:2500,dormChairs(kind))
  const friends=ctx.players.filter(q=>q!==p&&q.inside==='dorm'&&
    (active(q,ctx.now,'sleep')||active(q,ctx.now,'sofa')))
  if(friends.length){
    const topic=choose(topics,rng)
    for(const q of [...friends,p])if(!q.sessionLesson.talk){
      q.sessionLesson.talk=true
      award(q,{mood:8})
      bubble(q,topic,ctx.now)
    }
    ctx.notify?.('宿舍卧谈会 · '+topic)
    return '卧谈会 · 心情 +8'
  }
  return kind==='sleep'?'爬上床，睡个好觉':'沙发小憩'
}

export function lessonAction(p,msg,ctx){
  const {now,players}=ctx,rng=ctx.random??Math.random
  const {action}=msg,room=p.inside,a=reach(p,p.bookQuest?.shelf)
  if(action==='cheer'){
    requireThat(room==='class'&&['👏','😂'].includes(msg.emoji)&&
      players.some(q=>q!==p&&q.inside==='class'&&active(q,now,'quiz')),'等同学上课再互动吧')
    requireThat(now-(p.cheeredAt??-Infinity)>=900,'请稍后再发')
    p.cheeredAt=now
    bubble(p,msg.emoji==='👏'?'👏 精彩！':'😂 吃瓜中',now)
    return '已回应同学'
  }
  if(action==='answer'){
    const s=p.sessionLesson
    requireThat(room==='class'&&s?.kind==='quiz'&&s.quiz===msg.quiz,'这道题已结束')
    if(now>=s.until)return endLesson(p,ctx)
    requireThat(Number.isInteger(msg.index)&&msg.index>=0&&msg.index<s.choices.length,'请选择一个答案')
    return endLesson(p,ctx,msg.index)
  }
  if(action==='treat')return treat(p,msg,ctx)
  requireThat(!p.sessionLesson,'请先完成当前互动')
  if(action==='cancelTray'){
    requireThat(isDining(room)&&p.tray,'没有待退的餐盘')
    p.tray=null;p.lessonBubble=null
    return '已退餐，未扣费'
  }
  if(action==='eat'){
    requireThat(isDining(room)&&p.tray&&a.table,'请端着餐盘走到餐桌旁')
    return eat(p,ctx)
  }
  requireThat(!p.tray&&!p.bike&&!p.hook,'请先结束手里的活动')
  if(action==='find'){
    const npc=!room&&npcs(now/1000,()=>0).find(q=>q.id==='npc-study')
    requireThat((room==='study'&&a.service)||(npc&&Math.hypot(p.x-npc.x,p.y-npc.y)<=5),'请靠近小林或一层服务台')
    requireThat(!p.life.textbook&&!p.bookQuest,'请先完成上一本书的复习')
    const shelf=rng()<.5?-1:1,book=choose(books,rng)
    p.bookQuest={shelf,book}
    return '在一层服务台'+(shelf<0?'左':'右')+'侧找到《'+book+'》'
  }
  if(action==='borrow'){
    requireThat(room==='study'&&a.shelf&&p.bookQuest&&!p.life.textbook,'请靠近委托指定的书架')
    p.life.textbook=p.bookQuest.book
    p.bookQuest=null
    award(p,{credits:1,coins:3})
    bubble(p,'找到了！学分 +1',now)
    return '借到《'+p.life.textbook+'》 · 学分 +1，¥3 · 可带回宿舍复习'
  }
  if(action==='review'){
    requireThat(room==='dorm'&&a.bed&&p.life.textbook,'请借书后在宿舍书桌旁复习')
    sit(p,ctx,'review',4000,dormChairs('review'))
    return '开始复习《'+p.life.textbook+'》'
  }
  requireThat(!room||p.lifeClock.last!==activityId(room)||now>=p.lifeClock.readyAt,'请稍候再试')
  switch(action){
    case 'order':
      requireThat(isDining(room)&&a.counter,'请走到点餐窗口前')
      return order(p,msg,ctx,rng)
    case 'class':
      requireThat(room==='class'&&a.row,'请靠近课桌')
      return startQuiz(p,ctx,a.row,rng)
    case 'study':
      requireThat(room==='study'&&a.desk,'请靠近阅览桌')
      requireThat(p.life.energy>=8,'体力不足，先去休息吧')
      sit(p,ctx,'study',4000,studyChairs())
      return '已点亮台灯，开始自习'
    case 'sofa':case 'sleep':
      requireThat(room==='dorm'&&(action==='sofa'?a.sofa:a.bed),action==='sofa'?'请靠近沙发':'请靠近床位')
      return startRest(p,ctx,action,rng)
    default:throw Error('未知的室内互动')
  }
}

export function lessonTick(p,ctx){
  if(p.sessionLesson&&ctx.now>=p.sessionLesson.until)return endLesson(p,ctx)
}

export function lessonReset(p){
  // Trays are just price reservations. A cancelled order never generates a refund.
  p.sessionLesson=null;p.tray=null;p.lessonBubble=null
}

export function lessonView(p,now){
  const s=p.sessionLesson
  const view={kind:s?.kind||'',...p.bookQuest}
  if(p.tray)view.tray={name:dishes.find(q=>q.id===p.tray.dish).name,price:p.tray.price}
  if(s){
    view.until=s.until
    if(s.kind==='quiz'){
      const {quiz,row,roll,question,choices}=s
      Object.assign(view,{quiz,row,roll,question,choices:[...choices]})
    }
    if(s.kind==='eat')view.shared=!!s.shared
  }
  return view
}
export function lessonActor(p,now){
  const s=p.sessionLesson,kind=s?.kind
  const pose=kind==='sleep'?'sleep':kind==='eat'?'eat':kind?'sit':''
  const activity={study:'专注自习中',quiz:s?.roll?'被点名啦':'答题中',review:'复习中',sleep:'睡梦中',sofa:'小憩中',eat:'干饭中'}
  const speech=now<p.lessonBubble?.until?p.lessonBubble.text:kind?activity[kind]+' · '+Math.max(0,Math.ceil((s.until-now)/1000))+'s':''
  const actor={pose,holding:p.tray||kind==='eat'?'tray':'',bubble:speech}
  if(s)actor.seat=s.seat
  if(p.tray)actor.dish=p.tray.dish
  if(kind==='eat')Object.assign(actor,{dish:s.dish,table:s.table,bill:s.price,treated:!!s.treated})
  return actor
}
