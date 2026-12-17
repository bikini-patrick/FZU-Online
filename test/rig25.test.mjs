import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {decodeStudents} from '../public/rig25.mjs'
import {patterns25} from '../public/avatar.mjs'
const bytes=Uint8Array.from(readFileSync(new URL('../public/assets/students25.glb',import.meta.url)))
test('25 · GLB rigid student skin round trips bind poses and geometry',()=>{
 const {shapes,bones,idle}=decodeStudents(bytes.buffer)
 assert.equal(Object.keys(bones).length,16)
 assert.ok(Math.abs(bones.Head[2]-1.61)<1e-5)
 for(const [key,g] of Object.entries(patterns25())){
   const {vertices,indices}=shapes[key]
   assert.deepEqual(g.indices,indices)
   assert.equal(vertices.length,g.vertices.length)
   assert.ok(vertices.every((v,i)=>Math.abs(v-g.vertices[i])<.00001),key)
 }
 assert.ok(idle(.6)>.0039&&idle(1.8)<-.0039&&Math.abs(idle(2.4))<.00001)
})
test('25 · truncated or malformed GLB refused before allocating mesh batches',()=>{
 assert.throws(()=>decodeStudents(bytes.buffer.slice(0,-1)),/Malformed/)
 const altered=bytes.slice()
 altered[0]=0
 assert.throws(()=>decodeStudents(altered.buffer),/Malformed/)
})
