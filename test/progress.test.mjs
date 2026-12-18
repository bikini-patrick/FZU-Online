import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,unlinkSync,rmdirSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {progress} from '../lib/progress.mjs'
import {Game} from '../lib/game.mjs'
test('服务器重启后可恢复个人校园卡，不保存昵称和原始凭据',()=>{
 const dir=mkdtempSync(join(tmpdir(),'fzu-save-test-'))
 const game=new Game({code:'222333',mode:'free'})
 const save=progress(dir)
 const entry={game,id:'a'}
 game.join({id:'a',name:'云上旗山'},0)
 save.attach(entry,'')
 for(const place of ['gate','dial','jinjiang','avenue']){
   game.action('a',{type:'travel',place},100)
   game.action('a',{type:'use',place},200)
 }
 const concurrent={game,id:'b'}
 game.join({id:'b',name:'金色阳光'},1000)
 save.attach(concurrent,entry.profile)
 assert.equal(concurrent.profile,undefined)
 assert.equal(game.state('b',1000).life.coins,30)
 save.store(entry,true)
 save.flush()
 const file=join(dir,'campus.json')
 const raw=readFileSync(file,'utf8')
 assert(!raw.includes(entry.profile)&&!raw.includes('云上旗山'))
 const restart=progress(dir)
 restart.attach(concurrent,entry.profile)
 assert.equal(game.state('b',1000).life.coins,42)
 assert.equal(game.state('b',1000).life.stamps.length,4)
 assert.equal(game.state('b',1000).players.length,1)
 unlinkSync(file);rmdirSync(dir)
})
test('房主可改全局天气与时间，正常计时，每20分钟昼夜循环一次',()=>{
 const game=new Game({code:'321123',mode:'free',now:0})
 game.join({id:'a',name:'东门'},0)
 assert.equal(game.state('a',0).weather,'sunny')
 assert.equal(game.state('a',180000).weather,'cloudy')
 assert.equal(game.state('a',360000).weather,'rain')
 assert.equal(game.state('a',1200000).hour,9)
 game.action('a',{type:'sky',hour:22,weather:'rain'},1200000)
 assert.equal(game.state('a',1300000).hour,0)
 assert.equal(game.state('a',1300000).weather,'rain')
 assert.throws(()=>game.action('a',{type:'sky',hour:-1},1300000))
})
test('无法读取的旧进度保持原样，不覆盖个人凭据，也不阻塞开房',()=>{
 const dir=mkdtempSync(join(tmpdir(),'fzu-corrupt-')),file=join(dir,'campus.json')
 try{
   for(const raw of ['{}','[','[["bad",null]]']){
     writeFileSync(file,raw)
     const save=progress(dir),entry={}
     save.attach(entry,'old')
     save.store(entry,true)
     save.flush()
     assert.equal(entry.profile,undefined)
     assert.equal(readFileSync(file,'utf8'),raw)
   }
 }finally{unlinkSync(file);rmdirSync(dir)}
})
test('恢复旧校园卡后保留 V3.3 三条竞速成绩，不同步到校园状态',()=>{
 const dir=mkdtempSync(join(tmpdir(),'fzu-legacy-')),file=join(dir,'campus.json')
 const best={avenue:70000,east:150000,loop:600000}
 try{
   const user=()=>{
     const game=new Game({now:0})
     game.join({id:'a',name:'旧版同学'},0)
     return {game,id:'a'}
   }
   const old=progress(dir),entry=user()
   old.attach(entry,'');old.flush()
   const rows=JSON.parse(readFileSync(file,'utf8'))
   rows[0][1].best={...best,unexpected:'discard'}
   writeFileSync(file,JSON.stringify(rows))
   for(const coins of [35,42]){
     const save=progress(dir),player=user()
     save.attach(player,entry.profile)
     assert.equal(player.game.players.get('a').life.best,undefined)
     player.game.players.get('a').life.coins=coins
     save.store(player,true);save.flush()
     const data=JSON.parse(readFileSync(file,'utf8'))[0][1]
     assert.deepEqual(data.best,best);assert.equal(data.coins,coins)
   }
 }finally{unlinkSync(file);rmdirSync(dir)}
})
