import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {manifest28} from '../public/packs28/manifest.mjs'
import {validAsset28,canFit28,decodeRig28,packBytes28} from '../public/packs28.mjs'
import {envelope28} from '../public/voice26.mjs'
for(const [level,spec] of manifest28.entries()){
 test('V2.8 '+spec.dir+' · 完整性、顶点、骨骼与错包拒绝',()=>{
   assert.equal(spec.size,1024<<level)
   let total=0
   for(const [file,info] of Object.entries(spec.assets)){
     const data=readFileSync(new URL('../public/packs28/'+spec.dir+'/'+file,import.meta.url))
     const buf=data.buffer.slice(data.byteOffset,data.byteOffset+data.length)
     total+=data.length
     assert.equal(createHash('sha256').update(data).digest('hex'),info.sha)
     assert.ok(validAsset28(buf,info))
     assert.ok(!validAsset28(buf.slice(0,-1),info))
     if(file==='students.glb'){
       const shapes=decodeRig28(buf,level)
       for(const name of ['palm28','pants28','sleeve28','digit28']){
         const shape=shapes.get(name+'-'+level)
         assert.ok(shape&&shape.weights&&shape.weights.some(x=>x>0&&x<1),name)
         assert.equal(shape.weights.length*6,shape.vertices.length*4)
       }
       assert.throws(()=>decodeRig28(buf,level===2?0:2))
       assert.throws(()=>decodeRig28(buf.slice(0,16),level))
     }
     new Uint8Array(buf)[256]^=4
     assert.ok(!validAsset28(buf,info))
   }
   assert.equal(total,packBytes28[level])
   assert.equal('terrain.webp' in spec.assets,level>0)
 })
}
test('V2.8 · 单机纹理上限只允许降档',()=>{
 for(const [cap,upper] of [[1024,0],[2048,1],[4095,1],[4096,2],[8192,2]])
   for(let tier=0;tier<=2;tier++)assert.equal(canFit28(tier,cap),Math.min(upper,tier))
})
test('V2.8 · 嘴型抑制底噪、平滑开合并在静音后归零',()=>{
 assert.equal(envelope28(0,.005**2),0)
 let v=envelope28(0,.11**2)
 assert.ok(v>.4&&v<1)
 for(let i=0;i<30;i++)v=envelope28(v,3)
 assert.ok(v<=1&&v>.99)
 const next=envelope28(v,0)
 assert.ok(next>0&&next<v)
 for(let i=0;i<20;i++)v=envelope28(v,0)
 assert.ok(v<.0001)
})
