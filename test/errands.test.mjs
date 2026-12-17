import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../lib/game.mjs'
import { errandAction, errandReset, errandTick, errandView } from '../lib/errands.mjs'
import { cards, errandHud, errandMarkers, errandPanel, lapSites, orders, orderById, site, trails } from '../public/errands.mjs'

function setup(count=2) {
  const game=new Game({code:'0220',mode:'free'})
  for (const id of 'abcdefgh'.slice(0,count)) game.join({id,name:id},0)
  const players=[...game.players.values()], events=[]
  const ctx={now:0,players,hour:9,weather:'sunny',height:()=>0,room:{},notify:text=>events.push(text)}
  const act=(p,action,params={})=>errandAction(p,{type:'errand',action,...params},ctx)
  const view=p=>errandView(p,ctx)
  return { game, ctx, events, players, act, view }
}

function at(p,id) {
  const {x,y,az}=site(id)
  Object.assign(p,{x,y,az,inside:null})
}

// 用实际的移动指令和导航碰撞逐段跑，不直接更改坐标或时限。
function simulation(start) {
  const {game,players:[p]}=setup()
  let now=0
  const act=(type,params={})=>game.action(p.id,{type,...params},now)
  const task=(action,order)=>act('errand',{action,order})
  const state=(id=p.id)=>game.state(id,now)
  act('travel',{place:start})
  function walk(via,id) {
    const dest=site(id)
    for(const [x,y] of [...via,[dest.x,dest.y]]) {
      let steps=0
      while(Math.hypot(x-p.x,y-p.y)>.05){
        const az=Math.atan2(y-p.y,x-p.x)
        const dt=Math.min(.1,Math.hypot(x-p.x,y-p.y)/6.5)
        act('input',{x:Math.cos(az),y:Math.sin(az),az,run:true})
        now+=Math.max(1,Math.round(dt*1000))
        game.tick(dt,now)
        assert.ok(++steps<1000,'路线阻断或距离过长 '+id+' '+x+','+y)
      }
    }
    game.tick(0,now)
  }
  return {p,task,act,walk,state,elapsed:()=>now}
}

for(const order of orders) {
  test(order.name+' · 真实网格可跑完全程，其他玩家仅看见包裹，奖励只发一次',()=>{
    const {p,state,task,act,walk,elapsed}=simulation(order.from)
    const start=p.life.coins
    task('accept',order.id)
    assert.throws(()=>task('complete'),/先取件/)
    assert.throws(()=>act('travel',{place:order.to}),/传送/)
    assert.throws(()=>act('spawn'))
    task('pickup')
    assert.throws(()=>task('pickup'),/已取件/)
    assert.throws(()=>task('complete'),/靠近/)
    const other=state('b')
    assert.equal(other.errand.job,null)
    assert.equal(other.players.find(q=>q.id==='a').parcel,true)
    const target=site(order.to)
    const [mark]=errandMarkers(state(),p)
    assert.deepEqual([mark.kind,mark.x,mark.y],['delivery',target.x,target.y])
    assert.ok(mark.z>=0)
    walk(trails[order.id],order.to)
    assert.ok(elapsed()<order.seconds*1000*.8,'留出至少 20% 纠偏时间')
    task('complete')
    assert.equal(p.life.coins,start+order.pay)
    assert.equal(p.life.deliveries,1)
    assert.equal(p.job,null)
    assert.throws(()=>task('complete'))
    assert.equal(p.life.coins,start+order.pay)
  })
}

test('宿舍接单可出门，不能远程取货，取消、取货和送达超时不发奖励',()=>{
  const {p,task,act}=simulation('dorm')
  act('enter',{place:'dorm'})
  task('accept','notes')
  act('exit')
  assert.throws(()=>task('pickup'),/靠近/)
  task('cancel')
  assert.equal(p.job,null)
  const {ctx,act:go,players:[q]}=setup()
  const before=structuredClone(q.life)
  assert.throws(()=>go(q,'accept',{order:'bad'}))
  go(q,'accept',{order:'notes'})
  ctx.now=720000
  errandTick(q,ctx)
  assert.equal(q.job,null)
  at(q,'class')
  go(q,'accept',{order:'notes'})
  go(q,'pickup')
  ctx.now=q.job.deadline
  at(q,'jinjiang')
  assert.throws(()=>go(q,'complete'),/超时/)
  assert.equal(q.job,null)
  assert.deepEqual(q.life,before)
})

test('急单按房间及轮次唯一结算，过期接单、重复领取和跨轮串奖均被拒绝',()=>{
  const {ctx,act,view,players:[a,b,c,d],events}=setup(4)
  const first=view(a).rush, order=orderById(first.order)
  const accept=(p,round)=>act(p,'accept',{order:'rush',round})
  ctx.now=120000
  for (const q of [a,b,d]) {
    accept(q,first.round)
    at(q,order.from)
    act(q,'pickup')
  }
  act(d,'cancel')
  ctx.now=180000
  const second=view(c).rush
  assert.equal(second.round,first.round+1)
  assert.notEqual(first.order,second.order)
  assert.throws(()=>accept(c,first.round),/已结束/)
  accept(c,second.round)
  // 旧单取件可以跨刷新。短程单需在刷新前 125 秒内取件。
  at(a,order.to)
  act(a,'complete')
  assert.equal(a.life.coins,45)
  assert.equal(a.life.deliveries,1)
  assert.equal(b.life.coins,33)
  assert.equal(b.job,null)
  assert.throws(()=>act(b,'complete'))
  assert.equal(c.life.coins,30)
  assert.equal(c.job.round,second.round)
  assert.equal(d.life.coins,30)
  assert.match(events.at(-1),/¥15/)
  assert.equal(view(c).rush.closed,false)
  const latest=orderById(second.order)
  at(c,latest.from)
  act(c,'pickup')
  at(c,latest.to)
  act(c,'complete')
  assert.equal(view(c).rush.closed,true)
  assert.throws(()=>accept(d,second.round))
  const fresh=setup()
  assert.equal(fresh.view(fresh.players[0]).rush.closed,false)
})

test('从图书馆出发到嘉锡起计，真实跑过四环，禁传送、骑车与跳点',()=>{
  const {p,task,act,walk,state}=simulation('study')
  task('lap')
  assert.equal(state().errand.job.cp,0)
  assert.throws(()=>act('bike'),/骑车/)
  assert.throws(()=>act('travel',{place:'avenue'}))
  walk(trails.study.slice().reverse(),'avenue')
  assert.equal(state().errand.job.cp,1)
  for(const id of lapSites.slice(1)){
    assert.equal(state().errand.job.target,id)
    walk(trails[id],id)
  }
  assert.equal(state().errand.job,null)
  assert.equal(p.life.peCredits,2)
  assert.equal(p.life.coins,36)
  assert.ok(p.life.lapBest>60000&&p.life.lapBest<100000)
  assert.equal(state('b').errand.leaders[0].ms,p.life.lapBest)
})

test('跑步榜只留每人最佳和前三名，姓名安全转义，超时与重复过终点无奖励',()=>{
  const {ctx,act,players,view,events}=setup(4)
  const [a,b,c,d]=players
  a.name='<b>A</b>'
  const finish=(p,ms)=>{
    at(p,'avenue')
    act(p,'lap')
    at(p,'jinjiang')
    errandTick(p,ctx)
    assert.equal(p.job.cp,1)
    ctx.now+=ms
    for(const id of lapSites.slice(1)){at(p,id);errandTick(p,ctx)}
    errandTick(p,ctx)
  }
  finish(a,85000)
  finish(a,99000)
  finish(b,93000)
  finish(c,87000)
  finish(d,68000)
  assert.deepEqual(view(a).leaders.map(v=>v.ms),[68000,85000,87000])
  assert.equal(a.life.lapBest,85000)
  assert.equal(a.life.peCredits,4)
  assert.equal(a.life.mood,90)
  assert.match(events.at(-1),/前三名/)
  const html=errandPanel({life:a.life,errand:view(a)},a,()=>'<button/>')
  assert.ok(html.includes('&lt;b&gt;A&lt;/b&gt;')&&!html.includes(a.name))
  at(a,'avenue')
  act(a,'lap')
  ctx.now+=240000
  errandTick(a,ctx)
  assert.equal(a.job,null)
  assert.equal(a.life.peCredits,4)
})

test('六张明信片校验时间天气、场景、朝向和去重，不接受自由镜头与伪造同框',()=>{
  const {ctx,act,players:[p,b]}=setup()
  const photo=(extra={})=>act(p,'photo',{az:p.az,pitch:-.2,visible:[],studio:false,...extra})
  function stamp(i,extra={}) {
    assert.ok(photo(extra).includes(cards[i].name))
    assert.equal(photo(extra),'')
    assert.equal(p.life.postcards.length,i+1)
  }
  at(p,'dial')
  ctx.hour=17.49
  assert.equal(photo(),'')
  ctx.hour=19
  assert.equal(photo(),'')
  ctx.hour=17.5
  assert.equal(photo({az:p.az+Math.PI}),'')
  assert.equal(photo({studio:true}),'')
  assert.equal(photo({pitch:-1.4}),'')
  assert.throws(()=>photo({az:NaN}))
  stamp(0)
  at(p,'gate')
  assert.equal(photo(),'')
  ctx.weather='rain'
  stamp(1)
  at(p,'study')
  ctx.hour=5
  assert.equal(photo(),'')
  ctx.hour=1
  stamp(2)
  at(p,'food')
  assert.equal(photo(),'')
  p.inside='food'
  stamp(3)
  p.inside='dorm'
  assert.equal(photo({visible:[p.id,b.id]}),'')
  b.inside='dorm'
  assert.equal(photo({visible:[p.id,p.id,'fake']}),'')
  stamp(4,{visible:[p.id,b.id]})
  at(p,'avenue')
  ctx.hour=9
  assert.equal(photo(),'')
  ctx.weather='sunny'
  ctx.hour=12
  assert.equal(photo(),'')
  ctx.hour=6
  stamp(5)
  assert.deepEqual(p.life.postcards,cards.map(c=>c.id))
  assert.deepEqual(b.life.postcards,[])
})

test('HUD 任务标记和按钮随阶段切换，重置隐藏任务，非日常模式隔离',()=>{
  const {act,view,players:[p]}=setup()
  const hud=()=>errandHud({errand:view(p)},p,(_,label,key,hot,data)=>JSON.parse(data).action)
  assert.equal(hud(),null)
  at(p,'class')
  act(p,'accept',{order:'notes'})
  assert.match(hud().bar,/pickup/)
  act(p,'pickup')
  assert.ok(hud().hint.includes('晋江楼'))
  at(p,'jinjiang')
  assert.match(hud().bar,/complete/)
  errandReset(p)
  assert.deepEqual(errandMarkers({errand:view(p)},p),[])
  const sim=simulation('avenue')
  sim.task('lap')
  sim.act('settings',{mode:'hide'})
  assert.equal(sim.p.job,null)
  assert.throws(()=>sim.task('accept','parcel'))
})

