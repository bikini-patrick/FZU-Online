// A single filtered noise bed also supplies short, enveloped foot and chain sounds.
export function ambience(getAudio){
 let context,bed,rain,grain,nextFoot=0,nextBeat=0,dead=false
 function init(ctx){
   context=ctx
   const n=Math.floor(ctx.sampleRate*2)
   grain=ctx.createBuffer(1,n,ctx.sampleRate)
   const samples=grain.getChannelData(0)
   for(let i=0;i<n;i++)samples[i]=Math.random()*2-1
   bed=ctx.createBufferSource();bed.buffer=grain;bed.loop=true
   const filter=ctx.createBiquadFilter()
   filter.type='bandpass';filter.frequency.value=1560;filter.Q.value=.47
   rain=ctx.createGain();rain.gain.value=0
   bed.connect(filter);filter.connect(rain);rain.connect(ctx.destination);bed.start()
 }
 function quiet(){
   if(!rain)return
   rain.gain.cancelScheduledValues(context.currentTime)
   rain.gain.setTargetAtTime(0,context.currentTime,.085);rain.target=undefined
 }
 function tick(state,p,blocked){
   const ctx=getAudio()
   if(dead||!ctx||blocked){quiet();return}
   if(!context)init(ctx)
   const time=ctx.currentTime
   const wet=!p.inside&&state.weather==='rain'?.077:0
   if(rain.target!==wet){rain.gain.setTargetAtTime(wet,time,.36);rain.target=wet}
   if(p.moving&&!p.jump&&time>nextFoot&&p.role!=='caught'){
     const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
     filter.frequency.value=(p.bike?1800:p.inside?375:545)+Math.random()*158
     filter.type=p.bike?'bandpass':'lowpass'
     source.buffer=grain
     gain.gain.setValueAtTime(p.bike?.023:.135,time)
     gain.gain.exponentialRampToValueAtTime(.0002,time+(p.bike?.058:.137))
     source.connect(filter).connect(gain).connect(ctx.destination)
     source.start(time,Math.random());source.stop(time+.16)
     nextFoot=time+(p.bike?Math.max(.115,.37-p.speed*.021):p.run?.25:.39)
   }
   if(state.phase==='seek'&&p.role==='hider'&&time>nextBeat){
     const q=state.players.find(u=>u.role==='seeker')
     if(!q)return
     const d=Math.hypot(q.x-p.x,q.y-p.y)
     if(d<10){
       for(const offset of [0,.14]){
         const osc=ctx.createOscillator(),gain=ctx.createGain(),at=time+offset
         osc.frequency.value=offset?56:68
         gain.gain.setValueAtTime(.0001,at)
         gain.gain.exponentialRampToValueAtTime((1-d/11)*(offset?.095:.16),at+.015)
         gain.gain.exponentialRampToValueAtTime(.0001,at+.129)
         osc.connect(gain).connect(ctx.destination);osc.start(at);osc.stop(at+.14)
       }
       nextBeat=time+.4+d*.046
     }
   }
 }
 return {tick,quiet(){quiet();if(rain)rain.target=undefined},stop(){dead=true;bed?.stop();rain?.disconnect()}}
}
