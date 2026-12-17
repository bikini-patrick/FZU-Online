import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { indoorHeight, npcs, places } from '../public/life.mjs'
import { initLife, lifeAction, live } from '../lib/life.mjs'

const grid = gunzipSync(readFileSync(new URL('../public/assets/nav.bin', import.meta.url)))
function height(x, y) {
  const z = grid[Math.floor((y + 1024) * 4) * 8192 + Math.floor((x + 1024) * 4)]
  return z === 255 ? -1 : z / 10
}

function student() {
  const p = { x: 0, y: 0 }
  initLife(p, 0)
  const act = (type, place, now = 0) => lifeAction(p, { type, place }, now, height)
  function arrive(place) {
    act('travel', place)
    act('enter', place)
    p.y = 3
  }
  return { p, act, arrive }
}

test('真实校园网格内所有地标可达，NPC 走完往返路线且不越障', () => {
  for (const place of places) assert.ok(height(place.x, place.y) >= 0, place.name)
  const start = npcs(0, height)
  const moved = new Set()
  let prev = start
  // 最长路线周期约 21 秒，每 50 毫秒采样一次，步长小于网格边长。
  for (let i = 1; i <= 440; i++) {
    const frame = npcs(i / 20, height)
    assert.equal(frame.length, places.length)
    frame.forEach((p, j) => {
      assert.equal(p.id, prev[j].id)
      assert.ok(p.line && p.z >= 0 && Math.abs(p.z - prev[j].z) <= 0.401, p.id)
      assert.ok(Math.hypot(p.x - prev[j].x, p.y - prev[j].y) < 0.07)
      if (Math.hypot(p.x - start[j].x, p.y - start[j].y) > 1) moved.add(p.id)
    })
    prev = frame
  }
  assert.equal(moved.size, places.length)
})

test('室内入口、走廊和互动点连通，阻挡家具和前墙', () => {
  for (let y = -6; y <= 3; y += 0.1) assert.equal(indoorHeight(0, y), 0)
  assert.equal(indoorHeight(-6.7, -7.7), 0)
  assert.equal(indoorHeight(2.35, 5.8), 0)
  for (const [x, y] of [[0, 5.81], [0, -8], [-2.36, -3], [3, 3], [7, -6], [NaN, 0]]) {
    assert.equal(indoorHeight(x, y), -1)
  }
})

test('远程互动无效，进出建筑清除移动状态并回到对应户外入口', () => {
  const { p, act } = student()
  assert.throws(() => act('enter', 'food'), /入口/)
  assert.throws(() => act('travel', 'missing'))
  assert.throws(() => act('exit'))
  act('travel', 'food')
  const { x, y, z } = p
  Object.assign(p, { input: { x: 1 }, moving: true, run: true })
  act('enter', 'food')
  assert.deepEqual([p.inside, p.x, p.y, p.z, p.az], ['food', 0, -4, 0, Math.PI / 2])
  assert.deepEqual([p.input, p.moving, p.run], [null, false, false])
  assert.throws(() => act('use'), /互动点/)
  assert.throws(() => act('enter', 'study'))
  assert.throws(() => lifeAction(p, { type: 'exit' }, 0, () => -1))
  assert.equal(p.inside, 'food')
  act('exit')
  assert.deepEqual([p.inside, p.x, p.y, p.z], [null, x, y, z])
})

test('校园卡收支、签到、学分和体力按个人记录，余额或体力不足不扣款', () => {
  const { p, act, arrive } = student()
  const life = p.life
  arrive('food')
  life.coins = 5
  assert.throws(() => act('use'), /余额/)
  assert.deepEqual([life.coins, life.hunger, life.done], [5, 75, []])
  arrive('class')
  life.energy = 0
  assert.throws(() => act('use'), /体力/)
  assert.equal(life.credits, 0)
  arrive('dorm')
  act('use')
  assert.equal(life.energy, 45)
  arrive('class')
  act('use')
  assert.throws(() => act('use'), /稍候/)
  assert.deepEqual([life.coins, life.credits, life.energy], [13, 2, 30])
  arrive('study')
  act('use')
  act('use', undefined, 3000)
  arrive('food')
  act('use')
  assert.deepEqual([life.coins, life.credits, life.hunger], [15, 4, 100])
  assert.deepEqual(life.done, ['dorm', 'class', 'study', 'food'])
  assert.deepEqual(student().p.life.done, [])
})

test('室外打卡校验距离，每处只奖励一次', () => {
  const { p, act } = student()
  assert.throws(() => act('use', 'gate'))
  act('travel', 'gate')
  assert.throws(() => act('enter', 'gate'))
  act('use')
  assert.throws(() => act('use', 'gate'))
  assert.deepEqual(p.life.stamps, ['gate'])
  assert.equal(p.life.coins, 33)
})

test('跑步耗体力，静止恢复，长期饥饿降低心情，各项有上下限', () => {
  const { p } = student()
  p.run = p.moving = true
  for (let i = 1; i <= 610; i++) live(p, 0.05, 50 * i)
  assert.deepEqual([p.life.energy, p.life.hunger], [75, 74])
  for (let i = 1; i <= 4000; i++) live(p, 1, 30500 + i * 1000)
  assert.deepEqual([p.life.energy, p.life.hunger, p.life.mood], [0, 0, 0])
  p.run = p.moving = false
  for (let i = 1; i <= 4000; i++) live(p, 1, 4030500 + i * 1000)
  assert.deepEqual([p.life.energy, p.life.mood], [100, 0])
})

test('高余额和累计学分不会被体力的百分制上限截断',()=>{
 const {p,act,arrive}=student()
 p.life.coins=118
 p.life.credits=100
 arrive('food');act('use')
 assert.equal(p.life.coins,112)
 arrive('class');act('use')
 assert.equal(p.life.credits,102)
 assert.equal(p.life.coins,120)
})
