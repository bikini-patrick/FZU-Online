import test from 'node:test'
import assert from 'node:assert/strict'
import { once, on } from 'node:events'
import WebSocket from 'ws'
import { createLan } from '../server.mjs'

async function setup(t) {
  const app = createLan({ hideSeconds: 1, seekSeconds: 3 })
  const port = await app.listen(0, '127.0.0.1')
  const origin = 'http://127.0.0.1:' + port
  const sockets = []
  t.after(async () => {
    for (const socket of sockets) socket.terminate()
    await app.close()
  })

  async function connect() {
    const socket = new WebSocket('ws://127.0.0.1:' + port + '/play', { origin })
    sockets.push(socket)
    const signal = AbortSignal.timeout(10000)
    await once(socket, 'open', { signal })
    // 缓存两端各自的消息，读取其中一端时也不丢另一端的状态帧。
    const messages = on(socket, 'message', { signal })
    async function next() {
      const { value: [data] } = await messages.next()
      return JSON.parse(data)
    }
    async function state(matches = () => true) {
      while (true) {
        const msg = await next()
        if (msg.type === 'state' && matches(msg)) return msg
      }
    }
    return { socket, next, state, send: (type, data) => socket.send(JSON.stringify({ type, ...data })) }
  }
  return { origin, connect }
}

async function room(t) {
  const { connect } = await setup(t)
  const host = await connect()
  host.send('create', { mode: 'hide', map: 'library', name: '小福', color: 0 })
  const created = await host.next()
  assert.equal(created.type, 'joined')
  assert.ok(created.code && created.id)
  host.id = created.id

  const guest = await connect()
  guest.send('join', { code: created.code, name: '小榕', color: 2 })
  const joined = await guest.next()
  assert.equal(joined.type, 'joined')
  assert.equal(joined.code, created.code)
  guest.id = joined.id
  assert.ok(guest.id && guest.id !== host.id)
  const lobby = await host.state(s => s.players.length === 2)
  assert.equal(lobby.host, host.id)
  assert.equal(lobby.phase, 'lobby')
  assert.equal(player(lobby, guest).name, '小榕')
  return { host, guest }
}

const player = (s, client) => s.players.find(p => p.id === client.id)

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

test('不存在的房间返回错误', async t => {
  const { connect } = await setup(t)
  const client = await connect()
  client.send('join', { code: '123456', name: '小福', color: 1 })
  const reply = await client.next()
  assert.equal(reply.type, 'error')
  assert.ok(reply.message)
})

test('访客无法改局或开局，房主离线后访客可切换地图并自由漫游', async t => {
  const { host, guest } = await room(t)
  guest.send('settings', { mode: 'free', map: 'gate' })
  guest.send('start')
  // 用同一连接发出的转向输入确认服务器已处理前面的请求。
  guest.send('input', { x: 0, y: 0, az: 1, run: false })
  const unchanged = await host.state(s => player(s, guest).az === 1)
  assert.equal(unchanged.phase, 'lobby')
  assert.equal(unchanged.mode, 'hide')
  assert.equal(unchanged.map, 'library')

  host.socket.close()
  await guest.state(s => s.host === guest.id && s.players.length === 1)
  guest.send('settings', { mode: 'free', map: 'gate' })
  const start = await guest.state(s => s.mode === 'free' && s.map === 'gate')
  guest.send('input', { x: 1, y: 0, az: 0, run: true })
  const moved = await guest.state(s => player(s, guest).moving)
  assert.ok(player(moved, guest).x > player(start, guest).x)
  assert.equal(player(moved, guest).role, 'free')
})

test('躲藏阶段隐藏位置和伪装，寻找阶段近距离抓捕得分，再开一局轮换角色', async t => {
  const { host, guest } = await room(t)
  host.send('start')
  const hidden = await guest.state(s => s.phase === 'hide')
  assert.equal(player(hidden, host).role, 'seeker')
  assert.equal(player(hidden, guest).role, 'hider')
  guest.send('prop', { prop: 'box' })
  await guest.state(s => s.phase === 'hide' && player(s, guest).prop === 'box')

  let blindFrames = 0
  const visible = await host.state(s => {
    if (s.phase === 'hide') {
      blindFrames++
      const hider = player(s, guest)
      assert.equal(hider.role, 'hider')
      for (const key of ['x', 'y', 'z', 'az', 'prop', 'moving', 'run', 'jump']) {
        assert.ok(!(key in hider), '躲藏期泄露了 ' + key)
      }
    }
    return s.phase === 'seek'
  })
  assert.ok(blindFrames > 0)
  assert.ok(Number.isFinite(player(visible, guest).x))
  assert.equal(player(visible, guest).prop, 'box')
  host.send('catch')
  const end = await guest.state(s => s.phase === 'end')
  assert.equal(end.winner, 'seeker')
  assert.equal(player(end, guest).role, 'caught')
  assert.equal(player(end, host).score, 1)

  host.send('reset')
  const lobby = await guest.state(s => s.phase === 'lobby')
  assert.equal(lobby.winner, null)
  assert.ok(lobby.players.every(p => p.role === 'free' && p.prop === 'none'))
  host.send('start')
  const next = await guest.state(s => s.phase === 'hide')
  assert.equal(next.round, end.round + 1)
  assert.equal(player(next, guest).role, 'seeker')
  assert.equal(player(next, host).score, 1)
})

test('寻找倒计时结束后，未被抓的躲藏者获胜并得分', async t => {
  const { host, guest } = await room(t)
  host.send('start')
  await guest.state(s => s.phase === 'seek')
  const end = await guest.state(s => s.phase === 'end')
  assert.equal(end.winner, 'hiders')
  assert.equal(end.remaining, 0)
  assert.equal(player(end, guest).score, 1)
  assert.equal(player(end, host).score, 0)
})
