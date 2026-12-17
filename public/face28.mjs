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

