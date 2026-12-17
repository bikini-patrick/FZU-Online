import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {bakes29 as m} from '../public/manifest29.mjs'
import {lightBytes29,validAsset28} from '../public/packs28.mjs'
const read=path=>readFileSync(new URL('../public/'+path,import.meta.url))
const hash=v=>createHash('sha256').update(v).digest('hex')

test('V2.9 · 标准包没有光照开销，HD/Ultra 的 UV 与贴图均可独立校验',()=>{
  assert.equal(lightBytes29[0],0)
  for(const [i,name] of ['hd.webp','ultra.webp'].entries())
    assert.equal(lightBytes29[i+1],m.files['uv.bin'].bytes+m.files[name].bytes)
  for(const [name,spec] of Object.entries(m.files)){
    const buf=read('bakes29/'+name)
    assert.equal(hash(buf),spec.sha)
    assert.ok(validAsset28(buf,spec))
    buf[buf.length>>1]^=128
    assert.equal(validAsset28(buf,spec),false)
  }
})

test('V2.9 · 烘焙三角面与游戏批次一致，未接收表面的 UV 为空',()=>{
  const data=read('assets/world.bin')
  assert.equal(hash(data),m.world)
  assert.deepEqual([8857997,9158290].map(n=>data.readUInt32LE(n-8)),m.meshCRC)
  const {parts}=JSON.parse(gunzipSync(data.subarray(8857997,9158290)))
  const uv=gunzipSync(read('bakes29/uv.bin'))
  let offset=0,faces=0,last=-1
  for(const [part,start,n] of m.parts){
    assert.ok(part>last)
    last=part
    assert.equal(parts.slice(0,part).reduce((sum,p)=>sum+3*p[1],0),start)
    assert.equal(parts[part][1]*3,n)
    for(let i=0;i<n;i+=3){
      const [a,b,c,d,e,f]=Array.from({length:6},(_,k)=>uv.readUInt16LE(offset+2*k))
      offset+=12
      if(!(a||b||c||d||e||f))continue
      assert.ok(a&&b&&c&&d&&e&&f)
      assert.notEqual((c-a)*(f-b),(e-a)*(d-b))
      faces++
    }
  }
  assert.equal(offset,uv.length)
  assert.equal(faces,m.faces)
  assert.equal(m.faces,48320)
  assert.deepEqual(m.names,['library','gate','tower','dial'])
  assert.equal(m.coverage.length,m.names.length)
  assert.equal(m.coverage.reduce((sum,r)=>sum+r[0],0),m.charts)
  for(const [charts,ao,pixels,indirect] of m.coverage){
    assert.ok(charts>0&&pixels>charts)
    assert.equal(charts,ao)
    assert.equal(charts,indirect)
  }
})
