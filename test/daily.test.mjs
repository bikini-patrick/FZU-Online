import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Game } from '../lib/game.mjs'
import { progress } from '../lib/progress.mjs'
import { indoorHeight, places } from '../public/life.mjs'
import { spots } from '../public/spots.mjs'
import { BOOK_MS, FEED_MS, REEL_MS, fishById, books } from '../public/places22.mjs'

function room() {
  const game = new Game({ code: '0220', mode: 'free', now: 0 })
  for (const id of ['a','b']) game.join({ id, name: id }, 0)
  const p = game.players.get('a')
  let now = 1000
  const act = (type, place, id = 'a') => game.action(id, { type, place }, now)
  const state = (id = 'a') => game.state(id, now)
  const wait = ms => { now += ms }
  const enter = place => { act('travel', place); act('enter', place) }
  function forward(steps) {
    for (let i = 0; i < steps; i++) {
      game.action('a', { type: 'input', x: 0, y: 1, az: Math.PI/2 }, now)
      wait(100)
      game.tick(.1, now)
    }
  }
  // 按服务端随机的咬钩时刻推进测试时钟，无需真实等待。
  const untilBite = (offset = 0) => wait(p.hook.bite - now + offset)
  return { game, p, act, state, wait, enter, forward, untilBite }
}

for (const place of ['lake','pond']) {
  test(place + ' 垂钓要求近岸、落地，抛竿时锁定移动，取消和错过均无奖励', () => {
    const { act, p, forward, state, wait, untilBite } = room()
    const before = structuredClone(p.life)
    act('travel', 'ginger')
    assert.throws(() => act('cast', place), /走近/)
    act('travel', place)
    act('jump')
    assert.throws(() => act('cast', place), /落地/)
    wait(720)
    act('cast', place)
    const at = [p.x,p.y,p.z]
    forward(5)
    assert.deepEqual([p.x,p.y,p.z], at)
    for (const type of ['travel','jump','bike','feed','cast']) assert.throws(() => act(type, place), /竿/)
    act('cancelCast')
    assert.equal(state('b').players.find(q => q.id === 'a').fishing, null)
    assert.throws(() => act('cancelCast'))
    act('cast', place)
    untilBite(-1)
    assert.match(act('reel'), /提早/)
    assert.equal(p.hook, null)
    act('cast', place)
    untilBite(REEL_MS)
    assert.throws(() => act('reel'), /错过/)
    assert.equal(p.hook, null)
    assert.deepEqual(p.life, before)
  })

  test(place + ' 仅同步当前垂钓阶段，放流计数、最大长度和首次奖励不重复', () => {
    const { act, p, state, wait, untilBite } = room()
    const start = p.life.coins, spot = spots.find(s => s.id === place)
    const view = id => state(id).players.find(q => q.id === 'a').fishing
    const records = {}
    act('travel', place)
    // 单个钓点只有三种鱼，四次必然有至少一个重复种类。
    for (let i = 0; i < 4; i++) {
      act('cast', place)
      const { at, bite } = p.hook
      const target = [spot.tx,spot.ty,spot.tz]
      assert.deepEqual(view('b'), { phase:'wait', since:at, target })
      assert.deepEqual(view('a'), view('b'))
      untilBite(i % 2 ? REEL_MS-1 : 0)
      assert.deepEqual(view('b'), { phase:'bite', since:bite, target })
      act('reel')
      const { phase, kind, size } = view('b')
      assert.equal(phase, 'caught')
      assert.ok(['silver','koi',place === 'lake' ? 'gold' : 'green'].includes(kind))
      const [min,max] = fishById(kind).size
      assert.ok(size >= min && size <= max)
      const record = records[kind] ??= { count:0, max:0 }
      record.count++
      record.max = Math.max(size,record.max)
      assert.throws(() => act('reel'))
      assert.deepEqual(p.life.journal.fish[kind], record)
      assert.equal(p.life.coins, start + 3 * Object.keys(records).length)
      assert.equal(state('b').life.journal.fish[kind].count, 0)
      wait(2800)
      assert.equal(view('a'), null)
    }
  })
}

test('三猫近距投喂、抚摸冷却、同房可见、背包独立与补给扣费', () => {
  const { act, state, p, wait } = room()
  const j = p.life.journal, coins = p.life.coins
  const cat = id => state('b').cats.find(c => c.id === id)
  act('travel', 'pond')
  for (const id of ['ginger','snow','tux']) {
    for (const action of ['feed','pet']) assert.throws(() => act(action, id), /靠近/)
    act('travel', id)
    const food = j.food
    act('feed', id)
    assert.deepEqual(cat(id), { id, eating:true, happy:true })
    assert.throws(() => act('feed', id))
    assert.equal(j.food, food-1)
    assert.equal(j.cats[id].bond, 1)
    assert.equal(state('b').life.journal.cats[id].feeds, 0)
  }
  assert.equal(j.food, 0)
  act('refill')
  assert.equal(j.food, 3)
  assert.equal(p.life.coins, coins-3)
  wait(5000)
  assert.deepEqual(cat('tux'), { id:'tux', eating:false, happy:true })
  wait(1500)
  assert.equal(cat('tux').happy, false)
  act('pet', 'tux')
  assert.equal(cat('tux').happy, true)
  wait(11999)
  assert.throws(() => act('pet', 'tux'), /歇/)
  wait(1)
  act('pet', 'tux')
  wait(FEED_MS - 6500 - 12000 - 1)
  assert.throws(() => act('feed', 'tux'), /还不饿/)
  wait(1)
  act('feed', 'tux')
  assert.equal(j.cats.tux.bond, 2)
  assert.equal(j.food, 2)
  act('travel', 'tux', 'b')
  act('feed', 'tux', 'b')
  assert.equal(state('b').life.journal.cats.tux.feeds, 1)
  assert.equal(j.cats.tux.feeds, 2)
})

test('用完猫粮或余额时拒绝透支，失败不产生奖励', () => {
  const { act, p, wait } = room()
  act('travel','ginger')
  for (let i=0; i<3; i++) { act('feed','ginger'); wait(FEED_MS) }
  assert.throws(() => act('feed','ginger'), /猫粮用完/)
  assert.equal(p.life.journal.cats.ginger.feeds, 3)
  const purchases = Math.floor(p.life.coins/3)
  for (let i=0; i<purchases; i++) act('refill')
  const before = structuredClone(p.life)
  assert.throws(() => act('refill'), /余额不足/)
  assert.deepEqual(p.life, before)
})

function outside(p, site) {
  const place = places.find(q => q.id === site)
  assert.equal(p.inside, null)
  assert.deepEqual([p.x,p.y,p.az], [place.x,place.y,place.az])
  assert.ok(p.z >= 0)
}

test('晋江楼门厅与展厅分别阻挡家具，进出、切层和首次互动奖励正确', () => {
  const { act, p, enter, forward, state } = room()
  assert.throws(() => act('floor'))
  act('travel','pond')
  assert.throws(() => act('enter','jinjiang'))
  enter('jinjiang')
  const start = p.life.coins
  for (const [id,limit] of [['foyer',4.4],['gallery',2.3]]) {
    assert.equal(p.inside, id)
    assert.equal(state('b').players.find(q => q.id === 'a').inside, id)
    assert.throws(() => act('use'), /走到/)
    assert.throws(() => act('cast','lake'), /室外/)
    assert.throws(() => act('feed','snow'), /室外/)
    forward(35)
    assert.ok(p.y < limit && p.y > limit-.5, id + ' y=' + p.y)
    act('use')
    act('use')
    act('floor')
  }
  assert.equal(p.inside, 'foyer')
  assert.deepEqual(p.life.journal.tours, ['foyer','gallery'])
  assert.equal(p.life.coins, start + 6)
  act('floor')
  act('exit')
  outside(p, 'jinjiang')
  assert.equal(indoorHeight(3,-2,'stacks'), -1)
  assert.equal(indoorHeight(3,-2,'foyer'), 0)
  assert.equal(indoorHeight(0,3,'gallery'), -1)
  assert.equal(indoorHeight(0,3,'stacks'), 0)
  enter('food')
  act('floor');assert.equal(p.inside,'tea')
  act('floor');assert.equal(p.inside,'food')
  act('exit');enter('class')
  assert.throws(() => act('floor'), /楼层/)
})

test('图书馆上下楼、借阅、计时阅读、自动归还，读完全册后不再加分', () => {
  const { act, p, enter, forward, wait } = room()
  enter('study')
  assert.throws(() => act('read'), /借/)
  act('floor')
  assert.equal(p.inside, 'stacks')
  assert.throws(() => act('use'), /走到/)
  forward(20)
  for (const [i,book] of books.entries()) {
    assert.ok(act('use').includes(book.title))
    assert.equal(p.life.journal.loan.id, i)
    assert.throws(() => act('use'), /读完/)
    wait(BOOK_MS-1)
    assert.throws(() => act('read'), /再读/)
    wait(1)
    act('read')
    assert.equal(p.life.journal.loan, null)
    assert.throws(() => act('read'))
    assert.equal(p.life.credits, i+1)
  }
  assert.match(act('use'), /已读完/)
  assert.equal(p.life.credits, books.length)
  assert.deepEqual(p.life.journal.books, books.map((_,i) => i))
  act('floor')
  assert.equal(p.inside, 'study')
  act('floor')
  act('exit')
  outside(p, 'study')
})

test('磁盘存档恢复图鉴、喂养记录、冷却、借书进度，不恢复临时姿态', t => {
  const dir = mkdtempSync(join(tmpdir(),'fzu-daily-'))
  t.after(() => { rmSync(join(dir,'campus.json'), { force:true }); rmdirSync(dir) })
  const { game, act, p, untilBite, enter, forward, wait } = room()
  const db = progress(dir), session = { game, id:'a' }
  db.attach(session, '')
  act('travel','lake')
  act('cast','lake')
  untilBite()
  act('reel')
  wait(2800)
  act('travel','snow')
  act('feed','snow')
  enter('study')
  act('floor')
  forward(20)
  act('use')
  wait(BOOK_MS)
  act('read')
  act('use')
  const { at } = p.life.journal.loan
  db.store(session,true)
  db.flush()
  const restored = room()
  progress(dir).attach({ game:restored.game, id:'a' },session.profile)
  assert.deepEqual(restored.p.life, p.life)
  assert.equal(restored.p.inside, null)
  assert.equal(restored.p.hook, null)
  restored.wait(at-1000)
  restored.act('travel','snow')
  assert.throws(() => restored.act('feed','snow'), /还不饿/)
  assert.throws(() => restored.act('read'), /再读/)
  restored.wait(BOOK_MS)
  restored.act('read')
  assert.deepEqual(restored.p.life.journal.books, [0,1])
})

for (const mode of ['hide','race']) {
  test(mode + ' 切换模式清除鱼竿，不接受校园生活操作', () => {
    const { game, act, p, state } = room()
    act('travel','lake')
    act('cast','lake')
    const before = structuredClone(p.life)
    game.action('a', {type:'settings',mode}, 1000)
    assert.equal(p.hook, null)
    assert.deepEqual(state().cats, [])
    for (const type of ['cast','cancelCast','reel','feed','pet','refill','read','floor','travel','enter','use','exit']) {
      assert.throws(() => act(type,'lake'), /校园生活/)
    }
    assert.deepEqual(p.life, before)
  })
}

test('满房同钓时八人都有独立站位和浮漂，取消只影响本人', () => {
  for (const place of ['lake','pond']) {
    const { game, act, state } = room()
    for (const id of 'cdefgh') game.join({ id, name:id }, 0)
    for (const id of 'abcdefgh') {
      act('travel', place, id)
      act('cast', place, id)
    }
    const { players } = state('b')
    assert.equal(new Set(players.map(p => [p.x,p.y].join())).size, 8)
    assert.equal(new Set(players.map(p => p.fishing.target.join())).size, 8)
    assert.ok(players.every(p => p.z >= 0 && p.fishing.target[2] < 0))
    act('cancelCast')
    assert.equal(state('b').players.filter(p => p.fishing?.phase === 'wait').length, 7)
  }
})
test('同学在喂食后抚摸同一只猫，开心动画不被较短的抚摸状态提前截断', () => {
  const { act, state, wait } = room()
  for (const id of 'ab') act('travel','ginger',id)
  act('feed','ginger')
  wait(100)
  act('pet','ginger','b')
  wait(3900)
  const cat = () => state().cats.find(c => c.id === 'ginger')
  assert.deepEqual(cat(), { id:'ginger', eating:true, happy:true })
  wait(2500)
  assert.deepEqual(cat(), { id:'ginger', eating:false, happy:false })
})
