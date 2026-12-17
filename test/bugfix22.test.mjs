import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../lib/game.mjs'
import {followArm,clearArm} from '../public/camera.mjs'
import {campusHeight,entryButton,outside,entrances} from '../public/entrances.mjs'
import {personalNotice,stateNotice} from '../public/campus.mjs'
import {move} from '../public/rules.mjs'
import {taskTrail,trailGuide,orders,lapSites,site,errandHud} from '../public/errands.mjs'

const nav=gunzipSync(readFileSync(new URL('../public/assets/nav.bin',import.meta.url)))
const height=campusHeight((x,y)=>{
  const n=nav[Math.floor((y+1024)*4)*8192+Math.floor((x+1024)*4)]
  return n===255?-1:n*.1
})

test('晋江楼打卡前保留 T，打卡后 E 进楼；普通车必须明确选择还车并进入',()=>{
  assert.equal(entryButton(site('jinjiang'),false,false).key,'T')
  assert.equal(entryButton(site('jinjiang'),true,false).key,'E')
  assert.equal(entryButton(site('gate'),true,false),null)
  assert.equal(entryButton(site('food'),false,true).action,'parkEnter')
  const g=new Game({code:'012345'})
  g.join({id:'a',name:'晨风'},0)
  const act=m=>g.action('a',m,10)
  const p=g.players.get('a')
  act({type:'travel',place:'food'})
  act({type:'bike',action:'rent'})
  assert.throws(()=>act({type:'enter',place:'food'}),/还车/)
  assert.throws(()=>act({type:'enter',place:'food',returnBike:'false'}),/还车/)
  assert.throws(()=>act({type:'enter',place:'dorm',returnBike:true}),/入口/)
  assert(p.bike)
  assert.match(act({type:'enter',place:'food',returnBike:true}),/已还车.*紫荆园/)
  assert(!p.bike&&p.inside==='food')
})

test('任务在门前给出室外标记提示，只有实际目标 5 米内显示交付按钮',()=>{
  const delivery={kind:'delivery',order:'noodles',target:'study',parcel:true,remaining:22}
  const hud=(p,job)=>errandHud({errand:{job}},p,(_,label)=>label)
  const outsideStudy=outside(entrances.find(d=>d.id==='study'))
  const away=hud(outsideStudy,delivery)
  assert.match(away.hint,/暂不能进楼.*室外橙色标记/)
  assert.doesNotMatch(away.bar,/交给/)
  const near=hud({...site('study'),inside:null},delivery)
  assert.match(near.hint,/无需进楼/)
  assert.match(near.bar,/交给收件人/)
  assert.match(hud(outsideStudy,{kind:'lap',target:'avenue',cp:0,remaining:60}).hint,/室外检查点/)
})

test('教学楼第一级斜穿网格角点骑行上下均不断速，保留侧边台基和后墙',()=>{
  for(const [x,y,az] of [[21.680935,201.51207,2.5830873],[18.288743,203.631747,-.55850536]]){
    const p={x,y,az,z:height(x,y),bike:true,speed:12,steer:0}
    for(let n=0;n<12;n++){
      move(p,{x:0,y:1,run:true},.05,height)
      assert.equal(p.speed,12)
    }
    if(az>0)assert(p.z>=2.4)
    else assert(p.z<=.2)
  }
  assert.equal(height(20.625,202.125),.1)
  assert.equal(height(20.375,202.375),.5)
  assert.equal(height(15.625,195.125),0)
  assert.equal(height(15.875,195.125),.5)
  assert.equal(height(10.986,207.513),-1)
})

test('日晷沿 360 个方向跨过中间踏步，普通移动即可上下',()=>{
  const cx=284.64712,cy=138.2594
  for(let deg=0;deg<360;deg++){
    const c=Math.cos(deg*Math.PI/180),s=Math.sin(deg*Math.PI/180)
    const p={x:cx+9*c,y:cy+9*s}
    p.z=height(p.x,p.y)
    for(const dir of [-1,1]){
      for(let i=0;i<14;i++)move(p,{x:c*dir,y:s*dir,run:false},.05,height)
      assert(Math.abs(p.z-(dir<0?.8:.3))<.001)
    }
  }
})

test('食堂栏杆附近 1.97 米到 1.83 米不再切换视角，贴墙收近、离墙阻尼回弹',()=>{
  for(const [id,depth,az] of [['food',2.16,2.5],['rose',4.16,2.3]]){
    const gate=entrances.find(d=>d.id===id)
    const f=[Math.cos(az)*Math.cos(.16),Math.sin(az)*Math.cos(.16),-Math.sin(.16)]
    let arm=null
    for(let n=0;n<20;n++){
      const {x,y}=outside(gate,depth-(n%2?0:.08),4)
      const z=height(x,y)
      const limit=clearArm([x,y,z+1.1],f,4.65,height,false)
      assert(Math.abs(limit-(n%2?1.83:1.97))<.001)
      arm=followArm(arm,limit,1/60)
      assert(arm.visible&&arm.length<=limit&&arm.length>1.8)
    }
    arm=followArm(arm,.75,1/60)
    assert(!arm.visible&&arm.length<=.75)
    for(let n=0;n<30;n++)arm=followArm(arm,n%2?1.2:.94,.05)
    assert(!arm.visible)
    arm=followArm(arm,4.65,1/60)
    assert(arm.length<1.7)
    for(let n=0;n<75;n++)arm=followArm(arm,4.65,1/60)
    assert(arm.visible&&arm.length>4.64&&arm.length<=4.65)
  }
})

test('跳帧及短暂重连仅补取新通知，首次进房、重复快照与模式切换不回放',()=>{
  const notes=[{seq:1,text:'已还车'},{seq:3,text:'闭馆 · 学分 +1'},{seq:4,text:'任务完成'}]
  const d={mode:'free',note:notes[2],notes}
  const p={mode:'free',note:notes[0]}
  assert.equal(personalNotice(null,d),'')
  assert.equal(personalNotice(p,d),'闭馆 · 学分 +1 · 任务完成')
  assert.equal(personalNotice(d,d),'')
  assert.equal(personalNotice({mode:'hide'},d),'')
  assert.equal(personalNotice(p,{mode:'free',note:notes[1]}),notes[1].text)
})

test('三条配送路线与四段校园跑每 25 厘米取样，沿途箭头全部在可走地面',t=>{
  const jobs=[...orders.map(q=>({kind:'delivery',order:q.id,target:q.to,parcel:true})),...lapSites.map((target,cp)=>({kind:'lap',target,cp}))]
  let total=0
  for(const job of jobs){
    const route=taskTrail(job),seen=new Set()
    for(let i=1;i<route.length;i++){
      const [a,b]=route[i-1],[x,y]=route[i],n=Math.ceil(Math.hypot(a-x,b-y)/.25)
      for(let j=0;j<=n;j++){
        const guide=trailGuide(job,{x:a+(x-a)*j/n,y:b+(y-b)*j/n})
        for(const s of guide.steps){
          assert(height(s.x,s.y)>=0)
          seen.add([s.x,s.y].join())
          total++
        }
      }
    }
    assert(seen.size>0)
  }
  t.diagnostic(total+' 次箭头高度检查')
})

test('先收到骑行输入仍能通知到期，重连能补取断线期间的新消息',()=>{
  const g=new Game({code:'012345'})
  for(const id of ['a','b'])g.join({id,name:id},0)
  g.action('a',{type:'buy',item:'short'},0)
  g.action('b',{type:'buy',item:'umbrella'},0)
  g.tick(.05,89990)
  const prev=g.state('a',89990)
  g.action('a',{type:'sky',weather:'rain'},89995)
  g.action('a',{type:'input',x:0,y:0,az:1},90001)
  g.tick(.05,90040)
  const next=g.state('a',90040)
  assert.equal(next.notes.length,2)
  assert.match(stateNotice(prev,next),/自动还车.*共撑一把伞/)
  assert.equal(stateNotice(next,next),'')
  assert.equal(stateNotice(null,next),'')
})

test('同帧任务超时、短租到期与其他玩家发言均可见',()=>{
  const g=new Game({code:'012345'})
  g.join({id:'a',name:'青禾'},0)
  g.action('a',{type:'errand',action:'accept',order:'noodles'},0)
  g.action('a',{type:'buy',item:'short'},630000)
  g.tick(.05,719950)
  const prev=g.state('a',719950)
  g.tick(.05,720000)
  const next=g.state('a',720000)
  assert.match(stateNotice(prev,next,'小旗来了'),/跑腿任务超时.*自动还车.*小旗来了/)
  assert.equal(stateNotice(next,next),'')
})

test('走到图书馆东阶和紫荆园玻璃门边缘仍能从本楼进入、原路退出',()=>{
  for(const [place,x,y] of [['study',235.6,127.8],['study',213.3,121],['food',-377.513,-596.815],['dorm',-496.98,-685.49],['class',10.05,205.23],['jinjiang',552.5,322.43]]){
    const g=new Game({code:'012345'})
    g.join({id:'a',name:'小旗'},0)
    const p=g.players.get('a')
    Object.assign(p,{x,y,z:height(x,y)})
    assert(p.z>=0)
    g.action('a',{type:'enter',place},100)
    assert.equal(p.inside,place==='jinjiang'?'foyer':place)
    g.action('a',{type:'exit'},200)
    assert.equal(p.z,height(p.x,p.y))
    assert(Math.hypot(p.x-x,p.y-y)<13)
  }
})
