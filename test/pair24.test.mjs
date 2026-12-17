import test from 'node:test'
import assert from 'node:assert/strict'
import {on,once} from 'node:events'
import WebSocket from 'ws'
import {Game} from '../lib/game.mjs'
import {maps} from '../public/rules.mjs'
import {createLan} from '../server.mjs'

const hand=(action,to,until)=>({type:'hand',action,to,until})
const input=(x,y)=>({type:'input',x,y,az:Math.atan2(y,x),run:true})
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
function room(map='library'){
  const g=new Game({code:'123456',map})
  for(const [id,gender] of [['a','male'],['b','female'],['c'],['d',{}]])g.join({id,name:id,gender},0)
  return g
}
function link(g,now=100,a='a',b='b'){
  g.action(a,hand('invite',b),now)
  g.action(b,hand('accept',a,now+12000),now+1)
}

test('形象选择、邀请可见范围、单向授权、婉拒、撤回、限频与到期',()=>{
  const g=room()
  assert.deepEqual(g.state('a',0).players.map(p=>p.gender),['male','female','male','male'])
  assert.ok(g.state('a',0).players.every(p=>p.canHold))
  for(const id of ['a','npc-food','missing'])assert.throws(()=>g.action('a',hand('invite',id),0))
  g.action('a',hand('invite','b'),100)
  assert.deepEqual(g.state('a',100).hand,{kind:'outgoing',peer:'b',until:12100,leading:true})
  assert.deepEqual(g.state('b',100).hand,{kind:'incoming',peer:'a',until:12100,leading:false})
  assert.equal(g.state('c',100).hand,null)
  assert.deepEqual(g.state('c',100).players.map(p=>p.canHold),[false,false,true,true])
  assert.ok(g.state('c',100).players.every(p=>!('partner' in p)))
  for(const [actor,action,to] of [['a','accept','b'],['c','accept','a'],['b','accept','c'],['c','invite','b'],['b','invite','a']])
    assert.throws(()=>g.action(actor,hand(action,to,12100),101))
  g.action('b',hand('decline','a',12100),102)
  assert.equal(g.state('a',102).hand,null)
  assert.throws(()=>g.action('a',hand('invite','b'),103),/稍后/)
  g.action('a',hand('invite','b'),5100)
  assert.throws(()=>g.action('b',hand('accept','a',12100),5101),/失效/)
  assert.equal(g.state('b',5101).hand.kind,'incoming')
  g.action('a',hand('leave','b',17100),5102)
  assert.equal(g.state('b',5101).hand,null)
  g.action('a',hand('invite','b'),10100)
  assert.throws(()=>g.action('b',hand('accept','a',22100),22100),/失效/)
  assert.equal(g.state('a',22100).hand,null)
})

test('四个出生点均能自然靠拢，跟随方不能覆盖移动或冲刺，转弯、反向、停止与左右手同步',()=>{
  for(const map of maps){
    const g=room(map.id)
    const initial=g.state('a',0).players
    g.action('b',input(1,0),10)
    g.tick(.05,60)
    const before=g.state('a',60).players
    link(g)
    let previous=g.state('c',102).players
    assert.equal(dist(previous[1],before[1]),0)
    assert.equal(dist(previous[0],initial[0]),0)
    assert.deepEqual(g.state('b',102).hand,{kind:'linked',peer:'a',until:0,leading:false})
    for(let i=1;i<=48;i++){
      const now=102+50*i
      g.action('b',input(1,1),now)
      if(i>13 && i<=35){
        const az=map.az+(i>22?Math.PI:0)
        g.action('a',input(Math.cos(az),Math.sin(az)),now)
      }
      g.tick(.05,now)
      const players=g.state('c',now).players
      const [a,b]=players
      assert.equal(a.partner,'b')
      assert.equal(b.partner,'a')
      assert.equal(a.leading,true)
      assert.equal(b.leading,false)
      assert.equal(a.handSide,-b.handSide)
      assert.ok(!a.canHold&&!b.canHold)
      close(a.az,b.az)
      assert.ok(!a.run && !b.run)
      for(let j=0;j<=1;j++)assert.ok(dist(players[j],previous[j])<=.170001)
      if(i>=13){
        close(dist(a,b),.82)
        close((b.y-a.y)*Math.cos(a.az)-(b.x-a.x)*Math.sin(a.az),a.handSide*.82)
      }
      if(i===22)close(dist(a,initial[0]),9*.17)
      if(i===48)assert.ok(!a.moving&&!b.moving)
      previous=players
    }
    g.action('b',hand('leave','a'),2600)
    g.tick(.1,2700)
    assert.equal(g.state('a',2700).hand,null)
    assert.equal(dist(g.players.get('b'),previous[1]),0)
  }
})

test('两组可并行，不能干预别组，休闲以外模式禁止牵手，寻找者盲态不泄露形象',()=>{
  const g=room()
  link(g,100,'a','d')
  link(g,200,'b','c')
  assert.throws(()=>g.action('d',hand('leave','b'),202))
  g.action('a',hand('leave','d'),203)
  assert.equal(g.state('b',203).hand.peer,'c')
  g.action('a',{type:'settings',mode:'hide'},204)
  assert.equal(g.state('b',204).hand,null)
  assert.ok(g.state('a',204).players.every(p=>!('canHold' in p)))
  assert.throws(()=>g.action('c',hand('invite','d'),205),/校园生活/)
  g.action('a',{type:'start'},206)
  assert.deepEqual(Object.keys(g.state('a',207).players[1]).sort(),['color','id','name','role','score'])
})

test('同场地、步行、可达距离均复核，邀请期间跑远、跳起和骑车不能再接受',()=>{
  for(const change of [g=>g.players.get('b').x+=5,g=>g.action('b',{type:'jump'},105),
    g=>g.action('b',{type:'bike'},105),g=>g.action('b',{type:'enter',place:'study'},105)]){
    const g=room()
    g.action('a',hand('invite','b'),100)
    change(g)
    assert.throws(()=>g.action('b',hand('accept','a',12100),106))
    assert.throws(()=>g.action('c',hand('invite','b'),107))
    assert.equal(g.state('b',108).hand,null)
  }
  const g=room()
  for(const [i,p] of [...g.players.values()].entries())Object.assign(p,{inside:'stacks',x:4,y:i?-1:-3,z:0})
  assert.throws(()=>g.action('a',hand('invite','b'),100),/障碍/)
})

test('室内并肩行走时只有一人会撞墙，整步回退后松手，无人穿墙',()=>{
  const g=room()
  for(const [id,x] of [['a',2],['b',2.82]])Object.assign(g.players.get(id),{inside:'study',x,y:-3.1,z:0,az:Math.PI/2})
  link(g)
  g.action('a',input(0,1),110)
  g.tick(.1,200)
  for(const p of g.state('a',200).players.slice(0,2)){
    assert.ok(!p.partner && !p.moving)
    close(p.y,-3.1)
  }
  assert.match(g.state('b',200).note.text,/松开/)
})

test('牵手时避免占手冲突，成功切换位置或离房立即清理，操作失败保留关系',()=>{
  const g=room()
  link(g)
  for(const type of ['bike','cast','emote','jump','shuttle','lesson','errand','buy']){
    assert.throws(()=>g.action('b',{type,item:'short'},110),/松开/)
  }
  assert.throws(()=>g.action('b',{type:'travel',place:'invalid'},120))
  assert.equal(g.state('b',121).hand.kind,'linked')
  for(const msg of [{type:'travel',place:'study'},{type:'enter',place:'study'},{type:'spawn'},{type:'reset'},{type:'leave'}]){
    const h=room()
    link(h)
    if(msg.type==='leave')h.leave('a',200)
    else h.action('a',msg,200)
    assert.equal(h.state('b',201).hand,null)
  }
})

test('同名邀请可区分，牵手合照保留宿舍明信片与双人状态',()=>{
  const g=room()
  g.join({id:'e',name:'a'},10)
  g.join({id:'f',name:'a'},11)
  assert.deepEqual(g.state('a',12).players.slice(-2).map(p=>p.name),['a·2','a·3'])
  for(const [id,x] of [['a',0],['b',.82]])Object.assign(g.players.get(id),{inside:'dorm',x,y:-3.5,z:0,az:Math.PI/2})
  link(g)
  const photo={type:'errand',action:'photo',az:0,pitch:0,visible:['a','b'],studio:false}
  assert.match(g.action('a',photo,140),/宿舍全家福/)
  assert.equal(g.state('a',160).hand.kind,'linked')
  assert.throws(()=>g.action('b',{type:'errand',action:'start'},170),/松开/)
})

test('局域网两端同步，断线重连保留形象，牵手不自动恢复',async t=>{
  const app=createLan()
  const port=await app.listen(0,'127.0.0.1')
  t.after(()=>app.close())
  const signal=AbortSignal.timeout(8000)
  async function connect(request){
    const socket=new WebSocket('ws://127.0.0.1:'+port+'/play',{origin:'http://127.0.0.1:'+port})
    await once(socket,'open',{signal})
    const messages=on(socket,'message',{signal})
    const send=msg=>socket.send(JSON.stringify(msg))
    const read=async predicate=>{
      while(true){
        const msg=JSON.parse((await messages.next()).value[0])
        if(predicate(msg))return msg
        if(msg.type==='error')assert.fail(msg.message)
      }
    }
    send({...request,restore:true})
    return {socket,send,read,...await read(m=>m.type==='joined')}
  }
  const a=await connect({type:'create',name:'甲',gender:'female'})
  const b=await connect({type:'join',name:'乙',code:a.code,gender:'male'})
  a.send(hand('invite',b.id))
  const invitation=await b.read(m=>m.hand?.kind==='incoming')
  b.send(hand('accept',a.id,invitation.hand.until))
  const state=await a.read(m=>m.hand?.kind==='linked')
  assert.equal(state.players[0].gender,'female')
  assert.equal(state.players[1].partner,a.id)
  await b.read(m=>m.hand?.kind==='linked')
  a.socket.terminate()
  const disconnected=await b.read(m=>m.hand===null && m.players.length===2)
  assert.deepEqual(disconnected.players.map(p=>p.canHold),[false,true])
  b.send(hand('invite',a.id))
  assert.match((await b.read(m=>m.type==='error')).message,/在线/)
  const c=await connect({type:'resume',token:a.token})
  const restored=await c.read(m=>m.type==='state')
  assert.equal(restored.hand,null)
  assert.equal(restored.players[0].gender,'female')
  b.send(hand('invite',c.id))
  await c.read(m=>m.hand?.kind==='incoming')
})
