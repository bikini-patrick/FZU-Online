// WebSocket is ordered and reliable. Keep a private cache per connection.
// Every motion packet names the complete current AOI; leaving actors are evicted.
const rounded=(x,factor)=>Math.round((x||0)*factor)
export function packActor(actor){
  const {id,x,y,z,az,jump,speed,steer,run,moving,bike,pedal,brake,...style}=actor
  const flags=+!!run|(+!!moving<<1)|(+!!bike<<2)|(+!!pedal<<3)|(+!!brake<<4)
  const motion=[id,rounded(x,100),rounded(y,100),rounded(z,100),rounded(az%(2*Math.PI),1000),flags]
  if(jump||bike)motion.push(rounded(jump,100),rounded(speed,100),rounded(steer,100))
  return {motion,style,key:JSON.stringify(style)}
}

export function compactState(snapshot,packed,cache) {
  const visible=new Set(),updates=[],positions=[],left=[]
  for(const p of snapshot.players){
    const next=packed.get(p.id)
    visible.add(p.id)
    if(cache.get(p.id)!==next.key){
      updates.push([p.id,next.style])
      cache.set(p.id,next.key)
    }
    positions.push(next.motion)
  }
  for(const id of cache.keys())if(!visible.has(id)){cache.delete(id);left.push(id)}
  return {...snapshot,players:undefined,positions,updates,left}
}

export function createDecoder(){
  const styles=new Map()
  return function expandState(m){
    if(!m.positions)return m
    for(const id of m.left)styles.delete(id)
    for(const [id,style] of m.updates)styles.set(id,style)
    const players=m.positions.map(([id,x,y,z,az,flags,jump=0,speed=0,steer=0])=>({
      ...styles.get(id),id,x:x/100,y:y/100,z:z/100,az:az/1000,jump:jump/100,
      speed:speed/100,steer:steer/100,run:!!(flags&1),moving:!!(flags&2),
      bike:!!(flags&4),pedal:!!(flags&8),brake:!!(flags&16)
    }))
    // New sessions can start without the old socket delivering its final leave.
    if(styles.size>players.length){
      const ids=new Set(players.map(p=>p.id))
      for(const id of styles.keys())if(!ids.has(id))styles.delete(id)
    }
    const {positions,updates,left,...rest}=m
    return {...rest,players}
  }
}
export const expandState=createDecoder()
