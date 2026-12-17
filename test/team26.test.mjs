import test from 'node:test'
import assert from 'node:assert/strict'
import {teamAction,teamTick,teamView,teamLeave,teamEvent} from '../lib/team26.mjs'
import {teamPanel,teamHint,teamStops} from '../public/team26.mjs'
import {initLife,lifeAction} from '../lib/life.mjs'
import {dailyAction} from '../lib/daily.mjs'
import {handAction,walkPairs} from '../lib/pair24.mjs'
import {move} from '../public/rules.mjs'
import {spots} from '../public/spots.mjs'
import {places} from '../public/life.mjs'

function setup(n=2){
 const players=Array.from({length:n},(_,i)=>{
   const p={id:'id'+i,name:'同学<'+i+'>',slot:i,x:0,y:i,z:0,az:0,jumpedAt:-Infinity}
   initLife(p,0)
   return p
 })
 const ctx={now:1000,players,room:{},height:()=>0}
 const view=i=>teamView(players[i],ctx)
 const act=(i,action,data={})=>teamAction(players[i],{type:'team',action,id:view(i).mine?.id,...data},ctx)
 function start(kind){
   act(0,'create',{kind})
   const id=view(0).mine.id
   for(let i=1;i<n;i++)act(i,'join',{id})
   act(0,'start')
   return id
 }
 const tick=(ms=50)=>{ctx.now+=ms;teamTick(ctx)}
 return {ctx,players,view,act,tick,start}
}

test('V2.6 同意加入、队长权限、8人上限、开局锁名单和过时消息',()=>{
 const {ctx,players,view,act,tick}=setup(9)
 assert.throws(()=>act(0,'create',{kind:'__proto__'}))
 act(0,'create',{kind:'tour'})
 const id=view(0).mine.id
 assert.ok(!view(1).mine)
 assert.throws(()=>act(0,'start'))
 for(let i=1;i<8;i++)act(i,'join',{id})
 assert.throws(()=>act(8,'join',{id}))
 assert.throws(()=>act(1,'start'))
 assert.throws(()=>act(1,'remove',{to:players[2].id}))
 act(0,'start')
 act(0,'remove',{to:players[7].id})
 assert.throws(()=>act(8,'join',{id}))
 assert.equal(view(0).mine.members.length,7)
 players[0].offline=true;tick()
 assert.equal(view(2).mine,null)
 act(2,'create',{kind:'jog'})
 assert.throws(()=>act(2,'leave',{id}))
 assert.equal(view(2).mine.kind,'jog')
 tick(360001)
 assert.equal(view(2).mine,null)
 assert.ok(players.every(q=>q.life.coins===30))
})

test('V2.6 双人湖畔钓鱼只计组队后同岸的真实渔获，奖励不重放',()=>{
 const {ctx,players,view,act,tick,start}=setup()
 const id=start('fish')
 const [p,q]=players
 const goto=(p,id)=>{const {x,y}=spots.find(s=>s.id===id);Object.assign(p,{x,y})}
 const catchFish=(p,place)=>{
   goto(p,place)
   dailyAction(p,{type:'cast',place},ctx.now,ctx.height)
   ctx.now=p.hook.bite
   dailyAction(p,{type:'reel'},ctx.now,ctx.height)
   teamEvent(p,'fish',ctx);teamEvent(p,'fish',ctx)
   dailyAction(p,{type:'cancelCast'},ctx.now,ctx.height)
   tick()
 }
 catchFish(p,'lake')
 assert.equal(view(0).mine.members[0].value,0)
 goto(q,'lake')
 catchFish(p,'pond')
 assert.equal(view(0).mine.members[0].value,0)
 catchFish(p,'lake')
 assert.equal(view(0).mine.members[0].value,1)
 const orig=p.life.coins
 catchFish(q,'lake')
 assert.equal(view(0).mine,null)
 for(let i=0;i<10;i++){teamEvent(p,'fish',ctx);tick()}
 assert.equal(p.life.coins,orig+6)
 assert.equal(q.life.term.teams,1)
 assert.throws(()=>act(0,'create',{kind:'fish'}))
 tick(90000)
 assert.notEqual(start('fish'),id)
 assert.equal(view(0).mine.members[0].value,0)
})

test('V2.6 结伴跑拒绝瞬移、假输入和骑行，真实牵手可同步完成',()=>{
 const {ctx,players,view,start}=setup()
 start('jog')
 const [a,b]=players,map=new Map(players.map(p=>[p.id,p]))
 for(const player of players)Object.assign(player,{x:80,moving:true,run:true,input:{x:1,y:0,az:0,run:true},inputAt:ctx.now})
 ctx.now+=50;teamTick(ctx)
 for(const player of players)player.bike=true
 ctx.now+=50;for(const p of players)p.x+=.2
 teamTick(ctx)
 for(const p of players){p.bike=false;p.input=null;p.x+=.2}
 ctx.now+=50;teamTick(ctx)
 assert.equal(view(0).mine.members[0].value,0)
 handAction(a,{action:'invite',kind:'hand',to:b.id},map,ctx.now,ctx.height)
 handAction(b,{action:'accept',to:a.id,until:a.pair.until},map,ctx.now,ctx.height)
 for(let i=0;i<410&&view(0).mine;i++){
   ctx.now+=50
   a.inputAt=ctx.now
   a.input={x:1,y:0,az:0,run:true}
   walkPairs(map,.05,ctx.now,ctx.height)
   teamTick(ctx)
 }
 assert.equal(view(0).mine,null)
 assert.ok(players.every(p=>p.life.coins===38&&p.life.term.teams===1))
})

test('V2.6 各自单跑、超出 8 米、有效输入过期均不累计',()=>{
 const {ctx,players,view,start}=setup()
 start('jog')
 const [a,b]=players
 for(let i=0;i<90;i++){
   ctx.now+=50
   for(const p of players){
     p.inputAt=i>=60?0:ctx.now
     p.input={x:1,y:0,az:0,run:p===a||i>=30}
     if(i===30)b.y=20
     if(i===60)b.y=1
     move(p,p.input,.05,ctx.height)
   }
   teamTick(ctx)
 }
 assert.ok(view(0).mine.members.every(m=>m.value===0))
})

test('V2.6 原地标集齐后可继续组队，离开中断计时，少于 2 人解散',()=>{
 const {ctx,players,view,tick,start}=setup(3)
 start('tour')
 teamLeave(players[2],ctx)
 const [a,b]=players
 for(const id of teamStops){
   const {x,y}=places.find(q=>q.id===id)
   for(const p of [a,b])Object.assign(p,{x,y})
   tick()
   if(id==='gate'){
     for(const p of [a,b]){
       lifeAction(p,{type:'use',place:id},ctx.now,ctx.height)
       teamEvent(p,id,ctx)
     }
     tick();assert.equal(view(0).mine.stage,1)
   }else{
     b.x+=20;tick(2300)
     assert.ok(view(0).mine)
     b.x=x;tick();tick(2000)
   }
 }
 assert.equal(view(0).mine,null)
 assert.equal(a.life.coins,42)
 assert.equal(players[2].life.coins,30)
 const next=setup()
 next.start('jog');teamLeave(next.players[1],next.ctx)
 assert.equal(next.view(0).mine,null)
})

test('V2.6 展示转义昵称并输出服务端可识别的加入与开始动作',()=>{
 const {players,view,act}=setup()
 const panel=i=>teamPanel({team:view(i),players},players[i],{
   esc:s=>s.replaceAll('<','&lt;').replaceAll('>','&gt;'),
   btn:(k,v,c,d)=>'['+k+' '+d+']'+v
 })
 act(0,'create',{kind:'tour'})
 assert.ok(panel(1).includes('"join"')&&!panel(1).includes('<0>'))
 act(1,'join',{id:view(0).mine.id})
 assert.ok(panel(0).includes('"start"'))
 assert.ok(!panel(1).includes('"start"'))
 act(0,'start')
 assert.match(teamHint({team:view(1)},players[1]),/东门/)
 assert.ok(panel(1).includes('progress'))
})
