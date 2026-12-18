import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../lib/game.mjs'
import {notifyPlayer} from '../lib/campus.mjs'

function room(){
 const game=new Game({mode:'free',code:'123456'})
 for(const id of ['a','b'])game.join({id,name:id},0)
 return game
}
function rental(){
 const game=room()
 game.action('a',{type:'buy',item:'short'},0)
 game.action('b',{type:'buy',item:'umbrella'},0)
 return game
}

test('同帧自动还车与首次共伞按触发顺序合并，其他玩家和后来者看不到',()=>{
 const g=rental()
 g.tick(.05,89950)
 assert.equal(g.state('a',89950).note,undefined)
 g.action('a',{type:'sky',weather:'rain'},89999)
 g.tick(.05,90000)
 const view=g.state('a',90000)
 assert.equal(g.players.get('a').sheltered,true)
 assert.equal(g.players.get('a').bike,false)
 assert.deepEqual(view.note,{seq:2,text:'短租到期 · 已自动还车 · 共撑一把伞 · 不再淋雨'})
 assert.deepEqual(view.notes,[view.note])
 g.join({id:'c',name:'新同学'},90001)
 for(const id of ['b','c']){
   const other=g.state(id,90001)
   assert.equal(other.note,undefined)
   assert.equal(other.notes,undefined)
   assert.doesNotMatch(JSON.stringify(other),/短租到期|共撑一把伞/)
 }
})

test('闭馆广播和自习结算同帧发生，下一帧不重复生成通知',()=>{
 const g=room()
 g.action('a',{type:'enter',place:'study'},0)
 Object.assign(g.players.get('a'),{x:0,y:3})
 g.action('a',{type:'lesson',action:'study'},100)
 g.action('a',{type:'sky',hour:21.49},3600)
 g.tick(.05,4050)
 g.tick(.05,4100)
 const view=g.state('a',4100)
 assert.equal(view.bell,4100)
 assert.equal(view.note.seq,2)
 assert.match(view.note.text,/图书馆即将闭馆.* · 自习 · 学分 \+1/)
 g.tick(.05,4150)
 assert.deepEqual(g.state('a',4150).notes,[view.note])
})

test('相隔 50ms 的两次通知独立保留，构造但未发出的快照不消费通知',()=>{
 const g=rental()
 g.action('a',{type:'sky',weather:'rain'},89949)
 g.tick(.05,89950)
 const skipped=g.state('a',89950)
 g.tick(.05,90000)
 const next=g.state('a',90000)
 assert.deepEqual(skipped.note,{seq:1,text:'共撑一把伞 · 不再淋雨'})
 assert.deepEqual(skipped.notes,[skipped.note])
 assert.deepEqual(next.note,{seq:2,text:'短租到期 · 已自动还车'})
 assert.deepEqual(next.notes,[skipped.note,next.note])
})

test('空通知不占序号，队列满后仅保留最近八组',()=>{
 const p={}
 for(const text of [undefined,null,'','  ',false])notifyPlayer(p,text,0)
 assert.equal(p.note,undefined)
 for(let i=1;i<=12;i++)notifyPlayer(p,'提示'+i,i*50)
 notifyPlayer(p,'补充',600)
 assert.deepEqual(p.notes.map(n=>n.seq),[5,6,7,8,9,10,11,13])
 assert.deepEqual(p.notes.at(-1),{seq:13,text:'提示12 · 补充'})
})
