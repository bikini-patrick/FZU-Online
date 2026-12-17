import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../lib/game.mjs'
import { maps, jumpHeight, move } from '../public/rules.mjs'

function room(count = 2, options = {}) {
  const g = new Game({ code: '0123', mode: 'hide', now: 0, hideSeconds: 2, seekSeconds: 5, ...options })
  for (const id of 'abcdefgh'.slice(0, count)) g.join({ id, name: id, color: 2 }, 0)
  return g
}

const start = { type: 'start' }
const grab = { type: 'catch' }
const jump = { type: 'jump' }
const prop = { type: 'prop', prop: 'bush' }
const input = { type: 'input', x: 1, y: 0, az: 0, run: true }

test('每张地图均可容纳八个独立出生点，且能移动并回到出生点', () => {
  for (const map of maps) {
    const g = room(8, { map: map.id })
    const players = g.state('a', 0).players
    assert.equal(new Set(players.map(p => [p.x, p.y].join())).size, 8)
    assert.throws(() => g.join({ id: 'i', name: 'i' }, 0), /已满/)
    for (const p of players) {
      assert.ok(p.z >= 0 && Math.hypot(p.x - map.x, p.y - map.y) < 3)
      g.action(p.id, { ...input, x: Math.cos(map.az), y: Math.sin(map.az) }, 0)
    }
    g.tick(0.1, 100)
    for (const p of g.state('a', 100).players) {
      assert.ok(p.moving && p.run)
      g.action(p.id, { type: 'spawn' }, 100)
    }
    assert.deepEqual(g.state('a', 100).players, players)
  }
})

test('自由模式允许漫游，只有房主能改图、切模式、开局或重置', () => {
  const g = room(1, { mode: 'free' })
  assert.throws(() => g.action('a', start, 0), /模式/)
  g.action('a', { type: 'settings', mode: 'hide' }, 0)
  assert.throws(() => g.action('a', start, 0), /2 人/)
  assert.throws(() => g.join({ id: 'a', name: 'a' }, 0), /已加入/)
  assert.throws(() => g.join({ id: 'b', name: '  ' }, 0), /昵称/)
  g.join({ id: 'b', name: ' 小张 ', color: -1 }, 0)
  const settings = { type: 'settings', map: 'gate' }
  for (const msg of [settings, start, { type: 'reset' }]) {
    assert.throws(() => g.action('b', msg, 0), /房主/)
  }
  assert.throws(() => g.action('a', { ...settings, mode: 'bad' }, 0), /模式/)
  assert.throws(() => g.action('a', { ...settings, map: 'bad' }, 0), /地图/)
  assert.equal(g.map, 'library')
  g.action('a', settings, 0)
  const [a, b] = g.state('a', 0).players
  assert.equal(b.name, '小张')
  assert.equal(b.color, 0)
  assert.equal(a.x, maps.find(m => m.id === 'gate').x)
  g.action('a', start, 0)
  assert.throws(() => g.action('a', settings, 0), /大厅/)
  assert.throws(() => g.action('b', { type: 'spawn' }, 0), /大厅/)
  assert.throws(() => g.join({ id: 'c', name: 'c' }, 0), /进行中/)
  g.action('a', { type: 'reset' }, 0)
  assert.ok(g.state('a', 0).players.every(p => p.role === 'free'))
})

test('共享步进器限制对角速度、贴墙滑动、阻止穿墙和大台阶，只有对局限制半径', () => {
  const p = { x: 0, y: 0, z: 0 }
  const diagonal = { ...input, y: 1 }
  move(p, diagonal, 0.2, () => 0, null)
  assert.ok(Math.abs(Math.hypot(p.x, p.y) - 1.3) < 1e-6)
  const wall = p.x + 0.1
  move(p, diagonal, 0.2, x => x >= wall && x <= wall + 0.25 ? -1 : 0, null)
  assert.ok(p.x < wall && p.y > 1.8)
  move(p, input, 0.1, () => 0.5, null)
  assert.equal(p.moving, false)
  const zone = { x: p.x, y: p.y, r: 0.5 }
  move(p, input, 0.2, () => 0.4, zone)
  assert.ok(p.moving && p.z === 0.4 && p.x <= zone.x + zone.r)
  move(p, input, 0.2, () => 0.4, null)
  assert.ok(p.x > zone.x + zone.r)
})

test('服务端丢弃过期移动，限制跳跃冷却，拒绝无效指令', () => {
  const g = room(1, { mode: 'free' })
  assert.throws(() => g.action('a', { ...input, x: Infinity }, 0), /移动/)
  assert.throws(() => g.action('a', null, 0), /未知/)
  assert.throws(() => g.action('z', jump, 0), /房间/)
  g.action('a', input, 0)
  g.action('a', jump, 0)
  g.tick(0.1, 100)
  const p = g.state('a', 360).players[0]
  assert.equal(p.jump, 1.1)
  assert.equal(jumpHeight(-1), 0)
  assert.throws(() => g.action('a', jump, 800), /冷却/)
  g.tick(0.1, 850)
  const stopped = g.state('a', 850).players[0]
  assert.ok(!stopped.moving && !stopped.run && !stopped.jump)
  assert.equal(stopped.x, p.x)
  g.action('a', jump, 900)
  assert.ok(g.state('a', 1000).players[0].jump > 0)
})

test('躲藏期间寻找者锁定且收不到位置、动作或伪装，移动和跳跃取消伪装', () => {
  const g = room()
  g.action('a', start, 0)
  const [a] = g.state('a', 0).players
  g.action('a', input, 0)
  assert.throws(() => g.action('a', jump, 0), /不能/)
  assert.throws(() => g.action('a', grab, 0), /寻找阶段/)
  assert.throws(() => g.action('a', prop, 0), /躲藏者/)
  assert.throws(() => g.action('b', { ...prop, prop: 'other' }, 0), /伪装/)
  g.action('b', prop, 0)
  assert.deepEqual(g.state('a', 0).players[1], { id: 'b', name: 'b', role: 'hider', score: 0, color: 2 })
  assert.equal(g.state('b', 0).players[1].prop, 'bush')
  g.action('b', input, 0)
  g.tick(0.1, 100)
  assert.deepEqual(g.state('a', 100).players[0], a)
  assert.equal(g.state('b', 100).players[1].prop, 'none')
  g.action('b', prop, 101)
  g.action('b', jump, 102)
  assert.equal(g.state('b', 102).players[1].prop, 'none')
  assert.throws(() => g.action('b', prop, 110), /落地/)
  g.action('b', prop, 1999)
  assert.equal(g.state('a', 1999).remaining, 1)
  const seeking = g.state('a', 2000)
  assert.equal(seeking.phase, 'seek')
  assert.equal(seeking.remaining, 5)
  assert.equal(seeking.players[1].prop, 'bush')
})

test('抓捕由服务端选择最近目标，被抓者锁定，结算后轮换并保留累计分', () => {
  const g = room(3)
  g.action('a', start, 0)
  const a = g.players.get('a')
  Object.assign(g.players.get('b'), { x: a.x + 1, y: a.y })
  Object.assign(g.players.get('c'), { x: a.x + 2, y: a.y })
  assert.throws(() => g.action('b', grab, 2000), /寻找者/)
  g.action('a', { ...grab, target: 'c' }, 2000)
  assert.equal(g.state('a', 2000).players[1].role, 'caught')
  assert.throws(() => g.action('b', jump, 2010), /不能/)
  assert.throws(() => g.action('a', grab, 2100), /冷却/)
  g.action('a', grab, 2750)
  const end = g.state('a', 2750)
  assert.equal(end.winner, 'seeker')
  assert.equal(end.players[0].score, 2)
  g.action('a', start, 2800)
  const next = g.state('a', 2800)
  assert.equal(next.winner, null)
  assert.equal(next.round, 2)
  assert.equal(next.players[1].role, 'seeker')
  assert.equal(next.players[0].score, 2)
})

test('真实地图中隔着图书馆广场障碍物或距离超过 4 米均无法抓捕', () => {
  const g = room()
  g.action('a', start, 0)
  Object.assign(g.players.get('a'), { x: 269.375, y: 141.375 })
  Object.assign(g.players.get('b'), { x: 271.375, y: 141.375 })
  assert.throws(() => g.action('a', grab, 2000), /没有/)
  Object.assign(g.players.get('a'), { x: 265, y: 138 })
  Object.assign(g.players.get('b'), { x: 269.01, y: 138 })
  assert.throws(() => g.action('a', grab, 2800), /没有/)
  g.players.get('b').x = 269
  g.action('a', grab, 3600)
  assert.equal(g.winner, 'seeker')
})

test('到期先结算，幸存者仅计一次分，卡顿跨过两个阶段也按原截止时间计算', () => {
  const g = room(3)
  g.action('a', start, 0)
  g.action('a', grab, 2000)
  assert.throws(() => g.action('a', grab, 7000), /寻找阶段/)
  assert.equal(g.winner, 'hiders')
  g.tick(0.1, 7100)
  const result = g.state('a', 7200)
  assert.ok(result.players.every(p => p.score === (p.role === 'caught' ? 0 : 1)))
  g.action('a', start, 8000)
  g.tick(0.1, 16000)
  assert.equal(g.phase, 'end')
  assert.equal(g.winner, 'hiders')
})

test('离线移交房主并更新轮换队列，寻找者离开或不足两人时中止本局', () => {
  const g = room(3)
  g.action('a', start, 0)
  g.leave('a', 100)
  assert.equal(g.phase, 'lobby')
  assert.equal(g.host, 'b')
  g.action('b', start, 200)
  assert.equal(g.state('b', 200).players[0].role, 'seeker')
  g.leave('c', 300)
  assert.equal(g.phase, 'lobby')
  assert.equal(g.winner, null)
  g.leave('b', 400)
  g.leave('b', 400)
  assert.equal(g.host, null)
  assert.equal(g.players.size, 0)
})

test('仍有被抓玩家时，最后一名躲藏者离线触发结算', () => {
  const g = room(3)
  g.action('a', start, 0)
  g.action('a', grab, 2000)
  g.leave(g.state('a', 2000).players.find(p => p.role === 'hider').id, 2010)
  assert.equal(g.winner, 'seeker')
  assert.equal(g.state('a', 2010).players[0].score, 1)
})
