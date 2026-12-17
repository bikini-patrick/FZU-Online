import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {homedir} from 'node:os'
import {join} from 'node:path'
const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}catch{pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const browser=await pw.chromium.launch({channel:'chrome',headless:true})
try{
 for(const width of [1366,375]){
  const page=await browser.newPage({viewport:{width,height:880},isMobile:width<500,hasTouch:width<500,offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()))
  await page.goto(new URL('../V3.3体验指南.html',import.meta.url).href)
  const links=await page.evaluate(async()=>{
    await Promise.all([...document.images].map(im=>im.decode()))
    if(document.body.scrollWidth>innerWidth)throw Error('overflow')
    return Array.from(document.links,l=>l.href)
  })
  for(const url of links)assert(existsSync(fileURLToPath(url)),url)
  if(process.argv.includes('--preview'))await page.screenshot({path:'tools/local33/work/page-'+width+'.png',fullPage:true})
  await page.locator('.hero a').first().click()
  await page.locator('summary').last().click()
  assert.equal(await page.locator('details[open]').count(),2)
  for(const link of await page.locator('.card').all()){
    await link.click()
    await page.waitForLoadState('load')
    assert.match(page.url(),/\/(community|comparison33|focus33)\/index\.html$/)
    await page.goBack()
  }
  assert.deepEqual(errors,[])
  console.log('PASS overview',width,links.length,'links')
  await page.close()
 }
}finally{await browser.close()}
