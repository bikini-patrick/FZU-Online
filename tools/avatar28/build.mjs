// Reproducible glTF 2.0 library. Rest-space meshes are editable in Blender.
// No external data URI, network calls or modelling tools required.
import {writeFileSync,readFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {bodyShapes28,skeleton28,placements28} from '../../public/body28.mjs'
import {headGeometry28,hairGeometry28,eyes28,lips28,pony28} from '../../public/face28.mjs'
const out=fileURLToPath(new URL('../../public/packs28/',import.meta.url))
const dirNames=['standard','hd','ultra']
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4
const align=n=>Math.ceil(n/4)*4
const yUp=([x,y,z])=>[y,z,x]
const inc=(a,b)=>a.map((x,k)=>x+b[k])
function write(name,data){
 if(process.argv.includes('--verify'))assert.deepEqual(readFileSync(name),Buffer.from(data),name)
 else writeFileSync(name,data)
}
function build(tier){
 const g={asset:{version:'2.0',generator:'Qishan / Student 28'},scene:0,scenes:[{name:'Qishan',nodes:[]}],nodes:[],skins:[],meshes:[],materials:[],buffers:[],bufferViews:[],accessors:[],extras:{tier}}
 const chunks=[],parts=bodyShapes28(tier)
 let size=0
 function put(arr,type='VEC3',range=false){
   const width={VEC3:3,VEC4:4,SCALAR:1,MAT4:16}[type],count=arr.length/width
   assert(Number.isInteger(count)&&arr.every(Number.isFinite))
   const componentType=arr instanceof Uint16Array?5123:arr instanceof Uint8Array?5121:5126
   const bufferView=g.bufferViews.push({buffer:0,byteOffset:size,byteLength:arr.byteLength})-1
   const a={bufferView,componentType,type,count}
   const blob=Buffer.alloc(align(arr.byteLength))
   Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength).copy(blob)
   chunks.push(blob);size+=blob.length
   if(range){
     a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity]
     arr.forEach((v,i)=>{const k=i%3;a.min[k]=Math.min(a.min[k],v);a.max[k]=Math.max(a.max[k],v)})
   }
   return g.accessors.push(a)-1
 }
 const materials=new Map(),seen=new Set()
 function getMat(hex,group){
   const k=hex+group
   if(!materials.has(k)){
     const baseColorFactor=[1,3,5].map(i=>linear(parseInt(hex.slice(i,i+2),16)/255)).concat(1)
     materials.set(k,g.materials.push({name:k,doubleSided:true,pbrMetallicRoughness:{baseColorFactor,metallicFactor:0,roughnessFactor:group==='hair'?.42:.68}})-1)
   }
   return materials.get(k)
 }
 for(const female of [false,true]){
   const name=female?'Qishan F':'Qishan M',shift=[0,female?.44:-.44,0]
   const bones=skeleton28(female),id=s=>bones.findIndex(b=>b.name===s)
   const poses=placements28(female),nodes=[],inv=[]
   for(const b of bones){
     const pos=inc(shift,b.pos),parent=id(b.parent)
     const translation=yUp(parent<0?pos:b.pos.map((x,j)=>x-bones[parent].pos[j]))
     const node=g.nodes.push({name:b.name,translation})-1
     nodes.push(node)
     if(parent<0)g.scenes[0].nodes.push(node)
     else (g.nodes[nodes[parent]].children??=[]).push(node)
     inv.push(1,0,0,0,0,1,0,0,0,0,1,0,...yUp(pos).map(x=>-x),1)
   }
   const skin=g.skins.push({name,skeleton:nodes[0],joints:nodes,inverseBindMatrices:put(new Float32Array(inv),'MAT4')})-1
   const primitives=[]
   function add(shape,offset,scale,ids,color,standby=false){
     assert(shape.name&&ids.every(j=>j>=0))
     const count=shape.vertices.length/6
     const p=new Float32Array(count*3),norm=new Float32Array(count*3),tint=new Float32Array(count*3)
     const w=new Float32Array(count*4),joints=new Uint8Array(count*4)
     const origin=inc(shift,offset)
     for(let i=0;i<count;i++){
       const a=[0,1,2].map(k=>shape.vertices[i*6+k]/scale[k])
       norm.set(yUp(a.map(x=>x/(Math.hypot(...a)||1))),i*3)
       p.set(yUp(origin.map((x,k)=>x+scale[k]*shape.vertices[i*6+3+k])),i*3)
       for(let k=0;k<3;k++)tint[i*3+k]=linear(Math.min(1,Math.max(0,shape.tint?.[i*3+k]??1)))
       for(let k=0;k<4;k++){
         const r=i*4+k
         w[r]=shape.weights?.[r]??(k===0?1:0)
         joints[r]=ids[shape.joints?.[r]??0]??ids[0]
       }
     }
     const attributes={POSITION:put(p,'VEC3',true),NORMAL:put(norm),COLOR_0:put(tint),JOINTS_0:put(joints,'VEC4'),WEIGHTS_0:put(w,'VEC4')}
     const extras={name:shape.name,origin,scale,ids,material:shape.material}
     const primitive={attributes,material:getMat(color,shape.material),indices:put(shape.indices,'SCALAR'),extras}
     if(!standby)primitives.push(primitive)
     else g.meshes.push({name:shape.name,primitives:[primitive]})
     seen.add(shape.name)
   }
   for(const x of poses)add(parts[x.shape],x.offset,x.scale,x.joints.map(id),x.color)
   const head=id('Head')
   const addHead=(s,offset=[0,0,0],standby=false)=>add(s,inc(bones[head].pos,offset),[1,1,1],[head],'#ffffff',standby)
   addHead(headGeometry28(female,tier))
   for(let style=0;style<3;style++)addHead(hairGeometry28(female,style,tier),[0,0,0],style!==0)
   if(female)addHead(pony28(tier),[-.113,0,.066])
   for(const blink of [false,true])addHead(eyes28(female,blink,tier),[0,0,0],blink)
   for(const smile of [false,true])for(const level of [0,4,8])addHead(lips28(female,smile,level),[0,0,-.062],smile||level!==0)
   const mesh=g.meshes.push({name,primitives})-1
   g.scenes[0].nodes.push(g.nodes.push({name,mesh,skin})-1)
   console.log(name,bones.length,'joints,',primitives.reduce((n,p)=>n+g.accessors[p.indices].count/3,0),'triangles in bind pose')
 }
 g.buffers.push({byteLength:size})
 const json=Buffer.from(JSON.stringify(g)),jl=align(json.length)
 const file=Buffer.alloc(28+jl+size,32)
 ;[0x46546c67,2,file.length,jl,0x4e4f534a].forEach((v,i)=>file.writeUInt32LE(v,i*4))
 json.copy(file,20)
 file.writeUInt32LE(size,20+jl);file.writeUInt32LE(0x004e4942,24+jl)
 Buffer.concat(chunks).copy(file,28+jl)
 return file
}
const manifest=dirNames.map((d,tier)=>{
 const dir=join(out,d)
 mkdirSync(dir,{recursive:true})
 const glb=build(tier)
 write(join(dir,'students.glb'),glb)
 const assets={}
 for(const file of ['students.glb','actor.webp','terrain.webp']){
   if(!tier&&file==='terrain.webp')continue
   const data=readFileSync(join(dir,file))
   let crc=0xffffffff
   for(const byte of data){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
   assets[file]={bytes:data.length,crc:(~crc)>>>0,sha:createHash('sha256').update(data).digest('hex')}
 }
 console.log(d,glb.length)
 return {dir:d,size:1024<<tier,assets}
})
write(join(out,'manifest.mjs'),'// Generated by tools/avatar28/build.mjs\nexport const manifest28='+JSON.stringify(manifest,null,2)+'\n')

