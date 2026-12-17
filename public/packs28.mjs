import {streamFocus33} from './focus33.mjs'
import {campus30} from './manifest30.mjs'
export const zoneBytes30=[0,...['hd','ultra'].map(id=>campus30.ground.file.bytes+
  Object.values(campus30.zones).reduce((sum,{files})=>sum+files['uv.bin'].bytes+files[id+'.webp'].bytes,0))]
import {bakes29} from './manifest29.mjs'
export const lightBytes29=[0,...['hd','ultra'].map(id=>bakes29.files['uv.bin'].bytes+bakes29.files[id+'.webp'].bytes)]
import {manifest28} from './packs28/manifest.mjs'
export const packNames28=['标准','HD','Ultra','Ultra+']
export const packBytes28=manifest28.map(r=>Object.values(r.assets).reduce((s,x)=>s+x.bytes,0))
const fail=()=>{throw Error('角色数据格式不匹配')}
const check=v=>{if(!v)fail()}
const srgb=x=>x<.0031308?12.92*x:1.055*x**(1/2.4)-.055
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 for(let n=0;n<8;n++)i=i&1?0xedb88320^(i>>>1):i>>>1
 return i
})
export function validAsset28(buffer,info){
 if(!info||buffer.byteLength!==info.bytes)return false
 const data=new Uint8Array(buffer)
 let c=-1
 for(let i=0;i<data.length;i++)c=(c>>>8)^crcTable[(c^data[i])&255]
 return (~c>>>0)===info.crc
}
// This loader deliberately accepts the rig library produced by tools/avatar28/build.mjs.
// Primitive data is inverted from Blender-friendly Y-up bind pose to local Z-up metres.
export function decodeRig28(buffer,tier){
 const dv=new DataView(buffer)
 const at=offset=>dv.getUint32(offset,true)
 check(buffer.byteLength>28&&at(0)===0x46546c67&&at(4)===2&&at(8)===buffer.byteLength&&at(16)===0x4e4f534a)
 const start=28+at(12)
 check(start<=buffer.byteLength&&at(start-4)===0x004e4942&&start+at(start-8)===buffer.byteLength)
 const g=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,at(12))))
 check(g.asset?.generator==='Qishan / Student 28'&&g.extras.tier===tier&&g.skins.length===2&&g.skins.every(s=>s.joints.length===57))
 function read(i,type,C){
   const a=g.accessors[i],b=g.bufferViews[a.bufferView],n=a.count*({VEC4:4,VEC3:3,SCALAR:1}[type])
   check(a.type===type&&a.componentType===(C===Float32Array?5126:C===Uint16Array?5123:5121)&&Number.isSafeInteger(n)&&n>0&&n<1000000&&b.byteLength===n*C.BYTES_PER_ELEMENT&&b.byteOffset>=0&&b.byteOffset+b.byteLength<=buffer.byteLength-start)
   return new C(buffer,b.byteOffset+start,n)
 }
 const shapes=new Map()
 for(const m of g.meshes)for(const p of m.primitives){
   const {name,origin,scale,ids,material}=p.extras
   if(shapes.has(name))continue
   const a=p.attributes,points=read(a.POSITION,'VEC3',Float32Array)
   const n=points.length/3,indices=read(p.indices,'SCALAR',Uint16Array)
   const normals=read(a.NORMAL,'VEC3',Float32Array),tints=read(a.COLOR_0,'VEC3',Float32Array)
   check(normals.length===3*n&&tints.length===3*n&&indices.every(i=>i<n)&&indices.length%3===0)
   const vertices=new Float32Array(n*6),tint=new Float32Array(n*3)
   for(let i=0;i<n;i++){
     for(let k=0;k<3;k++){
       const j=i*3+(k+2)%3
       vertices[i*6+k]=normals[j]*scale[k]
       vertices[i*6+k+3]=(points[j]-origin[k])/scale[k]
       tint[i*3+k]=srgb(tints[i*3+k])
     }
     const len=Math.hypot(...vertices.subarray(i*6,i*6+3))||1
     for(let k=0;k<3;k++)vertices[i*6+k]/=len
   }
   check(vertices.every(Number.isFinite)&&tint.every(Number.isFinite))
   const shape={name,material,vertices,tint,indices}
   if(ids.length>1){
     const bind=read(a.JOINTS_0,'VEC4',Uint8Array)
     const weights=read(a.WEIGHTS_0,'VEC4',Float32Array)
     check(bind.length===n*4&&weights.length===bind.length)
     const joints=bind.map(j=>ids.indexOf(j))
     check(joints.every(j=>j<4)&&weights.every(v=>v>=0&&v<=1))
     for(let i=0;i<weights.length;i+=4)check(Math.abs(weights[i]+weights[i+1]+weights[i+2]+weights[i+3]-1)<.001)
     Object.assign(shape,{joints,weights})
   }
   shapes.set(name,shape)
 }
 for(const id of ['sleeve28','pants28','jacket28','palm28','digit28','shoe28','head-f','head-m'])check(shapes.has(id+'-'+tier))
 return shapes
}

export const canFit28=(level,cap)=>Math.max(0,Math.min(level,cap>=4096?2:cap>=2048?1:0))
const empty=()=>({tier:0,actor:null,terrain:null,shapes:null,bake29:null,zones30:[],ground30:null})
function loadTexture(gl,bitmap,size){
 if(bitmap.width!==size||bitmap.height!==size)throw Error('贴图尺寸不符')
 const texture=gl.createTexture()
 if(!texture)throw Error('显存不足')
 const unit=gl.getParameter(gl.ACTIVE_TEXTURE),bind=gl.getParameter(gl.TEXTURE_BINDING_2D)
 const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),premul=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL)
 try{
   gl.bindTexture(gl.TEXTURE_2D,texture)
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,bitmap)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT)
   gl.generateMipmap(gl.TEXTURE_2D)
   if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('显存或纹理不可用')
   return texture
 }catch(e){gl.deleteTexture(texture);throw e}
 finally{
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip)
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premul)
   gl.bindTexture(gl.TEXTURE_2D,bind);gl.activeTexture(unit)
 }
}
async function illumination29(gl,tier,signal,zone,detail){
  const ground=zone==='ground'
  const spec=detail||(zone?campus30.zones[zone]:bakes29)
  const prefix=detail?'./bakes33/'+zone+'/':ground?'./bakes30/':zone?'./bakes30/'+zone+'/':'./bakes29/'
  const size=detail?detail.size:ground?2048:1024<<tier
  async function data(file){
    const r=await fetch(new URL(prefix+file,import.meta.url),{signal})
    if(!r.ok)throw Error('无法读取光照资源')
    const bytes=await r.arrayBuffer()
    if(signal.aborted||!validAsset28(bytes,ground?campus30.ground.file:spec.files[file]))throw Error('烘焙校验失败')
    return bytes
  }
  const [z,blob]=await Promise.all([ground?null:data('uv.bin'),data(ground?'ground.webp':detail?'light.webp':tier===1?'hd.webp':'ultra.webp')])
  let uv
  if(z){
    const stream=new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))
    uv=new Uint16Array(await new Response(stream).arrayBuffer())
    if(signal.aborted||uv.length!==spec.parts.reduce((n,part)=>n+2*part[2],0))throw Error('光照坐标不匹配')
  }
  const bitmap=await createImageBitmap(new Blob([blob],{type:'image/webp'}),{premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:'none'})
  try{
    if(signal.aborted)throw Error('取消加载')
    const texture=loadTexture(gl,bitmap,size)
    return ground?{texture,tier}:{texture,uv,parts:spec.parts,tier,meshCRC:spec.meshCRC,zone,focus:!!detail}
  }finally{bitmap.close()}
}

export function createPack28(gl,notify=()=>{},{portrait=false}={}){
 let active=empty(),seq=0,request,disposed=false
 const stopFocus=pack=>{
   pack.focus33?.dispose()
   pack.focus33=null
 }
 const releaseExtras=pack=>{
   stopFocus(pack)
   for(const area of pack.zones30){area.detach?.();gl.deleteTexture(area.texture)}
   pack.zones30=[]
   if(pack.ground30){gl.deleteTexture(pack.ground30.texture);pack.ground30=null}
 }
 const releaseBake=pack=>{
   releaseExtras(pack)
   if(pack.bake29){
     pack.bake29.detach?.()
     gl.deleteTexture(pack.bake29.texture)
     pack.bake29=null
   }
 }
 // Attachment can fail after a successful download, e.g. on a low-memory GPU.
 const pruneFailed=pack=>{
   if(pack.bake29?.failed){releaseBake(pack);return}
   for(let i=pack.zones30.length-1;i>=0;i--){
     const z=pack.zones30[i]
     if(!z.failed)continue
     z.detach?.()
     gl.deleteTexture(z.texture)
     pack.zones30.splice(i,1)
   }
 }
 const release=pack=>{
   releaseBake(pack)
   if(pack.actor)gl.deleteTexture(pack.actor)
   if(pack.terrain)gl.deleteTexture(pack.terrain)
 }
 async function requestPack(tier,controller){
   const spec=manifest28[tier],next={...empty(),tier}
   const signal=controller.signal
   const pending=Object.keys(spec.assets).filter(n=>!portrait||n!=='terrain.webp').map(async file=>{
     const r=await fetch(new URL('./packs28/'+spec.dir+'/'+file,import.meta.url),{signal})
     if(!r.ok)throw Error('无法读取 '+file)
     const bytes=await r.arrayBuffer()
     if(signal.aborted)throw Error('取消加载')
     if(!validAsset28(bytes,spec.assets[file]))throw Error('资源完整性检查失败')
     if(file==='students.glb')next.shapes=decodeRig28(bytes,tier)
     else{
       const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/webp'}),{premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:'none'})
       try{
         if(signal.aborted)throw Error('取消加载')
         next[file.startsWith('actor')?'actor':'terrain']=loadTexture(gl,bitmap,spec.size)
       }finally{bitmap.close()}
     }
   })
   const timer=setTimeout(()=>controller.abort(),30000)
   const done=await Promise.allSettled(pending)
   clearTimeout(timer)
   if(done.some(v=>v.status==='rejected')||signal.aborted){
     release(next)
     throw done.find(v=>v.status==='rejected')?.reason||Error('加载超时')
   }
   return next
 }
 async function loadLight(tier,signal,zone){
   if(signal.aborted)return null
   const optional=new AbortController()
   const cancel=()=>optional.abort()
   signal.addEventListener('abort',cancel,{once:true})
   const limit=setTimeout(cancel,18000)
   try{return await illumination29(gl,tier,optional.signal,zone)}
   catch{cancel();return null}
   finally{clearTimeout(limit);signal.removeEventListener('abort',cancel)}
 }
 async function select(wanted,lighting=true,all30=true){
   if(disposed)throw Error('资源管理器已关闭')
   if(!Number.isInteger(wanted)||wanted<0||wanted>3)throw Error('资源包无效')
   const ticket=++seq
   request?.abort()
   const max=canFit28(Math.min(2,wanted),gl.getParameter(gl.MAX_TEXTURE_SIZE))
   const plus=wanted===3&&max===2&&lighting&&all30&&!portrait
   // Always tear down overrides before replacing any underlying UV buffers.
   stopFocus(active)
   let spec
   if(plus){
     try{
       let timer
       try{
         const result=await Promise.race([
           import('./manifest33.mjs'),
           new Promise(resolve=>{timer=setTimeout(()=>resolve(null),4000)})
         ])
         if(result?.focus33?.world===campus30.world)spec=result.focus33.zones
       }finally{clearTimeout(timer)}
     }catch{} // An installation without the optional bundle still runs at Ultra.
     if(disposed||ticket!==seq)return active
   }
   // Free optional GPU allocations before changing the material tier.
   if(!lighting||active.tier!==max)releaseBake(active)
   else if(!all30)releaseExtras(active)
   const finish=(next,reason='')=>{
     if(next!==active){release(active);active=next}
     if(active.tier)active.pruneFailed=()=>pruneFailed(next)
     if(spec&&next.tier===2&&next.bake29){
       next.focus33=streamFocus33(spec,
         (id,meta,signal)=>illumination29(gl,2,signal,id,meta),
         map=>{map.detach?.();gl.deleteTexture(map.texture)},
         status=>{if(ticket===seq)notify({phase:'focus',status})})
     }
     notify({phase:'ready',tier:active.tier,wanted,reason,hasBake29:!!active.bake29,zoneCount30:active.zones30.length,ground30:!!active.ground30,plus:!!active.focus33})
     return active
   }
   let reason=max!==Math.min(wanted,2)?'此设备支持的最大贴图尺寸有限':''
   for(let tier=max;tier>=0;tier--){
     const reuse=active.tier===tier&&active.shapes
     if(reuse&&(!tier||!lighting||portrait||(active.bake29&&(!all30||(active.zones30.length===2&&active.ground30)))))return finish(active,reason)
     const controller=request=new AbortController()
     notify({phase:'loading',tier,wanted,reason})
     try{
       const next=reuse?active:await requestPack(tier,controller)
       if(ticket!==seq){if(!reuse)release(next);return active}
       if(lighting&&tier&&!portrait){
         // Keep the result detached until we know the selection is still current.
         const layer=empty(),signal=controller.signal
         if(!next.bake29)layer.bake29=await loadLight(tier,signal)
         if((next.bake29||layer.bake29)&&all30&&!signal.aborted){
           // Keep working regions on a partial retry. Only newly allocated assets belong to this ticket.
           const missing=Object.keys(campus30.zones).filter(id=>!next.zones30.some(z=>z.zone===id))
           const jobs=missing.map(id=>loadLight(tier,signal,id))
           if(!next.ground30)jobs.push(loadLight(tier,signal,'ground'))
           const loaded=await Promise.all(jobs)
           if(!next.ground30&&jobs.length>missing.length)layer.ground30=loaded.pop()
           layer.zones30=loaded.filter(Boolean)
         }
         if(ticket!==seq){releaseBake(layer);if(!reuse)release(next);return active}
         next.bake29??=layer.bake29
         next.zones30.push(...layer.zones30)
         next.ground30??=layer.ground30
       }
       return finish(next,reason)
     }catch(e){
       if(ticket!==seq)return active
       reason='资源未能加载，已降低画质'
     }
   }
   return finish(empty(),'使用内置轻量模型')
 }
 return {select,get active(){return active},dispose(){
   seq++;request?.abort();release(active);active=empty();disposed=true
 }}
}

