import {test} from 'node:test'
import assert from 'node:assert/strict'
import {frameBudget,smoothStep} from '../public/motion25.mjs'
import {clearArm,paddedArm} from '../public/camera.mjs'
test('手机自动档先降分辨率再调整质量，保持平稳后能逐步恢复，不干扰手动档',()=>{
 const budget=frameBudget(2,true)
 let plan={tier:2}
 for(let i=0;i<230;i++)plan=budget(70,plan.tier,true)
 assert(plan.tier===0&&plan.scale<1)
 for(let i=0;i<5200;i++)plan=budget(16,plan.tier,true)
 assert.deepEqual(plan,{tier:2,scale:1})
 for(let i=0;i<400;i++)plan=budget(110,3,false)
 assert.deepEqual(plan,{tier:3,scale:1})
})
test('镜头侧面遇墙立即限距，狭窄拐角跳过穿墙插值，连续台阶有坡度',()=>{
 const height=(x,y)=>x>1&&y>.08?-1:0
 const a=[0,0,1.3],f=[-1,0,0]
 assert(paddedArm(a,f,[0,1,0],4,height,false)<1)
 assert(clearArm(a,f,4,height,false)>3)
 const p={x:1.4,y:0,z:0,moving:true}
 smoothStep({x:.9,y:.4,z:0},p,.25,height)
 assert.equal(p.x,1.4)
 const q={x:1,y:0,z:.4,moving:true}
 smoothStep({x:.65,y:0,z:.2},q,.5,()=>.2)
 assert(q.stair>0&&Math.abs(q.z-.3)<1e-6)
})

import {campusHeight,outside,entrances,librarySteps,doorAt} from '../public/entrances.mjs'
import {move} from '../public/rules.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const grid = gunzipSync(readFileSync(new URL('../public/assets/nav.bin',import.meta.url)))
const height=campusHeight((x,y)=>{const h=grid[Math.floor((y+1024)*4)*8192+Math.floor((x+1024)*4)];return h===255?-1:h*.1})
test('六处楼门和图书馆外梯 574 条双向步行线，内廊只走中央通口',()=>{
for(const d of [...entrances,librarySteps]){
 const max=d===librarySteps?14:d.id==='study'?11:d.id==='dorm'?8:d.id==='class'?13:d.id==='jinjiang'?10:10
 const min=d===librarySteps?1.3:d.exit
 let pass=0,bad=[],bad1=[],tries=0
 for(let k=-20;k<=20;k++){
  const side=(d===entrances[2]?1.15:d.half)*k/21
  for(const dir of [1,-1]){
   const p=outside(d,dir>0?max:min,side);p.z=height(p.x,p.y)
   if(p.z<0){bad1.push([side.toFixed(1),dir]);continue}
   tries++
   for(let i=0;i<Math.floor((max-min)/.085);i++)move(p,{x:dir*d.c,y:dir*d.s},.025,height)
   const t=-(p.x-d.x)*d.c-(p.y-d.y)*d.s
   if(Math.abs(t-(dir>0?min:max))<.24)pass++
   else bad.push([side.toFixed(1),dir,t.toFixed(1)])
  }
 }
 assert.deepEqual([pass,tries,bad,bad1],[82,82,[],[]],d.id)
}
})
