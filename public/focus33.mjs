// A detail set owns only the additive UV buffer and the new texture.
// The underlying Ultra VAO bindings are restored before a zone can be discarded.
export function streamFocus33(zones,load,release,report=()=>{}){
 const regions=Object.entries(zones).map(([id,spec])=>({id,spec}))
 const slots=new Map()
 let lastX=Infinity,lastY=Infinity,lastZ=Infinity,disposed=false,previous=''
 function signal(){
   const ready=[],pending=[],failed=[]
   for(const [id,slot] of slots)(slot.failed?failed:slot.light?.detach?ready:pending).push(id)
   const key=[ready,pending,failed].join('|')
   if(previous!==key&&!disposed){
     previous=key
     report({ready,pending,failed})
   }
 }
 function drop(id,slot){
   slots.delete(id)
   slot.controller.abort()
   if(slot.light)release(slot.light)
 }
 function add({id,spec}){
   const controller=new AbortController(),slot={controller}
   slots.set(id,slot)
   const timer=setTimeout(()=>controller.abort(),18000)
   slot.task=Promise.resolve().then(()=>load(id,spec,controller.signal)).then(light=>{
     if(slots.get(id)!==slot||controller.signal.aborted){
       release(light)
       slot.failed=true
     }else slot.light=light
   }).catch(()=>{slot.failed=true;controller.abort()}).finally(()=>{clearTimeout(timer);signal()})
 }
 function move([x,y,z]){
   if(disposed||(x-lastX)**2+(y-lastY)**2+(z-lastZ)**2<4)return
   lastX=x;lastY=y;lastZ=z
   const near=[]
   for(const area of regions){
     const d=Math.hypot(x-area.spec.x,y-area.spec.y,z*.5)
     if(d<(slots.has(area.id)?191:160))near.push({area,d})
   }
   near.sort((a,b)=>a.d-b.d)
   const keep=near.slice(0,2)
   for(const [id,slot] of slots)if(!keep.some(u=>u.area.id===id))drop(id,slot)
   for(const {area} of keep)if(!slots.has(area.id))add(area)
   signal()
 }
 function update(eye,attach){
   move(eye)
   let count=0,changed=false
   for(const slot of slots.values()){
     const light=slot.light
     if(!light)continue
     if(!light.detach){
       changed=true
       if(!attach(light)){
         release(light);slot.light=null;slot.failed=true
         continue
       }
     }
     count++
   }
   if(changed)signal()
   return count
 }
 function clear(){
   if(!slots.size)return
   lastX=Infinity
   for(const [id,slot] of slots)drop(id,slot)
   signal()
 }
 return {update,clear,dispose(){disposed=true;clear()},
   // Deterministic preload for screenshot runs, no render loop polling.
   async prepare(eye){move(eye);await Promise.all([...slots.values()].map(s=>s.task))},
   get ids(){return [...slots.keys()]}}
}
