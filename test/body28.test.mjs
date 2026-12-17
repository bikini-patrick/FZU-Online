import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bodyShapes28,skeleton28,placements28,bends28,floorOffset28} from '../public/body28.mjs'

const id=[1,0,0, 0,1,0, 0,0,1, 0,0,0]
const close=(a,b,delta=1e-6)=>assert.ok(Math.abs(a-b)<delta,a+' vs '+b)
const apply=(f,v)=>[0,1,2].map(i=>v[0]*f[i]+v[1]*f[3+i]+v[2]*f[6+i]+f[9+i])

test('V2.8 · 三档人物网格有独立标识，混合权重归一，复用相同 GLB 网格',()=>{
 const names=new Set()
 let previous=0
 for(const t of [0,1,2]){
   const shapes=bodyShapes28(t)
   assert.equal(Object.keys(shapes).length,6)
   const lookup=new Map(Object.values(shapes).map(g=>[g.name,g]))
   const again=bodyShapes28(t,name=>lookup.get(name))
   let total=0
   for(const [k,g] of Object.entries(shapes)){
     assert.equal(again[k],g)
     assert.equal(g.name,k+'-'+t)
     assert(!names.has(g.name))
     names.add(g.name)
     const n=g.vertices.length/6
     assert.equal(g.tint.length,n*3)
     assert(g.tint.every(a=>a>0&&Number.isFinite(a)))
     assert(g.vertices.every(Number.isFinite))
     for(let j=0;j<n;j++)close(Math.hypot(...g.vertices.slice(6*j,6*j+3)),1)
     assert(g.indices.every(i=>i<n))
     assert.equal(g.indices.length%3,0)
     total+=g.indices.length
     if(!g.weights)continue
     assert.equal(g.joints.length,n*4)
     assert.equal(g.weights.length,n*4)
     assert(g.joints.every(j=>j>=0&&j<4))
     assert(g.weights.every(w=>w>=0&&w<=1))
     assert(g.weights.some(w=>w>.05&&w<.95))
     for(let i=0;i<g.weights.length;i+=4)close(g.weights[i]+g.weights[i+1]+g.weights[i+2]+g.weights[i+3],1)
   }
   assert(total>previous)
   previous=total
 }
})
test('V2.8 · 两套比例均为 57 个有序骨架节点，十指各三节，所有蒙皮索引指向可用骨骼',()=>{
 const shapes=bodyShapes28()
 for(const female of [false,true]){
   const nodes=skeleton28(female),known=new Set()
   assert.equal(nodes.length,57)
   for(const {name,parent,pos} of nodes){
     assert(!known.has(name));assert(parent===null||known.has(parent))
     assert(pos.every(Number.isFinite))
     known.add(name)
   }
   const parts=placements28(female)
   assert.equal(parts.length,19)
   const fingers=parts.filter(g=>g.shape==='digit28')
   assert.equal(fingers.length,10)
   assert.equal(new Set(fingers.flatMap(f=>f.joints)).size,30)
   for(const {shape,joints,scale,offset} of parts){
     assert(shapes[shape]);assert(scale.every(v=>v>0));assert(offset.every(Number.isFinite))
     assert(joints.every(j=>known.has(j)))
     assert(!shapes[shape].joints||shapes[shape].joints.every(j=>j<joints.length))
   }
 }
})
test('V2.8 · 手肘与膝盖的逆绑定在直立、弯曲及高举时保持首尾和关节中心连续',()=>{
 const a=[-145.25,365.888,1.35]
 for(const d of [.3,.41]){
   for(const [u,v] of [[0,0],[.9,.4],[.7,1.57],[-.87,-2.83],[.1,2.91],[-2.9,-.19],[2.2,1.56]]){
     const b=[a[0]+Math.sin(u)*d,a[1],a[2]-Math.cos(u)*d]
     const c=[b[0]+Math.sin(v)*d,b[1],b[2]-Math.cos(v)*d]
     const {bones}=bends28(id,a,b,c,d,.91)
     assert(bones.flat().every(Number.isFinite))
     for(const [slot,z,target] of [[0,0,a],[1,0,a],[1,d,b],[2,d,b],[3,d,b],[3,d*2,c]]){
       apply(bones[slot],[0,0,-z]).forEach((n,i)=>close(n,target[i]))
     }
     for(const f of bones){
       close(Math.hypot(...f.slice(6,9)),1)
       close(Math.hypot(...f.slice(3,6)),.91)
     }
   }
 }
})
test('V2.8 · 踝关节仅跟随附近步行表面，拒绝墙顶、深坑和缺失高度',()=>{
 const yaw=[0,1,0,-1,0,0,0,0,1,140,292,1.2]
 close(floorOffset28(yaw,.28,.1,(x,y)=>{close(x,139.9);close(y,292.28);return 1.38}),.18)
 close(floorOffset28(yaw,.1,.1,()=>.995),-.205)
 for(const v of [undefined,NaN,-1,25,0])assert.equal(floorOffset28(yaw,0,0,()=>v),0)
 assert.equal(floorOffset28(yaw,0,0),0)
})
