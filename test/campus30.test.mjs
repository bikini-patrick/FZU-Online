import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {bakes29} from '../public/manifest29.mjs'
import {campus30} from '../public/manifest30.mjs'
import {zoneBytes30,validAsset28} from '../public/packs28.mjs'

const read=file=>readFileSync(new URL('../'+file,import.meta.url))
const hash=b=>createHash('sha256').update(b).digest('hex')
const zones=Object.entries(campus30.zones)
const info=JSON.parse(read('tools/bake30/coverage.json'))
const check=(file,spec)=>{
  const buf=read('public/bakes30/'+file)
  assert.equal(hash(buf),spec.sha)
  assert.ok(validAsset28(buf,spec))
  buf[buf.length>>1]^=1
  assert.ok(!validAsset28(buf,spec))
}

test('全校园 · HD、Ultra 下载大小包含新增坐标和地表，标准不增加下载',()=>{
  assert.deepEqual(zones.map(([k])=>k),['west','east'])
  const bytes=[0,campus30.ground.file.bytes,campus30.ground.file.bytes]
  check('ground.webp',campus30.ground.file)
  for(const [id,{files}] of zones){
    for(const [file,spec] of Object.entries(files))check(id+'/'+file,spec)
    for(const [i,file] of ['hd.webp','ultra.webp'].entries())bytes[i+1]+=files[file].bytes+files['uv.bin'].bytes
  }
  assert.deepEqual(zoneBytes30,bytes)
})

test('全校园 · 西区和东区坐标逐批匹配原网格，不覆盖四地标的顶点属性',()=>{
  const data=read('public/assets/world.bin')
  assert.equal(hash(data),campus30.world)
  assert.equal(info.world,campus30.world)
  const {parts}=JSON.parse(gunzipSync(data.subarray(8857997,9158290)))
  const seen=new Set(bakes29.parts.map(a=>a[0]))
  for(const [id,m] of zones){
    assert.deepEqual(m.meshCRC,bakes29.meshCRC)
    const uv=gunzipSync(read('public/bakes30/'+id+'/uv.bin'))
    let off=0,count=0
    for(const [part,start,n] of m.parts){
      assert.ok(!seen.has(part))
      seen.add(part)
      assert.equal(parts.slice(0,part).reduce((a,p)=>a+p[1]*3,0),start)
      assert.equal(parts[part][1]*3,n)
      for(let j=0;j<n;j+=3,off+=12){
        if(!uv.readUInt16LE(off)){
          assert.ok(uv.readBigUInt64LE(off)===0n&&uv.readUInt32LE(off+8)===0)
          continue
        }
        const [a,b,c,d,e,f]=Array.from({length:6},(_,i)=>uv.readUInt16LE(off+2*i))
        assert.ok(a>7&&b&&c>7&&d&&e>7&&f)
        assert.notEqual((c-a)*(f-b),(e-a)*(d-b))
        count++
      }
    }
    assert.equal(off,uv.length)
    assert.equal(count,m.faces)
    assert.equal(m.coverage.length,m.names.length)
    assert.equal(m.coverage.reduce((a,row)=>a+row[0],0),m.charts)
    assert.ok(m.coverage.every(([n,a,p,b])=>n>0&&n===a&&n===b&&p>=n))
    assert.ok(m.samples.ao>=256&&m.samples.indirect>=64)
  }
  assert.equal(seen.size,238)
})

test('全校园 · 重点位置 25 米覆盖、地表基准、九类房间资源完整',()=>{
  assert.ok(Object.keys(info.poi).length>=32)
  for(const p of Object.values(info.poi))assert.ok(p.within25m>0&&p.nearestMetres<=25)
  assert.equal(hash(read('public/assets/landscape.bin')),campus30.ground.landscape)
  assert.ok(campus30.ground.changed>100000)
  for(const id of ['dorm','food','class','study','foyer','gallery','stacks','tea','mart']){
    const data=gunzipSync(read('public/rooms30/'+id+'.bin'))
    assert.ok(data.length>1024*1024)
  }
})
