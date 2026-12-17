import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

const read=file=>readFileSync(new URL('../public/assets/'+file,import.meta.url))
test('日光色彩表覆盖整个 RGB 立方体，黑场、中灰和高光遵循独立曲线',()=>{
  const lut=read('daylight33.bin')
  assert.equal(lut.length,33**3*3)
  const levels=Array.from({length:33},(_,i)=>{
    const x=(Math.pow(1024,i/32)-1)/64
    return x*x/(x*x+.8*x+.012)
  })
  let n=0
  for(const b of levels)for(const g of levels)for(const r of levels){
    const grey=.2126*r+.7152*g+.0722*b
    const t=.08*Math.max(r,g,b)**2
    for(const value of [r,g,b]){
      const x=(1-t)*value+t*grey
      const encoded=x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055
      assert.ok(Math.abs(lut[n++]-255*encoded)<=.500001)
    }
  }
  assert.equal(lut[0],0)
  assert.ok(lut.at(-1)>240)
})
test('离线环境遮蔽与原始网格每个顶点一一对应，保留可见面与暗部',()=>{
  const world=read('world.bin'),ao=gunzipSync(read('facade.bin'))
  const meta=JSON.parse(gunzipSync(world.subarray(8857997,9158290)))
  assert.equal(ao.length,meta.parts.reduce((count,part)=>count+part[1]*3,0))
  assert.equal(ao.length,4162095)
  const unique=new Set(ao)
  // bake.cpp quantizes occlusion to 64 discrete values, stored as normalized bytes.
  assert.deepEqual(unique,new Set(Array.from({length:64},(_,i)=>255-Math.round(i*255/63))))
  let visible=0
  for(const x of ao)if(x===255)visible++
  assert.ok(visible>1e6&&visible<ao.length-1e6)
  let start=0
  for(const [group,n] of meta.parts){
    const part=ao.subarray(start,start+n*3)
    if(group===17)assert.ok(part.every(v=>v===255))
    if(group===1||group===19)assert.ok(part.some(v=>v<200))
    start+=n*3
  }
})
