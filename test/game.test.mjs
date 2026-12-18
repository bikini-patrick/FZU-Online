import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../lib/game.mjs'
import { maps, jumpHeight, move } from '../public/rules.mjs'

function room(count = 2, options = {}) {
  const g = new Game({ code: '0123', mode: 'passport', now: 0, capacity:8, ...options })
  for (const id of 'abcdefgh'.slice(0, count)) g.join({ id, name: id, color: 2 }, 0)
  return g
}

const jump = { type: 'jump' }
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
  assert.throws(() => g.action('z', jump, 0), /校园/)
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
