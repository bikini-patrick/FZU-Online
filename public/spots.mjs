// 站位 (x,y) 和目标 (tx,ty,tz) 使用世界坐标。水面与铺装的高度取自网格三角面。
export const spots = [
  { id: 'lake', kind: 'fish', name: '图书馆湖畔', x: 350, y: 86.5, tx: 345.3, ty: 91.08, tz: -0.18 },
  { id: 'pond', kind: 'fish', name: '生活区水岸', x: -499, y: -525, tx: -492.7, ty: -524, tz: -0.18 },
  { id: 'ginger', kind: 'cat', name: '食堂草坪', x: -405.5, y: -622, tx: -405.5, ty: -619.25, tz: 0 },
  { id: 'snow', kind: 'cat', name: '图书馆前庭', x: 274, y: 122, tx: 271.5, ty: 123, tz: 0.3 },
  { id: 'tux', kind: 'cat', name: '晋江楼广场', x: 575, y: 294, tx: 572.5, ty: 294.8, tz: 0.151 },
].map(p => ({ ...p, az: Math.atan2(p.ty - p.y, p.tx - p.x) }))
