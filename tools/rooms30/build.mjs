// Offline only. Regenerate the room lightmaps with Node, g++ and two CPU threads.
import {rooms,geometry,meshKey30} from '../../public/indoors.mjs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,renameSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {gzipSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const out=fileURLToPath(new URL('../../public/rooms30/',import.meta.url))
const check=process.argv.includes('--verify')
const size=1024
// The offline builder needs the mesh, not the canvas brush used for the fallback.
const ctx=new Proxy({},{get:()=>()=>ctx})
const buf=arr=>Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength)
function layout(faces,data){
  const edge=(i,b)=>Math.hypot(...[0,1,2].map(j=>data[i+j+b]-data[i+j]))
  const jobs=[]
  for(const vertex of faces){
    const i=vertex*12,mat=data[i+9]
    if([3,4,5,8,9,10].includes(mat))continue
    const u=edge(i,12),v=edge(i,24)
    if(u*v<.005)continue
    // Spend the most texels on floor contact, then furniture, then shell.
    const density=mat===2||mat===6?43:mat===7?10:Math.max(u,v)>4?18:27
    jobs.push({vertex,u:u*density,v:v*density})
  }
  for(let scale=1;scale>.35;scale-=.025){
    const rects=jobs.map(j=>({...j,w:Math.max(2,Math.ceil(scale*j.u)),h:Math.max(2,Math.ceil(scale*j.v))}))
    rects.sort((a,b)=>b.h-a.h||b.w-a.w)
    let bottom=1
    const rows=[]
    for(const r of rects){
      let row=rows.findLast(s=>s.right+r.w+2<=size)
      if(!row){
        row={right:0,y:bottom}
        bottom+=r.h+2
        rows.push(row)
      }
      r.x=row.right+1;r.y=row.y+1
      row.right+=r.w+2
    }
    if(bottom>size)continue
    const uv=new Uint16Array(data.length/6)
    for(const {vertex,w,h,x,y} of rects){
      for(let j=0;j<4;j++){
        uv[(vertex+j)*2]=Math.round((x+(j&1)*w)*65535/size)
        uv[(vertex+j)*2+1]=Math.round((y+(j>>1)*h)*65535/size)
      }
    }
    return {uv,rects}
  }
  throw Error('room does not fit a 1024 atlas')
}
function run(dir){
  let bytes=0
  const exe=join(dir,'trace.exe')
  if(!check){
    mkdirSync(out,{recursive:true})
    const cpp=fileURLToPath(new URL('trace.cpp',import.meta.url))
    execFileSync('g++',['-O3','-fopenmp','-std=c++17',cpp,'-o',exe])
  }
  for(const name of rooms){
    const file=join(out,name+'.bin'),faces=[]
    const {data,indices}=geometry(name,ctx,faces)
    const {uv,rects}=layout(faces,data)
    const key=meshKey30(data,indices)
    if(!check){
      const header=new Uint32Array([data.length/12,indices.length,rects.length])
      const charts=new Uint32Array(rects.flatMap(({vertex,x,y,w,h})=>[vertex,x,y,w,h]))
      writeFileSync(join(dir,'mesh.bin'),Buffer.concat([buf(header),buf(data),buf(new Uint32Array(indices)),buf(charts)]))
      execFileSync(exe,[],{cwd:dir,stdio:'inherit'})
      const map=readFileSync(join(dir,'atlas.bin'))
      const body=gzipSync(Buffer.concat([buf(new Uint32Array([key])),buf(uv),map]),{level:8,mtime:0})
      writeFileSync(file+'.tmp',body)
      renameSync(file+'.tmp',file)
    }
    const dataFile=readFileSync(file)
    bytes+=dataFile.length
    const blob=gunzipSync(dataFile)
    assert.equal(blob.length,4+uv.byteLength+size*size)
    assert.equal(blob.readUInt32LE(),key)
    assert.ok(blob.subarray(4,4+uv.byteLength).equals(buf(uv)))
    const ao=blob.subarray(4+uv.byteLength)
    assert.equal(ao[0],0)
    assert(ao.some(v=>v>100)&&ao.some(v=>v>0&&v<80))
    const mark=new Uint8Array(size*size)
    for(const {x,y,w,h} of rects){
      for(let j=y-1;j<=y+h;j++)for(let i=x-1;i<=x+w;i++){
        const n=j*size+i
        assert.equal(mark[n],0)
        mark[n]=1
      }
    }
    console.log(name,rects.length,'charts',dataFile.length,'bytes compressed,',uv.byteLength+size*size,'GPU bytes')
  }
  console.log('PASS',rooms.length,'rooms,',bytes,'bytes')
}
if(check)run('')
else{
  const dir=mkdtempSync(join(tmpdir(),'qishan-rooms30-'))
  try{run(dir)}finally{rmSync(dir,{recursive:true,force:true})}
}
