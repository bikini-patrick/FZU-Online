// Run with node checks/comms26.mjs. Test entirely on loopback using synthetic Chrome audio.
// No permissions, accounts, certificates or microphone settings on the computer are changed.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {homedir,tmpdir} from 'node:os'
import {mkdtempSync,rmSync} from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createLan} from '../server.mjs'
import {ensureTls} from '../tools/https26.mjs'

const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}
catch{pw=require(path.join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const work=mkdtempSync(path.join(tmpdir(),'fzu-comms26-'))
const errors=[]
let app,browser
const button=k=>'[data-voice="'+k+'"]'
const click=(p,s)=>p.locator(s).click()
const shown=(p,s)=>p.locator(s).waitFor({state:'visible'})
const hidden=(p,s)=>p.locator(s).waitFor({state:'hidden'})
const textAt=(p,s,msg)=>p.locator(s).filter({hasText:msg}).waitFor({state:'visible'})
const sound=(p,muted)=>p.waitForFunction(expected=>{
  const audio=Array.from(document.querySelectorAll('audio')).filter(a=>a.srcObject)
  return audio.length===1&&audio[0].muted===expected&&(expected||!audio[0].paused)
},muted)
async function sendText(p,message){
  await p.fill('#speech',message)
  await click(p,'#talk button')
  await textAt(p,'#messages',message)
  assert.equal(await p.inputValue('#speech'),'')
}
async function received(p){
  const expiry=Date.now()+25000
  let stats
  do {
    stats=await p.evaluate(async()=>{
      const pcs=window.test26.peers.filter(pc=>pc.connectionState==='connected')
      if(pcs.length!==1)return
      const reports=await pcs[0].getStats()
      for(const s of reports.values()){
        if(s.type==='inbound-rtp'&&s.kind==='audio'&&s.packetsReceived>=8&&s.bytesReceived>0&&s.totalAudioEnergy>0)
          return {packets:s.packetsReceived,bytes:s.bytesReceived}
      }
    })
    if(stats?.packets>=8&&stats.bytes>0)return stats
    await new Promise(r=>setTimeout(r,150))
  }while(Date.now()<expiry)
  assert.fail('Did not receive audio RTP with nonzero energy')
}
async function released(p){
  await p.waitForFunction(()=>{
    const {peers,tracks}=window.test26
    return tracks.every(t=>t.readyState==='ended')&&peers.every(pc=>pc.connectionState==='closed')&&!Array.from(document.querySelectorAll('audio')).some(a=>a.srcObject)
  })
  await hidden(p,'#mic26')
  assert.equal(await p.evaluate(()=>test26.mouth(test26.id)),0)
}

async function player(url,name,mobile=false,hide=false){
  const p=await browser.newPage({
    viewport:mobile?{width:844,height:390}:{width:1050,height:610},
    isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,ignoreHTTPSErrors:url.startsWith('https:')
  })
  p.setDefaultTimeout(25000)
  p.on('pageerror',e=>errors.push(name+' '+e.message))
  await p.addInitScript(()=>{
    localStorage.setItem('fzu-look-23',JSON.stringify({quality:0,auto:false,sound:false}))
    const log=window.test26={peers:[],tracks:[],calls:0,joins:0,deny:false,signals:0,members:0,texts:[],voiceErrors:[]}
    window.RTCPeerConnection=class extends RTCPeerConnection {
      constructor(...args){super(...args);log.peers.push(this)}
    }
    window.WebSocket=class extends WebSocket {
      constructor(...args){
        super(...args)
        log.socket=this
        this.addEventListener('message',event=>{
          const msg=JSON.parse(event.data)
          if(msg.type==='joined'){log.joins++;log.code=msg.code;log.id=msg.id}
          if(msg.type==='state'){
            log.phase=msg.phase
            log.players=msg.players.length
            for(const item of msg.messages||[])if(!log.texts.includes(item.text))log.texts.push(item.text)
          }
          if(msg.type==='voice'){
            if(msg.action==='signal')log.signals++
            if(msg.action==='error')log.voiceErrors.push(msg.message)
            if(msg.action==='roster')log.members=Math.max(log.members,msg.members.length)
          }
        })
      }
    }
    const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia=async constraints=>{
      log.calls++
      if(constraints.video||!constraints.audio)throw Error('Expected audio only')
      if(log.deny)throw new DOMException('Synthetic refusal','NotAllowedError')
      const stream=await get(constraints)
      log.tracks.push(...stream.getTracks())
      if(log.defer)await new Promise(resolve=>{log.release=resolve})
      return stream
    }
  })
  // Expose the read-only jaw envelope only in this isolated test page.
  await p.route('**/voice26.mjs',async route=>{
    const resp=await route.fetch()
    const body=(await resp.text()).replace(' return {receive,reset,mount,bindHud,update,status,mouth}', ' window.test26.mouth=mouth;return {receive,reset,mount,bindHud,update,status,mouth}')
    await route.fulfill({response:resp,body})
  })
  await p.goto(url)
  assert(await p.evaluate(()=>isSecureContext))
  await p.fill('#name',name)
  if(hide)await click(p,'[data-mode=hide]')
  await click(p,'#enter')
  await shown(p,'#game')
  await hidden(p,'#mic26')
  await click(p,'#chat')
  await shown(p,button('listen'))
  assert.equal(await p.evaluate(()=>test26.calls),0)
  return p
}

try{
  const tls=ensureTls(work,['127.0.0.1'])
  app=createLan({hideSeconds:90,seekSeconds:90,tls})
  const port=await app.listen(0,'127.0.0.1')
  const http='http://127.0.0.1:'+port+'/',https='https://127.0.0.1:'+app.securePort+'/'
  browser=await pw.chromium.launch({channel:'chrome',headless:true,args:[
    '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',
    '--mute-audio','--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling','--disable-renderer-backgrounding','--enable-unsafe-swiftshader'
  ]})
  const host=await player(http,'小旗',false,true)
  const code=await host.evaluate(()=>test26.code)
  const phone=await player(https+'?room='+code,'阿榕',true)
  const other=await player(http,'隔壁同学')
  assert.notEqual(code,await other.evaluate(()=>test26.code))
  assert(await phone.evaluate(()=>test26.socket.url.startsWith('wss:')))
  await click(other,button('listen'))
  await sendText(other,'隔壁消息')
  await sendText(host,'图书馆前的日晷见？')
  await textAt(phone,'#messages','图书馆前的日晷见？')
  await sendText(phone,'好，我骑车过去！')
  await textAt(host,'#messages','好，我骑车过去！')
  console.log('PASS desktop HTTP + touch HTTPS join, bidirectional text, no implicit mic')

  await click(host,button('listen'))
  assert.equal(await host.evaluate(()=>test26.calls),0)
  await phone.evaluate(()=>{test26.deny=true})
  await phone.tap(button('mic'))
  await textAt(phone,'.voice26 small','未获麦克风权限')
  await textAt(host,button('mute'),'只听')
  assert.equal(await phone.evaluate(()=>test26.tracks.length),0)
  await click(host,button('mic'))
  await textAt(phone,button('mute'),'开麦')
  await sound(phone,false)
  console.log('PASS denied mic remains listen-only, inbound audio RTP',await received(phone))
  const hostId=await host.evaluate(()=>test26.id)
  await host.waitForFunction(()=>test26.mouth(test26.id)>.05)
  await phone.waitForFunction(id=>test26.mouth(id)>.05,hostId)
  assert.equal(await other.evaluate(id=>test26.mouth(id),hostId),0)
  await phone.tap(button('mute'))
  await sound(phone,true)
  assert.equal(await phone.evaluate(id=>test26.mouth(id),hostId),0)
  console.log('PASS local/remote voice envelope follows audio and respects per-peer mute and room isolation')
  await textAt(phone,button('mute'),'已屏蔽')
  await phone.evaluate(()=>{
    const a=[...document.querySelectorAll('audio')].find(a=>a.srcObject)
    a.pause()
    a.play=()=>Promise.reject(new DOMException('Synthetic autoplay denial','NotAllowedError'))
  })
  await phone.tap(button('mute'))
  await shown(phone,button('resume'))
  assert.equal(await phone.evaluate(id=>test26.mouth(id),hostId),0)
  await phone.evaluate(()=>{for(const a of document.querySelectorAll('audio'))delete a.play})
  await phone.tap(button('resume'))
  await sound(phone,false)
  await phone.waitForFunction(id=>test26.mouth(id)>.05,hostId)
  console.log('PASS blocked playback stops remote mouth; explicit resume restores it')
  await phone.evaluate(()=>{test26.deny=false})
  await phone.tap(button('mic'))
  await textAt(host,button('mute'),'开麦')
  await sound(host,false)
  console.log('PASS local peer mute + unmute, reverse audio RTP',await received(host))
  assert.doesNotMatch(await phone.innerText('#modal'),/未获麦克风权限/)
  if(process.env.FZU_COMMS_SHOTS==='1'){
    for(const [p,file] of [[host,'chat26.jpg'],[phone,'chat26-touch.jpg']]){
      await p.screenshot({path:fileURLToPath(new URL(file,import.meta.url)),quality:90})
    }
  }

  await click(host,'#close')
  await click(host,'#mic26')
  await textAt(phone,button('mute'),'只听')
  await sound(phone,true)
  assert(await host.evaluate(()=>test26.tracks.length===1&&test26.tracks[0].readyState==='ended'))
  await click(host,'#mic26')
  await textAt(phone,button('mute'),'开麦')
  await sound(phone,false)
  await click(phone,'#close')
  await click(host,'#roomBtn')
  await click(host,'#modal [data-action=start]')
  for(const p of [host,phone]){
    await p.waitForFunction(()=>test26.phase==='hide')
    await hidden(p,'#modal')
    await click(p,'#chat')
  }
  await sendText(host,'东门见 <b>到啦</b>')
  await textAt(phone,'#messages','东门见 <b>到啦</b>')
  assert.equal(await phone.locator('#messages b').filter({hasText:'到啦'}).count(),0)
  await textAt(host,button('mute'),'开麦')
  await textAt(phone,button('mute'),'开麦')
  console.log('PASS HUD mic releases track, voice and escaped chat during hide phase')

  await phone.tap(button('leave'))
  await released(phone)
  await hidden(host,button('mute'))
  await phone.tap(button('mic'))
  await textAt(host,button('mute'),'开麦')
  await received(host)
  await click(phone,'#close')
  const id=await phone.evaluate(()=>{test26.socket.close();return test26.id})
  await phone.waitForFunction(()=>test26.joins===2&&!document.querySelector('#load:not([hidden])'))
  await released(phone)
  assert.equal(await phone.evaluate(()=>test26.id),id)
  await hidden(host,button('mute'))
  await click(phone,'#chat')
  await shown(phone,button('listen'))
  await phone.tap(button('mic'))
  await textAt(host,button('mute'),'开麦')
  await received(host)
  console.log('PASS leave voice, reconnect muted, explicit rejoin with fresh RTP')

  await click(phone,'#close')
  await click(phone,'#roomBtn')
  await click(phone,'[data-action=quit]')
  await shown(phone,'#welcome')
  await released(phone)
  await host.waitForFunction(()=>test26.players===1&&test26.phase==='lobby')
  await shown(host,'#messages')
  await hidden(host,button('mute'))
  await click(host,button('leave'))
  await released(host)
  // A permission result that arrives after opt-out must never reopen the mic.
  await host.evaluate(()=>{test26.defer=true})
  await click(host,button('mic'))
  await host.waitForFunction(()=>!!test26.release)
  await click(host,button('leave'))
  await host.evaluate(()=>{test26.release()})
  await released(host)
  console.log('PASS delayed permission result after leaving is released')
  assert.deepEqual(await other.evaluate(()=>[test26.members,test26.signals,test26.calls,test26.peers.length,test26.texts]),[1,0,0,0,['隔壁消息']])
  for(const p of [host,phone,other]){
    assert.deepEqual(await p.evaluate(()=>test26.voiceErrors),[])
    if(p!==other)assert(!await p.evaluate(()=>test26.texts.includes('隔壁消息')))
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  assert.deepEqual(errors,[])
  console.log('PASS quit releases all media, independent third room receives no foreign text, members or signalling')
}finally{
  await browser?.close()
  await app?.close()
  rmSync(work,{recursive:true,force:true})
}

