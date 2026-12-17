import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {npcs,places,wildlife} from '../public/life.mjs'
import {spots} from '../public/spots.mjs'
import {campusHeight,entrances,outside} from '../public/entrances.mjs'
import {animalRenderer} from '../public/animals.mjs'

const grid=gunzipSync(readFileSync(new URL('../public/assets/nav.bin',import.meta.url)))
const height=campusHeight((x,y)=>{
 const v=grid[Math.floor((y+1024)*4)*8192+Math.floor((x+1024)*4)]
 return v===255?-1:v/10
})
const actors=(player,opts={},time=7)=>npcs(time,height,{hour:12,quality:3,player,...opts}).filter(a=>a.ambient)

test('V2.5 饭点在两座食堂侧边排队，夜间散去，雨中伞距不重叠',()=>{
 for(const door of entrances.filter(d=>['food','rose'].includes(d.id))){
   const p=outside(door,10,0)
   for(const weather of ['rain','sunny']){
     const people=actors(p,{weather})
     const queue=people.filter(a=>a.activity==='queue')
     assert.ok(queue.length>=4)
     assert.ok(queue.every(a=>!a.moving&&a.umbrella===(weather==='rain')))
     assert.ok(queue.every(a=>Math.abs((a.x-door.x)*door.s-(a.y-door.y)*door.c)>3))
     assert.equal(actors(p,{weather,hour:14}).filter(a=>a.activity==='queue').length,0)
     assert.equal(actors(p,{weather,hour:1}).filter(a=>!a.car).length,0)
   }
 }
})

test('V2.5 动态行人和 4 类车流按同房时间重放，保留原任务与低档预算',()=>{
 const activities=new Set()
 for(const p of places){
   for(let i=0;i<180;i++){
     const opts={hour:i%2?7:16,quality:i%4},time=1700000000+i*.78
     const a=actors(p,opts,time)
     assert.ok(a.length<=[3,6,11,16][opts.quality])
     assert.equal(new Set(a.map(q=>q.id)).size,a.length)
     if(!i)assert.deepEqual(a,actors(p,opts,time))
     for(const [j,o] of a.entries()){
       assert.ok(Number.isFinite(o.az)&&o.z>=0&&o.z===height(o.x,o.y))
       assert.ok(Math.hypot(p.x-o.x,p.y-o.y)>=o.size+.46)
       assert.ok(a.slice(0,j).every(b=>Math.hypot(b.x-o.x,b.y-o.y)>=o.size+b.size))
       activities.add(o.activity)
     }
   }
 }
 assert.ok(['bike','ebike','shuttle','car','walk','jog'].every(n=>activities.has(n)))
 assert.equal(npcs(30,height).length,places.length)
 assert.equal(actors({inside:'study'}).length,0)
})

test('V2.5 白鹭避雨，鱼在水面，流浪猫在步行网格，姿态有限',()=>{
 let pieces=0
 function part(root,...args){
   assert.ok(args.filter(x=>typeof x==='number').every(Number.isFinite))
   pieces++
 }
 function joint(root,...args){
   assert.ok(args.every(Number.isFinite))
   return []
 }
 const pets=animalRenderer(joint,part,part,part,part,part,part)
 for(const s of spots){
   const eye=[s.x,s.y,2]
   for(let t=0;t<15;t+=.5){
     const group=wildlife(t,height,eye,{hour:12,quality:2})
     assert.ok(group.some(a=>a.kind==='egret'))
     const target=s.kind==='fish'?'fish':'stray'
     const targetGroup=group.filter(a=>a.kind===target)
     assert.ok(targetGroup.length>=1,s.id+' '+t)
     for(const a of targetGroup)assert.equal(height(a.x,a.y)<0,target==='fish')
     assert.ok(!wildlife(t,height,eye,{hour:12,weather:'rain'}).some(a=>a.kind==='egret'))
     pets.wildlife(group,t,eye,2)
   }
 }
 assert.ok(pieces>1000)
})
