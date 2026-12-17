import { ride } from './race.mjs'
// 与校园模型一致，单位为米，方位角从正东逆时针计。
export const maps = [
  { id: 'library', name: '图书馆广场', x: 269.129, y: 137.814, az: -2.8523, r: 70 },
  { id: 'jinjiang', name: '晋江楼', x: 566.5, y: 277.45, az: 1.8734, r: 78 },
  { id: 'gate', name: '东门', x: 647.28, y: 244.953, az: -2.9044, r: 65 },
  { id: 'avenue', name: '嘉锡大道', x: 387.65, y: 177.789, az: -2.8425, r: 75 },
]

export function jumpHeight(ageSeconds) {
  const t = ageSeconds / 0.72
  return t > 0 && t < 1 ? 4.4 * t * (1 - t) : 0
}

// 取步行网格外圈的 24 个格点，跨过斜墙边缘的单格锯齿估计墙面方向。
const wallSamples = []
for (let x = -3; x <= 3; x++) {
  for (let y = -3; y <= 3; y++) {
    if (Math.max(Math.abs(x), Math.abs(y)) === 3) wallSamples.push([x * 0.25, y * 0.25])
  }
}

// 浏览器预测和服务端使用同一个步进器。跳跃只改变显示高度，不能越过地面障碍。
export function move(p, input, dt, height, zone) {
  if (p.bike) return ride(p,input,dt,height)
  p.moving = p.run = false
  if ((!p.prop || p.prop === "none") && Number.isFinite(input.az)) p.az = input.az
  const length = Math.hypot(input.x, input.y)
  if (!Number.isFinite(length) || length <= 0 || !Number.isFinite(dt) || dt <= 0) return
  const distance = Math.min(dt, 0.25) * (input.run ? 6.5 : 3.4)
  const count = Math.ceil(distance / 0.1)
  const scale = distance / count / Math.max(1, length)
  const dx = input.x * scale, dy = input.y * scale

  function ground(x, y) {
    if (zone && Math.hypot(x - zone.x, y - zone.y) > zone.r) return -1
    const z = height(x, y)
    return z >= 0 && Math.abs(z - p.z) <= 0.401 ? z : -1
  }

  function step(x, y) {
    const z = ground(x, y)
    if (z < 0 || (x === p.x && y === p.y)) return false
    // 单步小于一格，两侧都封闭时不能从对角接缝穿过。
    if (x !== p.x && y !== p.y && ground(x, p.y) < 0 && ground(p.x, y) < 0) return false
    p.x = x
    p.y = y
    p.z = z
    p.moving = true
    return true
  }

  function slide() {
    let nx = 0, ny = 0, blocked = 0
    for (const [x, y] of wallSamples) {
      if (ground(p.x + x, p.y + y) < 0) {
        nx += x
        ny += y
        blocked++
      }
    }
    // 凹角或窄道可能同时采到多面墙，保留原输入的分轴移动。
    if (blocked > 14 || dx * nx + dy * ny <= 0) return false
    const along = (dy * nx - dx * ny) / (nx * nx + ny * ny)
    const sx = -ny * along, sy = nx * along
    if (step(p.x + sx, p.y + sy)) return true
    // 切向仍被网格锯齿挡住时，沿可走的那一边滑过，不叠加两次位移。
    const speed = Math.hypot(sx, sy)
    return (sx && step(p.x + Math.sign(sx) * speed, p.y)) ||
      (sy && step(p.x, p.y + Math.sign(sy) * speed))
  }

  for (let i = 0; i < count; i++) {
    if (step(p.x + dx, p.y + dy) || slide()) continue
    if (dx && step(p.x + dx, p.y)) continue
    if (dy && step(p.x, p.y + dy)) continue
    break
  }
  if (p.moving && Number.isFinite(input.az)) p.az = input.az
  p.run = p.moving && !!input.run
}
