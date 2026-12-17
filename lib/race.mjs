import { trackById } from '../public/race.mjs'

export function course(id) {
  const track=trackById(id)
  if(!track)throw Error('无效的赛道')
  return track
}

export function bike(p,enabled) {
  p.shortUntil=0
  Object.assign(p,{bike:enabled,steer:0,speed:0,pedal:false,brake:false,moving:false,run:false,input:null})
}

function setRider(p,track,height,grid) {
  const [x,y]=p.cp ? track.checks[p.cp-1] : track.points[0]
  const i=p.cp ? track.points.findIndex(([a,b])=>a===x&&b===y) : 0
  const [x2,y2]=track.points[Math.min(track.points.length-1,i+2)]
  const az=Math.atan2(y2-y,x2-x)
  // Two columns. Recovered players return to the last gate, not to the next gate.
  const back=grid?Math.floor(p.slot/2)*2.4:0
  const side=grid?(p.slot%2 ? .62 : -.62):0
  const c=Math.cos(az), s=Math.sin(az)
  p.x=x-back*c+side*s
  p.y=y-back*s-side*c
  p.z=height(p.x,p.y)
  p.az=az
  p.inside=null
  p.role='rider'
  bike(p,true)
}

export function gridRider(p,track,height) {
  Object.assign(p,{cp:0,finish:null,recovery:-Infinity})
  setRider(p,track,height,true)
}

export function recover(p,track,height,now) {
  if(now-p.recovery<2000)throw Error('请稍后再复位')
  setRider(p,track,height,p.cp===0)
  p.recovery=now
}

export function nextGate(p,track,elapsed) {
  if(p.finish!==null)return
  const [x,y]=track.checks[p.cp]
  const dx=p.x-x,dy=p.y-y
  if(Math.hypot(dx,dy)>track.radius)return
  // Count the front wheel reaching the plane of this gate, not entry into
  // the seven-meter catchment from behind.
  const i=track.points.findIndex(([a,b])=>a===x&&b===y)
  const [ax,ay]=track.points[i-1]
  const [bx,by]=track.points[Math.min(i+1,track.points.length-1)]
  const len=Math.hypot(bx-ax,by-ay)
  const along=((bx-ax)*dx+(by-ay)*dy)/len
  const lateral=((bx-ax)*dy-(by-ay)*dx)/len
  // Keep a small time-step tolerance at the plane, and match the actual opening.
  if(along<-.65||along>2.1||Math.abs(lateral)>3.20)return
  if(++p.cp!==track.checks.length)return
  p.finish=elapsed
  bike(p,true)
  const best=p.life.best
  if(!best[track.id]||p.finish<best[track.id])best[track.id]=elapsed
}

// Keep the result of a rider who finished and left before the others.
export function standings(players,track,completed) {
  const list=[...completed.values()]
  for(const p of players){
    if(completed.has(p.id))continue
    const [x,y]=track.checks[p.cp]
    list.push({id:p.id,name:p.name,cp:p.cp,finish:null,gap:Math.hypot(p.x-x,p.y-y)})
  }
  list.sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||b.cp-a.cp||a.gap-b.gap)
  return list.map(({id,name,cp,finish},i)=>({id,name,cp,finish,rank:i+1}))
}
