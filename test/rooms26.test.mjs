import test from 'node:test'
import assert from 'node:assert/strict'
import {interiors,stairs,roomById,journalFrom} from '../public/places22.mjs'
import {indoorHeight} from '../public/life.mjs'
import {initLife,lifeAction} from '../lib/life.mjs'
import {inShop} from '../public/market26.mjs'

for(const [lower,top] of [['food','tea'],['rose','mart']]){
  test('二楼营业区 '+top+' 全部八个起点和服务台、楼梯畅通',()=>{
    const shop=roomById(top)
    assert.equal(shop.site,lower)
    assert.equal(stairs(lower).next,top)
    assert.equal(stairs(top).next,lower)
    assert.deepEqual(shop.point,[0,3])
    for(let slot=0;slot<8;slot++){
      const p={slot}
      initLife(p,0)
      p.inside=lower
      const floor=()=>lifeAction(p,{type:'floor'},1,()=>0)
      floor()
      assert.equal(p.inside,top)
      assert.equal(indoorHeight(p.x,p.y,top),0)
      assert.equal(inShop(p),false)
      for(let i=1;i<=100;i++)assert.equal(indoorHeight(p.x*(1-i/100),p.y+(3-p.y)*i/100,top),0)
      p.x=0;p.y=3
      assert.equal(inShop(p),true)
      for(let x=0;x<=4.7;x+=.05)assert.equal(indoorHeight(x,4,top),0)
      assert.equal(indoorHeight(0,5.1,top),-1)
      for(const [l,h,b,t] of shop.walls)assert.equal(indoorHeight((l+h)/2,(b+t)/2,top),-1)
      floor()
      assert.equal(p.inside,lower)
      assert.equal(indoorHeight(p.x,p.y,lower),0)
    }
  })
}
test('新旧房间可独立存入手帐，过期标识不保留',()=>{
 const ids=interiors.map(q=>q.id)
 assert.equal(new Set(ids).size,5)
 assert.deepEqual(journalFrom({tours:[...ids,'stale','tea']}).tours,ids)
 assert.deepEqual(journalFrom({tours:['foyer','stacks']}).tours,['foyer','stacks'])
})
