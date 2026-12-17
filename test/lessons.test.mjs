import test from 'node:test'
import assert from 'node:assert/strict'
import {lessonAction,lessonTick,lessonView,lessonActor,lessonReset} from '../lib/lessons.mjs'
import {lessonHud,lessonPanel,dishes,priceOf} from '../public/lessons.mjs'
import {initLife} from '../lib/life.mjs'
import {npcs} from '../public/life.mjs'

function group(inside,count=1,roll=.6){
  const players=Array.from({length:count},(_,i)=>{
    const p={id:String(i),name:'同学'+i,x:0,y:3}
    initLife(p,0);p.inside=inside
    Object.assign(p.life,{hunger:10,mood:20,energy:30})
    return p
  })
  const messages=[]
  const ctx={players,now:100,hour:12,weather:'sunny',random:()=>roll,notify:text=>messages.push(text)}
  const act=(p,action,fields)=>lessonAction(p,{type:'lesson',action,...fields},ctx)
  const tick=(p,at)=>lessonTick(p,{...ctx,now:at})
  return {players,ctx,act,tick,messages}
}
test('窗口分时定价，一人一盘，延时结算；重置和取消不扣款或退款',()=>{
  assert.deepEqual(dishes.map(d=>[20.499,20.5,23.99,0].map(h=>priceOf(d,h))),[[9,4,4,9],[8,4,4,8],[5,2,2,5],[7,3,3,7]])
  const {players:[p],ctx,act,tick}=group('food')
  p.y=2.4
  assert.throws(()=>act(p,'order',{dish:'lychee'}),/窗口/)
  p.y=5.8
  assert.throws(()=>act(p,'order',{dish:'constructor'}),/没有/)
  assert.throws(()=>act(p,'order',{dish:'lychee',price:4}),/价格/)
  ctx.hour=21
  act(p,'order',{dish:'lychee',price:4})
  assert.equal(lessonActor(p,100).holding,'tray')
  assert.throws(()=>act(p,'order',{dish:'shaomai'}))
  assert.throws(()=>act(p,'eat'),/餐桌/)
  act(p,'cancelTray')
  assert.equal(p.life.coins,30)
  ctx.now+=3000
  act(p,'order',{dish:'lychee'})
  lessonReset(p);lessonReset(p)
  ctx.now+=3000
  act(p,'order',{dish:'lychee'})
  ctx.hour=0;p.y=0
  act(p,'eat')
  assert.equal(lessonActor(p,ctx.now).pose,'eat')
  assert.equal(tick(p,ctx.now+2999),undefined)
  assert.equal(p.life.coins,30)
  assert.match(tick(p,ctx.now+3000),/荔枝肉/)
  assert.equal(tick(p,ctx.now+3100),undefined)
  assert.deepEqual([p.life.coins,p.life.hunger,p.life.mood,p.life.energy],[26,65,32,40])
  assert.deepEqual(p.life.done,['food'])
})
test('雨天鱼丸面、阿姨手抖和多舀一勺、果蔬碗专注只用一次',()=>{
  const {players:[p,q],ctx,act,tick}=group('food',2,0)
  ctx.weather='rain'
  act(p,'order',{dish:'fishball'})
  assert.match(lessonActor(p,ctx.now).bubble,/阿姨/)
  act(p,'eat');tick(p,3100)
  assert.deepEqual([p.life.hunger,p.life.mood,p.buff.warmUntil],[50,36,123100])
  ctx.random=()=>.2
  act(q,'order',{dish:'salad'})
  assert.match(lessonActor(q,ctx.now).bubble,/运气/)
  act(q,'eat');tick(q,3100)
  assert.deepEqual([q.life.mood,q.buff.focusUntil],[36,123100])
  q.inside='study';ctx.now=6200
  act(q,'study');tick(q,10200)
  assert.deepEqual([q.life.credits,q.buff.focusUntil],[2,0])
  ctx.now=13200;act(q,'study');tick(q,17200)
  assert.equal(q.life.credits,3)
})
test('拼桌单次双方心情、同桌代付、余额校验与异桌拒绝',()=>{
  const {players:[p,q,r],act,tick}=group('food',3)
  for(const a of [p,q,r])act(a,'order',{dish:'shaomai'})
  r.x=-1
  for(const a of [p,q,r])act(a,'eat')
  assert.deepEqual([p.life.mood,q.life.mood,r.life.mood],[26,26,20])
  assert.notDeepEqual(lessonActor(p,100).seat,lessonActor(q,100).seat)
  assert.throws(()=>act(p,'treat',{id:r.id}),/同桌/)
  p.life.coins=9
  assert.throws(()=>act(p,'treat',{id:q.id}),/余额/)
  p.life.coins=30;act(p,'treat',{id:q.id})
  assert.throws(()=>act(p,'treat',{id:q.id}),/已经/)
  tick(p,3100);tick(q,3100)
  assert.deepEqual([p.life.coins,q.life.coins,p.life.mood,q.life.mood],[20,30,39,39])
})
test('随堂题答案私有、后排点名、答题防重放、多人鼓掌和超时保底',()=>{
  const {players:[p,q,r],act,tick,ctx,messages}=group('class',3,0)
  p.y=-2.51
  assert.throws(()=>act(p,'class'),/课桌/)
  p.y=-2.5
  act(p,'class');act(q,'class');act(r,'class')
  assert.equal(messages.length,2)
  const v=lessonView(p,100)
  assert.equal(v.roll,true)
  assert.equal(v.row,'back')
  assert.equal(v.correct,undefined)
  assert.equal(lessonActor(p,100).choices,undefined)
  assert.equal(lessonActor(p,100).question,undefined)
  assert.notDeepEqual(lessonActor(q,100).seat,lessonActor(r,100).seat)
  act(q,'cheer',{emoji:'👏'})
  assert.match(lessonActor(q,101).bubble,/👏/)
  assert.throws(()=>act(q,'cheer',{emoji:'😂'}),/稍后/)
  assert.throws(()=>act(p,'answer',{quiz:2,index:0}),/结束/)
  assert.throws(()=>act(p,'answer',{quiz:1,index:'0'}),/答案/)
  act(p,'answer',{quiz:1,index:0})
  assert.throws(()=>act(p,'answer',{quiz:1,index:0}),/结束/)
  assert.deepEqual([p.life.mood,p.life.coins,p.life.credits,p.life.energy,p.life.hunger],[28,37,1,22,5])
  act(q,'answer',{quiz:1,index:0})
  assert.deepEqual([q.life.coins,q.life.credits,q.life.energy,q.life.hunger],[40,2,14,2])
  assert.equal(tick(r,10099),undefined)
  ctx.now=10100
  assert.match(act(r,'answer',{quiz:1,index:0}),/超时/)
  assert.equal(tick(r,10101),undefined)
  assert.match(lessonActor(r,10102).bubble,/下次/)
  assert.equal(r.life.credits,1)
})
test('多人台灯座不重叠；指定书架取书，借书可回宿舍复习一次',()=>{
  const {players:[p,q,r],ctx,act,tick}=group('study',3,0)
  act(p,'study');act(q,'study')
  assert.notDeepEqual(lessonActor(p,100).seat,lessonActor(q,100).seat)
  assert.match(lessonActor(p,100).bubble,/专注/)
  tick(p,4100);tick(q,4100)
  assert.deepEqual([p.life.coins,p.life.mood,p.life.credits],[38,30,1])
  ctx.now=5000
  act(p,'find')
  assert.equal(lessonView(p,5000).shelf,-1)
  assert.equal(lessonView(q,5000).shelf,undefined)
  p.x=2;p.y=5
  assert.throws(()=>act(p,'borrow'),/书架/)
  p.x=-2
  act(p,'borrow')
  assert.equal(p.life.textbook,'高等数学')
  assert.throws(()=>act(p,'borrow'))
  p.inside='dorm';p.y=2;lessonReset(p)
  act(p,'review');tick(p,9000)
  assert.equal(p.life.textbook,'')
  assert.equal(p.life.credits,3)
  assert.throws(()=>act(p,'review'))
  r.inside=null
  assert.throws(()=>act(r,'find'),/小林/)
  const npc=npcs(5,()=>0).find(n=>n.id==='npc-study')
  r.x=npc.x;r.y=npc.y
  act(r,'find')
  assert.equal(lessonView(r,5000).book,'高等数学')
})
test('床铺、沙发、多人卧谈会和最后一处足迹奖励',()=>{
  const {players:[p,q],act,messages,tick}=group('dorm',2)
  p.life.stamps=['gate','jinjiang','avenue','dial']
  p.life.done=['study','class','food']
  act(p,'sleep');act(q,'sofa')
  assert.equal(lessonActor(p,100).seat.z,2.34)
  assert.equal(lessonActor(q,100).pose,'sit')
  assert.equal(messages.length,1)
  assert.match(tick(p,3600),/集齐/)
  tick(q,3600)
  assert.deepEqual([p.life.energy,p.life.mood,p.life.coins,q.life.energy,q.life.mood],[85,38,50,60,34])
  assert.equal(tick(p,4000),undefined)
})
test('四室快捷交互保留 use，菜单显示夜宵价格，小测自动打开，请客按钮转义昵称',()=>{
  const {players:[p,q],act}=group('food',2)
  q.name='<img onerror=1>'
  const button=(action,label)=>'['+action+']'+label
  const view=()=>({players:[p,q].map(a=>({...a,...lessonActor(a,100)})),lesson:lessonView(p,100),life:p.life,now:100,hour:21})
  for(const room of ['study','dorm','class','food']){
    p.inside=room;p.y=-4
    assert.match(lessonHud(view(),p,button).hint,/互动点/)
    p.y=3
    assert.match(lessonHud(view(),p,button).bar,/\[use\]/)
  }
  assert.match(lessonPanel('menu',view(),p,button).body,/点餐 ¥4/)
  for(const a of [p,q]){
    act(a,'order',{dish:'lychee'});act(a,'eat')
  }
  const bar=lessonHud(view(),view().players[0],button).bar
  assert.match(bar,/&lt;img/);assert.doesNotMatch(bar,/<img/)
  lessonReset(p);p.inside='class';act(p,'class')
  assert.equal(lessonHud(view(),p,button).auto,'quiz')
  assert.match(lessonPanel('quiz',view(),p,button).body,/quizTime22/)
})
