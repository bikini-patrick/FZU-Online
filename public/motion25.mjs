// Auto uses elapsed time, not frame counts. A long tab switch is not a slow frame.
export function frameBudget(ceiling,touch=false){
 let tier=ceiling,mean=24,bad=0,good=0,scale=1,block=0,automatic=true
 const floor=touch?.67:.72
 return (elapsed,current,auto,paused=false)=>{
   if(current!==tier||auto!==automatic){
     automatic=auto;tier=current
     if(auto)ceiling=current
     mean=24;bad=good=0;scale=1;block=1250
   }
   if(!auto||paused||!Number.isFinite(elapsed)||elapsed<=0||elapsed>240)return {tier,scale}
   mean+=(elapsed-mean)*(1-Math.exp(-elapsed/380))
   block=Math.max(0,block-elapsed)
   bad=mean>41?bad+elapsed:Math.max(0,bad-2*elapsed)
   good=mean<25?good+elapsed:0
   // Discrete steps avoid rebuilding the WebGL attachments every few frames.
   if(!block&&bad>1150){
     if(scale>floor+.01)scale=Math.max(floor,scale-.11)
     else if(tier>0){tier--;scale=.86}
     bad=0;block=1550
   }else if(!block&&good>5400){
     if(scale<.99)scale=Math.min(1,scale+.08)
     else if(tier<ceiling){tier++;scale=.9}
     good=0;block=3600
   }
   return {tier,scale}
 }
}

// Never blend a remote pose across the solid inside corner of an L shaped passage.
export function smoothStep(old,p,k,height){
 const dx=p.x-old.x,dy=p.y-old.y,d=Math.hypot(dx,dy)
 if(d<.001)return
 if(d>.09&&!p.shuttle&&!p.bike){
   const n=Math.ceil(d/.09)
   let last=old.z
   for(let i=1;i<n;i++){
     const z=height(old.x+dx*i/n,old.y+dy*i/n)
     if(z<0||Math.abs(z-last)>.55)return
     last=z
   }
 }
 const dz=p.z-old.z
 p.x=old.x+dx*k;p.y=old.y+dy*k;p.z=old.z+dz*k
 p.stair=p.moving&&!p.bike?Math.max(-1,Math.min(1,(old.stair||0)*.68+.32*dz/Math.max(.085,d)*1.65)):0
}
