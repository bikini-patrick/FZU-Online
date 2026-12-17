import {createLan} from '../server.mjs'
import {ensureTls} from '../tools/https26.mjs'
import {createRequire} from 'node:module'
import {homedir,tmpdir} from 'node:os'
import {mkdtempSync,rmSync} from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}catch{pw=require(path.join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const work=mkdtempSync(path.join(tmpdir(),'fzu-voice-ui-'))
let app,b
try{
 const tls=ensureTls(work),errors=[]
 app=createLan({tls})
 const port=await app.listen(0,'127.0.0.1')
 b=await pw.chromium.launch({channel:'chrome',headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader']})
 const p=await b.newPage({viewport:{width:1180,height:700}})
 const click=s=>p.locator(s).click()
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(12000)
 // Loopback deliberately suppresses LAN invitations. Supply only our own
 // actual loopback links to the picker so this test needs no physical network.
 await p.route('**/api/info',async route=>{
   const response=await route.fetch(),info=await response.json()
   assert.deepEqual(info.secureUrls,['https://127.0.0.1:'+app.securePort+'/'])
   info.urls=['http://127.0.0.1:'+port+'/']
   await route.fulfill({response,json:info})
 })
 await p.goto('http://127.0.0.1:'+port+'/')
 await click('#help')
 assert.match(await p.innerText('#content'),/房间聊天/)
 await click('#close')
 await p.fill('#name','小福')
 await click('#enter')
 await p.locator('#game').waitFor({timeout:30000})
 await click('#invite')
 const link=()=>p.inputValue('[aria-label="邀请链接"]')
 const base=await link()
 const code=base.split('?room=')[1]
 assert.match(code,/^\d{6}$/)
 const svg=()=>p.locator('.qr').innerHTML()
 const before=await svg()
 await click('[data-action="shareMode"][data-value="https"]')
 assert.equal(await link(),'https://127.0.0.1:'+app.securePort+'/?room='+code)
 assert.notEqual(before,await svg())
 await click('[data-action="shareMode"][data-value="http"]')
 assert.equal(await link(),base)
 assert.equal(await svg(),before)
 await click('#close')
 console.log('PASS updated help, HTTP / HTTPS invitation QR and room code round trip')
 await p.focus('#scene')
 await p.keyboard.press('Enter')
 await p.locator('#speech').waitFor()
 await p.keyboard.type('WASD')
 await p.keyboard.press('Enter')
 await p.locator('#messages').filter({hasText:'WASD'}).waitFor()
 await click('[data-voice="mic"]')
 await p.locator('#mic26[aria-pressed="true"]').waitFor({state:'attached'})
 await click('#close')
 await click('#menu')
 await click('[data-action="studio"]')
 await p.locator('#game.framing').waitFor()
 await click('#mic26')
 await p.locator('#mic26[aria-pressed="false"]').waitFor()
 assert(await p.locator('#chat').isHidden())
 await click('#leaveStudio')
 await click('#chat')
 await click('[data-voice="leave"]')
 await p.locator('#mic26').waitFor({state:'hidden'})
 assert.deepEqual(errors,[])
 console.log('PASS Enter text, studio mic remains reachable and mutes capture')
}finally{
 await b?.close()
 await app?.close()
 rmSync(work,{recursive:true,force:true})
}
