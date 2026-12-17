// Run with node checks/community33.mjs. Uses only file:// and Playwright temporary downloads.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { destinations } from '../public/life.mjs'
import { guide33 } from '../public/community33.mjs'

const require = createRequire(import.meta.url)
function playwright() {
  try { return require('playwright') } catch {
    return require(join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
  }
}
const { chromium } = playwright()
const entry = new URL('../community/index.html', import.meta.url)
const browser = await chromium.launch({channel:'chrome', headless:true})
try {
  for (const [width, height] of [[1366, 830], [375, 720]]) {
    const mobile = width < 600
    const page = await browser.newPage({
      viewport:{width, height}, offline:true, hasTouch:mobile, isMobile:mobile, acceptDownloads:true
    })
    page.setDefaultTimeout(6000)
    const errors = [], external = []
    page.on('pageerror', err => errors.push(err.message))
    page.on('request', req => { if (!/^(file|blob|data):/.test(req.url())) external.push(req.url()) })
    // Never overwrite the user's clipboard. Exercise both success and denial.
    await page.addInitScript(deny => {
      Object.defineProperty(navigator, 'clipboard', {value:{writeText: async text => {
        if (deny) throw new Error('clipboard denied')
        window.copiedText = text
      }}})
    }, mobile)
    await page.goto(entry.href)
    const $ = selector => page.locator(selector)
    const count = async n => assert.equal(await $('article:visible').count(), n)
    const fits = async () => assert(await page.evaluate(() =>
      document.documentElement.scrollWidth <= innerWidth &&
      Array.from(document.querySelectorAll('dialog[open]')).every(d => d.scrollWidth <= d.clientWidth)
    ), width + 'px 水平溢出')
    await count(destinations.length)
    await fits()
    const tasks = await page.evaluate(() => window.community33)
    let images = 0
    for (const {id, name, x, y} of destinations) {
      const row = tasks.find(r => r.id === id)
      assert.deepEqual([row.name, row.x, row.y, row.guide], [name, x, y, guide33[id]])
      const card = $('article[data-id="' + id + '"]')
      assert.equal(await card.locator('h2').textContent(), name)
      assert.equal(await card.locator('.guide').textContent(), guide33[id])
      const src = '../checks/comparison33/' + row.camera + '-V3.3-Ultra.png'
      if (existsSync(new URL(src, entry))) {
        assert.equal(await card.locator('img').getAttribute('src'), src)
        assert(await card.locator('img').evaluate(img => !img.hidden && img.naturalWidth > 0))
        if (id === 'avenue') assert.match(await card.locator('.caption').textContent(), /终点.*图书馆/)
        images++
      } else {
        assert.equal(await card.locator('svg').count(), 1)
        assert.match(await card.locator('.caption').textContent(), /集合点示意/)
      }
    }
    if (images) {
      await $('article img').first().evaluate(img => { img.src = './missing-community-test.png' })
      await page.waitForFunction(n => document.querySelectorAll('article img').length === n, images - 1)
      assert.equal(await $('article svg').count(), tasks.length - images + 1)
    }
    await $('#help').click()
    await $('#how .close').click()
    for (const type of new Set(tasks.map(r => r.type))) {
      await page.getByRole('button', {name:type, exact:true}).click()
      await count(tasks.filter(r => r.type === type).length)
    }
    await $('input').fill('不存在的地点')
    await count(0)
    await $('#reset').click()
    await count(tasks.length)
    await $('input').fill('canteens.py')
    await count(2)
    await $('input').fill('玫瑰园食堂')
    await count(1)
    await $('.open:visible').click()
    await fits()
    assert.equal(await $('#place').textContent(), '玫瑰园食堂')
    const note = '门头清楚\n# 保留原样 <b>未执行</b>'
    await $('#note').fill(note)
    await $('#task .close').click()
    await $('input').fill('紫荆园食堂')
    await $('.open:visible').click()
    assert.equal(await $('#note').inputValue(), '')
    await page.keyboard.press('Escape')
    await $('input').fill('玫瑰园食堂')
    await $('.open:visible').click()
    assert.equal(await $('#note').inputValue(), note)
    await $('#copy').click()
    await page.waitForFunction(() => document.querySelector('#status').textContent.length > 0)
    const copied = mobile ? await $('#manual').inputValue() : await page.evaluate(() => window.copiedText)
    assert(copied.includes('community/places/rose.json') && copied.includes('model/src/canteens.py'))
    assert(copied.includes('    门头清楚\n    # 保留原样 <b>未执行</b>'))
    assert.equal(await $('#manual').isVisible(), mobile)
    const [download] = await Promise.all([page.waitForEvent('download'), $('#save').click()])
    assert.equal(download.suggestedFilename(), 'FZU-V3.3-rose.md')
    const chunks = []
    for await (const chunk of await download.createReadStream()) chunks.push(chunk)
    assert.equal(Buffer.concat(chunks).toString('utf8'), copied)
    await download.delete()
    await page.close()
    assert.deepEqual(errors, [])
    assert.deepEqual(external, [])
    console.log('PASS', width + 'px', images + ' 张截图，' + (tasks.length - images) + ' 张位置示意，筛选、草稿、复制与导出通过')
  }
} finally {
  await browser.close()
}
