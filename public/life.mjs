import {rose} from './entrances.mjs'
import {roomById} from './places22.mjs'
// 校园坐标沿用 v8.1 的全景机位，宿舍入口后移约 2.5 米，避开台阶旁的障碍。
export const places = [
  { id: 'dorm', name: '64号楼宿舍', x: -481.95, y: -679.95, az: -2.4470, inside: true, action: '休息' },
  { id: 'food', name: '紫荆园食堂', x: -392, y: -621.3, az: 1.2383, inside: true, action: '用餐' },
  { id: 'class', name: '公共教学楼', x: 46.286, y: 177.2, az: 2.444, inside: true, action: '上课' },
  { id: 'study', name: '图书馆', x: 269.129, y: 137.814, az: -2.8523, inside: true, action: '自习' },
  { id: 'gate', name: '东门', x: 647.28, y: 244.953, az: -2.9044, inside: false, action: '打卡' },
  { id: 'jinjiang', name: '晋江楼', x: 566.5, y: 277.45, az: 1.8734, inside: false, action: '打卡' },
  { id: 'avenue', name: '嘉锡大道', x: 387.65, y: 177.789, az: -2.8425, inside: false, action: '打卡' },
  { id: 'dial', name: '日晷', x: 290.398, y: 139.971, az: -2.8523, inside: false, action: '打卡' },
]

// 两处餐厅共用一项用餐足迹，保留原八处地标和 NPC 路线。
export const destinations=[...places,rose]

export function indoorHeight(x, y, id) {
  const r=roomById(id)
  if(r){
    if(!(Math.abs(x)<=6.35 && y>=-7.3 && y<=6.15))return -1
    return r.walls.some(([l,h,b,t])=>x>=l&&x<=h&&y>=b&&y<=t)?-1:0
  }
  if (!(Math.abs(x) <= 6.7 && y >= -7.7 && y <= 5.8)) return -1
  return y >= -3 && Math.abs(x) > 2.35 ? -1 : 0
}

// 第五项可单独指定 NPC 路线朝向，避免集合点镜头转向楼门时改变原路线。
// 每条路线平行于建筑正面。向前偏移量与路线半长均以米计，按步行网格校验。
const routes = {
  dorm: ['小许', '回宿舍休息一下，跑步才有劲。', -2, 3, -2.9935],
  food: ['林师傅', '今天有热汤，记得带校园卡。', 3, 3.5, 1.043],
  class: ['陈老师', '下节课就在这里，往前走到讲台。', 4, 3],
  study: ['小林', '阅览室还有空位，一起自习吧。', 3, 3],
  gate: ['小郑', '欢迎来福大！东门也能打卡。', 3, 4],
  jinjiang: ['阿晋', '抬头看看，晋江楼就在前面。', 3, 4],
  avenue: ['小夏', '沿嘉锡大道走，可以看到图书馆。', 2, 1.4],
  dial: ['小晷', '日晷靠影子记时，你找到刻度了吗？', -4, 2.5],
}

import {traffic} from './eco25.mjs'
export {wildlife} from './eco25.mjs'
export function npcs(timeSeconds, height, opts) {
  const result = []
  for (const [index, place] of places.entries()) {
    const [name, line, forward, span, az=place.az] = routes[place.id]
    const phase = timeSeconds * (1.2 / span) + index * 1.7
    const offset = span * Math.sin(phase)
    const speed = Math.cos(phase)
    const c = Math.cos(az), s = Math.sin(az)
    const x = place.x + c * forward - s * offset
    const y = place.y + s * forward + c * offset
    const z = height(x, y)
    if (!(z >= 0)) continue
    result.push({
      id: 'npc-' + place.id, name, line, color: index % 6, x, y, z,
      gender:index%2?'male':'female',hair:index%3,outfit:Math.floor(index/2)%3,
      umbrella:opts?.weather==='rain',speed:Math.abs(speed)*1.2,
      az: az + (speed >= 0 ? Math.PI / 2 : -Math.PI / 2),
      moving: Math.abs(speed) > 0.1, run: false, jump: 0, role: 'npc', prop: 'none',
    })
  }
  if(opts?.player)result.push(...traffic(timeSeconds,height,opts,result))
  return result
}
