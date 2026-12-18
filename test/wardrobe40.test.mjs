import test from 'node:test'
import assert from 'node:assert/strict'
import {WARDROBE,slots,defaultLook,normalizeLook,isUnlocked,legacyLook,materials40,canWear,collections,colorKey} from '../public/wardrobe.mjs'
import {createActors} from '../public/avatar.mjs'

test('V4.0 wardrobe · slot counts, legal IDs and all colors roundtrip',()=>{
  assert.deepEqual(slots.map(s=>WARDROBE[s].length),[12,6,5,3,3,5])
  const ids=new Set(),full={mint:true,stamps:collections.flatMap(c=>c.stamps)}
  for(const slot of slots)for(const item of WARDROBE[slot]){
    assert.ok(!ids.has(item.id));ids.add(item.id)
    assert.ok(item.colors.length>=4)
    for(let i=0;i<item.colors.length;i++){
      const look={...defaultLook(item.id.startsWith('hair_f')?'female':'male'),[slot]:item.id,[colorKey(slot)]:i}
      assert.deepEqual(normalizeLook(look,{},full),look)
      assert.match(materials40(look)[colorKey(slot)],/^#[a-f0-9]{6}$/)
      if(i>=9)assert.equal(materials40(look)[colorKey(slot)],collections[i-9].colors[slots.indexOf(slot)-1])
      assert.deepEqual(legacyLook(look).look,look)
    }
  }
})
test('V4.0 wardrobe · old saves and invalid color, hairstyle, ID, lock or value',()=>{
  const female=normalizeLook(null,{gender:'female',color:3,outfit:2,hair:1})
  assert.equal(female.hair,'hair_f3')
  assert.equal(female.top,'top_1')
  assert.equal(female.topColor,4)
  assert.equal(female.bottom,'bottom_1')
  assert.deepEqual(normalizeLook({gender:'female',hair:'hair_m1',top:'top_7',bagColor:'3',bottomColor:-1,shoesColor:NaN,accessory:'acc_4',accColor:0}),defaultLook('female'))
  assert.deepEqual(normalizeLook({gender:{},hair:[],top:null,shoes:'shoes_999',accessory:'__proto__',topColor:800}),defaultLook('male'))
  for(const [index,id] of [[3,'canteen'],[4,'avenue']]){
    const item=WARDROBE.accessory[index]
    assert.equal(isUnlocked(item,{}),false)
    assert.equal(isUnlocked(item,{stamps:[id]}),true)
    const look={...female,accessory:item.id}
    assert.equal(normalizeLook(look,{},{}).accessory,'acc_0')
    assert.equal(normalizeLook(look,{},{stamps:[id]}).accessory,item.id)
  }
})
test('V4.0 wardrobe · page completion gates all five garment palettes',()=>{
  for(const [i,set] of collections.entries()){
    const empty={stamps:set.stamps.slice(0,-1)},full={mint:!!set.item,stamps:[...set.stamps]}
    assert.equal(canWear(set,empty),false)
    assert.equal(canWear(set,full),true)
    for(const slot of slots.slice(1)){
      const key=colorKey(slot)
      const look={...defaultLook('male'),[key]:9+i}
      assert.equal(normalizeLook(look,{},empty)[key],0)
      assert.deepEqual(normalizeLook(look,{},full),look)
    }
  }
})
test('V4.0 wardrobe · finite GPU buffers through motions, all slots and crowded LOD',()=>{
  // Intercept the upload boundary. Shader compilation is checked separately in Chrome.
  let draws=0,uploads=0
  const gl=new Proxy({
    getShaderParameter:()=>true,getProgramParameter:()=>true,
    bufferData(_,data,usage,start=0,count=data.length){
      if(!(data instanceof Float32Array))return
      uploads++
      for(let j=start;j<start+count;j++)if(!Number.isFinite(data[j]))throw Error('Bad GPU float at '+j)
    },
    drawElementsInstanced:()=>draws++
  },{get:(api,key)=>api[key]||(()=>({}))})
  const draw=createActors(gl)
  const vp=[0,0,-1,-1,1,0,0,0,0,1,0,0,0,-1.3,2.96,3]
  const actors=Array.from({length:50},(_,i)=>{
    const look=defaultLook(i%2?'female':'male')
    for(const slot of slots){
      const items=WARDROBE[slot]
      look[slot]=items[(slot==='hair'?(i%2?0:6)+Math.floor(i/2)%6:i%items.length)].id
    }
    return {id:String(i),...legacyLook(look),x:-Math.floor(i/4)*2,y:i%4-2,z:0,az:i*.23}
  })
  for(const [step,gesture] of ['wave','stamp','peace','sit','',''].entries()){
    for(const p of actors)Object.assign(p,{gesture,bike:step===5,moving:step>=4,speed:4,run:step===4})
    for(let i=0;i<4;i++)draw(vp,actors,(step*4+i)*.12,[3,0,.85],{quality:step%4})
  }
  assert.ok(draws>24&&uploads>24)
})
