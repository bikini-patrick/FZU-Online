import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import test from 'node:test'
import WebSocket from 'ws'
import { createLan } from '../server.mjs'

async function start(t) {
  const app = createLan()
  const port = await app.listen(0, '127.0.0.1')
  const address = '127.0.0.1:' + port
  t.after(() => app.close())

  return async function connect(request, rejection) {
    const ws = new WebSocket('ws://' + address + '/play', { origin: 'http://' + address })
    const signal = AbortSignal.timeout(8000)
    await once(ws, 'open', { signal })
    const frames = on(ws, 'message', { signal })
    const send = (type, fields) => ws.send(JSON.stringify({ type, ...fields }))
    async function receive(type, matches = () => true) {
      while (true) {
        const { value: [raw] } = await frames.next()
        const msg = JSON.parse(raw)
        if (msg.type === 'error' && type !== 'error') assert.fail(msg.message)
        if (msg.type === type && matches(msg)) return msg
      }
    }
    ws.send(JSON.stringify(request))
    if (rejection) {
      assert.match((await receive('error')).message, rejection)
      ws.close()
      return
    }
    const { id, code, token } = await receive('joined')
    return { ws, id, code, token, send, receive, state: matches => receive('state', matches) }
  }
}

const create = { type: 'create', name: '房主', color: 0, mode: 'free', map: 'library' }
const join = (code, index) => ({ type: 'join', code, name: '同学' + index, color: index % 6 })

test('八人同房，第九人被拒绝，天气只由本房房主设置', async t => {
  const connect = await start(t)
  const host = await connect(create)
  const guests = await Promise.all(Array.from({ length: 7 }, (_, i) => connect(join(host.code, i + 1))))
  const clients = [host, ...guests]
  const ids = new Set(clients.map(c => c.id))
  assert.equal(ids.size, 8)
  await connect(join(host.code, 8), /已满/)
  const other = await connect(create)
  assert.notEqual(other.code, host.code)

  guests[0].send('sky', { weather: 'rain' })
  assert.match((await guests[0].receive('error')).message, /房主/)
  host.send('sky', { weather: 'rain', hour: 21 })
  const states = await Promise.all(clients.map(c => c.state(s => s.forecast === 'rain')))
  for (const s of states) {
    assert.equal(s.code, host.code)
    assert.equal(s.host, host.id)
    assert.equal(s.players.length, 8)
    assert.deepEqual(new Set(s.players.map(p => p.id)), ids)
    assert.equal(s.weather, 'rain')
    assert.ok(s.hour >= 21 && s.hour < 22)
  }
  // 等到另一房间收到更晚的快照，避免检查到调天气之前的旧消息。
  const isolated = await other.state(s => s.now > states[0].now)
  assert.equal(isolated.code, other.code)
  assert.equal(isolated.forecast, 'auto')
  assert.deepEqual(isolated.players.map(p => p.id), [other.id])
})

test('意外掉线后保留房主身份、打卡与余额，主动离开后旧凭据失效', async t => {
  const connect = await start(t)
  const host = await connect({ ...create, restore: true })
  assert.ok(host.token)
  const guest = await connect(join(host.code, 1))
  host.send('travel', { place: 'gate' })
  host.send('use')
  const before = await host.state(s => s.life.stamps.includes('gate'))
  const closed = once(host.ws, 'close')
  host.ws.terminate()
  await closed
  await guest.state(s => s.now > before.now)
  const request = { type: 'resume', token: host.token }
  const back = await connect(request)
  assert.equal(back.id, host.id)
  assert.equal(back.code, host.code)
  const after = await back.state()
  assert.equal(after.host, host.id)
  assert.deepEqual(after.players.map(p => p.id), [host.id, guest.id])
  assert.deepEqual(after.life.stamps, ['gate'])
  assert.equal(after.life.coins, before.life.coins)
  back.send('leave')
  await guest.state(s => s.host === guest.id && s.players.length === 1)
  await connect(request, /重新加入/)
})

test('两人同步进入食堂并步行到窗口，各自用餐只改变自己的校园卡与饱腹值', async t => {
  const connect = await start(t)
  const host = await connect(create)
  const guest = await connect(join(host.code, 1))
  const clients = [host, guest]
  for (const c of clients) {
    c.send('travel', { place: 'food' })
    c.send('enter', { place: 'food' })
  }
  const together = s => s.players.length === 2 && s.players.every(p => p.inside === 'food')
  await Promise.all(clients.map(c => c.state(together)))
  // 每次收到快照再续发跑步输入，使用服务端实际位置判断是否到达。
  await Promise.all(clients.map(async c => {
    const input = { x: 0, y: 1, az: Math.PI / 2, run: true }
    c.send('input', input)
    await c.state(s => {
      if (s.players.find(p => p.id === c.id).y >= 1) return true
      c.send('input', input)
      return false
    })
    c.send('input', { ...input, y: 0, run: false })
  }))
  host.send('use')
  const eaten = s => s.life.done.includes('food')
  const first = await host.state(eaten)
  const second = await guest.state(s => s.now >= first.now)
  assert.deepEqual([first.life.coins, first.life.hunger], [24, 100])
  assert.deepEqual([second.life.coins, second.life.hunger], [30, 75])
  assert.deepEqual(second.life.done, [])
  assert.ok(second.players.every(p => !('life' in p) && !('token' in p)))
  guest.send('use')
  const both = await guest.state(eaten)
  assert.deepEqual([both.life.coins, both.life.hunger], [24, 100])
  host.send('exit')
  const apart = await guest.state(s => s.players.find(p => p.id === host.id).inside === null)
  assert.equal(apart.players.find(p => p.id === guest.id).inside, 'food')
})
