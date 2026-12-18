import test from 'node:test'
import assert from 'node:assert/strict'
import { createLan } from '../server.mjs'

async function setup(t) {
  const app = createLan()
  const port = await app.listen(0, '127.0.0.1')
  const origin = 'http://127.0.0.1:' + port
  t.after(()=>app.close())
  return {origin}
}

test('网页与联机信息可访问，服务端代码和地形数据不公开', async t => {
  const { origin } = await setup(t)
  const page = await fetch(origin)
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-type'), /text\/html/)
  assert.ok((await page.text()).trim())
  const info = await fetch(origin + '/api/info')
  assert.equal(info.status, 200)
  assert.ok(Array.isArray((await info.json()).urls))
  for (const path of ['/server.mjs', '/lib/walk.bin.gz', '/package.json']) {
    const response = await fetch(origin + path)
    await response.body?.cancel()
    assert.ok([403, 404].includes(response.status), path)
  }
})
