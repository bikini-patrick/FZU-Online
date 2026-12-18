// node checks/voice402.mjs — isolated Chrome contexts, loopback, synthetic audio only.
import assert from 'node:assert/strict'
import {createHash,X509Certificate} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createLan} from '../server.mjs'
import {ensureTls} from '../tools/https26.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const work=mkdtempSync(join(tmpdir(),'fzu-voice402-'))
const errors=[]
let browser,app
const button=key=>'[data-voice="'+key+'"]'
const click=(p,selector)=>p.locator(selector).click()
const shown=(p,selector)=>p.locator(selector).waitFor({state:'visible'})
const noCapture=p=>p.waitForFunction(()=>probe.tracks.every(t=>t.readyState==='ended'))
const disconnected=p=>p.waitForFunction(()=>probe.peers.length>0&&
  probe.peers.every(pc=>pc.connectionState==='closed')&&
  ![...document.querySelectorAll('audio')].some(a=>a.srcObject))
const capturing=p=>p.waitForFunction(()=>probe.tracks.some(t=>t.readyState==='live'&&t.enabled))
const muted=(p,value)=>p.waitForFunction(expected=>{
  const audio=[...document.querySelectorAll('audio')].filter(a=>a.srcObject)
  return audio.length===1&&audio[0].muted===expected&&(expected||!audio[0].paused)
},value)
async function audioEnergy(p){
  // Read the real receiving transceiver, not just the roster's "unmuted" flag.
  for(let wait=0;wait<100;wait++){
    const stats=await p.evaluate(async()=>{
      const pcs=probe.peers.filter(pc=>pc.connectionState==='connected')
      if(pcs.length!==1)return
      for(const r of (await pcs[0].getStats()).values()){
        if(r.type==='inbound-rtp'&&r.kind==='audio'&&r.packetsReceived>=8&&r.bytesReceived>0&&r.totalAudioEnergy>0)
          return {packets:r.packetsReceived,bytes:r.bytesReceived}
      }
    })
    if(stats?.packets>=8&&stats.bytes>0)return stats
    await new Promise(r=>setTimeout(r,150))
  }
  assert.fail('No non-silent inbound audio RTP')
}
async function player(url,name,mobile){
  const p=await browser.newPage({
    viewport:mobile?{width:844,height:390}:{width:1280,height:720},
    isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1
  })
  p.setDefaultTimeout(30000)
  p.on('pageerror',e=>errors.push(e.name+': '+e.message))
  await p.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===url?r.continue():r.abort())
  await p.addInitScript(()=>{
    localStorage.setItem('fzu-look-23',JSON.stringify({quality:0,auto:false,sound:false}))
    const test=window.probe={peers:[],tracks:[],calls:0,joins:0}
    window.RTCPeerConnection=class extends RTCPeerConnection{
      constructor(...args){super(...args);test.peers.push(this)}
    }
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        test.socket=this
        this.addEventListener('message',e=>{
          const m=JSON.parse(e.data)
          if(m.type==='joined'){test.joins++;test.id=m.id}
          if(m.type==='state'){test.team=m.team?.mine?.members.length;test.visible=m.positions.length}
        })
      }
    }
    const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia=async constraints=>{
      test.calls++
      if(!constraints.audio||constraints.video)throw Error('Only audio may be requested')
      if(test.deny)throw new DOMException('Synthetic denial','NotAllowedError')
      const stream=await get(constraints)
      test.tracks.push(...stream.getTracks())
      if(test.delay)await new Promise(resolve=>{test.resolve=resolve})
      return stream
    }
  })
  await p.goto(url)
  assert(await p.evaluate(()=>window.isSecureContext))
  await p.fill('#name',name)
  await click(p,'[data-map=gate]')
  await click(p,'#enter')
  await shown(p,'#roomLabel:not(:empty)')
  assert.equal(await p.evaluate(()=>probe.socket.url.startsWith('wss:')),mobile)
  if(mobile)await p.tap('#voice40')
  else await click(p,'#voice40')
  await shown(p,button('listen'))
  assert.equal(await p.inputValue('#voiceChannel40'),'nearby')
  assert.equal(await p.evaluate(()=>probe.calls),0)
  assert(await p.evaluate(()=>document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth))
  return p
}

try{
  // Pin just this fixture's leaf key in the disposable browser. Do not modify any trust store.
  const tls=ensureTls(work,['127.0.0.1'])
  const key=new X509Certificate(tls.cert).publicKey.export({type:'spki',format:'der'})
  const pin=createHash('sha256').update(key).digest('base64')
  app=createLan({tls})
  const port=await app.listen(0,'127.0.0.1')
  browser=await chromium.launch({channel:'chrome',headless:true,args:[
    '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--mute-audio',
    '--ignore-certificate-errors-spki-list='+pin,'--disable-background-networking',
    '--disable-background-timer-throttling','--disable-renderer-backgrounding','--enable-unsafe-swiftshader'
  ]})
  const desk=await player('http://127.0.0.1:'+port,'小旗',false)
  const phone=await player('https://127.0.0.1:'+app.securePort,'阿榕',true)
  const both=[desk,phone]
  await click(desk,button('listen'))
  await phone.evaluate(()=>{probe.deny=true})
  await phone.tap(button('mic'))
  await phone.locator('.voice26').filter({hasText:'未获麦克风权限'}).waitFor()
  await shown(desk,button('mute'))
  assert.equal(await desk.evaluate(()=>probe.calls),0)
  assert.equal(await phone.evaluate(()=>probe.tracks.length),0)
  await click(desk,button('mic'))
  await muted(phone,false)
  console.log('PASS denied microphone keeps listen-only RTP',await audioEnergy(phone))
  await phone.tap(button('mute'))
  await muted(phone,true)
  await phone.tap(button('mute'))
  await muted(phone,false)
  await phone.evaluate(()=>{probe.deny=false})
  await phone.tap(button('mic'))
  await muted(desk,false)
  console.log('PASS per-peer mute + reverse RTP',await audioEnergy(desk))
  await click(desk,'#close')
  await click(desk,'#menu')
  await click(desk,'[data-action=studio]')
  await shown(desk,'#leaveStudio')
  await noCapture(desk)
  await muted(phone,true)
  await click(desk,'#leaveStudio')
  await click(desk,'#voice40')
  await click(desk,button('mic'))
  await capturing(desk)
  console.log('PASS photo mode cannot hide an active microphone')

  for(const p of both){
    await click(p,button('ptt'))
    await noCapture(p)
    await click(p,'#close')
    await shown(p,'#talk40')
  }
  await click(desk,'#chat')
  await desk.fill('#speech','组队前试试按键 ')
  const calls=await desk.evaluate(()=>probe.calls)
  await desk.keyboard.press('KeyY')
  assert.equal(await desk.evaluate(()=>probe.calls),calls)
  await click(desk,'#talk button')
  await click(desk,'#close')
  await desk.keyboard.down('KeyY')
  await capturing(desk)
  await muted(phone,false)
  await desk.keyboard.up('KeyY')
  await noCapture(desk)
  await muted(phone,true)
  const cdp=await phone.context().newCDPSession(phone)
  const box=await phone.locator('#talk40').boundingBox()
  const touch=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?
    [{x:box.x+box.width/2,y:box.y+box.height/2}]:[]})
  await touch('touchStart')
  await capturing(phone)
  await muted(desk,false)
  await touch('touchEnd')
  await noCapture(phone)
  await muted(desk,true)
  // Resolve a delayed permission dialog after releasing the button.
  await phone.evaluate(()=>{probe.delay=true})
  await touch('touchStart')
  await phone.waitForFunction(()=>!!probe.resolve)
  await touch('touchCancel')
  await phone.evaluate(()=>{probe.delay=false;probe.resolve()})
  await noCapture(phone)
  await cdp.detach()
  console.log('PASS keyboard + landscape touch push-to-talk, including late permission after touchcancel')

  await click(desk,'#mini')
  await click(desk,'[data-action=travel][data-value=study]')
  await desk.waitForFunction(()=>probe.visible===1)
  await Promise.all(both.map(disconnected))
  console.log('PASS moving out of range closes nearby connections')
  for(const p of both){
    await click(p,'#voice40')
    await p.selectOption('#voiceChannel40','team')
    assert.equal(await p.inputValue('#voiceChannel40'),'team')
    assert(!await p.isVisible(button('mic')))
    await click(p,'.voice26 [data-action=hub][data-value=team]')
  }
  await desk.locator('.team26 [data-action=team]').filter({hasText:'发起'}).first().click()
  await desk.waitForFunction(()=>probe.team===1)
  await click(desk,'#close')
  await phone.locator('.team26 [data-action=team]').filter({hasText:'加入'}).tap()
  await phone.waitForFunction(()=>probe.team===2)
  await click(phone,'#close')
  for(const p of both){
    await p.waitForFunction(()=>probe.team===2)
    await click(p,'#voice40')
    assert.equal(await p.inputValue('#voiceChannel40'),'team')
    await click(p,button('mic'))
    await capturing(p)
  }
  console.log('PASS distant teammates exchange audio',await Promise.all(both.map(audioEnergy)))
  await phone.tap(button('leave'))
  await noCapture(phone)
  await Promise.all(both.map(disconnected))
  await phone.tap(button('mic'))
  await audioEnergy(desk)
  await click(desk,'#close')
  await click(desk,'#teamHint26')
  await desk.locator('.team26 [data-action=team]').filter({hasText:'解散'}).click()
  await click(desk,'#close')
  for(const p of both){
    await p.waitForFunction(()=>!probe.team)
    await noCapture(p)
    await disconnected(p)
  }
  console.log('PASS leave, rejoin, disband releases both microphones and peers')
  // A game reconnect must never restore a hot microphone.
  await click(desk,'#voice40')
  await desk.selectOption('#voiceChannel40','nearby')
  await click(desk,button('mic'))
  await capturing(desk)
  const id=await desk.evaluate(()=>{probe.socket.close();return probe.id})
  await desk.waitForFunction(()=>probe.joins===2&&document.querySelector('#load').hidden)
  assert.equal(await desk.evaluate(()=>probe.id),id)
  await noCapture(desk)
  console.log('PASS reconnect restores player without restoring capture')
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await app?.close()
  rmSync(work,{recursive:true,force:true})
}
