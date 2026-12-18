import {createDecoder} from '../public/network40.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as pause} from 'node:timers/promises'
import WebSocket from 'ws'
import {createLan} from '../server.mjs'
import {nearby,handPanel} from '../public/social24.mjs'

test('8 个 WebSocket 同房，4 对牵手同步、互不串线，独立解散',async t=>{
  const server=createLan()
  const port=await server.listen(0,'127.0.0.1')
  t.after(()=>server.close())
  const origin='http://127.0.0.1:'+port, players=[], errors=[]
  const until=async test=>{
    const end=Date.now()+8000
    while(!test()){
      assert.deepEqual(errors,[])
      if(Date.now()>end)assert.fail('没有收到预期状态 '+test)
      await pause(20)
    }
  }
  for(let i=0;i<8;i++){
    const ws=new WebSocket(origin.replace('http','ws')+'/play',{origin})
    const decode=createDecoder()
    const player={send:m=>ws.send(JSON.stringify(m))}
    ws.on('message',data=>{
      const m=decode(JSON.parse(data))
      if(m.type==='state')player.state=m
      if(m.type==='joined'){player.id=m.id;player.code=m.code}
      if(m.type==='error')errors.push(m.message)
    })
    await once(ws,'open')
    player.send({type:i?'join':'create',code:players[0]?.code,gender:i%2?'male':'female',
      name:i===2?'<小榕>':'同行同学',color:i%6})
    await until(()=>player.id)
    players.push(player)
  }
  await until(()=>players.every(p=>p.state?.players.length===8))
  const initial=players[0].state, self=initial.players[0]
  assert.equal(nearby(initial,self).length,7)
  const buttons=handPanel(initial,self,{btn:(k,title)=>title,esc:t=>t.replaceAll('<','&lt;').replaceAll('>','&gt;')},true)
  assert(!buttons.includes('<小榕>'))
  assert(buttons.includes('&lt;小榕&gt;'))
  const pairs=[[0,7],[1,2],[3,4],[5,6]]
  for(const [a,b] of pairs)players[a].send({type:'hand',action:'invite',to:players[b].id})
  await until(()=>pairs.every(([a,b])=>players[b].state.hand?.kind==='incoming'&&players[b].state.hand.peer===players[a].id))
  for(const [a,b] of pairs)players[b].send({type:'hand',action:'accept',to:players[a].id,until:players[b].state.hand.until})
  const together=(view,a,b)=>{
    const first=view.players[a],second=view.players[b]
    return first.partner===second.id&&second.partner===first.id&&first.leading&&!second.leading&&
      Math.abs(Math.hypot(first.x-second.x,first.y-second.y)-.82)<.015
  }
  await until(()=>players.every(p=>pairs.every(([a,b])=>together(p.state,a,b))))
  assert(players.every(p=>p.state.hand.kind==='linked'))
  for(const [a] of pairs)players[a].send({type:'input',x:Math.cos(self.az),y:Math.sin(self.az),az:self.az})
  await until(()=>players.every(p=>p.state.players.every(q=>q.moving)))
  for(const [a] of pairs)players[a].send({type:'input',x:0,y:0,az:self.az})
  players[7].send({type:'hand',action:'leave',to:players[0].id})
  await until(()=>players.every(p=>p.state.players.filter(q=>q.partner).length===6))
  for(const p of players)assert(pairs.slice(1).every(([a,b])=>together(p.state,a,b)))
  for(const [a,b] of pairs.slice(1))players[a].send({type:'hand',action:'leave',to:players[b].id})
  await until(()=>players.every(p=>!p.state.hand&&p.state.players.every(q=>!q.partner)))
  assert.deepEqual(errors,[])
})
