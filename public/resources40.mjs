// Keep the on-disk names for the build tools. Browsers request in-page data
// through the LAN server so download managers don't take over .bin or .glb.
export const resourceType='application/vnd.fzu-online.resource'
export function resourcePath(path){
 return /\.(bin|glb)$/.test(path)?'/api/scene/401'+path.slice(0,-4):path
}
export function fetchResource(path,options){
 const url=new URL(path,import.meta.url)
 url.pathname=resourcePath(url.pathname)
 return fetch(url,options)
}

// Share the same CRC32 check as the optional visual packs. It works over
// plain HTTP on the LAN and does not require a secure Web Crypto context.
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 for(let n=0;n<8;n++)i=i&1?0xedb88320^(i>>>1):i>>>1
 return i
})
export function validAsset28(buffer,info){
 if(!info||buffer.byteLength!==info.bytes)return false
 const data=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer)
 let c=-1
 for(let i=0;i<data.length;i++)c=(c>>>8)^crcTable[(c^data[i])&255]
 return (~c>>>0)===info.crc
}
export const coreFiles={
 'world.bin':     {name:'主场景',bytes:10939474,crc:0xa1972a99},
 'nav.bin':       {name:'路网',bytes:2487331,crc:0x700c663d},
 'landscape.bin': {name:'景观',bytes:11875474,crc:0x0aee7375},
 'facade.bin':    {name:'建筑立面',bytes:548714,crc:0x5bb2d8af},
 'daylight33.bin':{name:'日光',bytes:107811,crc:0xd54f8823}
}

async function readBytes(response,size,step){
 if(!response.body?.getReader)return new Uint8Array(await response.arrayBuffer())
 const reader=response.body.getReader(),bytes=new Uint8Array(size)
 let pos=0
 while(true){
   const {value,done}=await reader.read()
   if(done)break
   if(pos+value.length>size){
     await reader.cancel()
     throw Error('oversize')
   }
   bytes.set(value,pos)
   pos+=value.length
   step(pos)
 }
 return bytes.subarray(0,pos)
}
function decodeText(text){
 if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(text)
 const raw=atob(text),out=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i)
 return out
}

// Retry only the affected resource once. The alternate endpoint streams
// base64 text for clients on which a download tool intercepted the body.
export async function loadCoreFile(file,signal,step){
 const spec=coreFiles[file],path=resourcePath('/assets/'+file)
 for(const text of [false,true]){
   if(signal.aborted)throw signal.reason
   const request=new AbortController()
   const abort=()=>request.abort()
   signal.addEventListener('abort',abort,{once:true})
   let timer=setTimeout(abort,45000),problem
   try{
     const r=await fetch(text?path+'/text':path,{signal:request.signal,cache:text?'no-store':'no-cache'})
     if(r.status===404)throw Error('missing')
     if(r.status!==200)throw Error('unavailable')
     const size=text?4*Math.ceil(spec.bytes/3):spec.bytes
     const bytes=await readBytes(r,size,n=>{
       clearTimeout(timer);timer=setTimeout(abort,45000)
       step(Math.floor(n*spec.bytes/size))
     })
     if(bytes.byteLength!==size)throw Error('incomplete')
     const result=text?decodeText(new TextDecoder().decode(bytes)):bytes
     if(validAsset28(result,spec)){
       step(spec.bytes)
       return result
     }
     problem=spec.name+'校验失败，请房主重新解压完整游戏包。'
   }catch(error){
     if(signal.aborted)throw signal.reason
     if(error.message==='missing')throw Error('缺少'+spec.name+'资源，请房主检查游戏包并重启。')
     problem=spec.name+'加载中断，请检查网络或暂停 IDM 接管后重试。'
   }finally{
     clearTimeout(timer)
     signal.removeEventListener('abort',abort)
     abort()
   }
   if(text)throw Error(problem)
 }
}
