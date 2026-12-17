import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'

// Verify the two optional GPU assets without requiring a browser or Python.
// RG normal, B relief/albedo, A roughness. A plain RGB conversion would flatten
// material response even if the image looked correct to an RGB image viewer.
for(const [level,side] of [['hd',2048],['ultra',4096]]){
 test('校园材质包 '+level+' · WebP 尺寸、封装和粗糙度通道',()=>{
   const data=readFileSync(new URL('../public/packs28/'+level+'/terrain.webp',import.meta.url))
   const str=(off,n)=>data.toString('ascii',off,off+n)
   assert.equal(str(0,4),'RIFF')
   assert.equal(data.readUInt32LE(4)+8,data.length)
   assert.equal(str(8,4),'WEBP')
   assert.equal(str(12,4),'VP8X')
   assert.equal(data.readUInt32LE(16),10)
   assert.ok(data[20]&16,'WebP requires alpha')
   assert.equal(data.readUIntLE(24,3)+1,side)
   assert.equal(data.readUIntLE(27,3)+1,side)
   const sizes=new Map()
   let offset=30
   while(offset+8<=data.length){
     const n=data.readUInt32LE(offset+4)
     sizes.set(str(offset,4),n)
     offset+=8+n+(n&1)
   }
   assert.equal(offset,data.length)
   assert.ok(sizes.get('ALPH')>1024)
   assert.ok(sizes.get('VP8 ')>1024)
 })
}
