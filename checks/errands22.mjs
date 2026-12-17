import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { places } from '../public/life.mjs'
import { orders, trails, lapSites } from '../public/errands.mjs'
import assert from 'node:assert/strict'

// 1m 网格加权 A*，用中心线及左右、前后各 0.51m 的平移线验证通行性。
// 重新生成参考折线时运行 node checks/errands22.mjs，实际角色步进另见 test/errands.test.mjs。

const grid = gunzipSync(readFileSync(new URL('../public/assets/nav.bin',import.meta.url)))
const height = (x,y) => grid[Math.floor((x+1024)*4) + Math.floor((y+1024)*4)*8192]
function line(x,y,tx,ty){
  const n=Math.ceil(Math.hypot(x-tx,y-ty)*18)
  let z=height(x,y)
  if(z===255)return false
  for(let i=1;i<=n;i++){
    const v=height(x+(tx-x)*i/n,y+(ty-y)*i/n)
    if(v===255 || Math.abs(z-v)>4)return false
    z=v
  }
  return true
}

function open(x,y,u,v){
  if(!line(x,y,u,v))return false
  for(const [dx,dy] of [[.51,0],[-.51,0],[0,.51],[0,-.51]]){
    if(!line(x+dx,y+dy,u+dx,v+dy))return false
  }
  return true
}

function route(start,end,key){
  const a=places.find(p=>p.id===start), b=places.find(p=>p.id===end)
  const W=2048, k=(x,y)=>x+1024+W*(y+1024), id=k(Math.round(a.x),Math.round(a.y)), goal=k(Math.round(b.x),Math.round(b.y))
  const g=new Float64Array(W*W).fill(Infinity), parent=new Int32Array(W*W)
  const heap=[]
  function push(i,h){
    let n=heap.length
    while(n && h<heap[(n-1)>>1][0]){
      heap[n]=heap[(n-1)>>1]
      n=(n-1)>>1
    }
    heap[n]=[h,i]
  }
  function pop(){
    const top=heap[0],last=heap.pop()
    if (heap.length){
      let n=0
      while(n*2+1<heap.length){
        let j=n*2+1
        if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++
        if(heap[j][0]>=last[0])break
        heap[n]=heap[j];n=j
      }
      heap[n]=last
    }
    return top[1]
  }
  g[id]=0;push(id,0)
  const done=new Uint8Array(W*W)
  while(heap.length){
    let i=pop()
    if(i===goal){
      let path=[[b.x,b.y]]
      while(i!==id){path.push([i%W-1024,Math.floor(i/W)-1024]);i=parent[i]}
      path.push([a.x,a.y])
      path.reverse()
      let j=0,len=0,trail=[]
      while(j<path.length-1){
        let m=path.length-1
        while(m>j&&!open(...path[j],...path[m]))m--
        if(m===j)throw Error('gap '+path[j])
        len+=Math.hypot(path[m][0]-path[j][0],path[m][1]-path[j][1])
        j=m;trail.push(path[m])
      }
      trail.pop()
      assert.deepEqual(trail,trails[key],key+' 折线需要复核')
      console.log(start+' → '+end+' · '+Math.round(len)+' m · 跑步约 '+Math.round(len/6.5)+' s')
      return
    }
    if(done[i])continue
    done[i]=1
    let x=i%W-1024,y=Math.floor(i/W)-1024
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
      const v=i+dy*W+dx
      if(done[v])continue
      const cost=g[i]+(dx*dy===0?1:1.414214)
      if(g[v]<=cost||!open(x,y,x+dx,y+dy))continue
      g[v]=cost;parent[v]=i
      push(v,cost+1.15*Math.hypot(x+dx-b.x,y+dy-b.y))
    }
  }
  throw Error('blocked '+start+' '+end)
}
for(const {id,from,to} of orders) route(from,to,id)
for(let i=1;i<lapSites.length;i++) route(lapSites[i-1],lapSites[i],lapSites[i])
