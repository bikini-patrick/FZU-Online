import assert from 'node:assert/strict'
import test from 'node:test'
import { once, on } from 'node:events'
import https from 'node:https'
import { spawnSync } from 'node:child_process'
import WebSocket from 'ws'
import { createLan } from '../server.mjs'
import { voiceRelay } from '../lib/voice26.mjs'

const host = '127.0.0.1'
const description = { type: 'offer', sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=test:' + 'x'.repeat(2500) + '\r\n' }
const candidate = { candidate: 'candidate:1 1 udp 100 127.0.0.1 8888 typ host', sdpMid: '0', sdpMLineIndex: 0 }

async function setup(t, tls) {
  const app = createLan({ tls })
  const port = await app.listen(0, host)
  t.after(() => app.close())
  const origin = 'http://' + host + ':' + port
  const secureOrigin = 'https://' + host + ':' + app.securePort
  async function connect({ code, token, secure, name = '小福' } = {}) {
    const url = secure ? secureOrigin : origin
    const ws = new WebSocket(url.replace('http', 'ws') + '/play', { origin: url, ca: tls?.cert })
    const signal = AbortSignal.timeout(6000)
    await once(ws, 'open', { signal })
    const frames = on(ws, 'message', { signal })
    const send = m => ws.send(JSON.stringify(m))
    const voice = (action, fields) => send({ type: 'voice', action, ...fields })
    async function receive(type = 'voice') {
      for (;;) {
        const { value: [data] } = await frames.next()
        const m = JSON.parse(data)
        if (m.type === 'error'&&type!=='error') assert.fail(m.message)
        if (m.type === type) return m
      }
    }
    send(token ? { type: 'resume', token } : { type: code ? 'join' : 'create', code, name, map: 'gate', mode: 'free', restore: true })
    const joined = await receive('joined')
    return { ...joined, voice, send, receive, ws }
  }
  return { app, connect, origin, secureOrigin }
}

async function joinVoice(c) {
  c.voice('join')
  const m = await c.receive()
  assert.equal(m.action, 'roster')
  const me = m.members.find(p => p.id === c.id)
  assert.equal(me.muted, true)
  assert.ok(me.session)
  c.session = me.session
  return m.members
}

function signal(from, to, fields = { description }) {
  from.voice('signal', { to: to.id, session: from.session, toSession: to.session, ...fields })
}

test('普通游戏消息仍限制 2 KiB，未启用 TLS 不提供安全链接', async t => {
  const { connect, origin, app } = await setup(t)
  assert.deepEqual((await (await fetch(origin + '/api/info')).json()).secureUrls, [])
  assert.equal(app.securePort, undefined)
  const a = await connect()
  const closed = once(a.ws, 'close')
  a.send({ type: 'chat', text: 'x'.repeat(2048) })
  assert.equal((await closed)[0], 1009)
})

test('协商限流不阻止关麦与退出', () => {
  const game = {}, inbox = []
  const user = id => ({ id, game, socket: { readyState: 1, send: raw => inbox.push(JSON.parse(raw)) } })
  const a = user('a'), b = user('b')
  const relay = voiceRelay(new Map([['a', a], ['b', b]]))
  for (const user of [a, b]) relay.receive(user, { action: 'join', muted: false }, 0, 100)
  const m = { action: 'signal', session: a.voice.session, to: b.id, toSession: b.voice.session, candidate }
  for (let i = 0; i < 121; i++) relay.receive(a, m, 1000, 300)
  assert.equal(inbox.filter(m => m.action === 'signal').length, 120)
  assert.equal(inbox.at(-1).action, 'error')
  relay.receive(a, { action: 'mute', session: a.voice.session, muted: true }, 1100, 100)
  assert.equal(a.voice.muted, true)
  relay.receive(a, m, 6000, 300)
  assert.equal(inbox.at(-1).action, 'signal')
  relay.receive(a, { action: 'leave' }, 6000, 100)
  assert.equal(a.voice, undefined)
})

test('HTTP 与 HTTPS 同一房间，WSS 严格匹配来源，临时证书只在本测试内信任', async t => {
  const result = spawnSync('openssl', ['req', '-config', '-', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', '-', '-out', '-'],
    { input: '[req]\ndistinguished_name=dn\n[dn]\n', windowsHide: true, encoding: 'utf8' })
  if (result.error?.code === 'ENOENT') return t.skip('需要 OpenSSL 生成仅用于回环测试的临时证书')
  assert.equal(result.status, 0)
  const pem = label => Buffer.from(result.stdout.match(new RegExp('-----BEGIN ' + label + '-----[^-]+-----END ' + label + '-----'))[0])
  const tls = { key: pem('PRIVATE KEY'), cert: pem('CERTIFICATE') }
  const { app, origin, secureOrigin, connect } = await setup(t, tls)
  const http = await (await fetch(origin + '/api/info')).json()
  const secure = await new Promise((resolve, reject) => {
    https.get(secureOrigin + '/api/info', { ca: tls.cert }, res => {
      let json = ''
      res.on('data', data => { json += data })
      res.on('end', () => resolve(JSON.parse(json)))
    }).on('error', reject)
  })
  assert.deepEqual(http.urls, app.urls)
  assert.deepEqual(http.secureUrls, [secureOrigin + '/'])
  assert.deepEqual(secure.urls, http.secureUrls)
  assert.deepEqual(secure.secureUrls, app.secureUrls)
  const bad = new WebSocket(secureOrigin.replace('https', 'wss') + '/play', { origin, ca: tls.cert })
  await assert.rejects(once(bad, 'open'))
  const a = await connect(), b = await connect({ code: a.code, secure: true, name: '同学' })
  a.voice('join')
  assert.match((await a.receive('error')).message,/未知操作/)
  assert.equal((await b.receive('state')).online,2)
})
