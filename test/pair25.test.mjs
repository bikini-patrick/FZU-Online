import test from 'node:test'
import assert from 'node:assert/strict'
import {on,once} from 'node:events'
import WebSocket from 'ws'
import {Game} from '../lib/game.mjs'
import {createLan} from '../server.mjs'
import {duoLabels,handPanel} from '../public/social24.mjs'
import {maps} from '../public/rules.mjs'
import {indoorHeight} from '../public/life.mjs'

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' ≠ '+y)
const hand=(action,to,kind,until=12100)=>({type:'hand',action,to,kind,until})
const input=(az,run=true)=>({type:'input',x:Math.cos(az),y:Math.sin(az),az,run})
function room(map='library'){
  const g=new Game({map,code:'123456'})
  g.join({name:'阿明',id:'a',hair:1,outfit:2},0)
  g.join({name:'莉莉',id:'b',gender:'female',hair:2,outfit:1},0)
  g.join({name:'<叶子>',id:'c',hair:{},outfit:3},0)
  return g
}
function link(g,kind){
  g.action('a',hand('invite','b',kind),100)
  assert.equal(g.state('b',101).hand.duo??'hand',kind)
  assert.equal(g.state('c',101).hand,null)
  assert.throws(()=>g.action('c',hand('accept','a'),102))
  // 客户端确认时即便伪造另一类型，服务器也只允许运行受邀的动作。
  g.action('b',hand('accept','a',kind==='ride'?'picture':'ride'),103)
  for(let i=1;i<=28;i++)g.tick(.05,103+50*i)
  const [a,b]=g.state('a',1504).players
  assert.equal(a.duo,kind)
  assert.equal(b.duo,kind)
  assert.equal(a.pairing,false)
  assert.equal(b.pairing,false)
  return [a,b]
}

test('造型边界、互动按钮、拒绝非法类型、重放与代答',()=>{
 const g=room()
 const state=g.state('a',10),me=state.players[0]
 assert.deepEqual(state.players.map(a=>[a.hair,a.outfit]),[[1,2],[2,1],[0,0]])
 const out=handPanel(state,me,{esc:t=>t.replaceAll('<','&lt;'),btn:(act,text,style,data)=>text+' '+JSON.parse(data).kind+' '},true)
 for(const kind of Object.keys(duoLabels))assert.ok(out.includes(kind))
 assert.ok(!out.includes('<叶子>'))
 for(const k of [null,'constructor','__proto__','a',1,{}])assert.throws(()=>g.action('a',hand('invite','b',k),90),/有效/)
 g.action('a',hand('invite','b','hug'),100)
 assert.throws(()=>g.action('b',hand('accept','a','hug',12103),105),/失效/)
 g.action('b',hand('decline','a'),120)
 assert.throws(()=>g.action('b',hand('accept','a'),130),/失效/)
 assert.equal(g.state('a',131).hand,null)
})

test('四个地图的五种固定姿态均能平滑靠拢、双向撤销；站位和面对方向符合模型',()=>{
 for(const map of maps)for(const [kind,gap] of Object.entries({highfive:.83,shake:.79,hug:.39,bench:.82,picture:.82})){
   const g=room(map.id)
   const [a,b]=link(g,kind)
   close(dist(a,b),gap)
   close(Math.cos(a.az-b.az),gap<.82||gap===.83?-1:1)
   if(gap!==.82)close((b.x-a.x)*Math.cos(a.az)+(b.y-a.y)*Math.sin(a.az),gap)
   g.action('a',input(1),1600)
   g.action('b',input(-1),1600)
   g.tick(.1,1700)
   close(dist(g.players.get('a'),a),0)
   close(dist(g.players.get('b'),b),0)
   assert.throws(()=>g.action('a',{type:'unstuck'},1750),/结束/)
   g.action('b',hand('leave','a'),1800)
   assert.equal(g.state('a',1801).hand,null)
 }
})

test('主动牵手跑、共伞、跟随、体力耗尽降速，队员控制不覆盖带路者',()=>{
 for(const kind of ['hand','follow']){
   const g=room()
   g.action('b',{type:'buy',item:'umbrella'},50)
   g.action('a',{type:'sky',weather:'rain'},60)
   const [a,b]=link(g,kind)
   assert.equal(a.umbrella,kind==='hand')
   assert.equal(b.umbrella,kind==='follow')
   if(kind==='hand')assert.ok(a.sharedUmbrella)
   g.action('a',input(a.az),1600)
   g.action('b',input(a.az+Math.PI),1601)
   g.tick(.1,1700)
   const [first,second]=g.state('a',1701).players
   assert.ok(first.run&&second.run)
   close(dist(a,first),.65)
   close(dist(first,second),kind==='hand'?.82:1.32)
   if(kind==='follow')close((first.x-second.x)*Math.cos(first.az)+(first.y-second.y)*Math.sin(first.az),1.32)
   g.players.get('b').life.energy=0
   g.tick(.1,1800)
   close(dist(first,g.players.get('a')),.34)
   assert.equal(g.players.get('a').run,false)
 }
})

test('后座位移、租金只扣一次、日卡、下车与断线清理',()=>{
 for(const day of [true,false]){
   const g=room()
   if(day)g.action('a',{type:'buy',item:'day'},10)
   const [a,b]=link(g,'ride')
   assert.ok(a.bike&&!b.bike&&b.passenger)
   assert.equal(g.state('a',1510).life.coins,day?18:27)
   assert.equal(g.state('b',1510).life.coins,30)
   assert.throws(()=>g.action('b',hand('accept','a'),1511))
   for(let i=0;i<25;i++){
     const t=1600+i*50
     g.action('a',{type:'input',az:0,x:i>16?.6:0,y:1,run:true},t)
     g.tick(.05,t+1)
     const [driver,rider]=g.state('a',t+2).players
     close(dist(driver,rider),.7)
     close(driver.az,rider.az)
     close((driver.x-rider.x)*Math.cos(driver.az)+(driver.y-rider.y)*Math.sin(driver.az),.7)
   }
   assert.ok(dist(a,g.players.get('a'))>2)
   if(day)g.connection('a',false,3000)
   else g.action('a',hand('leave','b'),3000)
   assert.equal(g.state('b',3001).hand,null)
   assert.equal(g.players.get('a').bike,false)
   assert.equal(g.players.get('a').speed,0)
 }
})

test('室内和余额不足拒绝骑行，操作失败不发生扣款或位移',()=>{
 const g=room()
 g.players.get('a').life.coins=2
 assert.throws(()=>g.action('a',hand('invite','b','ride'),100),/余额/)
 g.players.get('a').life.coins=3
 g.action('a',hand('invite','b','ride'),100)
 g.players.get('a').life.coins=1
 assert.throws(()=>g.action('b',hand('accept','a'),102),/余额/)
 assert.equal(g.players.get('a').life.coins,1)
 g.action('a',hand('leave','b'),103)
 for(const who of ['a','b'])g.action(who,{type:'enter',place:'study'},110)
 assert.throws(()=>g.action('a',hand('invite','b','ride'),5200),/室外/)
})

test('脱困只退到附近空地，室内不跳楼层，不能在比赛和任务中滥用',()=>{
 const g=room(),a=g.players.get('a')
 const before={...a}
 assert.match(g.action('a',{type:'unstuck',x:1024,y:1024},10),/空地/)
 close(dist(a,before),1.15)
 assert.throws(()=>g.action('a',{type:'unstuck'},50),/稍后/)
 for(const key of ['job','sessionLesson','tray','hook','bike']){
   a[key]=key==='hook'?{bite:8800,at:8200}:{}
   assert.throws(()=>g.action('a',{type:'unstuck'},8500))
   a[key]=null
 }
 Object.assign(a,{inside:'stacks',x:6.34,y:-4.15,z:0})
 g.action('a',{type:'unstuck'},8500)
 assert.equal(a.inside,'stacks')
 assert.ok(indoorHeight(a.x,a.y,a.inside)>=0)
 Object.assign(a,{inside:'stacks',x:4,y:-2,z:0})
 assert.match(g.action('a',{type:'unstuck'},17000),/入口/)
 close(a.x,0);close(a.y,-4)
 for(const mode of ['hunt','hide','race']){
   g.action('a',{type:'settings',mode},25000)
   assert.throws(()=>g.action('a',{type:'unstuck'},26000),/校园生活/)
 }
})

test('局域网压缩与无扩展客户端同房，发型与服饰仍完整同步',async t=>{
 const app=createLan()
 const port=await app.listen(0,'127.0.0.1')
 t.after(()=>app.close())
 const origin='http://127.0.0.1:'+port
 const signal=AbortSignal.timeout(5000)
 async function peer(flag,request){
   const socket=new WebSocket('ws://127.0.0.1:'+port+'/play',{origin,perMessageDeflate:flag})
   await once(socket,'open',{signal})
   assert.equal(socket.extensions.includes('permessage-deflate'),flag)
   const data=on(socket,'message',{signal})
   const next=async predicate=>{
     while(true){
       const m=JSON.parse((await data.next()).value[0])
       if(m.type==='error')assert.fail(m.message)
       if(predicate(m))return m
     }
   }
   socket.send(JSON.stringify(request))
   return {socket,next,...await next(m=>m.type==='joined')}
 }
 const a=await peer(true,{type:'create',name:'甲',hair:2,outfit:1})
 const b=await peer(false,{type:'join',name:'乙',hair:1,outfit:2,code:a.code})
 for(const peer of [a,b]){
   const state=await peer.next(m=>m.type==='state'&&m.players.length===2)
   assert.deepEqual(state.players.map(p=>[p.hair,p.outfit]),[[2,1],[1,2]])
 }
})

test('后座尚未到位时若靠拢受阻，双方不扣费。已就座乘车不按步行消耗体力',()=>{
 const g=room()
 const a=g.players.get('a'),b=g.players.get('b')
 Object.assign(a,{x:281.7115366384728,y:142.2737692219489,z:.8,az:.7676766338823375})
 Object.assign(b,{x:284.05151017658255,y:143.71842275859575,z:.8})
 g.action('a',hand('invite','b','ride'),100)
 g.action('b',hand('accept','a'),101)
 for(let k=1;k<=25;k++)g.tick(.05,101+50*k)
 assert(!a.pair&&!b.pair&&!a.bike);assert.equal(a.life.coins,30);assert(!a.ridePaid)
 const h=room()
 link(h,'ride')
 for(let k=0;k<=400;k++){
   const t=1600+k*50
   h.action('a',{type:'input',x:1,y:.3,az:0,run:false},t)
   h.tick(.05,t+50)
 }
 assert(h.players.get('b').pair)
 assert.equal(h.players.get('b').life.energy,80)
 assert.equal(h.players.get('a').life.coins,27)
})
