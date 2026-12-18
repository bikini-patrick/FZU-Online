import {fetchResource} from './resources40.mjs'
// Rigid skin glTF profile. Each primitive is weighted to one bone. Recover bone-local
// geometry once; the existing WebGL2 batches can then instance the same sleeve on
// every arm. Two-link IK and the GLB idle clip drive the joints in avatar.mjs.
export function decodeStudents(buffer){
  const raw=new DataView(buffer)
  const u32=i=>raw.getUint32(i,true)
  if(u32(0)!==0x46546c67||u32(4)!==2||u32(8)!==buffer.byteLength||u32(16)!==0x4e4f534a)
    throw Error('Malformed student glTF')
  const model=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,u32(12))))
  const bin=28+u32(12)
  if(u32(bin-4)!==0x004e4942||bin+u32(bin-8)!==buffer.byteLength) throw Error('No skin payload')
  function read(index){
    const a=model.accessors[index],v=model.bufferViews[a.bufferView]
    const Typed=({5121:Uint8Array,5123:Uint16Array,5126:Float32Array})[a.componentType]
    const n=({SCALAR:1,VEC3:3,VEC4:4,MAT4:16})[a.type]*a.count
    if(!n||n*Typed.BYTES_PER_ELEMENT>v.byteLength)throw Error('Malformed skin accessor')
    return new Typed(buffer,bin+v.byteOffset,n)
  }
  const skin=model.skins[0],inverse=read(skin.inverseBindMatrices),shapes={},bones={}
  const xyz=(a,i)=>[a[i+2],a[i],a[i+1]]
  for(const [i,n] of skin.joints.entries()){
    bones[model.nodes[n].name]=xyz(inverse,16*i+12).map(v=>-v)
  }
  const primitives=model.meshes[0].primitives
  for(const p of primitives){
    const {shape,scale,offset}=p.extras
    if(!shape||shapes[shape])continue
    const a=p.attributes,positions=read(a.POSITION),normal=read(a.NORMAL)
    const joints=read(a.JOINTS_0),weights=read(a.WEIGHTS_0)
    const vertices=new Float32Array(positions.length*2)
    for(let i=0,j=0;i<positions.length;i+=3,j+=4){
      if(joints[j]!==joints[0]||weights[j]!==1||joints[j]>=skin.joints.length)throw Error('Expected rigid student skin')
      const bind=xyz(inverse,16*joints[j]+12)
      const n=xyz(normal,i).map((v,k)=>v*scale[k]),d=Math.hypot(...n)||1
      vertices.set(n.map(v=>v/d),2*i)
      vertices.set(xyz(positions,i).map((v,k)=>(v+bind[k]-offset[k])/scale[k]),2*i+3)
    }
    shapes[shape]={vertices,indices:read(p.indices)}
  }
  if(!['leg','jacket','face','hem','lock'].every(k=>shapes[k]))throw Error('Incomplete student model')
  const sampler=model.animations[0].samplers[0],times=read(sampler.input),keys=read(sampler.output)
  function idle(t){
    const cycle=times[times.length-1],v=((t%cycle)+cycle)%cycle
    let i=1
    while(i<times.length-1&&times[i]<v)i++
    const w=(v-times[i-1])/(times[i]-times[i-1])
    return keys[3*i-2]*(1-w)+keys[3*i+1]*w
  }
  return {shapes,bones,idle}
}

// Old standalone previews and non-browser simulation tests can run without HTTP.
// On the LAN the model is shared between the lobby and the game via ESM caching.
export const loaded25=typeof window==='undefined'?null:await (async()=>{
  try{
    const response=await fetchResource('./assets/students25.glb',{signal:AbortSignal.timeout(8000)})
    if(!response.ok)throw Error('student asset '+response.status)
    return decodeStudents(await response.arrayBuffer())
  }catch(e){
    console.warn('学生模型加载失败，使用本地备用几何体',e.message)
    return null
  }
})()
