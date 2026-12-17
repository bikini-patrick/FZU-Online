// 实景正门和地图集合点分开。坐标来自 v8.1 的建筑网格，角度指向建筑内。
// half 为可互动的半宽，front 为向室外延伸的距离，exit 为出门时的退让量。
function entrance(id,x,y,az,half,front,exit,offset=0){
  return {id,x,y,az,half,front,exit,offset,c:Math.cos(az),s:Math.sin(az)}
}
export const entrances=[
  entrance('food',-383.1403,-595.6466,1.492056,5.64,15.5,2.45),
  entrance('rose',-321.4763,-598.7553,1.526588,5.21,15.5,2.45),
  entrance('study',202.357,120.056,-2.850123,5.65,41.65,2.05,1.28),
  entrance('class',11.609,207.123,2.583087,7.7,7,1.15),
  entrance('dorm',-497.187,-692.643,-3.035128,7.4,6.5,1.5),
  entrance('jinjiang',552.575,323.33,1.85877,6.15,8.6,2.04)
]
// 图书馆东入口有长廊。人在牌匾下的大台阶上进楼，出门回到阶顶。
export const librarySteps=entrance('study',228.267,127.829,-2.850123,4.25,14.6,0)
export const isDining=id=>id==='food'||id==='rose'
export const activityId=id=>id==='rose'?'food':id
export const rose={id:'rose',name:'玫瑰园食堂',inside:true,action:'用餐',...outside(entrances[1],12,0),az:entrances[1].az}

export function outside(d,depth=d.exit,side=d.offset){
  return {x:d.x-depth*d.c+side*d.s,y:d.y-depth*d.s-side*d.c,az:Math.atan2(-d.s,-d.c)}
}
export function doorAt(p){
  if(p.inside)return
  for(const d of entrances){
    const x=p.x-d.x,y=p.y-d.y
    if(Math.abs(x)>d.front+d.half+8||Math.abs(y)>d.front+d.half+8)continue
    const depth=-x*d.c-y*d.s
    const side=Math.abs(x*d.s-y*d.c)
    // 64 号楼的折板门廊下方可通行，到达门廊内部时仍可进楼。
    const back=d.id==='dorm'&&side<5.2?-8:-.45
    if(depth<back||depth>d.front)continue
    if(d.id==='study'&&depth>12){
      if(side<=librarySteps.half)return depth>=26.5?librarySteps:d
      continue
    }
    // 玻璃门两端比栏杆间的梯段宽，贴着门平移时继续保留进门按钮。
    const margin=isDining(d.id)&&depth<3.66?.75:0
    if(side<=d.half+margin)return d
  }
}
export function entryButton(q,stamped,bike){
  if(!q?.inside&&q?.id!=='jinjiang')return null
  const key=q.id==='jinjiang'&&!stamped?'T':'E'
  return {action:bike?'parkEnter':'enter',label:(bike?'还车并进入':'进入')+q.name,key}
}
export const nearStop=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)<=6

// 以下局部坐标与 V8.1 的教学区模型一致。服务器与浏览器预测共用同一地面高度。
const c32=Math.cos(32*Math.PI/180),s32=Math.sin(32*Math.PI/180)
export function campusHeight(sample){
  return (x,y)=>{
    const z=sample(x,y)
    // lecture.py 的升旗台以 (61.3, 0) 为中心。旧网格把整台连同外扩边缘封死。
    // 按三层石板真实宽高恢复踏面。外圈只补到台前铺地，中央保留旗杆与角色间隙。
    if(x>=26&&x<=44&&y>=184&&y<=201){
      const u=(x+17)*c32-(y-225)*s32-61.3,v=(x+17)*s32+(y-225)*c32
      // 沿着踏步边缘走时，坐标旋转的舍入误差不应导致脚下高度反复切换。
      const edge=Math.max(Math.abs(u),Math.abs(v))-1e-7
      if(edge<=5.85){
        if(u*u+v*v<.42*.42)return -1
        if(edge<=4.355)return .93
        if(edge<=4.66)return .67
        if(edge<=5)return .42
        return .147
      }
    }
    // 公共教学楼首级前铺地顶面高 0.147 m。补回遗漏的 0.1 m 网格，
    // 避免斜穿网格角点时从地面一步跳到第二阶。越过两侧栏杆的格子保持原样。
    if(z===0&&x>=15&&x<=26&&y>=194&&y<=209){
      const t=(x+17)*c32-(y-225)*s32,v=(x+17)*s32+(y-225)*c32
      if(t>=43.65&&t<=44.5&&Math.abs(v)<=7.8)return .1
    }
    // 两座食堂只修正栏杆之间的可走踏面，保留原有门扇、立柱及侧栏碰撞。
    if(z<0||x< -391||x> -315||y< -608||y> -598)return z
    const d=x< -352?entrances[0]:entrances[1],dx=x-d.x,dy=y-d.y
    if(Math.abs(dx*d.s-dy*d.c)>d.half+.25)return z
    const depth=-dx*d.c-dy*d.s
    if(depth<3.66||depth>8.23)return z
    const up=Math.min(1,Math.max(0,(7.856-depth)/(12*.334)))
    return .1+1.9*up
  }
}
