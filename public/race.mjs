import {tracks} from './tracks.mjs'
export {tracks}
export const trackById = id => tracks.find(t => t.id === id)

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))

// Shared by the authoritative simulation and the camera's short prediction.
// While mounted x is the handlebar, y is the pedal and az belongs to the camera.
export function ride(p,input,dt,height) {
  if(!Number.isFinite(dt)||dt<=0)return
  const duration=Math.min(dt,.25)
  const throttle=clamp(input.y,0,1)
  const turn=clamp(input.x,-1,1)
  const brake=input.brake===true||input.y<-.08
  p.brake=brake
  p.pedal=throttle>.02&&!brake
  p.moving=p.run=false
  function ground(x,y){
    const z=height(x,y)
    return z>=0&&Math.abs(z-p.z)<=.401?z:-1
  }
  function advance(dx,dy){
    const x=p.x+dx,y=p.y+dy,z=ground(x,y)
    if(z<0)return false
    // A substep is shorter than one grid cell. Don't cut a sealed diagonal.
    if(dx&&dy&&ground(x,p.y)<0&&ground(p.x,y)<0)return false
    Object.assign(p,{x,y,z,moving:true})
    return true
  }
  function slide(c,s,d){
    // Look beyond a 25 cm stair tooth. Only a single open flank indicates a graze.
    const open=side=>ground(p.x+.5*c-side*.6*s,p.y+.5*s+side*.6*c)>=0
    const left=open(1)
    if(left===open(-1))return false
    // Try the smallest deflection first, without changing handlebar control.
    const flank=left?d:-d
    for(let i=1;i<=5;i++){
      const angle=i*Math.PI/12
      const forward=d*Math.cos(angle),side=flank*Math.sin(angle)
      if(advance(c*forward-s*side,s*forward+c*side))return true
    }
    return advance(-s*flank,c*flank)
  }
  // Acceleration and steering are integrated in no more than 0.1 m intervals.
  const n=Math.ceil(duration*120),step=duration/n
  for(let i=0;i<n;i++){
    const target=p.pedal?throttle*(p.shortUntil?9.5:input.run?12:8.8):0
    const accel=brake?12:p.pedal?4.6:2.1
    p.speed+=clamp(target-p.speed,-accel*step,accel*step)
    p.steer+=(turn-p.steer)*(1-Math.exp(-step*13))
    // Tight turns are easier when slowing. Riders can pivot clear of a wall.
    p.az-=p.steer*step*(2.04-.058*p.speed)
    if(p.speed<=0)continue
    const c=Math.cos(p.az),s=Math.sin(p.az),d=p.speed*step
    if(advance(c*d,s*d))continue
    // Scale drag by contact time so repeated probes don't kill the speed.
    p.speed*=Math.exp(-step*3)
    if(!slide(c,s,p.speed*step)){
      p.speed=0
      break
    }
  }
  p.run=!!input.run&&p.moving&&p.pedal
}
