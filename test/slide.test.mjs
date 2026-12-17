import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Game } from '../lib/game.mjs'
import { move } from '../public/rules.mjs'

test('单轴输入沿两种朝向的斜墙滑动，保留摇杆力度和切向速度', () => {
  for (const sign of [-1, 1]) {
    const p = { x: 0, y: 0, z: 0 }
    const wall = (x, y) => x <= sign * y ? 0 : -1
    move(p, { x: 0.5, y: 0 }, 0.2, wall)
    const along = 0.5 * 3.4 * 0.2 / 2
    assert.ok(Math.abs(p.x - along) < 1e-9)
    assert.ok(Math.abs(p.y - sign * along) < 1e-9)
    assert.ok(p.moving && !p.run)
  }
})

test('碰到直墙和封闭墙角不会自行漂移，反向能立即走开', () => {
  for (const wall of [
    (x, y) => x > 0 ? -1 : 0,
    (x, y) => x > 0 || y > 0 ? -1 : 0,
  ]) {
    const p = { x: 0, y: 0, z: 0 }
    move(p, { x: 1, y: 0, run: true }, 0.25, wall)
    assert.deepEqual([p.x, p.y, p.moving, p.run], [0, 0, false, false])
    move(p, { x: -1, y: -1 }, 0.05, wall)
    assert.ok(p.moving && p.x < -0.1 && p.y < -0.1)
  }
})

test('禁止从两道障碍的对角接缝挤过，允许原路退出', () => {
  for (const obstacle of [-1, 0.402]) {
    const ground = (x, y) => (x < 0) === (y < 0) ? 0 : obstacle
    const p = { x: -0.01, y: -0.01, z: 0 }
    move(p, { x: 1, y: 1, run: true }, 0.25, ground)
    assert.ok(p.x < 0 && p.y < 0 && !p.moving)
    move(p, { x: -1, y: -1 }, 0.1, ground)
    assert.ok(p.x < -0.2 && p.y < -0.2)
  }
})

test('沿网格高坎滑动时每步限速，不爬高、不出圈', () => {
  const p = { x: 0.24, y: 0.01, z: 0 }
  const ground = (x, y) => Math.floor(x * 4) <= Math.floor(y * 4) ? 0 : 0.402
  const zone = { x: 0, y: 0, r: 2 }
  for (let i = 0; i < 80; i++) {
    const { x, y } = p
    move(p, { x: 1, y: 0, run: true }, 0.015, ground, zone)
    assert.ok(Math.hypot(p.x - x, p.y - y) <= 6.5 * 0.015 + 1e-9)
    assert.equal(ground(p.x, p.y), 0)
    assert.ok(Math.hypot(p.x, p.y) <= zone.r)
  }
  assert.ok(p.x > 1 && p.y > 1)
})

test('图书馆附近沿真实锯齿墙连续移动，服务端与共享步进器逐帧一致', () => {
  const grid = gunzipSync(readFileSync(new URL('../public/assets/nav.bin', import.meta.url)))
  function height(x, y) {
    const z = grid[Math.floor((y + 1024) * 4) * 8192 + Math.floor((x + 1024) * 4)]
    return z === 255 ? -1 : z * 0.1
  }
  const g = new Game({ code: '0123', mode: 'free', now: 0 })
  g.join({ id: 'a', name: '玩家', color: 2 }, 0)
  const p = { x: 252, y: 129.5, z: height(252, 129.5) }
  const server = Object.assign(g.players.get('a'), p)
  const input = { type: 'input', x: 1, y: 0, az: 0 }
  for (let i = 0; i < 30; i++) {
    g.action('a', input, i * 50)
    g.tick(0.05, (i + 1) * 50)
    move(p, input, 0.05, height)
    assert.deepEqual([server.x, server.y, server.z], [p.x, p.y, p.z])
    assert.ok(p.moving && height(p.x, p.y) >= 0)
  }
  assert.ok(p.x > 255 && p.y > 130)
})
