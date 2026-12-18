import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../lib/game.mjs'
import {maps} from '../public/rules.mjs'
import {journalFrom} from '../public/places22.mjs'
import {restoreFields} from '../lib/campus.mjs'
import {spots} from '../public/spots.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const grid=gunzipSync(readFileSync(new URL('../public/assets/nav.bin',import.meta.url)))
function ground(x,y){
 const n=grid[Math.floor((x+1024)*4)+Math.floor((y+1024)*4)*8192]
 return n===255?-1:n/10
}
function start(mode='free',map='library',count=2){
 const g=new Game({code:'654321',mode,map,now:0})
 for(const id of 'abcdefgh'.slice(0,count))g.join({id,name:'玩家'+id},0)
 const act=(type,more={},now=100,id='a')=>g.action(id,{type,...more},now)
 return {g,act,p:g.players.get('a'),q:g.players.get('b'),view:(now=100)=>g.state('a',now)}
}
test('受损记录无法冒充满册，不恢复已读或异常的借书记录',()=>{
 for(const v of ['012','stacks-foyer',{includes:false},undefined,null,10]){
   const j=journalFrom({tours:v,books:v,loan:{id:0,at:-1}})
   assert.deepEqual(j.tours,[]);assert.deepEqual(j.books,[]);assert.equal(j.loan,null)
 }
 assert.equal(journalFrom({books:[0],loan:{id:0,at:1}}).loan,null)
 const old=restoreFields({items:'umbrella',postcards:{includes:true},deliveries:-1})
 assert.equal(old.items.length+old.postcards.length+old.deliveries,0)
})
test('5 个日常地点 × 8 名玩家有互异站位，全部可触发原地互动',()=>{
 const {act,view}=start('free','library',8)
 for(const spot of spots){
   for(const id of 'abcdefgh')act('travel',{place:spot.id},100,id)
   assert.equal(new Set(view().players.map(p=>[p.x,p.y].join())).size,8,spot.id)
   for(const id of 'abcdefgh'){
     act(spot.kind==='fish'?'cast':'feed',{place:spot.id},100,id)
     if(spot.kind==='fish')act('cancelCast',{},100,id)
   }
 }
})
test('日卡与限时租车互不混用，短租入楼自动还车，不能利用短租绕过校园跑',()=>{
 const {act,view,p,g}=start()
 act('buy',{item:'short'});assert.equal(p.life.coins,28);assert(p.bike)
 act('enter',{place:'study'},101);assert(!p.bike);act('exit',{},102)
 act('buy',{item:'day'},110);assert.equal(p.life.coins,16)
 assert.throws(()=>act('buy',{item:'day'},112))
 act('bike',{},115);act('bike',{},120)
 act('buy',{item:'short'},125)
 g.tick(.05,90125);assert(!p.bike);assert.equal(p.life.coins,16)
 act('errand',{action:'lap'},90200)
 assert.throws(()=>act('buy',{item:'short'},90201))
 assert.throws(()=>act('bike',{},90201))
 assert.equal(view(90202).errand.job.kind,'lap')
})
test('雨中共伞、离开范围掉心情、室内收伞、挂件广播',()=>{
 const {act,p,q,view,g}=start()
 act('sky',{weather:'rain'});act('buy',{item:'umbrella'});act('buy',{item:'charm'})
 assert.equal(p.life.coins,14)
 g.tick(.1,110)
 assert(q.sheltered);assert(view().players[0].umbrella);assert(view().players[0].charm)
 q.run=true;g.tick(.1,210);assert.equal(q.life.mood,70)
 Object.assign(q,{x:q.x+6})
 for(let i=0;i<40;i++){q.run=true;g.tick(.1,310+i*100)}
 assert(!q.sheltered);assert(q.life.mood<70)
 act('enter',{place:'study'},5000);assert(!view(5100).players[0].umbrella)
})
test('早八奖仅发一次、21:30 广播只送达馆内、快捷动作冷却且到期清除',()=>{
 const {act,p,q,view,g}=start()
 act('sky',{hour:7.49},100);g.tick(.01,100);g.tick(.01,700)
 assert.match(view(700).event.text,/早八/)
 act('travel',{place:'class'},800);act('enter',{place:'class'},900)
 p.y=3;act('use',{},1000)
 assert.equal(p.life.credits,3);assert.equal(p.life.coins,43)
 act('use',{},14000);assert.equal(p.life.credits,5)
 act('travel',{place:'study'},14500);act('enter',{place:'study'},14600)
 act('sky',{hour:21.49},15000);g.tick(.01,15000);g.tick(.01,15700)
 assert.equal(view(15700).bell,15700);assert.equal(q.bell,undefined)
 act('emote',{id:'sit'},17500)
 assert.equal(view(17501).players[0].gesture,'sit')
 assert.throws(()=>act('emote',{id:'cheer'},18500))
 assert.equal(view(22000).players[0].gesture,'')
})

test('显式还车在计时器先后两种到期顺序下都是幂等的',()=>{
 for(const tick of [false,true]){
   const {act,g,p}=start()
   act('buy',{item:'short'})
   if(tick)g.tick(.05,90100)
   for(let i=0;i<2;i++)act('bike',{action:'return'},90101+i)
   assert(!p.bike);assert.equal(p.life.coins,28)
 }
})
test('学习在完成时计入成本与保底',()=>{
 const {p,q,g,act}=start()
 act('travel',{place:'class'},100,'b')
 act('enter',{place:'class'},101,'b');q.y=2
 act('lesson',{action:'class'},102,'b')
 assert.equal(g.mode,'free');assert.equal(q.life.energy,80)
 g.tick(.05,10102)
 assert.equal(q.life.energy,64);assert.equal(q.life.credits,1);assert.equal(q.life.coins,32)
})
test('受赠餐品在离开时结算一次，重连也不会重复结账',()=>{
 const {p,q,g,act}=start()
 for(const player of [p,q]){
   act('travel',{place:'food'},100,player.id);act('enter',{place:'food'},110,player.id)
   player.y=3;player.x=.1;player.life.hunger=5
   act('lesson',{action:'order',dish:'fishball'},200,player.id)
   act('lesson',{action:'eat'},250,player.id)
 }
 act('lesson',{action:'treat',id:'b'},270)
 g.settle('b',310);g.settle('b',320)
 assert(q.life.hunger===50||q.life.hunger===45)
 assert.equal(p.life.coins,22);assert.equal(q.life.coins,30)
})
test('早八限领写入个人记录，恢复后不会再次增加学分',()=>{
 const {act,p}=start()
 act('sky',{hour:7.5})
 act('travel',{place:'class'});act('enter',{place:'class'});p.y=3
 act('use',{},120)
 const re=start()
 Object.assign(re.p.life,restoreFields(p.life))
 re.act('sky',{hour:7.52},1500)
 re.act('travel',{place:'class'},1600);re.act('enter',{place:'class'},1700);re.p.y=3
 re.act('use',{},4000)
 assert.equal(re.p.life.credits,2);assert.equal(re.p.life.coins,38)
})
import {busLine,busPoint} from '../public/shuttle.mjs'
import {taskTrail,trailGuide} from '../public/errands.mjs'
test('两条小白车线路 · 四个方向，路面净宽、停车、占用和下车',()=>{
 for(const place of ['class','jinjiang','study','avenue']){
   const {act,g,p,q,view}=start()
   const line=busLine(place)
   for(let n=0;n<line.length;n+=.05){
     const {x,y,az}=busPoint(line,n)
     for(const w of [-.75,-.45,0,.45,.75])assert(ground(x-Math.sin(az)*w,y+Math.cos(az)*w)>=0,place+' blocked at '+n+' '+w)
   }
   act('travel',{place});act('travel',{place:line.to.id},100,'b')
   act('shuttle',{place},1000)
   assert.throws(()=>act('shuttle',{place:line.to.id},1020,'b'),/途中/)
   for(const type of ['spawn','bike','jump','enter','travel','errand','cast'])assert.throws(()=>act(type,{},1100),/下车/)
   assert(view(1100).players[0].shuttle)
   let t=1100
   for(;p.bus&&t<62000;t+=50)g.tick(.05,t)
   assert(!p.bus);assert(Math.hypot(p.x-q.x,p.y-q.y)<.02)
   act('shuttle',{place:line.to.id},t+10,'b')
   g.tick(.05,t+60)
   act('shuttle',{action:'off'},t+65,'b')
   assert(!q.bus);assert.equal(q.speed,0)
   assert.equal(p.life.coins,30)
 }
})
test('跑腿与体测的路径引导向前，3D 箭头落在可行走面，挂件及限定配色持久化',()=>{
 const {act,view,p}=start()
 act('look',{look:{...p.look,topColor:4}})
 const before=p.life.coins
 assert.throws(()=>act('look',{look:{...p.look,topColor:12}},600),/解锁/)
 act('buy',{item:'mint'},700)
 assert.equal(p.life.coins,before-8)
 for(const key of ['topColor','bottomColor','shoesColor','bagColor','accColor'])assert.equal(view(700).players[0].look[key],12)
 assert.throws(()=>act('buy',{item:'mint'},700))
 assert.equal(p.life.coins,before-8)
 act('buy',{item:'charm'},700)
 assert.deepEqual(restoreFields(p.life).items.sort(),['charm','mint'])
 for(const job of [{kind:'delivery',order:'parcel',parcel:true,target:'dorm'},{kind:'lap',cp:1,target:'study'}]){
   const path=taskTrail(job)
   const [x,y]=path[0],result=trailGuide(job,{x,y})
   assert(result.metres>100&&result.aim)
   assert(result.steps.length>4)
   assert(result.steps.every(s=>ground(s.x,s.y)>=0))
 }
})
