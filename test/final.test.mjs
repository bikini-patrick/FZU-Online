import test from 'node:test'
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import assert from 'node:assert/strict'
import {Game} from '../lib/game.mjs'
import {createLan} from '../server.mjs'
import {progress} from '../lib/progress.mjs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,readFileSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
function enter(game,n){game.join({id:'p'+n,name:'骑手'+n},0)}
test('接受旧格式存档，初始护照进度为空',()=>{
 const root=mkdtempSync(join(tmpdir(),'fzu-legacy-')),file=join(root,'campus.json')
 try{
   const game=new Game({mode:'free',code:'234567'})
   enter(game,0);enter(game,1)
   const profile=progress(root),a={id:'p0',game},b={id:'p1',game}
   profile.attach(a,'')
   game.action('p0',{type:'travel',place:'gate'},10)
   game.action('p0',{type:'use',place:'gate'},20)
   profile.store(a,true);profile.flush()
   const rows=JSON.parse(readFileSync(file,'utf8'))
   delete rows[0][1].passport
   delete rows[0][1].journal
   writeFileSync(file,JSON.stringify(rows))
   progress(root).attach(b,a.profile)
   assert.equal(game.state('p1',30).life.coins,33)
   assert.deepEqual(game.state('p1',30).life.stamps,['gate'])
   assert.deepEqual(game.state('p1',30).passport.stamps,[])
   assert.equal(game.state('p1',30).life.journal.food,3)
 }finally{unlinkSync(file);rmdirSync(root)}
})
test('压缩响应与普通响应各自重验证，新资产长度正确，私有路径不可读',async()=>{
 const app=createLan()
 try{
   const base='http://127.0.0.1:'+await app.listen(0,'127.0.0.1')
   const get=(u,headers)=>fetch(base+u,{headers})
   const res=await get('/client.mjs',{'accept-encoding':'gzip'})
   const plain=await get('/client.mjs',{'accept-encoding':'identity'})
   assert.equal(res.headers.get('content-encoding'),'gzip')
   assert.notEqual(res.headers.get('etag'),plain.headers.get('etag'))
   assert.equal(await res.text(),await plain.text())
   const cached=await get('/client.mjs',{'accept-encoding':'gzip','if-none-match':res.headers.get('etag')})
   assert.equal(cached.status,304)
   const asset=await get('/assets/landscape.bin')
   assert.equal((await asset.arrayBuffer()).byteLength,Number(asset.headers.get('content-length')))
   for(const u of ['/local-data/campus.json','/checks/source-sums.json','/lib/game.mjs'])assert.equal((await get(u)).status,404)
 }finally{await app.close()}
})

test('场景资源暂不可读时房间服务继续运行',async t=>{
  const app=createLan()
  try{
    const base='http://127.0.0.1:'+await app.listen(0,'127.0.0.1')
    const original=fs.statSync
    const stub=t.mock.method(fs,'statSync',(file,...args)=>{
      if(String(file).endsWith('world.bin'))throw Object.assign(new Error('offline'),{code:'ENOENT'})
      return original(file,...args)
    })
    try{
      syncBuiltinESMExports()
      assert.equal((await fetch(base+'/assets/world.bin')).status,404)
      assert.equal((await fetch(base+'/api/info')).status,200)
    }finally{
      stub.mock.restore()
      syncBuiltinESMExports()
    }
    assert.equal((await fetch(base+'/assets/world.bin',{method:'HEAD'})).status,200)
  }finally{await app.close()}
})
