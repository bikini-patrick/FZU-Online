import assert from 'node:assert/strict'
import test from 'node:test'
import {Game} from '../lib/game.mjs'
import {voiceRelay} from '../lib/voice26.mjs'

function setup(n=3){
  const game=new Game(), sessions=new Map(), relay=voiceRelay(sessions)
  const entries=Array.from({length:n},(_,i)=>{
    const id='p'+i, inbox=[]
    game.join({id,name:'玩家'+i},0)
    const socket={readyState:1,bufferedAmount:0,send:s=>inbox.push(JSON.parse(s))}
    const e={id,game,inbox,socket}
    sessions.set(id,e)
    return e
  })
  const send=(i,m)=>relay.receive(entries[i],m,1000,200)
  const join=(i,channel='nearby',joinSeq=1)=>send(i,{action:'join',channel,joinSeq})
  const team=(i,action,id,to)=>game.action(entries[i].id,{type:'team',action,id,to,kind:'tour'},1000)
  const move=(i,x,y=0,inside=null)=>Object.assign(game.players.get(entries[i].id),{x,y,inside})
  const last=i=>entries[i].inbox.at(-1)
  return {game,entries,send,join,team,move,last,refresh:(now=1000)=>relay.refresh(now)}
}

test('附近语音按真实位置及室内楼层配对，越界返回更换链路并拒绝过时协商',()=>{
  const {entries:[a,b,c],send,join,move,last,refresh}=setup()
  move(0,0);move(1,20);move(2,21)
  join(0);join(1)
  const first=last(0).members[1]
  assert.equal(first.name,'玩家1')
  assert.equal(first.distance,20)
  assert.equal(first.link,last(1).members[1].link)
  assert.equal(last(2),undefined)
  const m={action:'signal',session:a.voice.session,to:b.id,toSession:b.voice.session,
    link:first.link, candidate:{candidate:'candidate:1 1 udp 1234 127.0.0.1 1234 typ host'}}
  send(0,{...m,from:c.id,unwanted:true})
  assert.equal(last(1).from,a.id)
  assert.equal(last(1).unwanted,undefined)
  const count=b.inbox.length
  send(0,{...m,description:{type:'offer',sdp:'m=video 9 RTP/AVP 96'},candidate:null})
  assert.equal(last(0).action,'error')
  send(0,{...m,toSession:'stale'})
  move(1,20.01)
  send(0,m)
  assert.deepEqual(b.inbox.slice(count).map(m=>m.action),['roster'])
  assert.equal(last(0).members.length,1)
  move(1,19.9);refresh()
  assert.notEqual(last(1).members[1].link,first.link)
  move(1,0,0,'foyer');refresh()
  assert.equal(last(0).members.length,1)
  move(0,0,0,'gallery');refresh()
  assert.equal(last(0).members.length,1)
  move(1,0,0,'gallery');refresh()
  const returned=last(1)
  assert.equal(returned.members.length,2)
  assert.notEqual(first.link,returned.members[1].link)
  send(0,m)
  assert.equal(last(1),returned)
  send(0,{...m,link:returned.members[1].link})
  assert.equal(last(1).action,'signal')
  send(0,{action:'leave',session:a.voice.session,joinSeq:1})
  join(0,'nearby',2)
  send(0,{action:'leave',session:m.session,joinSeq:1})
  assert.equal(a.voice.joinSeq,2)
  assert.notEqual(a.voice.session,m.session)
})

test('组队只认可服务器成员，跨地点不串组，移除、解散或到期均关麦并退出',()=>{
  const {game,entries,team,join,move,last,refresh,send}=setup(5)
  const [a,b,c,d,e]=entries
  team(0,'create')
  const id=game.voiceTeam(a.id,1000)
  team(1,'join',id)
  team(2,'create')
  send(3,{action:'join',channel:'team',team:id,joinSeq:42})
  assert.equal(last(3).fatal,true)
  assert.equal(last(3).joinSeq,42)
  assert.equal(d.voice,undefined)
  move(1,0,0,'gallery')
  move(0,150,250)
  join(0,'team');join(1,'team');join(2,'team');join(3);join(4)
  assert.equal(last(0).channel,'team')
  assert.deepEqual(last(0).members.map(p=>p.id),[a.id,b.id])
  assert.deepEqual(last(2).members.map(p=>p.id),[c.id])
  assert.deepEqual(last(3).members.map(p=>p.id),[d.id,e.id])
  const originalSession=b.voice.session
  team(0,'remove',id,b.id);refresh()
  assert.equal(last(1).fatal,true)
  assert.equal(last(1).session,originalSession)
  assert.equal(b.voice,undefined)
  assert.equal(last(0).members.length,1)
  team(1,'join',id);join(1,'team',2)
  team(0,'leave',id);refresh()
  assert.equal(a.voice,undefined)
  assert.equal(b.voice,undefined)
  assert.equal(last(1).joinSeq,2)
  refresh(361000)
  assert.equal(c.voice,undefined)
  assert.equal(last(2).fatal,true)
  assert.equal(d.voice.channel,'nearby')
})

test('50 位同地点玩家仅建立对称、有上限的直连，静止时不反复发名单',()=>{
  const {entries,move,join,refresh,last}=setup(50)
  for(let i=0;i<50;i++){move(i,0);join(i)}
  for(let i=0;i<50;i++){
    const {members}=last(i)
    assert.ok(members.length>1&&members.length<=8)
    for(const p of members.slice(1)){
      const other=entries.findIndex(q=>q.id===p.id)
      assert.ok(p.link)
      assert.equal(last(other).members.find(q=>q.id===entries[i].id)?.link,p.link)
    }
  }
  const counts=entries.map(e=>e.inbox.length)
  for(let i=0;i<20;i++)refresh(1100+i*100)
  assert.deepEqual(entries.map(e=>e.inbox.length),counts)
})

test('连续按住说话可及时关麦，过量开麦强制退出只影响本人',()=>{
  const {entries:[a,b],send,join,last}=setup(2)
  join(0);join(1)
  const toggle=muted=>send(0,{action:'mute',session:a.voice.session,muted})
  for(let i=0;i<24;i++){
    toggle(false);assert.equal(last(1).members[1].muted,false)
    toggle(true);assert.equal(last(1).members[1].muted,true)
  }
  toggle(false)
  assert.equal(last(0).fatal,true)
  assert.equal(a.voice,undefined)
  assert.equal(last(1).members.length,1)
  assert.equal(b.voice.channel,'nearby')
})
