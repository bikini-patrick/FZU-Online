import test from 'node:test'
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import assert from 'node:assert/strict'
import {Game} from '../lib/game.mjs'
import {tracks} from '../public/race.mjs'
import {nextGate} from '../lib/race.mjs'
import {createLan} from '../server.mjs'
import {progress} from '../lib/progress.mjs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,readFileSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
function enter(game,n){game.join({id:'p'+n,name:'骑手'+n},0)}
test('首门前按复位回到原发车格，不能从最后一排前移',()=>{
 for(const track of tracks){
   const game=new Game({code:'456789',mode:'race',track:track.id})
   for(let n=0;n<8;n++)enter(game,n)
   game.action('p0',{type:'start'},0)
   const {x,y,az}=game.players.get('p7')
   game.action('p7',{type:'recover'},3002)
   const p=game.players.get('p7')
   assert.deepEqual([p.x,p.y,p.az,p.cp],[x,y,az,0])
 }
})
test('按检查门内侧过线，绕门柱 6 米或在远方不能得分',()=>{
 const track={points:[[0,0],[4,0],[8,0]],checks:[[4,0],[8,0]],radius:7}
 const p={x:4,y:6,cp:0,finish:null}
 nextGate(p,track,3000);assert.equal(p.cp,0)
 p.x=8;p.y=0;nextGate(p,track,3200);assert.equal(p.cp,0)
 p.x=4;p.y=3;nextGate(p,track,3700);assert.equal(p.cp,1)
})
test('竞赛结算后加入或退出不得改写本场榜单，下一场刷新名单',()=>{
 const game=new Game({code:'456789',mode:'race'})
 enter(game,0)
 game.action('p0',{type:'start'},0)
 game.tick(.05,127000)
 const results=game.state('p0',127001).results
 assert.equal(results.length,1);assert.equal(results[0].id,'p0')
 game.join({id:'later',name:'后来者'},127002)
 game.leave('p0',127003)
 assert.deepEqual(game.state('later',127004).results,results)
 game.action('later',{type:'reset'},127005)
 assert.equal(game.state('later',127006).results[0].id,'later')
})
test('接受旧格式存档，新增赛道数据保持隔离',()=>{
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
   delete rows[0][1].best
   delete rows[0][1].journal
   writeFileSync(file,JSON.stringify(rows))
   progress(root).attach(b,a.profile)
   assert.equal(game.state('p1',30).life.coins,33)
   assert.deepEqual(game.state('p1',30).life.stamps,['gate'])
   assert.deepEqual(game.state('p1',30).life.best,{})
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
   for(const u of ['/local-data/campus.json','/checks/source-sums.json','/lib/race.mjs'])assert.equal((await get(u)).status,404)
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
