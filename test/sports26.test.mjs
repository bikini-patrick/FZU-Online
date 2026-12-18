import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {sportAction,sportView} from '../lib/sports26.mjs'
import {fields,nearField,aimSample,shotResult,ballPoint,sportHud,sportNext} from '../public/fields26.mjs'

const nav=gunzipSync(readFileSync(new URL('../public/assets/nav.bin',import.meta.url)))
function height(x,y){
 const h=nav[Math.floor(4*(y+1024))*8192+Math.floor(4*(x+1024))]
 return h===255?-1:h/10
}
function setup(f){
 const players=['a','b'].map((id,i)=>({id,name:'<同学'+i+'>',x:f.x+i*.5,y:f.y,z:height(f.x,f.y),az:f.az,jumpedAt:-Infinity,life:{term:{scored:0,shots:0}}}))
 const ctx={players,height,room:{},now:0}
 const act=(p,action,t,data={})=>sportAction(p,{type:'sport',action,...data},{...ctx,now:t})
 const view=(p,now)=>sportView(p,{...ctx,now})
 return {act,view,a:players[0],b:players[1],state:(p,now)=>({mode:'passport',players,now,sports:view(p,now)})}
}
for(const f of fields){
 test(f.name+' · 八人传送偏移、落点与球心匹配原场地',()=>{
   for(let i=-4;i<=4;i++){
     const p={x:f.x-.5*i*Math.sin(f.az),y:f.y+.5*i*Math.cos(f.az)}
     assert.equal(height(p.x,p.y),.2)
     assert.equal(nearField(p),f)
     assert.equal(nearField({...p,inside:'dorm'}),undefined)
     const s={...p,z:.2,field:f.id,power:0,side:0,hit:true}
     const duration=f.id==='hoop'?1230:780
     const pt=ballPoint(s,duration)
     assert.ok(Math.hypot(pt[0]-f.tx,pt[1]-f.ty,pt[2]-f.tz)<.0001)
     for(let age=0;age<=2500;age+=20){
       const loc=ballPoint(s,age)
       assert.ok(loc.every(Number.isFinite)&&loc[2]>=.30)
     }
   }
 })
 test(f.name+' · 双人同步、公开榜、出手冷却、客户端不能伪造成绩',()=>{
   const {a,b,act,view,state}=setup(f)
   for(const p of [a,b])act(p,'aim',0)
   assert.equal(sportNext(state(a,1),a),'lock')
   assert.throws(()=>act(a,'shoot',150),/瞄准/)
   assert.throws(()=>act(a,'lock',130),/指针/)
   act(b,'lock',230,{side:0});act(b,'shoot',460,{power:0,hit:true})
   act(a,'lock',800)
   assert.equal(sportNext(state(a,805),a),'shoot')
   act(a,'shoot',1600)
   assert.equal(sportNext(state(a,1610),a),null)
   assert.throws(()=>act(a,'aim',1750),/落地/)
   assert.throws(()=>act(a,'shoot',1750),/瞄准/)
   assert.equal(a.life.term.scored,1)
   assert.equal(b.life.term.scored,0)
   const shared=view(a,1700)
   assert.equal(shared.flights.length,2)
   assert.deepEqual(view(b,1700).flights,shared.flights)
   assert.deepEqual(shared.scores,[{id:'a',shots:1,scored:1},{id:'b',shots:1,scored:0}])
   assert.equal(view(a,4200).flights.length,0)
   const html=sportHud(state(a,4210),a,{btn:(k,label)=>label,esc:v=>v.replaceAll('<','&lt;')})
   assert.ok(html.includes('开始瞄准')&&html.includes('&lt;同学')&&!html.includes('<同学'))
 })
}
test('瞄准和蓄力使用服务器时间；离场、过期、转入活动和取消使动作失效',()=>{
 const {a,act,view}=setup(fields[0])
 for(const field of ['bike','bus','pair','hook','sessionLesson','tray','job','offline']){
   a[field]=true;assert.throws(()=>act(a,'aim',0),/空手/);delete a[field]
 }
 act(a,'aim',0);a.x+=.6
 assert.throws(()=>act(a,'lock',800),/瞄准/)
 act(a,'aim',1000);assert.equal(view(a,12500).aim,null)
 act(a,'aim',13000);act(a,'cancel',13001);assert.throws(()=>act(a,'lock',13800),/瞄准/)
 a.x+=4;assert.throws(()=>act(a,'aim',15000),/罚球点/)
 assert.deepEqual([0,800,1600,2400,3200].map(aimSample),[-1,0,1,0,-1])
 assert.equal(shotResult({field:'hoop',side:.31,power:.31}),false)
 assert.equal(shotResult({field:'goal',side:0,power:-.75}),false)
 assert.equal(a.life.term.shots,0)
})
