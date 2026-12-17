import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../lib/game.mjs'

test('文字聊天同房可见，限长、限速，开局和回大厅连贯，消息序号区分同毫秒',()=>{
 const room=new Game({code:'123456',mode:'hide'})
 const other=new Game({code:'987654',mode:'free'})
 for(const game of [room,other]){
   game.join({id:'a',name:'阿福'},0)
   game.join({id:'b',name:'小榕'},0)
 }
 const say=(text,at)=>room.action('a',{type:'say',text},at)
 assert.throws(()=>say('   ',0))
 assert.throws(()=>say('好'.repeat(49),0))
 say('校门见',1)
 assert.throws(()=>say('太快了',88))
 for(let i=0;i<12;i++)say('位置'+i,1000+i*1000)
 const messages=room.state('b',12000).messages
 assert.equal(messages.length,12)
 assert.equal(messages.at(-1).text,'位置11')
 assert.equal(other.state('b',12000).messages.length,0)
 room.action('a',{type:'start'},13000)
 say('我藏好了',14500)
 room.action('b',{type:'say',text:'我来找',name:'阿福'},14500)
 const now=room.state('b',14500).messages
 assert.equal(now.length,12)
 assert.equal(now.at(-2).text,'我藏好了')
 assert.equal(now.at(-1).name,'小榕')
 assert.equal(now.at(-2).seq+1,now.at(-1).seq)
 assert.equal(other.state('b',14500).messages.length,0)
 room.action('a',{type:'reset'},15500)
 assert.equal(room.state('b',15500).messages.at(-1).text,'我来找')
})
