import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../lib/game.mjs'
import {restorePassport} from '../lib/passport.mjs'
import {CHECKINS,checkinById,missionTarget,stadiumPath,distance,bookSites,catSites,classSites,dailyLimit} from '../public/checkin.mjs'
import {canWear,collections,isUnlocked,WARDROBE} from '../public/wardrobe.mjs'

function player(start=Date.UTC(2026,11,18,1)){
  const game=new Game({now:start})
  game.join({id:'student',name:'小旗'},start)
  let now=start
  const p=game.players.get('student')
  const view=()=>game.state('student',now).passport
  const act=(type,fields)=>game.action('student',{type,...fields},now)
  function advance(ms=400){
    now+=ms
    game.tick(Math.min(ms/1000,.05),now)
  }
  function walk(t){
    for(let i=0;i<500&&distance(p,t)>.2;i++){
      const az=Math.atan2(t.y-p.y,t.x-p.x)
      act('input',{x:Math.cos(az),y:Math.sin(az),az,run:true})
      advance(50)
    }
    act('input',{x:0,y:0,az:p.az})
    advance()
    assert.ok(distance(p,t)<=.21,'walk blocked: '+[p.x,p.y,t.x,t.y])
  }
  const target=id=>missionTarget(checkinById(id),view())
  const travel=id=>act('travel',{place:checkinById(id).warp})
  const check=(id,opts={})=>act('passport',{id,action:'check',...opts})
  const enter=id=>act('enter',{place:checkinById(id).warp})
  return {game,p,view,act,walk,advance,travel,target,check,enter,now:()=>now}
}

test('四章首日路线 · 真实步行、沿大道骑行、双人见证、配色和头盔解锁',()=>{
  const {game,p,view,act,walk,advance,travel,target,check,now}=player()
  const start=now()
  game.join({id:'friend',name:'小福'},now())
  assert.throws(()=>check('gate',{action:'photo',x:647.28,y:244.953}),/靠近/)
  advance()
  travel('gate')
  assert.throws(()=>check('gate'),/相机/)
  advance()
  check('gate',{action:'photo'})
  assert.match(game.state('friend',now()).event.text,/小旗.*福大人/)
  assert.equal(p.gesture,'peace')
  advance()
  assert.throws(()=>check('gate',{action:'photo'}),/已有/)
  travel('library')
  walk(target('library'));check('library')
  advance()
  assert.ok(!isUnlocked(WARDROBE.accessory[4],view()))
  travel('avenue')
  act('bike',{action:'rent'})
  check('avenue')
  for(let i=0;i<1500&&view().task;i++){
    act('input',{x:0,y:1,az:p.az,run:false})
    advance(50)
  }
  assert.ok(isUnlocked(WARDROBE.accessory[4],view()))
  act('bike',{action:'return'})
  travel('jinjiang')
  check('jinjiang')
  assert.deepEqual(view().stamps,CHECKINS.slice(0,4).map(c=>c.id))
  assert.equal(view().points,40)
  assert.ok(canWear(collections[0],view()))
  assert.ok(now()-start<30*60000)
})

test('生活速写 · 食堂库存、早八退出、跑道顺序与水岸橘猫',()=>{
  const {p,view,act,walk,advance,travel,target,check,enter}=player()
  travel('canteen');enter('canteen');walk(target('canteen'))
  check('canteen')
  assert.equal(view().left,4)
  assert.ok(isUnlocked(WARDROBE.accessory[3],view()))
  travel('dorm');enter('dorm');walk(target('dorm'));check('dorm')
  act('exit');advance()
  assert.ok(!view().stamps.includes('dorm'))
  travel('dorm');enter('dorm');walk(target('dorm'));check('dorm')
  advance(3300);act('exit');advance()
  assert.ok(view().stamps.includes('dorm'))
  travel('stadium');check('stadium')
  for(const t of stadiumPath.slice(1))walk(t)
  assert.ok(view().lap>=47000&&view().lap<180000)
  travel('cat')
  walk(target('cat'));check('cat')
  assert.ok(canWear(collections[1],p.life.passport))
})

test('星夜归途 · 专注离座、三样小吃、校史题、阶顶时段',()=>{
  const {game,p,view,act,walk,advance,travel,target,check,enter,now}=player()
  travel('class');enter('class');walk(target('class'));check('class')
  assert.ok(game.state('student',now()).players[0].seat)
  advance(15000)
  act('input',{x:1,y:0,az:0})
  advance(50)
  assert.ok(!view().task&&!view().stamps.length)
  walk(target('class'));check('class')
  advance(29990)
  assert.ok(!view().stamps.length)
  advance(10)
  assert.equal(view().stamps[0],'class')
  assert.equal(p.passportSeat,null)
  travel('snacks');enter('snacks');act('floor');walk(target('snacks'))
  const before=p.life.coins
  check('snacks',{item:0});advance()
  assert.throws(()=>check('snacks',{item:0}),/买过/)
  advance();check('snacks',{item:1});advance();check('snacks',{item:2})
  assert.equal(p.life.coins,before-6)
  travel('history');advance()
  assert.throws(()=>check('history',{answer:0}),/再看看/)
  advance();check('history',{answer:1})
  travel('night');walk(target('night'))
  assert.throws(()=>check('night',{action:'photo'}),/22:00/)
  advance(650000)
  check('night',{action:'photo'})
  assert.ok(canWear(collections[2],view()))
})

test('图书、猫与随机座区的所有落点可由出生点步行抵达',()=>{
  for(const [id,sites] of [['library',bookSites],['cat',catSites],['class',classSites]]){
    const {walk,travel,enter}=player()
    for(const dest of sites){
      travel(id);if(dest.inside)enter(id)
      walk(dest)
    }
  }
})

test('禁止传送、脱机、还车跳过挑战；存档只保留服务器数据',()=>{
  const {game,view,act,advance,travel,check,now}=player()
  travel('avenue');act('bike',{action:'rent'});check('avenue')
  act('bike',{action:'return'})
  assert.ok(!view().task)
  advance()
  travel('stadium');check('stadium');travel('stadium')
  assert.ok(!view().task)
  advance()
  check('stadium');game.connection('student',false,now());game.connection('student',true,now())
  assert.ok(!view().task)
  assert.deepEqual(restorePassport({stamps:['class','class','invented'],points:-4,seat:55,task:'bad',snacks:[2,2,4]}),
    {stamps:['class'],points:10,best:0,lap:0,today:0,snacks:[2]})
  assert.equal(view().points,0)
})
test('每日路线按北京时间生成并限时，三站奖励每天仅一次',()=>{
  let h
  for(let i=0;i<1000;i++){
    h=player(Date.UTC(2026,11,18+i,1))
    if(h.view().route.every(id=>['library','jinjiang','gate','cat','history'].includes(id)))break
  }
  const {view,act,advance,travel,check,walk,target}=h
  const route=view().route
  assert.equal(new Set(route).size,3)
  act('passport',{action:'daily'})
  advance(dailyLimit+1)
  assert.ok(!view().attempt)
  for(let run=0;run<2;run++){
    act('passport',{action:'daily'})
    for(const id of route){
      travel(id);walk(target(id));check(id,id==='gate'?{action:'photo'}:{answer:1});advance()
    }
    assert.equal(view().points,60)
    assert.ok(view().best>0)
    act('passport',{action:'board'})
    assert.equal(view().board[0][0],'小旗')
    advance(2400)
  }
  advance(86400000)
  assert.notEqual(view().day,view().today)
})


test('限量菜库存由全服共享，售罄后下轮补货',()=>{
  const {game,p,walk,target,travel,enter,now}=player()
  travel('canteen');enter('canteen');walk(target('canteen'))
  const check=id=>game.action(id,{type:'passport',id:'canteen'},now())
  for(let i=0;i<5;i++){
    const id='同学'+i
    game.join({id,name:id},now())
    // Exercise concurrent window claims with all five students standing at the same valid counter.
    Object.assign(game.players.get(id),{x:p.x,y:p.y,z:p.z,inside:'food'})
    check(id)
  }
  assert.throws(()=>check('student'),/已结束/)
  assert.equal(game.state('student',now()+21000).passport.left,0)
  assert.equal(game.state('student',now()+30000).passport.left,5)
})

test('换日、离线与服务器重读：保留已赚积分、当日路线时钟及小吃，清除中途体态',()=>{
  const {game,p,act,view,advance,now}=player()
  act('passport',{action:'daily'})
  const started=view().attempt.start
  game.connection('student',false,now())
  advance(3000)
  game.connection('student',true,now())
  assert.equal(view().attempt.start,started)
  const saved=JSON.parse(JSON.stringify(p.life.passport))
  p.life.passport=restorePassport({...saved,points:140,stamps:CHECKINS.map(q=>q.id),snacks:[1],task:{id:'avenue',next:7}})
  assert.equal(view().title,'福大通')
  assert.equal(view().points,140)
  assert.deepEqual(view().snacks,[1])
  assert.equal(view().attempt.start,started)
  assert.equal(view().task,undefined)
  advance(86400000)
  assert.equal(view().attempt,undefined)
  assert.equal(p.life.passport.attempt,undefined)
})
