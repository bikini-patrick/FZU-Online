const coarse=matchMedia('(pointer:coarse)').matches
const initial=coarse?(navigator.deviceMemory<=3?0:1):navigator.hardwareConcurrency<=4?1:2
export const titles=['流畅','标准','高清','极致']
export const prefs={all30:true,bake29:true,lips28:true,pack28:0,quality:initial,floatPad:true,lock:false,sound:true,auto:true,film:true,nearShadow:true,bloom:true,depth25:true,meter:false}
try{
 const p=JSON.parse(localStorage.getItem('fzu-look-23'))
 if(p){
   for(const k of ['floatPad','lock','sound','auto','film','nearShadow','bloom','depth25','meter','lips28','bake29','all30'])if(typeof p[k]==='boolean')prefs[k]=p[k]
   if([0,1,2,3].includes(p.pack28))prefs.pack28=p.pack28
   if(!prefs.auto&&Number.isInteger(p.quality)&&titles[p.quality])prefs.quality=p.quality
 }
}catch{}
export function adjust(key,value){
 if(key==='quality'){
   prefs.auto=value==='auto'
   prefs.quality=prefs.auto?initial:Number(value)
 }else prefs[key]=value
 try{localStorage.setItem('fzu-look-23',JSON.stringify(prefs))}catch{}
}
export function dateLight(hour){
 const a=(hour-6)*Math.PI/12,el=Math.sin(a),v=[Math.cos(a),-.46,Math.max(.12,el)]
 const k=Math.min(1,Math.max(0,(el+.17)/.43)),m=Math.hypot(...v)
 return {sunDir:v.map(q=>q/m),daylight:k*k*(3-2*k)}
}
export const timerText=ms=>{
 const t=Math.max(0,Math.floor((ms||0)/10))
 const pad=n=>String(n).padStart(2,'0')
 return pad(Math.floor(t/6000))+':'+pad(Math.floor(t/100)%60)+'.'+pad(t%100)
}
export function courseMap(track){
 const pts=track.points,pt=([x,y])=>(1100+x).toFixed(2)+','+(1100-y).toFixed(2)
 return '<svg class="route" viewBox="0 0 2200 2200" aria-hidden="true"><polyline points="'+pts.map(pt).join(' ')+'" fill="none" stroke="#fff" stroke-width="32" stroke-linejoin="round"/><polyline points="'+pts.map(pt).join(' ')+'" fill="none" stroke="#fa5b21" stroke-width="16" stroke-linejoin="round"/>'+[pts[0],pts.at(-1)].map(([x,y],i)=>'<circle r="30" stroke="#fff" stroke-width="9" cx="'+(1100+x)+'" cy="'+(1100-y)+'" fill="'+(i?'#ff702f':'#087c65')+'"/>').join('')+'</svg>'
}

