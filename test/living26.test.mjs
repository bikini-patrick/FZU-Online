import test from 'node:test'
import assert from 'node:assert/strict'
import {termFrom,freshDay,marketAction,earn,recordStride} from '../lib/market26.mjs'
import {voiceRelay} from '../lib/voice26.mjs'
import {createVoice} from '../public/voice26.mjs'

const now=Date.parse('2026-12-16T23:59:55+08:00')
function player(){
 return {x:0,y:3,hair:0,outfit:0,color:0,inside:'mart',life:{term:termFrom({},now),journal:{food:2,tours:[]},hunger:75,energy:90,mood:75,coins:80}}
}
test('两店验柜台、余额、连点和猫粮上限，按北京时间跨日，只结算一次',()=>{
 const p=player(),t=p.life.term
 const buy=(id,at=now)=>marketAction(p,{action:'shop',id,price:-999},at)
 const claim=at=>marketAction(p,{action:'claim',tab:'today',id:'stop'},at)
 assert.throws(()=>claim(now))
 assert.throws(()=>buy('jasmine'))
 p.x=2.26
 assert.throws(()=>buy('kibble'))
 p.x=0
 buy('kibble')
 assert.throws(()=>buy('kibble',now+500))
 assert.equal(p.life.coins,77)
 assert.equal(p.life.journal.food,4)
 p.life.journal.food=98
 assert.throws(()=>buy('kibble',now+700))
 claim(now+710)
 assert.throws(()=>claim(now+720))
 p.inside='tea'
 buy('jasmine',now+800)
 assert.equal(p.life.coins,75)
 assert.deepEqual(p.life.journal.tours,['mart','tea'])
 assert.equal(t.daily.stop,1)
 assert.equal(p.life.mood,84)
 p.life.coins=1
 assert.throws(()=>buy('jasmine',now+2000))
 assert.equal(p.life.coins,1)
 assert.throws(()=>claim(now+5000))
 assert.equal(p.life.term.daily.stop,0)
})
test('衣橱更新不可部分提交，宿舍配色重选免费，集齐后成就跨日保留',()=>{
 const p=player()
 const wear=o=>marketAction(p,{action:'wear',...o},now)
 assert.throws(()=>wear({outfit:1}))
 p.inside='dorm'
 assert.throws(()=>wear({hair:2,color:6}))
 assert.equal(p.hair,0)
 wear({hair:1,outfit:1,color:3})
 assert.deepEqual([p.hair,p.outfit,p.color],[1,1,3])
 for(const id of [3,1,2,3,0,3])marketAction(p,{action:'theme',id},now)
 assert.equal(p.life.coins,34)
 const claim=at=>marketAction(p,{action:'claim',tab:'badges',id:'decorCount'},at)
 claim(now)
 const fresh=freshDay(p,now+5000)
 assert.equal(fresh.decor,3)
 assert.deepEqual(fresh.owned,[0,1,2,3])
 assert.equal(p.life.coins,44)
 assert.throws(()=>claim(now+5000))
})
test('跑步排除乘车、室内及传送，跨日清除零碎距离和每日收益，保留组队冷却',()=>{
 const p=player()
 Object.assign(p,{moving:true,run:true})
 const walk=x=>recordStride(p,{x,y:3},.2,now)
 walk(1)
 p.inside=''
 p.bike=true
 walk(1)
 p.bike=false
 walk(25)
 assert.equal(p.life.term.daily.steps,0)
 walk(.75);walk(.75)
 assert.equal(p.life.term.daily.steps,1)
 earn(p,'steps',now,999)
 assert.equal(p.life.term.daily.steps,120)
 p.life.term.teamUntil={jog:now+90000,fish:now+900000,tour:1}
 const t=freshDay(p,now+6000)
 assert.deepEqual(t.teamUntil,{jog:now+90000})
 assert.equal(p.partialSteps,0)
 assert.equal(t.daily.steps,0)
 assert.deepEqual(termFrom(t,now+90000).teamUntil,{})
})
test('加入、退出、立即重进的旧语音名单不能打断新会话',()=>{
 const original=globalThis.window
 globalThis.window={addEventListener(){},RTCPeerConnection:class{}}
 let voice
 try{
   const fifo=[],entry={id:'a',game:{},socket:{readyState:1,bufferedAmount:0,send:s=>fifo.push(JSON.parse(s))}}
   const relay=voiceRelay(new Map([['test',entry]]))
   voice=createVoice(m=>relay.receive(entry,m,now,112),m=>assert.fail(m))
   voice.update('a',[{id:'a',name:'小旗'}])
   const fake={isConnected:false,classList:{add(){}}}
   voice.mount(fake)
   const click=name=>fake.onclick({target:{closest:()=>({dataset:{voice:name}})},stopPropagation(){}})
   click('listen');click('leave');click('listen')
   assert.equal(fifo.length,3)
   fifo.forEach(m=>voice.receive(m))
   assert.equal(voice.status().joined,true)
   assert.ok(entry.voice)
   click('leave')
   assert.equal(entry.voice,undefined)
 }finally{
   voice?.reset()
   if(original===undefined)delete globalThis.window
   else globalThis.window=original
 }
})
