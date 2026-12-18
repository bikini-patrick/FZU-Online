// Facial rig in the student's head frame. +X forward, +Z up, eye line at zero.
// Profiles and sculpt strokes use mm; GPU buffers use metres. Meshes are built
// once per distinct style, shared across players and animated in local frames.
const {sin,cos,PI,abs,exp,pow,sqrt,max,min,hypot}=Math
const TAU=2*PI
const saturate=x=>min(1,max(0,x))
const bell=x=>exp(-x*x)
const lerp=(a,b,t)=>a+(b-a)*t
const mul=(a,x)=>a.map(v=>v*x)
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
const plus=(a,b)=>a.map((v,i)=>v+b[i])
const delta=(a,b)=>a.map((v,i)=>v-b[i])
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
const norm=v=>mul(v,1/(hypot(...v)||1))
const white='#ffffff'
const axes=[[1,0,0],[0,1,0],[0,0,1]]
function geometry(material,name){
 const vertices=[],indices=[],tint=[]
 function grid(n,m,sample,reverse=false,wrap=false){
   const start=vertices.length/6,cols=n+1
   const pts=[]
   for(let i=0;i<=m;i++){
     const row=[]
     for(let j=0;j<=n;j++)row.push(sample(j/n,i/m,i,j))
     pts.push(row)
   }
   for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
     const [p,color,fixed]=pts[i][j]
     let N=fixed
     if(!N){
       const U=delta(pts[i][j<n?j+1:wrap?1:j][0],pts[i][j>0?j-1:wrap?n-1:0][0])
       const V=delta(pts[min(i+1,m)][j][0],pts[max(i-1,0)][j][0])
       N=norm(reverse?cross(V,U):cross(U,V))
       if(!N.every(Number.isFinite)||hypot(...N)<.5)N=axes[0]
     }
     vertices.push(...N,...mul(p,.001))
     tint.push(...mul(color,1/255))
     if(i===m||j===n)continue
     const a=start+i*cols+j,b=a+1,c=a+cols,d=c+1
     if(reverse)indices.push(a,c,b,b,c,d)
     else indices.push(a,b,c,b,d,c)
   }
 }
 function orb(center,radii,color,n=12,m=8){
   grid(n,m,(u,v)=>{
     const a=u*TAU,b=(v-.5)*(PI-.006),dir=[cos(a)*cos(b),sin(a)*cos(b),sin(b)]
     const p=center.map((x,i)=>x+dir[i]*radii[i])
     return [p,typeof color==='function'?color(...dir):color,norm(dir.map((x,i)=>x/radii[i]))]
   },false,true)
 }
 function tube(path,normal,radii,color,n=8,m=10){
   const frames=[]
   for(let i=0;i<=m;i++){
     const t=i/m,p=path(t),tangent=norm(delta(path(min(1,t+.001)),path(max(0,t-.001))))
     const N=typeof normal==='function'?normal(t,p):normal
     let side=norm(cross(N,tangent))
     if(hypot(...side)<.5)side=norm(cross(axes[1],tangent))
     const outward=norm(cross(tangent,side))
     frames.push([p,side,outward,radii(t)])
   }
   grid(n,m,(u,v,i)=>{
     const [p,side,outward,[w,h]]=frames[i],a=u*TAU
     return [plus(plus(p,mul(side,w*sin(a))),mul(outward,h*cos(a))),typeof color==='function'?color(v,a,i):color]
   },true,true)
 }
 function output(){
   if(vertices.length/6>=65536)throw Error('Head mesh exceeds 16-bit vertex limit')
   return {name,vertices:new Float32Array(vertices),indices:new Uint16Array(indices),tint:new Float32Array(tint),material}
 }
 return {orb,tube,grid,output}
}

// Lower contours, temples, and the domed cranium. X/Y radii and X offset.
const profile=[
 [-111,1,1,67],[-109,12,17,60],[-104,26,31,49],[-97,42,43,34],
 [-86,60,56,19],[-74,72,65,10],[-62,82,72,4],[-48,91,78,-1],
 [-37,96,82,-4],[-24,98,85,-5],[-13,99,86,-6],[0,100,86,-6],
 [12,101,87,-6],[23,102,88,-6],[40,103,88,-7],[56,102,87,-8],
 [76,95,82,-10],[94,81,70,-12],[108,62,54,-13],[118,39,34,-14],
 [123,21,18,-14],[124.5,1,1,-14]
]
function section(z,female){
 let i=0
 while(i<profile.length-2&&profile[i+1][0]<z)i++
 const a=profile[max(i-1,0)],b=profile[i],c=profile[i+1],d=profile[min(i+2,profile.length-1)]
 const span=c[0]-b[0],t=saturate((z-b[0])/span),f=t*(1-t)
 const hermite=j=>lerp(b[j],c[j],t*t*(3-2*t))+span*f*((1-t)*(c[j]-a[j])/(c[0]-a[0])-t*(d[j]-b[j])/(d[0]-b[0]))
 return [hermite(1),hermite(2)*(female?.941-.058*bell((z+72)/31):.995+.006*bell((z+72)/25)),hermite(3)]
}
function sculpt(y,z,female){
 const a=abs(y)
 const bridge=(female?10:12)*bell(y/12)*bell((z+10)/35)
 const tip=(female?10.8:13.3)*bell(y/10.2)*bell((z+32)/9.6)
 const nares=6.2*bell((a-10)/6.8)*bell((z+36)/6.6)
 const upper=1.8*bell((a-5)/3.5)*bell((z+52)/8)-1.25*bell(y/17)*bell((z+44)/3.7)
 const chin=2.7*bell(y/23)*bell((z+94)/12)-1.1*bell(y/24)*bell((z+78)/7.5)
 const eye=-4.35*bell((a-34)/19)*bell(z/12)
 const brow=(female?2.4:3.5)*bell((a-35)/24)*bell((z-17)/9)
 const cheek=2.8*bell((a-47)/22)*bell((z+21)/16)-2.2*bell((a-59)/19)*bell((z+54)/24)
 return bridge+tip+nares+upper+chin+eye+brow+cheek+2*bell(a/28)*bell((z+62)/12)
}
function front(y,z,female){
 const [rx,ry,x]=section(z,female)
 return x+rx*pow(max(0,1-(y/ry)**2),.351)+sculpt(y,z,female)
}
function tintSkin(y,z,c,female){
 const a=abs(y),rosy=bell((a-48)/20)*bell((z+21)/12)*max(c,0)
 const shade=.78+.22*saturate((c+.4)*1.2)
 const cheek=bell((a-51)/25)*bell((z+30)/18)
 const eyes=bell((a-34)/20)*bell((z-4)/11)
 const nose=bell(y/14)*bell((z+37)/8)
 const side=bell((a-14)/6)*bell((z+26)/19)
 const chin=bell(y/26)*bell((z+76)/6)
 const lips=bell((z+62)/9)*bell(y/26)
 const occlude=saturate((z-19)/57)*.23+.065*side+.14*eyes+.1*chin+.09*lips
 const color=mix(female?[251,194,159]:[240,174,135],[244,131,116],min(.51,(female?.36:.18)*rosy+.12*nose+.10*cheek))
 return mul(color,shade*(1-occlude*max(0,c))*(1-(female?.02:.09)*bell((z+84)/18))*(1-.16*saturate((-z-96)/15)))
}
export function headGeometry28(female,detail=2){
 const g=geometry('skin','head-'+(female?'f':'m')+'-'+detail)
 const rows=[-111,-109,-106,-103,-99,-94,-88,-82,-78,-74,-70,-66,-62,-58,-54,-50,-46,-43,-40,-38,-35,-32,-29,-26,-22,-18,-14,-10,-6,-3,0,4,8,12,16,20,25,30,36,42,51,60,68,76,85,94,101,108,114,118,121,123,124.5]
 const rings=detail===0?rows.filter((z,i)=>i%2===0||z===-35):rows
 g.grid([44,64,84][detail],rings.length-1,(u,v,i)=>{
   const z=rings[i],a=(u-.5)*TAU
   // Denser samples around nose and mouth, fewer at the nape.
   const b=signAngle(a),s=sin(b),c=cos(b),[rx,ry,x]=section(z,female),y=ry*s
   const px=x+rx*(c<0?c:pow(c,.702))+sculpt(y,z,female)*saturate(c*3.1)
   return [[px,y,z],tintSkin(y,z,c,female)]
 },false,true)
 for(const s of [-1,1]){
   const y=(female?80:85)*s
   g.orb([0,y,-18],[14,12,28],(u,v,w)=>mul([239,161,130],.9+.1*w),14,10)
   g.orb([4,y+8*s,-17],[7.2,4.5,15.8],[179,92,71],10,6)
   g.orb([6.5,y+9*s,-21],[3.9,5.4,6.7],[234,157,121],8,6)
   const p=t=>[9-16*sin(PI*t),y+s*(8+3*sin(PI*t)),2-38*t+9*sin(TAU*t)]
   g.tube(p,[0,s,0],t=>[1.85,2.4], [247,183,148],6,10)
   if(female)g.orb([4.8,y+7.8*s,-39],[3.6,4.1,3.8],[255,215,144],9,6)
   g.orb([front(s*8,-40,female)+.65,s*8,-40],[1.5,3.15,1.54],[132,66,53],10,5)
 }
 return g.output()
}
const signAngle=a=>a-.52*sin(a)


// The almond-shaped lids, tear duct and eyelashes sit on the same curved plane
// as the eyeball. The pupil/limbus rings stop under the upper and lower lids.
export function eyes28(female,closed=false,detail=2){
 const g=geometry('plain','eyes-'+(female?'f':'m')+'-'+(closed?'closed':'open')+'-'+detail),size=female?18.5:17.5,eyec=33
 const contour=(u,upper)=>{
   const t=2*u-1
   const arc=pow(max(.0001,1-t*t),.74)
   const closedLine=1.6*t-2.9*arc
   return closed?closedLine:1.7*t+(upper?(female?8.48:6.8)*(1-.095*t):-(female?6.7:5.7)) *arc
 }
 const xAt=(y,z)=>{
   const dy=abs(y)-eyec
   return front(y,z,female)+1.85+5.7*bell(dy/16)*bell((z+.3)/10.2)
 }
 const normal=(s,t,z)=>norm([1,s*(.27+t*.46),z*.054])
 for(const s of [-1,1]){
   const point=(u,z,offset=0)=>{
     const y=(eyec+(2*u-1)*size)*s
     return [xAt(y,z)+offset,y,z]
   }
   if(!closed){
     g.grid(detail?20:12,6,(u,v)=>{
       const z=lerp(contour(u,false),contour(u,true),v)
       const color=mix([251,239,226],[148,91,81],.15+.46*v**5+.28*(2*u-1)**4)
       return [point(u,z),color,normal(s,2*u-1,z)]
     },s<0)
     const iris=female?8.32:7.36
     const radial=[.016,.46,.5,.57,.72,.84,.87,.99]
     const palette=[[20,16,23],[17,14,21],[37,22,23],[70,40,30],[121,72,43],[150,94,52],[52,33,28],[32,19,24]]
     g.grid(detail?24:15,radial.length-1,(u,v,i)=>{
       const a=u*TAU,ca=cos(a),sa=sin(a)
       // Clip each radial *sector* to the lids, preserving the order of its rings.
       const edgeX=.5+.5*(ca*iris-.5)/size
       const rim=sa>.001?(contour(edgeX,true)-1.1)/sa:sa<-.001?(contour(edgeX,false)-1.0)/sa:iris
       const h=radial[i]*min(iris,rim),t=(ca*h-.5)/size,x=(t+1)*.5
       const zc=1.05+h*sa
       const col=mul(palette[i],.72-.38*sin(a)+.16*cos(a*11+v))
       return [point(x,zc,.73),col,normal(s,t,zc)]
     },s>0,true)
     for(const [oy,oz,r] of [[-2.6,3.25,1.95],[2.1,-2.6,.94]]){
       const y=eyec*s+oy
       g.orb([xAt(y,oz)+1.8,y,oz],[.85,r,r],[255,255,246],8,5)
     }
   }
   for(const upper of closed?[true]:[false,true]){
     const width=upper?(female?3.25:2.35):.92
     const edge=t=>point(t,contour(t,upper)+(upper?.46:-.14),1.23)
     const shape=t=>max(.1,pow(max(0,sin(t*PI)),.55))
     g.tube(edge,axes[0],t=>[width*.56*shape(t)*(1+.6*t),.78*shape(t)],
       upper?[43,23,27]:[139,77,63],6,16)
     if(upper&&female){
       const tail=edge(.945)
       g.tube(t=>plus(tail,[-4.4*t,5.3*s*t,3.2*t]),axes[0],t=>[1.37*(1.02-t),.76*(1.02-t)],[44,23,29],5,5)
     }
     if(detail&&upper&&!closed){
       const crease=t=>{
         const u=.08+.88*t,z=contour(u,true)+4.8,y=(eyec+(2*u-1)*size)*s
         return [front(y,z,female)+.83,y,z]
       }
       g.tube(crease,axes[0],t=>[.71*shape(t),.29*shape(t)],[175,103,83],5,12)
     }
   }
   const brow=t=>{
     const y=s*(13+44*t),z=(female?18:15)+4.6*sin(t*PI*.93)-6.4*t**4
     return [front(y,z,female)+1.35,y,z]
   }
   g.tube(brow,axes[0],t=>[(female?2.5:3.8)*(.34+.67*sin(min(1,t*6)*PI/2))*(1.02-t**2.6),.96*(1.04-t**5)],
     (t,a)=>mul(female?[76,44,41]:[55,35,34],.84+.14*t+.13*sin(a)),8,16)
 }
 return g.output()
}

// Three articulated layers. The lip corners keep their smile arc while the
// lower lip follows the jaw and the inside-mouth patch opens with the voice.
export function lips28(female,smile=false,step=0){
 const open=(smile?4.2:1.2)+step*1.48
 const g=geometry('plain','lips-'+(female?'f':'m')+'-'+(smile?'smile':'calm')+'-'+step)
 const span=(smile?26:23)+(female?-1:1)
 const t=24
 const seam=u=>{
   const x=2*u-1
   return (smile?6.7:2.7)*x*x-.74*bell(x/.15)
 }
 function surface(u,v,upper){
   const x=2*u-1,y=x*span
   const h=pow(max(.001,1-x*x),.78)
   const z=seam(u)-(upper?0:open*h)+(upper?3.6+1.4*bell((abs(x)-.26)/.16):-5.2)*h*v
   const base=upper?(female?[184,73,69]:[176,89,72]):(female?[235,112,101]:[211,126,105])
   const col=mix(base,female?[247,169,136]:[233,156,125],v**4*.89)
   return [[front(y,z-62,female)+1.24+(upper?2.75:3.02)*h*(.71+.36*sin(PI*v)-.63*v*v),y,z],
     mul(col,.71+.27*sin(PI*.82*v)+.11*v)]
 }
 g.grid(t,5,(u,v)=>surface(u,v,true))
 g.grid(t,5,(u,v)=>surface(u,v,false),true)
 // The tooth strip and inner mouth are recessed behind the two lip edges.
 g.grid(t,7,(u,v)=>{
   const x=2*u-1,y=x*(span-.3)
   const z=seam(u)-open*pow(max(.001,1-x*x),.78)*v
   const color=v<.32&&(smile||step>1)?[233,211,194]:mix([66,25,31],[158,55,62],v**3)
   return [[front(y,-62+z,female)+2.32,y,z],color,norm([1,x*.21,0])]
 },true)
 return g.output()
}


function cubic(a,b,c,d){
 return t=>{
   const q=1-t
   return a.map((x,i)=>q**3*x+3*q*q*t*b[i]+3*q*t*t*c[i]+t**3*d[i])
 }
}
function hairColor(female,style){
 return style===1?(female?[74,42,33]:[54,36,29]):style===2?[34,29,44]:female?[53,33,30]:[34,32,35]
}
function lock(g,path,width,thick,base,detail,normal,tone=1){
 const n=[6,7,9][detail],m=[6,9,12][detail]
 g.tube(path,normal,t=>{
   const taper=.016+pow(max(0,sin(PI*(.185+.815*t))),.72)*(1-.21*t)
   return [width*taper,thick*taper]
 },(t,a,i)=>{
   // Parallel ribbons catch the skyline along a lock, not across the hairline.
   const band=bell((t-.48)/.162)*(.9+.1*cos(a*4))
   const sheen=(.6+.4*cos(a))*(.86+.14*sin(a*3.4+.7*t))
   const k=tone*(.73+.27*sin(PI*t)+.21*band)
   return plus(mul(base,k*(.8+.42*sheen)),mul([16,13,17],band*sheen))
 },n,m)
}
export function hairGeometry28(female,style=0,detail=2){
 const g=geometry('hair','hair-'+(female?'f':'m')+'-'+style+'-'+detail)
 const base=hairColor(female,style),parting=female?[-.31,.32,-.09][style]:[-.51,.65,-.12][style]
 const margin=a=>{
   const c=cos(a)
   return 84*min(0,c)+(female?62:58)*max(0,c)**2-5+3*cos(a*7)-6*bell((a-parting)/.19)
 }
 const shell=(a,v,out=0)=>{
   const edge=margin(a),polar=(.003+v*(Math.acos((edge-12)/135)-.003))
   const w=out+1.1*sin(17*a+.9*v)*v
   return [-11+cos(a)*(121+w)*sin(polar),sin(a)*((female?98:101)+w)*sin(polar),12+(135+w)*cos(polar)]
 }
 g.grid([34,48,66][detail],[9,14,18][detail],(u,v)=>{
   const a=(u-.5)*TAU
   const shade=.68+.31*sin(PI*v)+.062*cos(41*a+2*v)
   return [shell(a,v),mul(base,shade)]
 },true,true)
 // Combed side and crown volumes, travelling toward the nape.
 const count=[15,22,27][detail]
 for(let i=0;i<count;i++){
   const a=((i+.5)/count-.5)*TAU,side=a<parting?-1:1
   const nape=abs(a)>1.48,long=female&&style===1&&abs(a)>.99
   const angle=t=>a+.28*side*(t-.44)+.1*sin(i*4.84+.7*t)
   const path=t=>{
     const end=1.12+.075*sin(i*4)
     const pt=shell(angle(t),min(1,t*end),2.7+5.1*sin(PI*t))
     pt[1]+=parting*34*(1-t)**2
     pt[0]+=9*(1-t)**2
     if(t*end>1){
       const d=(t*end-1)/(end-1)
       pt[2]-=(long?94:nape?26:14)*d
       pt[0]-=(long?3:5)*d
       pt[1]+=cos(i*2.2)*5*d
     }
     if(long){pt[2]-=max(0,t-.53)**2*206;pt[1]*=1+.06*t}
     return pt
   }
   lock(g,path,509/count,6,base,detail,(t,p)=>norm([p[0]+11,p[1],max(-16,p[2]-15)]),.92+.15*cos(i*1.73))
 }
 // The cut at the temples is separate from the long bangs and clears the eyes.
 for(const s of [-1,1]){
   for(let i=0;i<(detail?4:2);i++){
     const z=female?(style===1?-133:-68):-14
     const w=i*6
     const p=cubic([23,s*74,86],[55-w,s*(94+i),63],[42-w,s*(100-i),9],[30-w,s*(80+2*i),z+8*sin(i*3.6)])
     lock(g,p,12,5,base,detail,[.48,s*.88,0],1.06+.15*sin(i))
   }
   if(female&&style===1){
     for(let i=0;i<5;i++){
       const p=cubic([18-i*16,s*82,85],[75-i*25,s*106,48],[40-i*17,s*125,-79],[21-i*17,s*(85+2*i),-146+7*cos(i*2)])
       lock(g,p,19,8,base,detail,[.52-i*.2,s,0],.93+i*.04)
     }
   }
 }
 const curls=!female&&style===2, swept=!female&&style===1,fringe=female&&style===1
 const p0=parting*75
 const c=detail===0?5:7
 for(const side of [-1,1])for(let j=0;j<c;j++){
   const f=j/(c-1),jitter=sin(3.7*j+side)
   const y=p0+(side*87-p0)*pow(f,.83)
   const edge=10+abs(y)*.06
   const ey=side*(edge+(78-edge)*pow(f,.9))+p0*(1-f)+5*jitter
   const height=fringe?28+5*jitter+6*f:swept?71-32*f+5*jitter:
     curls?35+8*jitter+10*(1-f):(female?38:29)+15*(1-f)+7*jitter
   const endZ=height-(f>.72?45*(f-.72)/.28:0)
   const ex=108-.0062*ey*ey-(swept?11:0)
   const x=106-29*f*f
   const path=swept&&side<0?cubic(
     [24,44,122],[105,46+10*f,148-22*f],[132,-44-42*f,113-56*f],[57+25*f,-74+17*f,10+57*f+6*jitter]
   ):cubic(
     [20-20*f,p0*(.8-f*.4)+side*22*f,132-14*f],
     [x-24,p0*.79+side*18*f,172-42*f+4*jitter+(swept?14:0)],
     [136-40*f*f,y+side*(swept?59:21)-p0*.38,79-30*f+(swept?26:0)],
     [ex+(curls?3:0),ey+(curls?6*jitter:4*side),endZ])
   const N=t=>norm([.63+t*.71,side*f*.88,.99-t])
   lock(g,path,(fringe?10:15)+3*sin(j),7+(curls?6:2),base,detail,N,.98+.16*cos(j*2.3))
   if(detail&&j>0){
     const thin=t=>{
       const q=path(t)
       return [q[0]+6*sin(PI*t),q[1]+side*(4+3*t),q[2]+3*sin(PI*t)-4*t*t]
     }
     lock(g,thin,2.1,1.45,base,detail,N,1.19+.18*jitter)
   }
 }
 if(curls){
   for(let j=0;j<(detail?22:12);j++){
     const a=j*2.4,r=cos(a),q=sin(a),vertical=j%2===0
     const path=t=>{
       const z=vertical?1.14: .79
       const p=shell(a+.29*sin(TAU*t),t*z,3+13*sin(t*PI))
       return [p[0]+7*q*sin(t*TAU),p[1]+7*r*cos(PI*t),p[2]+4*sin(3*PI*t)]
     }
     lock(g,path,14,10,base,detail,(t,p)=>norm([p[0],p[1],max(0,p[2]-12)]),1.04+.17*sin(j))
   }
 }
 if(female&&style===2)for(const s of [-1,1]){
   const center=[-57,s*81,109]
   g.orb(center,[48,49,49],mul(base,.74),14,10)
   for(let i=0;i<(detail?9:5);i++){
     const a=i*2.25
     const path=t=>{
       const ang=a+3.5*t,ring=45+4*sin(a*2)
       return plus(center,[ring*cos(ang),s*ring*sin(ang)*cos(.64*a),ring*sin(ang)*sin(.64*a)])
     }
     lock(g,path,13,6,base,detail,(t,p)=>norm(delta(p,center)),1+.11*cos(i))
   }
 }
 return g.output()
}
export function pony28(detail=2){
 const g=geometry('hair','pony-'+detail),b=hairColor(true,0)
 const n=detail?12:7
 for(let i=0;i<n;i++){
   const a=TAU*i/n,q=sin(a),r=cos(a)
   const p=cubic([0,13*r,8*q],[-102+21*q,46*r,42+14*q],[-46+39*q,48*r,-182],[-57+36*q,30*r+13*q,-228+27*q])
   lock(g,p,23,18,b,detail,[-1,.8*r,.5],1+.12*q)
 }
 return g.output()
}


export function createFace28({joint,mesh,getShape}){
 const bank=new Map()
 function draw(key,make,frame,shine,closure=0){
   let apply=bank.get(key)
   if(!apply){
     apply=mesh(getShape?.(key)||make())
     bank.set(key,apply)
   }
   apply(frame,white,shine,1,1,1,closure)
 }
 return function face28(part,cut,p,female,skin,hue,blink,smiling,detail,fine,t,swing,back,style=0,extra={}){
   const tier=detail&&fine?min(2,max(0,Math.floor(extra.tier??1))):0
   const sex=female?'f':'m'
   draw('head-'+sex+'-'+tier,()=>headGeometry28(female,tier),p,.017)
   draw('hair-'+sex+'-'+style+'-'+tier,()=>hairGeometry28(female,style,tier),p,.063)
   if(!back){
     draw('eyes-'+sex+'-'+(blink?'closed':'open')+'-'+tier,()=>eyes28(female,!!blink,tier),p,.016,blink?0:extra.closure||0)
     const step=Math.round(8*saturate(Number(extra.mouth)||0))
     draw('lips-'+sex+'-'+(smiling?'smile':'calm')+'-'+step,()=>lips28(female,!!smiling,step),joint(p,0,0,-.062),.023)
   }
   if(female&&style===0){
     const pony=joint(p,-.113,0,.066,.025+.082*swing,.09*sin(t*2.4)+.19*swing)
     draw('pony-'+tier,()=>pony28(tier),pony,.055)
     part(pony,-.006,0,.005,.047,.064,.057,hue,-2,.05)
   }
   if(female&&style===2){
     for(const s of [-1,1]){
       const knot=joint(p,-.06,s*.096,.084,0,.34*s)
       part(knot,.018,0,0,.047,.024,.013,hue,-1,.085)
       part(knot,0,s*.02,-.008,.019,.021,.02,'#ffd591',-1,.195)
     }
   }
 }
}


// V4: draw the anime features on the face itself. Coordinates stay in head space,
// so lids, pupils and blush share a depth value even on a low-precision display.
export const studentFaceShader=`
float softInk40(float d,float aa){return 1.-smoothstep(-aa,aa,d);}
float square40(float x){return x*x;}
vec4 cartoonFace40(vec3 p,vec4 base){
  float aa=clamp(length(fwidth(p.yz))*.47,.00053,.009);
  if(p.x<.045)return vec4(base.rgb,0.);
  vec2 f=vec2(abs(p.y),p.z);
  // Paint alpha carries a style bit, an integer expression and a fractional lid pose.
  float boy=step(32.,base.a),voice=clamp((floor(base.a)-32.*boy)/16.,0.,1.);
  float blink=min(1.,fract(base.a)*2.);
  vec2 q=f-vec2(.34/6.,-.020);
  vec3 ink=vec3(.158,.087,.110);
  vec2 blush=f-vec2(.098,-.069);
  float cheek=length(blush*vec2(.48,1.))-.013;
  vec3 c=mix(base.rgb,vec3(1.,.563,.585),(.57-.29*boy)*softInk40(cheek,aa+.005));
  // Small blush strokes dissolve at game distance, preserving a clean silhouette.
  if(aa<.0035){
    float x=blush.x-.43*blush.y;
    float marks=max(min(abs(x),abs(abs(x)-.007))-.0011,abs(blush.y)-.0046);
    c=mix(c,vec3(.92,.41,.44),.54*softInk40(marks,aa)*(1.-smoothstep(.001,.0035,aa))*(1.-boy));
  }
  float u=q.x/.033;
  float brow=abs(q.y-(.059+.003*boy)+.009*square40(u-.07)-.005*boy*u);
  float weight=(.0035+.0011*boy)*(1.-.64*square40(u+.12));
  c=mix(c,ink,softInk40(max(brow-weight,abs(q.x)-.032),aa)*.84);
  // Move only the lids during a blink. The iris stays anchored to the eye.
  float w=sqrt(max(0.,1.-square40(u)));
  float y=q.y-.0035*u;
  float seam=-.009*w*(1.-1.9*min(1.,voice*4.));
  float top=mix((.038-.005*boy)*w,seam,blink);
  float bottom=mix(-(.037-.008*boy)*w,seam,blink);
  float eye=max(max(y-top,bottom-y),abs(q.x)-.033);
  vec2 pupil=vec2(q.x+.002,(q.y-.003)*.688);
  float iris=length(pupil)*(1.+.08*boy);
  vec3 brown=mix(vec3(.203,.107,.111),vec3(.599,.324,.153),smoothstep(-.005,.024,-y));
  brown=mix(brown,vec3(.985,.659,.340),.63*softInk40(max(abs(iris-.019)-.0022,y+.016),aa));
  vec3 ball=mix(vec3(.84,.756,.773),vec3(1.,.988,.969),smoothstep(.003,.015,top-y));
  ball=mix(ball,ink,softInk40(iris-.0245,aa));
  ball=mix(ball,brown,softInk40(iris-.022,aa));
  ball=mix(ball,ink,softInk40(length(pupil-vec2(0.,.001))-.0134,aa));
  // Both catchlights face the same light instead of mirroring about the nose.
  vec2 glint=vec2(p.y-sign(p.y)*.055,y);
  ball=mix(ball,vec3(1.),softInk40(length(glint-vec2(-.009,.015))-.0065,aa));
  ball=mix(ball,vec3(1.,.908,.744),softInk40(length(glint-vec2(.010,-.016))-.0033,aa));
  c=mix(c,ball,softInk40(eye,aa)*(1.-smoothstep(.76,.98,blink)));
  float upper=max(abs(y-top)-(.003+.002*w+.001*u),abs(q.x)-.033);
  float flick=max(abs(y-top*.40-(q.x-.029)*.72)-.0024,abs(q.x-.034)-.006);
  float lash=max(abs(y-.017+.011*blink-(q.x-.030)*.82)-.0020,abs(q.x-.033)-.005);
  float wings=min(flick,lash+.004*boy)+.0035*boy;
  c=mix(c,ink,softInk40(min(upper+.001*boy,wings+.005*blink),aa));
  float lower=max(abs(y-bottom)-.0012,abs(q.x-.023)-.007);
  c=mix(c,ink,.55*softInk40(lower,aa)*(1.-blink));
  float smile=abs(f.y+.113-.006*square40(f.x/.018))-.0025;
  c=mix(c,vec3(.478,.203,.178),softInk40(max(smile,f.x-.018),aa));
  float mouth=length(vec2(f.x*.78,f.y+.115))-.016*voice;
  c=mix(c,mix(vec3(.49,.173,.206),vec3(.984,.517,.549),softInk40(f.y+.117,aa)),softInk40(mouth,aa)*min(1.,voice*4.));
  return vec4(c,0.);
}`

// Closed, indexed sections in metres. The head-space origin is the centre
// of the bare head. Smooth corner normals keep the outline continuous, while
// a constant tint per panel gives the hair its faceted flat colour.
function sheetLoft(name,rows,n,material='hair',options={}){
  const vertices=[],indices=[],tint=[]
  const rings=rows.map(([z,x,y,rx,ry],i)=>Array.from({length:n},(_,j)=>{
    const a=j*TAU/n,s=sin(a),c=cos(a)
    return options.sample?.(i,j,a,c,s)||[x+c*rx,y+s*ry,z]
  }))
  const last=rings.length-1
  const normals=rings.map((ring,i)=>ring.map((v,j)=>{
    const tangent=delta(ring[(j+1)%n],ring[(j+n-1)%n])
    const along=delta(rings[min(last,i+1)][j],rings[max(0,i-1)][j])
    return norm(cross(tangent,along))
  }))
  function emit(i,j,shade){
    vertices.push(...normals[i][j],...rings[i][j])
    if(Array.isArray(shade))tint.push(...shade)
    else tint.push(shade,shade,shade)
  }
  for(let i=0;i<last;i++)for(let j=0;j<n;j++){
    const k=(j+1)%n,start=vertices.length/6
    const shade=options.shade?.(i,j)??(material==='anime'?1:1+.058*sin(19*j+5*i))
    emit(i,j,shade);emit(i,k,shade)
    emit(i+1,k,options.glint?.(i,j)??shade);emit(i+1,j,shade)
    indices.push(start,start+1,start+2,start,start+2,start+3)
  }
  for(const i of options.open?[last]:[0,last]){
    const start=vertices.length/6
    for(let j=0;j<n;j++)emit(i,j,1)
    for(let j=1;j<n-1;j++)indices.push(start,start+(i?j:j+1),start+(i?j+1:j))
  }
  return {name:'sheet40-'+name,vertices:new Float32Array(vertices),indices:new Uint16Array(indices),tint:new Float32Array(tint),material}
}

export function createStudentFace40({joint,mesh}){
  const cache=new Map()
  function make(name,rows,n,options){
    if(!cache.has(name))cache.set(name,mesh(sheetLoft(name,rows,n,'hair',options)))
    return cache.get(name)
  }
  // Independent tapered locks share one frame and one instanced draw per style.
  // Their narrow tips and asymmetric arcs catch the sun from either direction.
  function locks(name,blocks){
    const vertices=[],indices=[],tint=[]
    for(const [rows,n,shade] of blocks){
      const part=sheetLoft(name,rows,n,'hair',{shade}),start=vertices.length/6
      for(const i of part.indices)indices.push(start+i)
      vertices.push(...part.vertices);tint.push(...part.tint)
    }
    return mesh({name:'sheet40-'+name,vertices:new Float32Array(vertices),
      indices:new Uint16Array(indices),tint:new Float32Array(tint),material:'hair'})
  }
  // z, centre x/y, radius x/y. Narrow chin, flatter front and fuller cheeks.
  const headRows=[
    [-.200,.076,0,.012,.012],[-.187,.064,0,.060,.045],
    [-.149,.032,0,.103,.098],[-.096,.016,0,.132,.141],
    [-.032,.004,0,.156,.166],[.018,0,0,.160,.170],
    [.083,-.001,0,.129,.138],[.143,-.008,0,.090,.095],
    [.184,-.009,0,.042,.045],[.200,-.008,0,.001,.001]]
  function skull(rows,n,tag){
    return mesh(sheetLoft(tag,rows,n,'anime',{sample(i,j,a,c,s){
      const [z,x,y,rx,ry]=rows[i]
      return [x+rx*(c>0?pow(c,.69):c),y+ry*s,z]
    }}))
  }
  const head=skull(headRows,16,'head'),distant=skull(headRows.filter((_,i)=>[0,2,4,5,7,9].includes(i)),8,'head-far')
  function crown(n,tag){
    const heights=[.074,.102,.131,.161,.188,.200],radii=[.156,.156,.140,.115,.078,.014]
    return make(tag,heights.map(z=>[z]),n,{
      sample(i,j,a,c,s){
        const side=saturate((.94-c)*.82)
        const drape=side*[1,.68,.42,.21,.064,0][i]
        const tuck=i===0?.011*side:0
        return [-.009+(radii[i]+.008*drape+.007-tuck)*c,(radii[i]+.011+.010*drape-tuck)*s,heights[i]-(.109+.030*max(-c,0))*drape+(i===0?.009*sin(5*a):0)]
      },
      open:true,glint:(i,j)=>i===2&&j%3===1?1.66:undefined,shade:(i,j)=>{
        const strand=.95+.12*cos(17*j+.33*i)+.04*i
        return strand+(i===2&&j%5<2?.19:0)
      }
    })
  }
  const cap=crown(16,'crown'),farCap=crown(8,'crown-far')
  const nape=make('nape',[[-.148,-.091,0,.009,.075],[-.131,-.086,0,.046,.104],
    [-.076,-.080,0,.086,.151],[-.008,-.059,0,.115,.175],[.102,-.051,0,.088,.15]],12,
    {shade:(i,j)=>.85+.057*i+.085*cos(15*j+.21*i)})
  const ear=make('ear',[[-.036,0,0,.006,.004],[-.028,0,0,.016,.012],[.004,0,0,.023,.017],[.026,0,0,.018,.014],[.035,0,0,.008,.006]],6,{shade:(i,j)=>(i===1||i===2)&&j%3===1?[.98,.81,.80]:1})
  // The short haircut has a neat hairline under four swept, offset tufts.
  const boyFringe=locks('short-fringe',[
    [[[.046,.100,0,.013,.143],[.081,.100,0,.058,.142],[.132,.091,.012,.054,.115],[.172,.074,.021,.016,.055]],10],
    ...[-1,1].flatMap(sign=>[
      [[[.036+sign*.009,.163,sign*.020-.011,.001,.001],[.064,.160,sign*.031-.007,.016,.038],
        [.116,.144,sign*.024+.009,.026,.051],[.170,.080,.023,.021,.035]],5,
        (i,j)=>.98+.093*cos(16*j)+.09*i+(i===1&&j===0?.31:0)],
      [[[.010,.108,sign*.148,.001,.002],[.049,.124,sign*.111,.022,.041],
        [.105,.130,sign*.079,.027,.047],[.158,.092,sign*.034,.016,.034]],5,
        (i,j)=>.89+.13*i+.14*cos(11*j)]
    ])
  ])
  const sideLock=make('temple',[[-.166,.104,0,.001,.001],[-.118,.087,0,.018,.012],
    [-.045,.081,0,.034,.023],[.020,.079,0,.048,.030],[.082,.060,0,.046,.023],[.130,.042,0,.017,.004]],6,
    {shade:(i,j)=>.84+.078*i+.15*cos(8*j)})
  const wisps=locks('temple-wisps',[-1,1].flatMap(sign=>[
    [[[-.074,.044,sign*.164,.001,.001],[-.035,.049,sign*.159,.015,.009],
      [.048,.044,sign*.156,.033,.016],[.126,.036,sign*.122,.024,.013]],4,
      (i,j)=>1+.11*cos(8*j)+.09*i],
    [[[-.121,-.103,sign*.149,.002,.001],[-.085,-.090,sign*.142,.019,.014],
      [-.025,-.074,sign*.161,.028,.017],[.055,-.043,sign*.155,.042,.019]],4,
      (i,j)=>.83+.083*i+.115*sin(5*j)]
  ]))
  // A tapered centre lock and two curved side wedges overlap at the part.
  const centre=make('bang-centre',[[-.012,.165,.018,.001,.001],[.016,.166,-.006,.012,.015],[.066,.157,-.021,.026,.032],[.116,.139,-.025,.028,.040],[.157,.103,-.018,.021,.033],[.191,.029,-.009,.017,.014]],6,{shade:(i,j)=>i===2&&j===0?1.31:.96+.126*cos(16*j+.38*i),glint:(i,j)=>i===2&&j===0?1.65:undefined})
  const fringes=[-1,1].map(s=>make('bang-side'+s,[[-.045,.108,.142,.002,.002],[.006,.121,.126,.014,.023],[.065,.135,.098,.025,.048],[.092,.136,.084,.031,.056],[.144,.109,.051,.027,.051],[.183,.059,.019,.013,.022]].map(([z,x,y,r,w])=>[z,x,s*y,r,w]),6,{shade:(i,j)=>i===2&&(j===0||j===5)?1.20:.90+.045*i+.135*sin(11*j+.6*i),glint:(i,j)=>i===2&&j===0?1.65:undefined}))
  const crop=make('crop',[[.031,.149,0,.004,.043],[.051,.137,0,.025,.121],[.081,.127,0,.038,.134],[.130,.097,0,.040,.111],[.160,.074,0,.019,.060]],10)
  const colors=new Map()
  function shade(c){
    if(!colors.has(c)){
      const tint=k=>'#'+[1,3,5].map(i=>min(255,Math.round(parseInt(c.slice(i,i+2),16)*k)).toString(16).padStart(2,'0')).join('')
      colors.set(c,[c,tint(1.10),tint(.84)])
    }
    return colors.get(c)
  }
  // Use the same root and timing for all three ribbons. The outer lock
  // curls back to leave a clear gap above the shoulder and the backpack.
  const ponyRows=[
    [-.479,-.192,-.157,.002,.002],[-.441,-.150,-.113,.023,.024],
    [-.353,-.123,-.102,.045,.054],[-.239,-.135,-.063,.056,.064],
    [-.140,-.141,-.045,.072,.080],[-.052,-.125,-.020,.075,.081],
    [.011,-.075,0,.064,.069],[.042,-.047,0,.045,.048],[.051,-.036,0,.011,.023]]
  const tail=make('ponytail',ponyRows,6)
  const feather=locks('ribbon-tail',[
    [ponyRows,7,(i,j)=>.93+.16*cos(16*j-.22*i)+.045*sin(5*i)+.021*i],
    [[[-.398,-.214,-.185,.001,.001],[-.365,-.183,-.144,.019,.015],
      [-.301,-.159,-.127,.029,.023],[-.192,-.179,-.100,.046,.031],
      [-.112,-.164,-.085,.051,.047],[-.033,-.105,-.055,.045,.047],
      [.035,-.059,-.021,.021,.016]],5,(i,j)=>.85+.13*cos(12*j)+i*.052],
    [[[-.447,-.169,-.042,.001,.001],[-.391,-.110,-.049,.022,.014],
      [-.284,-.106,-.023,.037,.030],[-.177,-.145,.015,.045,.027],
      [-.092,-.146,.027,.058,.036],[-.025,-.109,.039,.046,.035],
      [.035,-.058,.019,.021,.014]],5,(i,j)=>.76+.17*sin(11*j)+i*.068]
  ])
  const tie=make('tie',[[-.034,0,0,.035,.037],[-.023,0,0,.045,.046],[.022,0,0,.045,.046],[.034,0,0,.035,.037]],6)
  function drawHat(p,id,color,detail){
    const helmet=id===4,chef=id===3
    const base=make('hat',[ [.047,-.014,0,.182,.190],[.061,-.015,0,.193,.198],[.103,-.016,0,.184,.193],[.175,-.014,0,.138,.148],[.217,-.011,0,.066,.075],[.223,-.011,0,.012,.014]],12)
    base(p,color,0)
    const band=make('band',[[.040,-.014,0,.190,.198],[.047,-.014,0,.197,.200],[.077,-.014,0,.196,.200],[.083,-.014,0,.189,.198]],12)
    band(p,helmet?'#273045':color,0)
    if(chef){
      const toque=make('toque',[[.061,0,0,.18,.19],[.147,0,0,.19,.19],[.19,0,0,.217,.216],[.247,0,0,.206,.208],[.282,0,0,.168,.162],[.289,0,0,.061,.064]],24,
        {sample:(i,j,a,c,s)=>{
          const r=[.184,.19,.22,.219,.181,.075][i]*(1+(i>1?.063:0)*cos(8*a))
          return [-.011+r*c,r*s,[.061,.147,.189,.247,.285,.296][i]]
        }})
      toque(p,color,0)
    }else if(helmet&&detail){
      const vent=make('air-slit',[[0,0,0,.052,.006],[.004,0,0,.074,.014],[.007,0,0,.067,.010]],8)
      for(let j=-2;j<=2;j++)vent(joint(p,.014,j*.046,.214-.010*j*j,.1,-.28*j),'#283643',0)
    }else if(id===1){
      const visor=make('visor',[[-.009,0,0,.099,.154],[0,0,0,.107,.163],[.006,0,0,.103,.159]],12)
      visor(joint(p,.185,0,.054,.111),color,0)
      if(detail)tie(joint(p,-.012,0,.225),color,0,.52,.52,.29)
    }
  }
  return function draw(part,cut,p,female,skin,dress,blink,smiling,detail,fine,t,swing,back,closure,mouth,ridePitch=0){
    const {hair:style,hairColor:hair,accColor:accent,accessory:hat}=dress
    const tied=female&&style===1,short=!female&&style===3
    const covered=hat===1||hat===3||hat===4
    const [base,hi,lo]=shade(hair)
    const expression=(female?0:32)+Math.round(16*max(smiling?.24:0,min(1,mouth||0)))+.5*(closure??Number(blink))
    const sweep=.085*swing+.025*sin(t*2.5)
    ;(detail?head:distant)(p,skin,expression)
    if(!covered)(detail?cap:farCap)(p,base,0)
    nape(p,lo,0,1,1,short?.86:1)
    if(detail){
      for(const s of [-1,1]){
        ear(joint(p,-.002,.160*s,-.061,0,-.19*s),skin,0)
        if(!short)sideLock(joint(p,0,(covered?.138:.146)*s,0,0,.043*s),lo,0,
          covered?.91:female?1:.96,covered?.86:1,female?1:.55)
      }
      if(fine&&!short&&!covered)wisps(p,base,0,1,1,female?1:.80)
      if(covered){
        if(female||!short&&style!==0){
          const fringe=joint(p,0,0,-.004)
          centre(fringe,hi,0,.94,.92,.35)
          for(const lock of fringes)lock(fringe,base,0,.86,.90,.34)
        }
      }else if(short)crop(p,base,0)
      else if(!female&&style===0)boyFringe(p,base,0)
      else{
        const parting=!female&&style===1?-.029:!female&&style===4?0:-.007
        const curly=!female&&style===2
        if(female||style!==4)centre(joint(p,0,parting,curly?.006:0),hi,0)
        for(const s of [-1,1]){
          const section=fringes[s===1?1:0]
          const flow=curly?.074*s:parting
          section(joint(p,0,parting*.43,0,0,flow),s===1?base:lo,0,1,1,curly?.84:1)
          if(curly)centre(joint(p,-.010,s*.079,.040,0,s*.22),base,0,1.04,.86,.68)
        }
      }
    }
    if(tied){
      // Rotate the bundle at the tie as the head counter-tilts on the bike.
      // The extra clearance keeps the tips outside the backpack on turns.
      const pony=joint(p,covered?-.177:-.149,0,covered?-.027:.127,.047+.1*swing+1.28*ridePitch,sweep-.082)
      tie(joint(pony,0,0,0,PI/2),'#243c60',0)
      ;(fine?feather:tail)(pony,base,0,1,1,covered?.67:1)
    }else if(female&&[0,3,5].includes(style)||!female&&style===4){
      const curtain=make('curtain',[
        [-.359,-.164,0,.018,.139],[-.337,-.166,0,.037,.169],
        [-.242,-.149,0,.053,.18],[-.12,-.120,0,.067,.177],
        [.006,-.092,0,.098,.166],[.082,-.058,0,.082,.134]],12)
      const h=style===3?.56:style===4?.49:1
      curtain(joint(p,0,0,0,.035+.07*swing,.31*sweep),base,0,1,1,h)
      for(const s of [-1,1])sideLock(joint(p,-.083,.159*s,-.102*h,.14,s*.03),lo,0,1.35,1.45,1.47*h)
    }
    if(!covered&&(style===5||female&&style===2)){
      const bun=make('hair-knot',[[-.069,0,0,.039,.041],[-.049,0,0,.069,.067],[.006,0,0,.078,.076],[.047,0,0,.063,.059],[.067,0,0,.029,.032]],9)
      for(const s of style===5?[0]:[-1,1]){
        const knot=joint(p,s?-.090:-.167,.136*s,.121,.28,.18*s)
        bun(knot,base,0)
        tie(joint(knot,0,0,-.041),'#343858',0,1.56,1.56,.22)
      }
    }
    if(female&&style===4){
      const braid=make('braid',[[-.055,0,0,.008,.010],[-.026,0,0,.032,.030],[.013,0,0,.034,.028],[.036,0,0,.011,.015]],6)
      for(let i=0;i<8;i++){
        const f=i/7
        braid(joint(p,.008+.174*sin(1.56*f),.152+.027*sin(f*PI)-.055*f*f+.016*swing*f,-.098-.309*f,-.31*(1-f),i%2?.44:-.44),i%2?base:hi,0)
      }
      tie(joint(p,.182,.097+.016*swing,-.407),'#293962',0,.81,.81,.4)
    }
    if(covered)drawHat(p,hat,accent,detail)
  }
}
