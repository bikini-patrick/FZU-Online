// 使用和步行预测相同的地形。相机只能在本帧射线的可用距离以内。
export function clearArm(target,f,limit,height,indoors){
  let length=0
  for(let l=.15;l<=limit;l+=.14){
    const x=target[0]-l*f[0],y=target[1]-l*f[1],z=target[2]-l*f[2]
    const ground=height(x,y)
    if(ground<0||ground>z-.18||z<.34||(indoors&&z>4.05))break
    length=l
  }
  return length
}

// 有遮挡立刻限距，离开遮挡后逐渐拉远。隐藏和恢复角色的阈值错开，
// 让视角平滑靠近眼睛，避免贴墙时每隔一帧就切换第一、第三人称。
export function followArm(prev,limit,dt){
  const length=prev&&limit>prev.length
    ?limit-(limit-prev.length)*Math.exp(-8*dt):limit
  const visible=length>=(prev?.visible===false?1.28:.95)
  const t=Math.max(0,Math.min(1,(1.85-length)/1.35))
  return {length,visible,eyeMix:t*t*(3-2*t)}
}


// Check the near plane as well as the centre so the edges cannot slip through a wall.
export function paddedArm(target,f,right,limit,height,inside){
 let length=clearArm(target,f,limit,height,inside)
 for(const side of [-.105,.105]){
   const probe=[target[0]+side*right[0],target[1]+side*right[1],target[2]-.04]
   length=Math.min(length,clearArm(probe,f,length+.0001,height,inside))
 }
 return length
}
