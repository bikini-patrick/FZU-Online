// Reconstruct world-space mesh positions from the exact WebGL instance
// and skinning palettes, excluding the outline. Run from the project root.
// Triangle tests cover the default outfits in the sampled actions only.
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const load=path=>import(pathToFileURL(process.cwd()+'/public/'+path+'.mjs'))
const {createActors}=await load('avatar'),{createStudentFace40}=await load('face28'),{bind40}=await load('studentRig40'),{createStudentWear}=await load('studentWear40'),{defaultLook}=await load('wardrobe')
const names=new Map(),hash=v=>createHash('sha256').update(v).digest('hex')
function tag(g){names.set(hash(g.vertices),g.name);return ()=>{}}
Object.values(bind40()).forEach(tag)
createStudentFace40({mesh:tag});createStudentWear({mesh:tag})
let vao=null,buf,ink=0,arr=[],pending='',count=0,instances=0,checked=0
const {sqrt,hypot,acos,abs,min,max,PI}=Math,axes=[0,1,2],sub=(a,b)=>a.map((n,i)=>n-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),norm=v=>hypot(...v),dist=(a,b)=>norm(sub(a,b)),plus=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],r=n=>Math.round(n*100000)/100000
const mock={createVertexArray(){const o={name:pending};pending='';return o},bindVertexArray(o){vao=o},createBuffer(){return {}},bindBuffer(k,b){buf=b},
 bufferData(k,v,draw,o,n){if(draw==='STATIC_DRAW'){assert(v.every(Number.isFinite));if(k==='ELEMENT_ARRAY_BUFFER')vao.ix=v;else if(!vao.v){vao.v=v;vao.name=vao.name||names.get(hash(v))||'untagged'}}else {buf.v=v.subarray(0,n);assert(buf.v.every(Number.isFinite));vao.d=buf.v}},
 getShaderParameter(){return 1},getProgramParameter(){return 1},getUniformLocation(p,n){return n},uniform1f(k,v){if(k==='stroke40')ink=v},
 drawElementsInstanced(_,n,t,z,ic){if(ink)return
 const {v,ix,d,name}=vao,step=d.length/ic,skin=step===52,sz=skin?12:6
 assert(n===ix.length&&n%3===0&&(skin||step===20));assert(max(...ix)<v.length/sz)
 for(let off=0;off<d.length;off+=step){const m=Array.from(d.slice(off,off+step)),o=m.slice(12,15),x=m.slice(0,3),y=m.slice(4,7),z=m.slice(8,11),h=[m[3],m[7],m[11]],p=[]
 if(name==='untagged'&&m[15]>-2.5)continue
 for(let i=0;i<v.length;i+=sz){let q
 if(skin)q=axes.map(a=>{let u=0;for(let j=0;j<4;j++){const b=4+j*12+4*a;u+=v[i+j+8]*(m[b]*v[i+4]+m[b+1]*v[i+5]+m[b+2]*v[i+6]+m[b+3])}return u})
 else q=axes.map(a=>o[a]+x[a]*h[0]*v[i+3]+y[a]*h[1]*v[i+4]+z[a]*h[2]*v[i+5])
 assert(q.every(Number.isFinite));p.push(q);checked++
 }
 instances++;arr.push({name,ix,m,o,x,y,z,h,p,faces:n/3})}
 }}
const gl=new Proxy(mock,{get:(obj,k)=>k in obj?obj[k]:k[0]===k[0].toUpperCase()?k:()=>({})})
const draw=createActors(gl),vp=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],pack28={shapes:{get(k){pending=k}}}
const select=name=>arr.filter(a=>a.name===name),first=name=>select(name)[0]
function run(id,gender,t=0,args={},sheet=false,style={}){arr=[];count++;draw(vp,[{x:0,y:0,z:0,az:0,id,gender,look:{...defaultLook(gender),...style},...args}],t,[2,0,1],{sheet,quality:3,pack28});return arr}
const box=P=>{const a=axes.map(i=>min(...P.map(v=>v[i]))),b=axes.map(i=>max(...P.map(v=>v[i])));return [a.map(r),b.map(r),sub(b,a).map(r)]}
const joint=(a,l)=>plus(a.o,a.z,-l)
const sumFaces=()=>arr.reduce((v,a)=>v+a.faces,0)
const show=console.log
function bbox(p){let x=Infinity,y=x,z=x,X=-x,Y=X,Z=X;for(const v of p){x=min(x,v[0]);X=max(X,v[0]);y=min(y,v[1]);Y=max(Y,v[1]);z=min(z,v[2]);Z=max(Z,v[2])}return [x,y,z,X,Y,Z]}
const within=(a,b)=>a[3]>=b[0]&&a[4]>=b[1]&&a[5]>=b[2]&&b[3]>=a[0]&&b[4]>=a[1]&&b[5]>=a[2]
function triangles(a){if(a.tris)return a.tris;const ts=[]
 for(let i=0;i<a.ix.length;i+=3){const A=a.p[a.ix[i]],B=a.p[a.ix[i+1]],C=a.p[a.ix[i+2]];ts.push({A,B,C,e:sub(B,A),f:sub(C,A),box:bbox([A,B,C])})}return a.tris=ts}
function hit(t,P,Q){
 const d=sub(Q,P),x=cross(d,t.f),dec=dot(t.e,x);if(abs(dec)<1e-11)return false
 const T=sub(P,t.A),u=dot(T,x)/dec;if(u<0||u>1)return false
 const q=cross(T,t.e),v=dot(d,q)/dec;if(v<0||u+v>1)return false
 const l=dot(t.f,q)/dec;return l>=0&&l<=1}
const crosses=(a,b)=>hit(a,b.A,b.B)||hit(a,b.B,b.C)||hit(a,b.C,b.A)
function intersect(a,b){if(!within(a.box??=bbox(a.p),b.box??=bbox(b.p)))return false
 for(const t of triangles(a))if(within(t.box,b.box))for(const q of triangles(b))if(within(t.box,q.box)&&(crosses(t,q)||crosses(q,t)))return true
 return false}
const frameN=72
for(const g of (process.argv[3]?[process.argv[3]]:['female','male']))for(const kind of (process.argv[2]?process.argv[2].split(','):['walk','run','jump','cycle','turn','sit','chair','mount','dismount','blend'])){
 const metrics={},hits={},ride=kind==='cycle'||kind==='turn'
 function stat(key,n){const a=metrics[key]??=[Infinity,-Infinity];a[0]=min(a[0],n);a[1]=max(a[1],n)}
 function yes(key,v){if(v){const a=hits[key]??=[0,i];a[0]++}}
 let i
 for(i=0;i<frameN;i++){
 const t=i/60
 const args=kind==='mount'?{bike:i>4,moving:i>4,pedal:true,speed:i>4?8:0}:kind==='dismount'?{bike:i<12,moving:i<12,pedal:true,speed:i<12?8:0}:kind==='blend'?{moving:i<42,run:i>19&&i<44}:ride?{bike:true,speed:9,pedal:true,moving:true,steer:kind==='turn'?1:0}:kind==='chair'?{pose:'sit',inside:'class'}:kind==='sit'?{gesture:'sit'}:{moving:true,run:kind==='run',jump:kind==='jump'&&i<44?4.4*(i/44)*(1-i/44):0}
 run(g+kind,g,t,args)
 const hem=first('uniform-skirt40'),top=first('student-wear40-top-0'),pack=first('student-wear40-bag-0')
 const minZ=min(...select('student-wear40-sole-0').map(u=>bbox(u.p)[2]))
 stat('floor',minZ);yes('floor below -2mm',minZ<-.002)
 if (g==='female'){
   const po=first('sheet40-ribbon-tail'),tie=first('sheet40-tie')
   yes('tie detached',!intersect(po,tie));yes('hair tie detached',!intersect(first('sheet40-crown'),tie))
   if(pack)yes('pony backpack',intersect(po,pack))
   yes('pony shirt',intersect(po,top))
   for(const arm of select('bind40-short'))yes('pony shoulders',intersect(po,arm))
 }
 yes('neck detached',!intersect(first('bind40-socket'),first('sheet40-head')))
 if(hem){stat('hem z',bbox(hem.p)[2]);yes('hem detached',!intersect(hem,top)&&!intersect(hem,first('bind40-belt')))}
 for(let j=0;j<2;j++){
 const u=select('bind40-arm')[j],f=select('bind40-fore')[j],p=(select('bind40-palm')[j]||select('bind40-grip')[j]),th=select('bind40-pants')[j],k=select(hem?'bind40-calf':'bind40-pantLeg')[j],a=select('student-wear40-shoe-0')[j],s=select('bind40-short')[j]
 stat('elbowErr',dist(joint(u,.26),f.o));stat('ankleErr',dist(joint(k,.36),a.o));if(th)stat('kneeErr',dist(joint(th,.38),k.o))
 stat('wristOffset',dist(joint(f,.24),p.o))
 yes('shoulder detached',!intersect(s,top));yes('elbow detached',!intersect(u,f));yes('wrist detached',!intersect(f,p));yes('ankle detached',!intersect(a,hem?select('bind40-sock')[j]:k))
 if(th)yes('knee detached',!intersect(th,k))
 if(hem){yes('calf cuts skirt',intersect(k,hem));yes('sock cuts skirt',intersect(select('bind40-sock')[j],hem));yes('palm cuts skirt',intersect(p,hem));yes('forearm cuts skirt',intersect(f,hem));yes('shoe cuts skirt',intersect(a,hem))}
 yes('forearm cuts torso',intersect(f,top));yes('palm cuts torso',intersect(p,top));if(pack){yes('palm cuts backpack',intersect(p,pack));yes('forearm cuts pack',intersect(f,pack))}
 if(kind==='cycle'){stat('grip deviation',dist(p.o,[.32,(j?1:-1)*.312,1.107]))}
 }
 }
 assert.deepEqual(hits,{},g+' '+kind+' '+JSON.stringify(hits))
 for(const k of ['elbowErr','ankleErr','kneeErr'])if(metrics[k])assert(metrics[k][1]<1e-5,k)
 show(g,kind,frameN,'frames OK')
}
show({count,instances,checked})
function close(actual,wanted,label,tolerance=.0001){
  assert.ok(Math.abs(actual-wanted)<=tolerance,label+' '+actual+' vs '+wanted)
}
for(const g of ['female','male']){
  run('still-'+g,g,0,{},true)
  const size=box(arr.flatMap(a=>a.p))
  close(size[0][2],0,'sole')
  close(size[2][2],g==='female'?1.60:1.68,'height')
  assert.deepEqual(box(first('sheet40-head').p)[2],[.32,.34,.40])
  const arm=first('bind40-arm'),fore=first('bind40-fore'),palm=first('bind40-palm')
  const knee=first('bind40-calf')||first('bind40-pantLeg'),shoe=first('student-wear40-shoe-0')
  const fingers=select('bind40-finger').slice(0,5).flatMap(a=>a.p)
  close(dist(arm.o,select('bind40-arm')[1].o),.42,'shoulders')
  close(dist(arm.o,fore.o),.26,'upper arm')
  close(acos(arm.z[2])*180/PI,8,'abduction')
  close(dist(fore.o,palm.o),.24,'forearm')
  close(max(...fingers.map(v=>dot(sub(palm.o,v),palm.z))),.14,'hand')
  close(dist(knee.o,shoe.o),.36,'shin')
  const foot=box([...shoe.p,...first('student-wear40-sole-0').p])[2]
  close(foot[0],.24,'shoe');close(foot[2],.09,'sole to shoe top')
  if(g==='female'){
    const skirt=first('uniform-skirt40'),hem=box(skirt.p.slice(0,24))
    close(hem[2][1],.52,'hem');close(hem[0][2],(knee.o[2]+shoe.o[2])/2,'mid calf')
    close(box(skirt.p.slice(-24))[2][1],.30,'waist')
  }
  show(g,size[2][2],'metres',sumFaces(),'triangles before outline')
}
