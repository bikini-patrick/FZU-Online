import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../lib/game.mjs'
import {maps} from '../public/rules.mjs'
import {journalFrom} from '../public/places22.mjs'
import {restoreFields} from '../lib/campus.mjs'
import {spots} from '../public/spots.mjs'
import {huntStart} from '../lib/hunt.mjs'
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
for(const m of maps)test(m.name+' · 寻宝可达性、隔离、重复拾取、结算、再来一局',()=>{
 for(let i=0;i<20;i++){
   const cards=huntStart(m,ground).cards
   assert.equal(cards.length,5)
   for(const c of cards){
     const d=Math.hypot(c.x-m.x,c.y-m.y)
     assert(d<m.r&&d>8);assert(c.z>=0)
     assert(cards.every(k=>c===k||Math.hypot(c.x-k.x,c.y-k.y)>5))
   }
 }
 const {g,act,view,p}=start('hunt',m.id)
 assert.throws(()=>act('start',{},0,'b'),/房主/)
 act('start');assert.equal(view().remaining,180)
 assert.throws(()=>act('pickup'),/2.5/)
 assert.throws(()=>act('travel',{place:'dorm'}))
 assert.throws(()=>g.join({id:'c',name:'丙'},200))
 const seen=[]
 for(let i=0;i<5;i++){
   // Find a real card through the same proximity-limited state messages.
   for(let angle=0;!view().hunt.nearby.length && angle<64;angle++){
     p.x=m.x+Math.cos(angle*Math.PI/32)*Math.max(0,m.r-31)
     p.y=m.y+Math.sin(angle*Math.PI/32)*Math.max(0,m.r-31)
   }
   const target=view().hunt.nearby[0]
   assert(target);assert(!seen.includes(target.id));seen.push(target.id)
   Object.assign(p,{x:target.x,y:target.y,z:target.z})
   act('pickup')
   assert.equal(view().hunt.left,4-i)
   assert.throws(()=>act('pickup'))
   if(i<4)assert.equal(view().hunt.pulse.length,1)
   p.x=m.x;p.y=m.y
 }
 assert.equal(view().winner,'a');assert.equal(view().phase,'end')
 act('start',{},300);assert.equal(view(300).players[0].found,0);assert.equal(p.score,5)
 assert.equal(view(180300).phase,'end');assert.equal(view(180301).winner,null)
 act('start',{},190000);g.leave('b',190001);assert.equal(view(190002).phase,'lobby')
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
test('早八奖仅发一次、21:30 广播只送达馆内、快捷动作冷却且跨模式清除',()=>{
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
 act('settings',{mode:'hunt'},17000);act('emote',{id:'sit'},17500)
 assert.equal(view(17501).players[0].gesture,'sit')
 assert.throws(()=>act('emote',{id:'cheer'},18500))
 act('start',{},19000);assert.equal(view(19000).players[0].gesture,'')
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
test('锁定时禁止房主提前重置或换模式，学习在完成时计入成本与保底',()=>{
 const {p,q,g,act}=start()
 act('travel',{place:'class'},100,'b')
 act('enter',{place:'class'},101,'b');q.y=2
 act('lesson',{action:'class'},102,'b')
 for(const type of ['reset','settings'])assert.throws(()=>act(type,{mode:'hunt'},110),/互动/)
 assert.equal(g.mode,'free');assert.equal(q.life.energy,80)
 g.tick(.05,10102)
 assert.equal(q.life.energy,64);assert.equal(q.life.credits,1);assert.equal(q.life.coins,32)
 act('settings',{mode:'hunt'},10200)
 assert.equal(g.mode,'hunt');assert.equal(p.inside,null)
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
test('寻宝成绩冻结，结束后加入的玩家不入榜，冠军退房不丢名次',()=>{
 const {act,view,g,p}=start('hunt','jinjiang',3)
 act('start')
 p.found=2;p.score=2
 const panel=view(180100)
 assert.equal(panel.results[0].name,p.name)
 g.leave('a',180101);g.join({id:'d',name:'后来者'},180102)
 assert.deepEqual(view(180102).results,panel.results)
 assert.equal(view(180102).winner,'a')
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
 act('buy',{item:'mint'});act('buy',{item:'charm'})
 assert.equal(view().players[0].mint,true)
 assert.deepEqual(restoreFields(p.life).items.sort(),['charm','mint'])
 for(const job of [{kind:'delivery',order:'parcel',parcel:true,target:'dorm'},{kind:'lap',cp:1,target:'study'}]){
   const path=taskTrail(job)
   const [x,y]=path[0],result=trailGuide(job,{x,y})
   assert(result.metres>100&&result.aim)
   assert(result.steps.length>4)
   assert(result.steps.every(s=>ground(s.x,s.y)>=0))
 }
})
