import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../lib/game.mjs'
import { tracks } from '../public/race.mjs'
import { move } from '../public/rules.mjs'
import { progress } from '../lib/progress.mjs'
import { mkdtempSync,unlinkSync,rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function room(track='avenue',size=1) {
  const game=new Game({code:'789123',mode:'race',track,now:0})
  for(let i=0;i<size;i++)game.join({id:'p'+i,name:'骑手'+i},0)
  return game
}

const go={type:'input',x:0,y:1,run:true,az:0}
const start={type:'start'}
const dist=(p,[x,y])=>Math.hypot(p.x-x,p.y-y)
const errorAngle=a=>Math.atan2(Math.sin(a),Math.cos(a))

// These drivers only send player controls. They never set coordinates, checkpoint
// indices or race results. Binary steering exercises the actual keyboard limits.
function drive(game,track,binary=false,straight=false) {
  const bot=game.players.get('p0')
  const points=track.points
  let k=0,peak=0,lastCP=0
  for(let t=3050;t<3000+track.limit*1000;t+=50){
    const {x,y,az}=bot
    while(k<points.length-1 && dist(bot,points[k+1])<dist(bot,points[k]))k++
    const goal=points[Math.min(points.length-1,k+1)]
    const delta=errorAngle(az-Math.atan2(goal[1]-y,goal[0]-x))
    const steer=binary?(Math.abs(delta)<.032?0:Math.sign(delta)):Math.min(1,Math.max(-1,delta*3.2))
    const msg=straight?go:binary?{...go,x:steer,y:1,run:false,brake:Math.abs(delta)>.33}:{...go,x:steer,y:Math.abs(delta)>.32?.42:.94,run:false}
    game.action('p0',msg,t)
    game.tick(.05,t)
    peak=Math.max(peak,bot.speed)
    assert.ok(bot.cp===lastCP||bot.cp===lastCP+1)
    lastCP=bot.cp
    if(bot.finish!==null)return {peak,time:t}
    assert.ok(k<4||dist(bot,points[k])<8,'left track at '+k+' '+x+' '+y)
  }
  assert.fail('DNF at '+k+' '+JSON.stringify([bot.x,bot.y,bot.cp,bot.az]))
}
for(const track of tracks){
  test(track.name+' · 模拟键盘和摇杆输入逐点跑完全程，无传送',()=>{
    assert.ok(track.points.every((point,i)=>!i||Math.hypot(point[0]-track.points[i-1][0],point[1]-track.points[i-1][1])<=5))
    for(const binary of [true,false]){
      const game=room(track.id)
      game.action('p0',start,0)
      const {time,peak}=drive(game,track,binary,track.id==='avenue')
      const result=game.state('p0',time)
      assert.equal(result.phase,'end')
      assert.equal(result.winner,'p0')
      assert.equal(result.players[0].cp,track.checks.length)
      assert.equal(result.life.best[track.id],time-3000)
      assert.equal(result.elapsed,result.life.best[track.id])
      assert.ok(peak>7&&peak<=12)
      assert.equal(result.players[0].speed,0)
      assert.equal(result.life.coins,30)
    }
  })
}

test('8人发车，倒计时、冻结、禁传送、按序过门、房主离开与成绩保留',()=>{
  for(const track of tracks){
    const game=room(track.id,8)
    const positions=game.state('p0',0).players
    assert.equal(new Set(positions.map(p=>[p.x,p.y].join())).size,8)
    assert.ok(positions.every(p=>p.bike&&p.z>=0))
    assert.throws(()=>game.action('p1',start,0),/房主/)
    game.action('p0',start,0)
    game.action('p0',go,500)
    game.tick(.05,550)
    const waiting=game.state('p1',550)
    assert.equal(waiting.remaining,3)
    assert.equal(waiting.phase,'countdown')
    assert.deepEqual(waiting.players,positions)
    assert.throws(()=>game.join({id:'p9',name:'来客'},1000),/进行中/)
    assert.throws(()=>game.action('p0',{type:'travel',place:'gate'},1500),/校园生活/)
    assert.throws(()=>game.action('p0',{type:'settings',track:'east'},1600),/大厅/)
    assert.throws(()=>game.action('p0',{type:'recover'},1700),/途中/)
    const {time}=drive(game,track)
    const results=game.state('p0',time)
    assert.equal(results.phase,'racing')
    assert.equal(results.players[0].rank,1)
    assert.throws(()=>game.action('p0',{type:'recover'},time),/途中/)
    game.leave('p0',time+1)
    const final=game.state('p1',track.limit*1000+3000)
    assert.equal(final.phase,'end')
    assert.equal(final.host,'p1')
    assert.equal(final.winner,'p0')
    assert.equal(final.results[0].finish,time-3000)
    assert.equal(final.results[1].finish,null)
    game.action('p1',{type:'reset'},track.limit*1000+3100)
    assert.equal(game.phase,'lobby')
    assert.ok(game.state('p1',track.limit*1000+3200).results.every(p=>!p.cp&&!p.finish))
  }
})

test('八人同时骑完全程，超车后排名更新，发车不消耗校园卡',()=>{
  const game=room('avenue',8)
  game.action('p0',start,0)
  for(let now=3050;now<=41000&&game.phase!=='end';now+=50){
    for(const p of game.players.values()){
      game.action(p.id,{...go,run:p.id!=='p0'},now)
    }
    game.tick(.05,now)
    if(now===10000)assert.notEqual(game.state('p0',now).players[0].rank,1)
  }
  const out=game.state('p0',41500)
  assert.equal(out.phase,'end')
  assert.equal(out.results.length,8)
  assert.equal(out.results.at(-1).id,'p0')
  assert.ok(out.results.every((q,i)=>q.finish>0&&q.rank===i+1))
  assert.ok([...game.players.values()].every(p=>p.life.coins===30))
})

test('复位只到上一道门，不能跳关，跑慢不覆盖历史最佳，重启恢复',()=>{
  const game=room()
  const saves=mkdtempSync(join(tmpdir(),'fzu-rider-'))
  const record=progress(saves)
  const entry={game,id:'p0'}
  record.attach(entry,'')
  game.action('p0',start,0)
  drive(game,tracks[0],false,true)
  const best=game.state('p0',35000).life.best.avenue
  game.action('p0',start,36000)
  for(let t=39050;t<=45000;t+=50){
    game.action('p0',go,t)
    game.tick(.05,t)
  }
  const bot=game.players.get('p0')
  assert.equal(bot.cp,1)
  game.action('p0',{type:'recover'},45100)
  assert.equal(dist(bot,tracks[0].checks[0]),0)
  assert.equal(bot.speed,0)
  assert.throws(()=>game.action('p0',{type:'recover'},45200),/稍后/)
  for(let t=46000;t<=85000&&game.phase!=='end';t+=50){
    game.action('p0',go,t)
    game.tick(.05,t)
  }
  assert.equal(game.phase,'end')
  assert.ok(bot.finish>best)
  assert.equal(bot.life.best.avenue,best)
  record.store(entry,true);record.flush()
  const restored=room()
  progress(saves).attach({game:restored,id:'p0'},entry.profile)
  assert.equal(restored.state('p0',0).life.best.avenue,best)
  unlinkSync(join(saves,'campus.json'));rmdirSync(saves)
})

test('骑行加速、滑行、刹车、转向，与墙体碰撞即停',()=>{
  const p={bike:true,az:0,x:0,y:0,z:0,speed:0,steer:0}
  for(let i=0;i<100;i++)move(p,go,.05,()=>0)
  assert.equal(p.speed,12)
  assert.ok(p.pedal&&p.moving)
  move(p,{...go,y:0},.1,()=>0)
  assert.ok(!p.pedal&&p.speed>11&&p.speed<12)
  const wall=p.x+.25
  move(p,go,.15,x=>x<wall?0:-1)
  assert.ok(p.x<wall&&p.speed===0)
  move(p,{...go,x:1},.1,()=>0)
  assert.ok(p.az<0&&p.steer>0)
  move(p,{...go,brake:true},.1,()=>0)
  assert.equal(p.speed,0)
  assert.ok(p.brake&&!p.pedal)
})
