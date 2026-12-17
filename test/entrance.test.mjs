import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {entrances,doorAt,campusHeight,isDining,outside} from '../public/entrances.mjs'
import {places,destinations} from '../public/life.mjs'
import {lessonAction,lessonTick} from '../lib/lessons.mjs'
import {initLife,lifeAction} from '../lib/life.mjs'
import {Game} from '../lib/game.mjs'
import {move} from '../public/rules.mjs'

const nav=gunzipSync(readFileSync(new URL('../public/assets/nav.bin',import.meta.url)))
function sample(x,y){
  const z=nav[Math.floor((y+1024)*4)*8192+Math.floor((x+1024)*4)]
  return z===255?-1:z*.1
}
const height=campusHeight(sample)
const floors={food:2,rose:2,study:5,dorm:.1,class:4.1,jinjiang:.4}
const locate=(p,d)=>Math.hypot(p.x-d.x,p.y-d.y)

for(const d of entrances)test(destinations.find(q=>q.id===d.id).name+' 从地图点直行到门前，出楼向外走回低地',()=>{
  for(const run of [false,true]){
    const g=new Game({code:'123456',mode:'free',now:0})
    g.join({id:'a',name:'小旗',color:0},0)
    const p=g.players.get('a')
    let t=0
    const action=(type,place)=>g.action('a',{type,place},t)
    function forward(az){
      g.action('a',{type:'input',az,x:Math.cos(az),y:Math.sin(az),run},t)
      t+=50
      g.tick(.05,t)
      assert(p.moving,'中途停在 '+[p.x,p.y,p.z])
      assert.equal(p.z,height(p.x,p.y))
    }
    action('travel',d.id)
    if(d.id!=='rose'){
      // 快捷入口往返也要恢复同一朝向。
      const a=[p.x,p.y,p.az]
      action('enter',d.id);action('exit')
      assert.deepEqual([p.x,p.y,p.az],a)
    }
    const az=p.az
    for(let n=0;n<560 && (!doorAt(p)||p.z<floors[d.id]-.35);n++)forward(az)
    assert.equal(doorAt(p)?.id,d.id)
    assert(p.z>=floors[d.id]-.35)
    action('enter',d.id)
    assert.equal(p.inside,d.id==='jinjiang'?'foyer':d.id)
    if(['study','jinjiang'].includes(d.id))action('floor')
    action('exit')
    assert.equal(doorAt(p)?.id,d.id)
    assert.equal(p.z,height(p.x,p.y))
    assert(Math.cos(p.az-d.az)<-.99)
    const out=p.az
    for(let i=0;i<350 && locate(p,d)<(d.id==='study'?42:14);i++)forward(out)
    assert(p.z<=.4)
  }
})

test('两食堂前道路、楼梯、平台连续，左右各四列双向快走且不跨越边栏',()=>{
  for(const d of entrances.filter(d=>isDining(d.id))){
    for(const side of [-4.6,-3,-2,-1,0,1,2,3,4.6]){
      const p=outside(d,12.2,side)
      p.z=height(p.x,p.y)
      assert.equal(doorAt(p),d)
      for(const sign of [1,-1]){
        for(let i=0;i<32;i++){
          const prev=p.z
          move(p,{x:sign*d.c,y:sign*d.s,az:d.az,run:true},.05,height)
          assert(p.moving)
          assert.equal(doorAt(p),d)
          assert(Math.abs(prev-p.z)<.24)
          // 玫瑰园前绿带较路缘低 10 cm，只要求台阶和平台本身单调。
          const depth=(d.x-p.x)*d.c+(d.y-p.y)*d.s
          if(depth<9)assert(sign*(p.z-prev)>-.01)
          else assert(p.z===.1||p.z===0)
        }
        assert.equal(p.z,sign===1?2:.1)
      }
    }
    for(const side of [-1,1]){
      const p=outside(d,5.8,side*4.5)
      p.z=height(p.x,p.y)
      for(let i=0;i<40;i++)move(p,{x:side*d.s,y:-side*d.c,run:true},.05,height)
      assert(Math.abs((p.x-d.x)*d.s-(p.y-d.y)*d.c)<6)
      assert(p.z>0)
    }
  }
})

test('入口不延伸至后墙或两侧，不在门前不得远程进楼或跨楼使用',()=>{
  for(const d of entrances){
    const p={}
    initLife(p,0)
    for(const [depth,side] of [[d.id==='dorm'?-10:-2,0],[3,d.half+1],[3,-d.half-1],[d.front+3,0]]){
      Object.assign(p,outside(d,depth,side))
      assert.equal(doorAt(p),undefined)
      assert.throws(()=>lifeAction(p,{type:'enter',place:d.id},0,height))
    }
    Object.assign(p,outside(d))
    assert.throws(()=>lifeAction(p,{type:'enter',place:d.id==='food'?'rose':'food'},0,height))
  }
})

test('两食堂独立拼桌和请客，简餐与点餐共用冷却和八项足迹',()=>{
  const players=['food','rose','rose'].map((id,i)=>{
    const p={id:String(i)}
    initLife(p,0)
    lifeAction(p,{type:'travel',place:id},0,height)
    lifeAction(p,{type:'enter',place:id},0,height)
    Object.assign(p,{x:0,y:3})
    return p
  })
  const ctx={players,now:0,hour:12,weather:'sunny',random:()=>.66,notify:()=>{}}
  const order=p=>lessonAction(p,{action:'order',dish:'shaomai'},ctx)
  for(const p of players){
    lifeAction(p,{type:'use'},0,height,players)
    ctx.now=100
    assert.throws(()=>order(p),/请稍候再试/)
  }
  ctx.now=3100
  for(const p of players){
    order(p)
    lessonAction(p,{action:'eat'},ctx)
  }
  const [west,east,friend]=players
  assert(!west.sessionLesson.shared)
  assert(east.sessionLesson.shared&&friend.sessionLesson.shared)
  assert.throws(()=>lessonAction(east,{action:'treat',id:west.id},ctx),/同桌/)
  lessonAction(east,{action:'treat',id:friend.id},ctx)
  ctx.now=6200
  for(const p of players){
    lessonTick(p,ctx)
    assert.deepEqual(p.life.done,['food'])
    assert.throws(()=>order(p),/请稍候再试/)
  }
  assert.equal(places.length,8)
})
