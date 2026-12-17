import test from 'node:test'
import assert from 'node:assert/strict'
import {createFace28,headGeometry28,hairGeometry28,eyes28,lips28,pony28} from '../public/face28.mjs'

function verify(m){
 const {name,vertices:v,indices:i,tint}=m
 assert(v instanceof Float32Array&&i instanceof Uint16Array&&tint instanceof Float32Array)
 assert.equal(v.length%6,0);assert.equal(i.length%3,0);assert.equal(tint.length,v.length/2)
 assert(i.length>0&&i.every(x=>x<v.length/6),name+' index')
 assert(v.every(Number.isFinite)&&tint.every(x=>Number.isFinite(x)&&x>=0&&x<2),name+' values')
 for(let n=0;n<v.length;n+=6){
   const len=Math.hypot(v[n],v[n+1],v[n+2])
   assert(Math.abs(len-1)<.0001,name+' normal '+n)
   assert(Math.hypot(v[n+3],v[n+4],v[n+5])<.4,'units')
 }
 return i.length/3
}
test('V2.8 三档头型、六款发型和眼睑网格均可索引，名称唯一，近景逐级细化',()=>{
 const names=new Set()
 const add=m=>{assert(!names.has(m.name));names.add(m.name);return verify(m)}
 for(const female of [false,true]){
   let before=0
   for(let t=0;t<3;t++){
     const n=add(headGeometry28(female,t))
     assert(n>before);before=n
     const hair=new Set()
     for(let style=0;style<3;style++){
       const g=hairGeometry28(female,style,t)
       add(g)
       hair.add(g.vertices.length+':'+g.vertices[3]+':'+g.tint[0])
     }
     assert.equal(hair.size,3)
     assert(add(eyes28(female,false,t))>add(eyes28(female,true,t)))
   }
 }
 for(let t=0;t<3;t++)add(pony28(t))
})
test('V2.8 男女与微笑、平静两种表情均有九档连续张口，唇角维持固定',()=>{
 for(const female of [false,true])for(const smile of [false,true]){
   let previous=1,corner
   for(let step=0;step<=8;step++){
     const m=lips28(female,smile,step)
     verify(m)
     const v=m.vertices
     let low=1
     for(let i=5;i<v.length;i+=6)low=Math.min(low,v[i])
     assert(low<previous&&low>-.03)
     if(step)assert(Math.abs(low-previous)<.002)
     previous=low
     const y=v[4]
     if(corner!==undefined)assert.equal(y,corner)
     corner=y
   }
 }
})
test('V2.8 头型复用资源包，语音与眨眼切换独立，背面不绘制眼口',()=>{
 const used=[],lookups=[]
 const face=createFace28({
   joint:(p,x,y,z)=>({p,x,y,z}),
   getShape:name=>{lookups.push(name);return {name}},
   mesh:m=>(frame)=>used.push([m.name,frame])
 })
 const f=(mouth,blink,back=false)=>face(()=>{},{},{},true,null,'#fff',blink,true,true,true,1,0,back,0,{mouth,tier:1})
 f(0,false);f(0,false)
 assert.equal(lookups.length,5)
 assert.deepEqual(lookups,['head-f-1','hair-f-0-1','eyes-f-open-1','lips-f-smile-0','pony-1'])
 f(.61,true)
 assert.deepEqual(lookups.slice(5),['eyes-f-closed-1','lips-f-smile-5'])
 assert.equal(used.at(-2)[1].z,-.062)
 used.length=0;f(1,false,true)
 assert.deepEqual(used.map(x=>x[0]),['head-f-1','hair-f-0-1','pony-1'])
})
