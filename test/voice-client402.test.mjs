import test from 'node:test'
import assert from 'node:assert/strict'
import {createVoice,voiceGain} from '../public/voice26.mjs'

test('小队音量不变，附近音量随距离递减，绝不放大',()=>{
  assert.equal(voiceGain('team',600),1)
  assert.equal(voiceGain('nearby',1),1)
  for(let i=3;i<=20;i++)assert.ok(voiceGain('nearby',i)<voiceGain('nearby',i-1))
  assert.ok(Math.abs(voiceGain('nearby',20)-.08)<1e-6)
})

test('移动浏览器音量只读，音频上下文暂挂时仍按距离设增益，静音和移除立即生效',t=>{
  const originals=new Map()
  function set(k,v){originals.set(k,Object.getOwnPropertyDescriptor(globalThis,k));globalThis[k]=v}
  let pc,gain,ctx,voice
  t.after(()=>{
    voice?.reset()
    for(const [k,d] of originals)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]
  })
  const audio={get volume(){return 1},setAttribute(){},remove(){},paused:true,
    async play(){this.paused=false},pause(){this.paused=true}}
  class PC{constructor(){pc=this}close(){}}
  class Node{connect(next){return next}disconnect(){this.removed=true}}
  class Context{
    constructor(){ctx=this;this.state='suspended'}
    createAnalyser(){return new Node()}
    createMediaStreamSource(){return new Node()}
    createGain(){gain=new Node();gain.gain={value:1};return gain}
    async resume(){}
    async close(){}
  }
  set('document',{addEventListener(){},createElement:()=>audio,body:{append(){}}})
  set('window',{addEventListener(){},RTCPeerConnection:PC,AudioContext:Context})
  set('RTCPeerConnection',PC)
  set('MediaStream',class{})
  voice=createVoice(()=>{})
  voice.update('z',[])
  const fake={isConnected:false,classList:{add(){}}}
  voice.mount(fake)
  const click=key=>fake.onclick({target:{closest:()=>({dataset:{voice:key,id:'a'}})},stopPropagation(){}})
  click('listen')
  const me={id:'z',joinSeq:1,session:'me',muted:true}
  const peer={id:'a',session:'peer',link:'L',muted:false,distance:20}
  const roster=members=>voice.receive({type:'voice',action:'roster',members})
  roster([me,peer])
  pc.ontrack({track:{kind:'audio'}})
  assert.equal(audio.muted,true)
  assert.ok(voice.status().blocked)
  assert.ok(Math.abs(gain.gain.value-.08)<1e-6)
  ctx.state='running';ctx.onstatechange()
  assert.equal(voice.status().blocked,false)
  click('mute');assert.equal(gain.gain.value,0)
  roster([me,{...peer,distance:0}]);assert.equal(gain.gain.value,0)
  click('mute');assert.equal(gain.gain.value,1)
  roster([me]);assert.ok(gain.removed)
})
