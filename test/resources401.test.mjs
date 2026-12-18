import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {syncBuiltinESMExports} from 'node:module'
import fs,{readFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {sep} from 'node:path'
import {createLan} from '../server.mjs'
import {coreFiles,loadCoreFile,resourcePath,resourceType,validAsset28} from '../public/resources40.mjs'

const root=fileURLToPath(new URL('../public/',import.meta.url))
test('V4.0.1 校园、角色、烘焙和室内数据均使用无扩展名的内联入口',async t=>{
 const app=createLan(),origin='http://127.0.0.1:'+await app.listen(0,'127.0.0.1')
 t.after(()=>app.close())
 const all=readdirSync(root,{recursive:true}).filter(f=>/\.(bin|glb)$/.test(f))
 assert.ok(all.length>=25)
 assert.equal(resourcePath('/packs28/hd/actor.webp'),'/packs28/hd/actor.webp')
 for(const file of all){
   const name='/'+file.split(sep).join('/'),path=resourcePath(name)
   assert.match(path,/^\/api\/scene\/401\/[\w/-]+$/)
   const res=await fetch(origin+path)
   assert.equal(res.status,200,name)
   assert.equal(res.headers.get('content-type'),resourceType)
   assert.equal(res.headers.get('content-disposition'),'inline')
   assert.equal(res.headers.get('x-content-type-options'),'nosniff')
   assert.match(res.headers.get('cache-control'),/no-cache/)
   const expected=readFileSync(root+file)
   assert.equal(Number(res.headers.get('content-length')),expected.length)
   assert.ok(Buffer.from(await res.arrayBuffer()).equals(expected),name)
   const spec=coreFiles[name.slice(8)]
   if(spec){
     assert.equal(validAsset28(expected,spec),true,name)
     const backup=await fetch(origin+path+'/text')
     assert.match(backup.headers.get('content-type'),/^text\/plain/)
     assert.equal(backup.headers.get('cache-control'),'no-store')
     assert.ok(Buffer.from(await backup.text(),'base64').equals(expected),name)
   }
 }
 const path=origin+resourcePath('/assets/world.bin')
 const head=await fetch(path,{method:'HEAD'})
 assert.equal(head.headers.get('content-disposition'),'inline')
 assert.equal((await fetch(path,{headers:{'if-none-match':head.headers.get('etag')}})).status,304)
 for(const p of ['local-data/campus','server','assets/world.bin','rooms30/tea/text','assets/%2e%2e%2fserver'])
   assert.equal((await fetch(origin+'/api/scene/401/'+p)).status,404)
})

const name='daylight33.bin',file=readFileSync(root+'assets/'+name)
const bad=Buffer.from(file);bad[10]^=1
const path=resourcePath('/assets/'+name)
const read=signal=>loadCoreFile(name,signal||new AbortController().signal,()=>{})
test('主资源被截空、替换、截断、拒绝或等长篡改时只重试受影响文件一次',async t=>{
 const mock=t.mock.method(globalThis,'fetch')
 for(const body of [null,'<html>download</html>',file.subarray(0,500),bad,Error('blocked')]){
   const log=[]
   mock.mock.mockImplementation(async url=>{
     log.push(url)
     if(url===path+'/text')return new Response(file.toString('base64'))
     if(body instanceof Error)throw body
     return new Response(body)
   })
   assert.ok(Buffer.from(await read()).equals(file))
   assert.deepEqual(log,[path,path+'/text'])
 }
})

test('主请求和备用响应同时受阻、文件缺失或校验错误时给出可行动提示',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>new Response(''))
 await assert.rejects(read(),/日光加载中断.*IDM/)
 assert.equal(mock.mock.callCount(),2)
 mock.mock.mockImplementation(async()=>new Response(null,{status:404}))
 await assert.rejects(read(),/缺少日光资源/)
 assert.equal(mock.mock.callCount(),3)
 mock.mock.mockImplementation(async url=>new Response(url.endsWith('/text')?bad.toString('base64'):bad))
 await assert.rejects(read(),/日光校验失败/)
 assert.equal(mock.mock.callCount(),5)
})

test('正常响应不使用文本备用通道，取消加载不会开始额外请求',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>new Response(file))
 assert.ok(Buffer.from(await read()).equals(file))
 assert.equal(mock.mock.callCount(),1)
 const ctl=new AbortController()
 mock.mock.mockImplementation(async()=>{ctl.abort();throw ctl.signal.reason})
 await assert.rejects(read(ctl.signal),{name:'AbortError'})
 assert.equal(mock.mock.callCount(),2)
})

test('主通道和备用通道读取中断时释放文件句柄',async t=>{
 const app=createLan(),origin='http://127.0.0.1:'+await app.listen(0,'127.0.0.1')
 const stream=fs.createReadStream,opened=[]
 const stub=t.mock.method(fs,'createReadStream',(file,options)=>{
   const reader=stream(file,{...options,highWaterMark:1024})
   opened.push(reader)
   return reader
 })
 syncBuiltinESMExports()
 try{
   for(const suffix of ['', '/text']){
     const req=await fetch(origin+resourcePath('/assets/world.bin')+suffix)
     const reader=opened.at(-1)
     assert.ok(reader&&!reader.closed)
     const closed=once(reader,'close',{signal:AbortSignal.timeout(4000)})
     await req.body.cancel()
     await closed
     assert.equal(reader.fd,null)
   }
   assert.equal(opened.length,2)
 }finally{
   for(const s of opened)s.destroy()
   stub.mock.restore();syncBuiltinESMExports()
   await app.close()
 }
})
