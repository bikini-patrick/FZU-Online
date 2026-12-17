// Original student base mesh, measured in metres. Rebuild with node tools/avatar25/build.mjs
import {patterns25} from '../../public/avatar.mjs'
import {writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const m={asset:{version:'2.0',generator:'FZU Online | Campus Studio 25'},scenes:[{nodes:[0,1]}],scene:0,
  nodes:[{name:'Student',mesh:0,skin:0}],meshes:[{name:'Qishan student',primitives:[]}],
  skins:[{name:'Campus rig',joints:[],skeleton:1}],animations:[],materials:[],bufferViews:[],accessors:[],buffers:[]}
const chunks=[]
let offset=0
function padded(b,pad=0){return Buffer.concat([b,Buffer.alloc((4-b.length%4)%4,pad)])}
function view(a,type,target,bounds=false){
  const n=({SCALAR:1,VEC3:3,VEC4:4,MAT4:16})[type]
  const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength)
  const v={buffer:0,byteOffset:offset,byteLength:b.length,target}
  const ac={bufferView:m.bufferViews.length,count:a.length/n,type,componentType:a instanceof Float32Array?5126:a instanceof Uint8Array?5121:5123}
  if(bounds){
    ac.min=[];ac.max=[]
    for(let i=0;i<n;i++){
      const t=a.filter((_,j)=>j%n===i)
      ac.min.push(Math.min(...t));ac.max.push(Math.max(...t))
    }
  }
  m.bufferViews.push(v);m.accessors.push(ac)
  chunks.push(padded(b));offset+=chunks.at(-1).length
  return m.accessors.length-1
}
const inverse=[],bones={},patterns=patterns25()
function axis([x,y,z]){return [y,z,x]}
function bone(name,parent,x,y,z){
  const p=parent?bones[parent].pos:[0,0,0]
  const pos=[x,y,z].map((v,i)=>v+p[i])
  const index=m.nodes.length
  bones[name]={pos,index}
  m.nodes.push({name,translation:axis([x,y,z])})
  m.skins[0].joints.push(index)
  if(parent)(m.nodes[bones[parent].index].children??=[]).push(index)
  inverse.push(1,0,0,0,0,1,0,0,0,0,1,0,...axis(pos).map(v=>-v),1)
}
const paints=new Map()
function pigment(hex){
  if(!paints.has(hex)){
    paints.set(hex,m.materials.length)
    m.materials.push({name:hex,pbrMetallicRoughness:{
      baseColorFactor:[...hex.match(/../g).map(v=>(parseInt(v,16)/255)**2.2),1],roughnessFactor:.68,metallicFactor:0},doubleSided:true})
  }
  return paints.get(hex)
}
function mesh(bone,shape,col,scale=[1,1,1],offset=[0,0,0]){
  const {vertices:a,indices}=patterns[shape],{pos,index}=bones[bone]
  const p=[],n=[],j=[],w=[]
  for(let i=0;i<a.length;i+=6){
    const v=[0,1,2].map(k=>a[i+k]/scale[k])
    const l=Math.hypot(...v)||1
    n.push(...axis(v.map(x=>x/l)))
    p.push(...axis([0,1,2].map(k=>a[i+3+k]*scale[k]+pos[k]+offset[k])))
    j.push(index-1,0,0,0);w.push(1,0,0,0)
  }
  m.meshes[0].primitives.push({attributes:{
    POSITION:view(new Float32Array(p),'VEC3',34962,true),NORMAL:view(new Float32Array(n),'VEC3',34962),
    JOINTS_0:view(new Uint8Array(j),'VEC4',34962),WEIGHTS_0:view(new Float32Array(w),'VEC4',34962)
  },indices:view(indices,'SCALAR',34963),material:pigment(col),extras:{shape,scale,offset}})
}
const skin='f6bd93',hair='35262c',jacket='e7432d',ink='233554',white='fffdf1'
bone('Pelvis',null,0,0,.918)
bone('Chest','Pelvis',0,0,0)
bone('Head','Chest',.012,0,.692)
bone('Bag','Chest',-.188,0,.237)
mesh('Chest','jacket',jacket)
mesh('Chest','hem',ink,[.134,.193,.027],[0,0,-.028])
mesh('Chest','hem',skin,[.054,.052,.089],[0,0,.544])
mesh('Head','face',skin)
mesh('Head','lock',hair,[.118,.111,.103],[0,0,.064])
mesh('Head','lock',hair,[.081,.108,.128],[-.051,0,.016])
mesh('Bag','hem',ink,[.093,.15,.208])
for(const s of [-1,1]){
  const side=s>0?'.L':'.R'
  const thigh='Thigh'+side, shin='Shin'+side, foot='Foot'+side, arm='Shoulder'+side, fore='Forearm'+side, hand='Hand'+side
  bone(thigh,'Pelvis',0,.091*s,0);bone(shin,thigh,0,0,-.4095);bone(foot,shin,0,0,-.4095)
  bone(arm,'Chest',-.002,.194*s,.431);bone(fore,arm,0,0,-.3);bone(hand,fore,0,0,-.298)
  mesh(thigh,'leg',ink,[.09,.085,.4095]);mesh(shin,'leg',ink,[.073,.071,.374])
  mesh(foot,'hem',white,[.138,.065,.053],[.043,0,-.046])
  mesh(arm,'leg',white,[.069,.069,.3]);mesh(fore,'leg',white,[.061,.061,.263])
  mesh(hand,'lock',skin,[.041,.033,.076])
  mesh('Head','lock',hair,[.008,.016,.011],[.093,.039*s,0])
  mesh('Head','lock',skin,[.018,.016,.029],[-.006,.088*s,-.026])
}
m.skins[0].inverseBindMatrices=view(new Float32Array(inverse),'MAT4')
const times=Float32Array.from({length:25},(_,i)=>i/10)
const breath=Array.from(times,v=>[0,.004*Math.sin(v*Math.PI/1.2),0]).flat()
m.animations.push({name:'Quiet breathing',channels:[{sampler:0,target:{node:bones.Chest.index,path:'translation'}}],
  samplers:[{input:view(times,'SCALAR',undefined,true),output:view(new Float32Array(breath),'VEC3'),interpolation:'LINEAR'}]})
const bin=Buffer.concat(chunks);m.buffers.push({byteLength:bin.length})
const json=padded(Buffer.from(JSON.stringify(m)),32)
const head=(...v)=>Buffer.from(new Uint32Array(v).buffer)
const glb=Buffer.concat([head(0x46546c67,2,28+json.length+bin.length,json.length,0x4e4f534a),json,head(bin.length,0x004e4942),bin])
const out=new URL('../../public/assets/students25.glb',import.meta.url)
if(process.argv.includes('--verify'))assert.deepEqual(readFileSync(out),glb)
else writeFileSync(out,glb)
console.log(glb.length,'bytes ·',m.skins[0].joints.length,'joints ·',m.meshes[0].primitives.length,'primitives')
