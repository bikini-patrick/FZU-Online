import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import path from 'node:path'
import {homedir,tmpdir} from 'node:os'
import {mkdtempSync,existsSync,unlinkSync,rmdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const require=createRequire(import.meta.url)
let runner
try { runner=require('playwright') }
catch {runner=require(path.join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const {chromium}=runner
const dir=fileURLToPath(new URL('.',import.meta.url))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
try{
 for(const width of [1366,390]){
   const p=await b.newPage({viewport:{width,height:850}})
   await p.goto(new URL('../玩法图鉴.html',import.meta.url).href)
   const r=await p.evaluate(async()=>{
     const all=[...document.images]
     for(const img of all)img.loading='eager'
     await Promise.all(all.map(img=>img.decode()))
     return [all.length,document.body.scrollWidth,...[...document.querySelectorAll('a[href^="#"]')].filter(a=>!document.querySelector(a.hash)).map(a=>a.hash)]
   })
   assert.deepEqual(r,[33,width])
   await p.screenshot({path:path.join(dir,'guide'+width+'.jpg'),quality:86})
   console.log('PASS guide',width,'33 images and all anchors')
   await p.close()
 }
}finally{await b.close()}
