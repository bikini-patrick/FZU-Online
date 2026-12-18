import {materials40,normalizeLook} from './wardrobe.mjs'
import {stamp40} from './outfit40.mjs'
import {makeRig40,solve40,sheet40} from './studentRig40.mjs'
import {createStudentWear} from './studentWear40.mjs'
// Local bind convention: metres, forward +X, up +Z. The same shape tables
// generate the offline GLB and are a fallback when a download is unavailable.
const {cos,sin,min,max,hypot,abs,PI}=Math
const ink='#202b46', denim='#34496b', cream='#fffaf0', gold='#ffcb4b'
const digitNames=['Thumb','Index','Middle','Ring','Little']
const digits=[.053,.071,.078,.073,.059]
const spread=[-.008,.029,.010,-.009,-.027]
const knuckles=[.031,.034,.037,.035,.029]
const smooth=t=>(t=min(1,max(0,t)),t*t*(3-2*t))
const unit=a=>{const d=hypot(...a)||1;return [a[0]/d,a[1]/d,a[2]/d]}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
function rings(name,material,rows,n,weight,cloth=null){
 const vertices=[],indices=[],joints=[],weights=[],tint=[]
 const pts=rows.map(([z,rx,ry,offset=0],i)=>Array.from({length:n},(_,j)=>{
   const a=j*2*PI/n
   const [k,w,l]=cloth?.(a,z,i)||[1,1,1]
   tint.push(l,l,l)
   return [offset+rx*cos(a)*k,ry*sin(a)*w,z]
 }))
 for(let i=0;i<rows.length;i++)for(let j=0;j<n;j++){
   const a=i*n+j,b=i*n+(j+1)%n
   const tangent=sub(pts[i][(j+1)%n],pts[i][(j+n-1)%n])
   const up=sub(pts[min(rows.length-1,i+1)][j],pts[max(0,i-1)][j])
   vertices.push(...unit(cross(tangent,up)),...pts[i][j])
   if(i)indices.push(a-n,b-n,a,b-n,b,a)
   if(weight){
     const [q,r,u]=weight(rows[i][0])
     joints.push(q,r,0,0);weights.push(1-u,u,0,0)
   }
 }
 return {name,material,vertices:new Float32Array(vertices),indices:new Uint16Array(indices),
    tint:new Float32Array(tint),...(weight?{joints:new Uint8Array(joints),weights:new Float32Array(weights)}:{})}
}
function weightsAt(t){
 if(t<.35)return [0,1,smooth((t+.05)/.40)]
 if(t<1)return [1,2,smooth((t-.67)/.33)]
 return [2,3,smooth((t-1)/.32)]
}
function folds(phase,strength){
 return (a,z,i)=>{
   const t=phase+z*64+sin(a*2+.9)*1.8
   const fold=strength*(.23+.77*cos(t*.41)**2)*(sin(t)+.37*sin(t*.38-3*a)+.25*sin(5*a+z*9))
   const seam=abs(cos(a))<.045?.92:1
   return [1+fold,1+fold*.76,(.965+fold*.96)*seam]
 }
}
const jacketRows=[[-.025,.128,.169],[-.016,.134,.18],[.004,.136,.185],[.026,.134,.182],[.046,.137,.188],[.067,.13,.18],[.085,.126,.177],[.115,.122,.17],[.141,.122,.168],[.175,.123,.167],[.217,.127,.172],[.25,.128,.177],[.281,.13,.181],[.317,.132,.191],[.366,.128,.2],[.389,.127,.2],[.414,.12,.206],[.439,.111,.205],[.462,.107,.198],[.475,.097,.189],[.485,.091,.172],[.5,.081,.132],[.513,.075,.104],[.526,.064,.076],[.53,.042,.046]]
const sleeveRows=[[-.548,.039,.039],[-.526,.045,.045],[-.516,.046,.047],[-.502,.049,.05],[-.484,.05,.051],[-.467,.05,.052],[-.431,.054,.052],[-.403,.058,.056],[-.379,.057,.055],[-.358,.055,.054],[-.34,.057,.055],[-.320,.057,.055],[-.307,.056,.055],[-.298,.056,.055],[-.285,.057,.056],[-.269,.058,.057],[-.25,.059,.059],[-.236,.059,.059],[-.201,.063,.063],[-.156,.067,.065],[-.096,.068,.067],[-.04,.071,.071],[-.012,.073,.072],[.007,.072,.071],[.031,.068,.068],[.049,.06,.057],[.062,.046,.044],[.072,.028,.028],[.078,.003,.003]]
const trouserRows=[[-.789,.049,.049],[-.779,.057,.058],[-.758,.061,.061],[-.739,.060,.06],[-.721,.063,.062],[-.703,.063,.062],[-.668,.062,.061],[-.626,.066,.061],[-.569,.072,.068,-.005],[-.532,.073,.07,-.006],[-.491,.069,.067],[-.466,.066,.064],[-.442,.067,.065],[-.424,.068,.066],[-.41,.07,.067],[ -.395,.071,.068],[-.38,.072,.068],[-.365,.071,.069],[-.348,.072,.07],[-.333,.073,.071],[-.307,.078,.073],[-.262,.082,.077],[-.201,.088,.083],[-.141,.092,.085],[-.081,.096,.089],[-.03,.095,.084],[.019,.082,.079],[.049,.05,.056],[.058,.018,.025]]
const handRows=[[-.048,.004,.012],[-.041,.014,.028],[-.033,.017,.038],[-.022,.019,.040],[-.009,.021,.04],[.001,.022,.039],[.014,.023,.035],[.026,.021,.032],[.04,.02,.029],[.051,.022,.029],[.066,.024,.03],[.081,.026,.031],[.10,.029,.033],[.116,.028,.031]]
const digitRows=[[-.075,.001,.001],[-.073,.004,.005],[-.069,.007,.007],[-.063,.0077,.0079],[-.057,.0079,.0078],[-.054,.0075,.0075],[-.051,.0081,.0081],[-.044,.008,.008],[-.035,.008,.008],[-.032,.0083,.0084],[-.029,.0086,.0088],[-.024,.0085,.0087],[-.012,.0086,.0091],[-.004,.009,.0093],[.003,.008,.008],[.008,.006,.006],[.011,.001,.001]]
const sneakerRows=[[-.077,.133,.061,.042],[-.071,.141,.066,.045],[-.052,.139,.065,.043],[-.041,.138,.064,.043],[-.029,.13,.062,.038],[-.021,.121,.059,.031],[-.012,.105,.058,.019],[.003,.092,.057,.006],[.017,.077,.057,-.002],[.026,.071,.057,-.004],[.029,.059,.051,-.005]]
export function bodyShapes28(tier=1,getShape=()=>null){
 const set={}
 function make(key,mat,rows,segments,w,style){
   const name=key+'-'+tier
   set[key]=getShape?.(name)||rings(name,mat,rows,segments[tier],w,style)
 }
 make('jacket28','cloth',jacketRows,[16,26,38],null,folds(.9,.017))
 make('sleeve28','cloth',sleeveRows,[10,16,22],z=>weightsAt(-z/.30),folds(.3,.029))
 make('pants28','cloth',trouserRows,[10,16,22],z=>weightsAt(-z/.41),folds(2.5,.023))
 make('palm28','skin',handRows,[8,12,16],z=>[0,1,smooth((.095-z)/.071)])
 make('digit28','skin',digitRows,[6,8,10],z=>z>-.043?[0,1,smooth((-.019-z)/.022)]:[1,2,smooth((-.046-z)/.016)])
 make('shoe28','shoe',sneakerRows,[12,20,30])
 return set
}

// Base model in bind pose. The glTF builder flattens these positions into
// parent-relative nodes. A single set of vertices is shared by both sides.
function blueprint(female){
 const body=[],mount=[]
 const scale=female?.914:1,h=female?.966:1,arm=female?.95:1,hip=female?.855:.918
 const leg=(hip-.103)/.82
 const point=(name,parent,pos)=>{body.push({name,parent,pos});return pos}
 function use(shape,joints,offset,scale,color){mount.push({shape,joints,offset,scale,color})}
 const skin=female?'#ffceb0':'#f3b58e',jacket='#ff7049'
 point('Root',null,[0,0,0])
 const hips=point('Pelvis','Root',[0,0,hip])
 point('Spine','Pelvis',[0,0,hip+.221*h])
 point('Chest','Spine',[0,0,hip+.375*h])
 point('Neck','Chest',[0,0,hip+.542*h])
 point('Head','Neck',[.012,0,hip+(female?.673:.692)])
 point('Bag','Chest',[-.194,0,hip+.237])
 use('jacket28',['Chest'],hips,[scale,scale,h],jacket)
 for(const s of [-1,1]){
   const side=s===1?'.L':'.R',suffix=a=>a+side
   const shoulder=[-.002,s*.203*scale,hip+.431*h]
   const elbow=[shoulder[0],shoulder[1],shoulder[2]-.3*arm]
   const hand=[shoulder[0],shoulder[1],shoulder[2]-.6*arm]
   const thigh=[0,s*.091,hip],knee=[0,s*.091,hip-.41*leg],ankle=[0,s*.091,.103]
   const fingerWidth=female?.91:1
   point(suffix('Clavicle'),'Chest',[0,s*.09,hip+.452*h])
   point(suffix('Shoulder'),suffix('Clavicle'),shoulder)
   point(suffix('Elbow'),suffix('Shoulder'),elbow)
   point(suffix('Forearm'),suffix('Elbow'),elbow)
   point(suffix('Hand'),suffix('Forearm'),hand)
   point(suffix('Hip'),'Pelvis',thigh)
   point(suffix('Thigh'),suffix('Hip'),thigh)
   point(suffix('Knee'),suffix('Thigh'),knee)
   point(suffix('Shin'),suffix('Knee'),knee)
   point(suffix('Foot'),suffix('Shin'),ankle)
   use('sleeve28',['Clavicle','Shoulder','Elbow','Forearm'].map(suffix),shoulder,[scale,scale,arm],female?jacket:cream)
   use('pants28',['Hip','Thigh','Knee','Shin'].map(suffix),thigh,[scale,scale,leg],female?'#45648a':'#26364f')
   use('shoe28',[suffix('Foot')],ankle,[1,1,1],cream)
   use('palm28',['Forearm','Hand'].map(suffix),hand,[fingerWidth,fingerWidth,arm],skin)
   for(let j=0;j<5;j++){
     const loc=[hand[0]+(j?0:.018),hand[1]+(j?spread[j]*s:s*.033),hand[2]-(j?knuckles[j]:.004)]
     const names=[1,2,3].map(k=>suffix(digitNames[j]+k))
     const f=digits[j]/.075*fingerWidth,thick=(j===0?1.17:j===4?.87:1)*fingerWidth
     for(let k=0;k<3;k++)point(names[k],k?names[k-1]:suffix('Hand'),[loc[0],loc[1],loc[2]-[0,.031,.054][k]*f])
     use('digit28',names,loc,[thick,thick,f],skin)
   }
 }
 return {body,mount}
}
export function skeleton28(female=false){return blueprint(female).body}
export function placements28(female=false){return blueprint(female).mount}


// Send rest-pose inverse binds along with each posed bone. Frames are column
// major; anchor is the positive depth of the joint in the local -Z mesh.
function palette(frame,anchor,width,depth,scale){
 const out=frame.slice()
 for(let i=0;i<3;i++){
   out[i]*=width;out[i+3]*=depth;out[i+6]*=scale
   out[i+9]+=out[i+6]*anchor
 }
 return out
}
function orient(up,guide,where){
 const z=unit(up),d=dot(guide,z)
 let y=sub(guide,z.map(k=>k*d))
 if(dot(y,y)<.00001)y=cross(z,abs(z[0])<.9?[1,0,0]:[0,1,0])
 y=unit(y)
 return [...cross(y,z),...y,...z,...where]
}
// A shared binormal on either side of an IK hinge prevents a sleeve from
// twisting 180° as the hand crosses the elbow. A bisector helper preserves
// the joint volume even at a sharply bent knee or during a high-five.
export function bends28(base,a,b,c,span,radius){
 const A=sub(a,b),B=sub(b,c),za=unit(A),zb=unit(B)
 const u=hypot(...A)/span,v=hypot(...B)/span
 const rail=base.slice(3,6)
 let guide=cross(za,zb),turn=hypot(...guide)
 if(turn<.008)guide=rail
 else{
   const sign=dot(guide,rail)<0?-1:1
   const k=smooth(turn/.35)
   guide=guide.map((n,i)=>n*k*sign/turn+rail[i]*(1-k))
 }
 const x=orient(za,guide,a),y=orient(zb,guide,b)
 const bisect=unit(za.map((n,i)=>n+zb[i]))
 const mid=orient(dot(bisect,bisect)>.5?bisect:za,guide,b)
 const shoulder=orient(za.map((n,i)=>n*.64+base[i+6]*.36),guide,a)
 const tight=(1-dot(za,zb))*.5
 return {upper:x,lower:y,bones:[
   palette(shoulder,0,radius,radius,u),
   palette(x,0,radius,radius,u),
   palette(mid,span,radius*(1+.13*tight),radius,(u+v)*.5),
   palette(y,span,radius,radius,v)
 ]}
}

// Return a bounded change to the procedural stride. Sampling the same walk
// grid as physics keeps shoes off walls, deep water and other building floors.
export function floorOffset28(root,x,y,heightAt){
 if(typeof heightAt!=='function')return 0
 const sample=heightAt(root[9]+root[0]*x+root[3]*y,root[10]+root[1]*x+root[4]*y)
 if(!Number.isFinite(sample)||sample<0||abs(sample-root[11])>.36)return 0
 return max(-.231,min(.247,sample-root[11]))
}
// The physical floor is sampled in world metres. A shallow ramp can tilt the
// sole, but a discontinuity under the toe is a step, not an inclined plane.
export function solePose33(root,x,y,heightAt){
  if(typeof heightAt!=='function')return {z:0,pitch:0}
  const sample=offset=>{
    const z=heightAt(root[9]+root[0]*(x+offset)+root[3]*y,root[10]+root[1]*(x+offset)+root[4]*y)
    return Number.isFinite(z)&&z>=0&&abs(z-root[11])<=.36?z-root[11]:null
  }
  const center=sample(.044)
  if(center===null)return {z:floorOffset28(root,x,y,heightAt),pitch:0}
  const heel=sample(-.084),toe=sample(.172)
  let z=center,pitch=0
  if(heel!==null&&toe!==null){
    const rise=toe-heel
    if(abs(rise)<=.118&&abs(heel+toe-2*center)<.022){
      // The foot anchor is at the ankle, 44 mm behind the centre of the sole.
      pitch=-Math.atan2(rise,.256)
      z+=.044*Math.tan(pitch)+.103*(1/cos(pitch)-1)
    }else{
      // On a riser leave the supported foot horizontal on the higher tread.
      z=max(center,heel,toe)
    }
  }
  return {z:min(.247,max(-.231,z)),pitch}
}

// Quick downward closure and a slower opening. The three varying intervals
// prevent a line of players from blinking together. No frame counter or RNG.
export function eyelid33(t,seed=0){
  const cycle=11.82, local=((t+seed*1.73)%cycle+cycle)%cycle
  const x=local>=8.14?local-8.14:local>=3.08?local-3.08:local
  if(x>=.226)return 0
  return x<.074?smooth(x/.074):1-smooth((x-.103)/.123)
}

// Shared oscillator per hand-holding pair. Both legs next to the clasp
// advance together, independent of draw order or current camera frustum.
export function pairedStep33(cache,actor,peer,t){
  const lead=actor.leading?actor:peer
  const moving=lead.moving?1:0,running=lead.run?moving:0
  let step=cache.get(lead.id)
  if(!step||step.partner!==lead.partner||t<step.time||t-step.time>.45){
    step={time:t,phase:0,speed:moving,sprint:running,partner:lead.partner}
    cache.set(lead.id,step)
  }
  if(t!==step.time){
    const dt=min(.12,t-step.time)
    const blend=1-Math.exp(-dt*15)
    step.speed+=(moving-step.speed)*blend
    step.sprint+=(running-step.sprint)*blend
    step.phase=(step.phase+dt*(10+5*step.sprint))%(2*PI)
    step.time=t
  }
  return step
}

// A continuous four-ring skin spans both legs. Fit each ring around the
// two IK targets in the body's frame so sitting and pedalling follow the knees.
function drapeShape(short){
  // Twelve alternating ridges and valleys give 24 visible panels. No texture.
  const rows=[-1,-.976,-.67,-1/3,-.055,0].map(z=>[z,1,1])
  return rings(short?'short-skirt40':'uniform-skirt40','pleats',rows,24,z=>{
    const x=-z*3,b=Math.min(2,Math.floor(x))
    return [b,b+1,x-b]
  },(a,z)=>{
    const wave=.5-.5*cos(a*12),f=1-wave*(.018-.073*z)
    return [f,f,1.086-wave*(.245-.054*z)]
  })
}
function drape(mesh,root,chest,hips,knees,ankles,dress,stride,floor,seated,mounted){
  const short=dress.bottom===3,fold=seated||floor
  const middle=(a,b,k)=>a.map((n,i)=>n+(b[i]-n)*k)
  const palette=[]
  const x=root.slice(0,3),y=root.slice(3,6),z=root.slice(6,9)
  const waist=chest.slice(9).map((n,i)=>n+chest[6+i]*.128)
  for(let i=0;i<4;i++){
    const t=i/3,base=short?(fold?1.06:.86)*t:1.50*t
    const cycle=short?[0,.28,.62,.89]:[0,.37,.81,1.35]
    const at=base+(cycle[i]-base)*mounted
    const pts=hips.map((h,j)=>at<=1?middle(h,knees[j],at):middle(knees[j],ankles[j],at-1))
    const mid=middle(pts[0],pts[1],.5)
    if(!short&&i===3){
      const raise=.013*stride+(floor?.034:.015*Number(fold))
      for(let j=0;j<3;j++)mid[j]+=z[j]*raise
    }
    const delta=sub(pts[1],pts[0])
    // On a bike the calves point back, not down. Rotate the opening
    // perpendicular to their shared axis, keeping the rear hem above the pedals.
    const shin=sub(middle(ankles[0],ankles[1],.5),middle(knees[0],knees[1],.5))
    const openAngle=Math.atan2(dot(x,shin),-dot(z,shin))
    const tilt=mounted?[0,1.04,.13,short?.92:openAngle][i]*mounted:
      fold?[0,1.20,.70,floor||short?1.28:openAngle][i]:0
    const front=x.map((n,k)=>n*cos(tilt)+z[k]*sin(tilt))
    const up=z.map((n,k)=>n*cos(tilt)-x[k]*sin(tilt))
    const spread=abs(dot(front,delta))
    const free=i===0?.105:.108+.075*t+spread*.59+stride*.025*t
    // Temporary ease for the leg passing over the saddle. The two
    // end poses and the resting 52 cm hem stay unchanged.
    const ease=i?mounted*(1-mounted):0
    const rx=free+mounted*([.105,.135,.168,.142][i]-free)+.136*ease
    const ry=i===0?.15:.151+.109*t+max(0,abs(dot(y,delta))-.18)*.52+.13*ease
    const center=i===0?waist:mid
    // Follow the relative height of the left and right legs, especially
    // when the two pedals are 22 cm apart vertically.
    const lateral=y.map((n,j)=>n*ry+z[j]*(i?dot(z,delta)*.60:0))
    if(i&&mounted){
      const half=.5*abs(dot(y,delta))
      const size=half+.109
      for(let j=0;j<3;j++)lateral[j]+=mounted*(delta[j]*size*.5/max(.052,half)-lateral[j])
    }
    const f=[...front.map(n=>n*rx),...lateral,...up.map(n=>n*.38),...center]
    for(let j=0;j<3;j++)f[9+j]+=f[6+j]*t
    palette.push(f)
  }
  mesh(palette,dress.bottomColor,.0)
}

export function createBody28({joint,point,blend,length,hinge,lineFrame,handHeart,bodyAction,restingRoot,loaded25,COLORS,monogram,pedalPoint,gripPoint,face,mesh,skin:skinMesh,add,getShape}){
 const pairs=new Map(),skirts=[]
 const wear=createStudentWear({joint,mesh})
 const {rig:parts,arm}=makeRig40(joint,mesh)
 function style40(actor,pose,female){
   const look=actor.look
   const key=look?null:[female,actor.hair,actor.outfit,actor.color].join('/')
   if(!pose.dress||pose.look!==look||pose.appearance!==key){
     pose.look=look;pose.appearance=key
     pose.dress=materials40(look||normalizeLook(null,{gender:female?'female':'male',hair:actor.hair,outfit:actor.outfit,color:actor.color}))
   }
   return pose.dress
 }
 let lastSweep=0
// Both render paths evaluate exactly the same world-space hand position. Do
// not stretch an arm across the scene while the two players are approaching.
function clasp(actor,peer,t,phase=t*7.8) {
  if(!peer||peer.partner!==actor.id||Math.hypot(actor.x-peer.x,actor.y-peer.y)>1.02||cos((actor.az||0)-(peer.az||0))<.8)return;
  const lead=actor.leading?actor:peer,az=lead.az||0;
  const swing=lead.moving?-.061*sin(phase)*(lead.handSide||1):.008*sin(t*2.4);
  const reach=.103+swing;
  return [(actor.x+peer.x)/2+cos(az)*reach,(actor.y+peer.y)/2+sin(az)*reach,
    (actor.z+peer.z)/2+.842+.018*cos(t*3.9)-.022*((actor.gender==='female')+(peer.gender==='female'))];
}

function student(part,root,actor,pose,time,detail,rig,campus,cut,fine,peer,contact,eye,cast,extra={}) {
  const fixed=!!extra.sheet
  const gear=fine&&!actor.ambient
  const duo=peer&&!actor.pairing&&!peer.pairing?actor.duo:'';
  const bench=duo==='bench',passenger=duo==='ride'&&!actor.leading;
  const hugging=duo==='hug',pic=duo==='picture',faceToFace=hugging||duo==='shake'||duo==='highfive';
  if(bench&&actor.leading)campus.bench(root,actor.handSide);
  if(passenger)root=joint(root,0,0,0,0,peer.lean||0);
  const female=actor.look?actor.look.gender==='female':actor.gender==='female'||(!actor.gender&&actor.ambient&&actor.color%2===1)
  const dress=style40(actor,pose,female)
  const skirt=dress.bottom===2||dress.bottom===3,shorts=dress.bottom===4
  const hips=skirt?[]:null,knees=skirt?[]:null,ankles=skirt?[]:null
  const skin='#ffd9c0',pants=dress.bottomColor;
  const {seed,mounted}=pose
  if(pairs.size&&(time-lastSweep>1||time<lastSweep)){
    for(const [id,p] of pairs)if(time-p.time>3||time<p.time)pairs.delete(id)
    lastSweep=time
  }
  const hand=peer&&(!duo||duo==='hand')&&!actor.pairing&&!peer.pairing&&peer.partner===actor.id
  const shared=hand&&pairedStep33(pairs,actor,peer,time)
  const joined=hand&&clasp(actor,peer,time,shared.phase)
  const phase=joined?shared.phase+(actor.leading?0:PI):pose.phase
  const sport=actor.aim26||actor.shot26;
  const kick=sport==='goal'?(actor.aim26?-.22:.63*Math.sin(2.25*actor.follow26)):0
  const act=sport?'':pic||faceToFace?duo:actor.shuttle?'drive':rig||mounted?'':bodyAction(actor);
  const sleep=act==='sleep', seated=bench||passenger||actor.shuttle||actor.pose==='sit'||actor.pose==='eat';
  const floor=act==='sit'&&!seated;
  if(sleep){
    part(root,-.458,0,.165,1.245,1.063,.379,'#408f9e',.182);
    part(root,.079,0,.206,.239,1.07,.353,'#86c6c7',.109);
    for(const x of [-.812,-.751,-.69])part(root,x,0,.317,.03,.933,.08,cream,.014);
    root=restingRoot(joint,root);
  }
  const strideAmount=seated||sleep||floor?0:1-mounted;
  const gaitPose=joined?shared:pose
  const speed=gaitPose.speed*strideAmount, sprint=gaitPose.sprint*strideAmount;
  const hipX=-.185*mounted, transfer=sin(mounted*PI);
  const air=seated||sleep?0:min(1,max(0,actor.jump||0)*3);
  const breath=fixed?0:sin(time*1.89+seed+.25*sin(time*.62+seed))
  const stride=speed*(1-air), swing=sin(phase)*stride;
  const sofa=actor.inside==='dorm'&&actor.seat?.y>6;
  const standing=sheet40.ankle+sheet40.thigh+sheet40.shin
  const shirtBase=sheet40[female?'female':'male']-sheet40.head-sheet40.neck-sheet40.torso
  const hipHeight=passenger?.87:bench?.563:actor.shuttle?.852:floor?.127:seated?(sofa?.701:(actor.inside==='food'||actor.inside==='rose')?.55:.589):
    standing+(.81-standing)*mounted+.048*transfer-(.052+.06*sprint)*swing*swing-.035*air;
  const ridePitch=mounted*(.385+.027*pose.sprint+.095*pose.braking+.008*cos(2*pose.crank));
  const stair=pose.stair*stride;
  const pitch=hugging?.087:passenger?.097:act==='write'?.143:act==='dine'?.073:act==='laugh'?.101+.053*sin(time*13):act==='cheer'?-.115:floor?-.152:0;
  const bend=act==='stretch'?.102*sin(time*2.38):0;
  const body=joint(root,hipX,0,hipHeight,ridePitch+.055*speed+.14*sprint+pitch+.113*stair,.026*swing+.013*mounted*cos(pose.crank)+bend,-.095*swing);
  const relaxed=(1-speed)*(seated||floor||mounted||sleep?0:1)
  const chest=joint(body,0,0,shirtBase-standing+.002*breath*relaxed,-.007*breath*relaxed,fixed?0:.003*cos(time*1.25+seed)*relaxed)
  // The two shirt bases differ by 8 cm. End the yoke inside the belt
  // instead of letting the waist peek through the white shirt.
  if(!skirt)parts.hips(female?joint(body,0,0,-.046):body,pants,0,1,1,female?.36:.46)
  wear.torso(chest,dress,female,detail)
  parts.belt(chest,pants)
  const collar=joint(chest,0,0,.48)
  parts.neck(collar,skin);if(detail)parts.socket(collar,skin)
  const sharedRain=actor.sharedUmbrella||joined&&actor.umbrella&&peer.umbrella;
  const hands=act==='stamp'?stamp40(part,joint,point,chest,time):(!mounted&&!rig&&((act&&!faceToFace&&!pic)||actor.umbrella)&&(!sharedRain||actor.leading))?
    campus.activity(root,act==='write'?joint(chest,0,0,standing-shirtBase):chest,actor,time,pic?'':act,detail,sharedRain):null;

  for(const s of [-1,1]) {
    // Two-link legs anchor the sneaker to the floor or the pedal. The near
    // leg folds naturally on recovery instead of sliding through the ground.
    const lift=max(0,s*cos(phase))**2*stride*(.132+.121*sprint+.137*Math.abs(stair));
    const pedal=pedalPoint(pose,s);
    const gait=stride*(.42*sin(phase)+.58*2/PI*Math.asin(sin(phase)))
    const footX=kick&&s===-1?kick:passenger?.089:floor?.673:seated?(actor.shuttle?.39:.412):s*(gait*(.304+.091*sprint)+air*.2)+mounted*(pedal[0]-.067);
    const footY=s*(passenger?.203:.09+.077*mounted+.079*transfer+(floor?.067:0));
    const ground=gear&&!mounted&&!seated&&!sleep&&!actor.jump&&!actor.inside&&!kick&&!floor&&typeof extra.heightAt==='function'
    const sole=ground&&extra.distance<5.5?solePose33(root,footX,footY,extra.heightAt):null
    const slopeOffset=sole?sole.z:ground?floorOffset28(root,footX,footY,extra.heightAt):.124*s*swing*stair
    const footZ=kick&&s===-1?.07+.68*kick*kick:passenger?.338:bench?.07:seated?max(.07,hipHeight-.519):.07+lift+slopeOffset+air*(s===1?.117:.171)+mounted*(pedal[2]+.007)+transfer*(s===1?.186:.064);
    const goal=point(root,footX,footY,footZ),hip=point(root,hipX,s*(.09+.012*mounted),hipHeight);
    const pole=[0,1,2].map(i=>root[i]+s*(floor?.52:.073+.21*mounted)*root[i+3]+(floor?.61:0)*root[i+6]);
    const [knee,ankle]=solve40(hip,goal,pole,.38,.36)
    const {upper:thigh,lower:shin}=bends28(root,hip,knee,ankle,.38,1)
    if(cast){cast(hip,knee,.174);cast(knee,ankle,.132)}
    const solePitch=sole?sole.pitch*(1-smooth(lift/.105)):0
    const boot=joint(root,0,0,0,solePitch+lift*.72+.06*mounted*s*cos(pose.crank)+air*(s===1?-.18:.51),0,fixed?0:s*.048)
    boot.splice(9,3,...ankle)
    if(skirt){hips.push(hip);knees.push(knee);ankles.push(ankle)}
    if(skirt||shorts){
      if(shorts)parts.shorts(thigh,pants)
      // The long skirt occludes the entire thigh. Trim hidden sections at
      // the pattern boundary, even when the rider's raised knee folds back.
      if(dress.bottom===2)parts.calf(shin,skin)
      else{parts.thigh(thigh,skin);parts.shin(shin,skin)}
      parts.sock(shin,'#fffefa')
    }else{
      parts.pants(thigh,pants)
      parts.pantLeg(shin,pants)
      if(dress.bottom===1)parts.denim(shin,'#97a8b9')
    }
    wear.shoe(boot,dress,s,detail)
    const shoulder=point(chest,0,s*.21,.42)
    const walking=joint(chest,0,s*.21,.42,
      s*(swing*(.59+.36*sprint)+air*.52),s*(sheet40.abduction+.063*speed+.84*air))
    const elbow=joint(walking,0,0,-.26,-.39*speed-.54*sprint-.21*air)
    let target=point(elbow,0,0,-.24)
    const linked=joined&&s===actor.handSide;
    let grip=mounted||actor.shuttle?'bar':!!(rig||hands?.[s]);
    if(sport==='hoop'){
      const t=actor.follow26||0
      const at=actor.aim26?point(root,.277,s*.123,1.59):point(root,.39,s*.115,1.722)
      target=blend(target,at,actor.aim26?1:min(1,t*1.8))
    }else if(kick)target=point(root,-kick*s*.46,s*(.275+Math.abs(kick)*.45),.899+Math.abs(kick)*.48)
    else if(linked)target=joined;
    else if(floor)target=point(root,-.17,s*.348,.095)
    else if(seated&&!bench&&!passenger&&!actor.shuttle&&!hands?.[s])target=point(root,.246,s*.19,hipHeight+.145)
    else if(hugging)target=point(root,.478,s*.155,s===1?1.278:1.126);
    else if((duo==='highfive'||duo==='shake')&&s===-1){
      const high=duo==='highfive';
      target=[(actor.x+peer.x)/2-.017*root[0],(actor.y+peer.y)/2-.017*root[1],
        (actor.z+peer.z)/2+(high?1.543+.026*sin(time*4):1.074+.044*sin(time*7))];
    }
    else if(passenger)target=point(root,.53,s*.172,1.118);
    else if(bench&&!hands?.[s])target=point(root,.326,s*.128,.632);
    else if(pic&&s!==actor.handSide&&!hands?.[s]){
      target=point(chest,.189,s*.239,.621+.017*sin(time*3));grip='peace';
    }
    else if(pic&&s===actor.handSide){
      if(gear&&hypot(actor.x-peer.x,actor.y-peer.y)<1.02){
        target=[(actor.x+peer.x)*.5+.17*root[0],(actor.y+peer.y)*.5+.17*root[1],(actor.z+peer.z)*.5+1.047]
        grip='photo'
      }else target=point(root,.174,s*.348,1.08)
    }
    else if(act==='peace'&&s===-1){
      target=point(chest,.191,-.245,.55+.018*sin(time*3));grip='peace'
    }
    else if(rig)target=point(rig.root,...(s===1?rig.crank:rig.hand));
    else if(mounted>0)target=blend(target,gripPoint(joint,root,pose,s),mounted);
    else if(hands?.[s])target=hands[s];
    arm(root,chest,s,shoulder,target,skin,act,fine,time,linked,grip,dress,cast,bends28,
      (side,color,t)=>handHeart(part,chest,side,color,t))
  }
  if(skirt){
    const k=Number(dress.bottom===3)
    skirts[k]??=skinMesh(drapeShape(!!k))
    drape(skirts[k],root,chest,hips,knees,ankles,dress,stride,floor,seated,mounted)
  }
  if(!seated&&!sleep&&duo!=='ride'&&!hugging){
    const pack=wear.bag(chest,dress,detail)
    if(actor.parcel||actor.charm)campus.accessories(pack,actor,time,swing);
    if(actor.umbrella&&((act&&!pic)||mounted||rig))campus.umbrella(pack,time,detail,true);
  }
  const nod=extra.mouth&&!(act||sleep)?.018*sin(time*6.8)*extra.mouth:act==='write'?.265:act==='dine'||act==='eat'?.086+.089*cos(time*6):act==='laugh'?-.17:0;
  const glance=fixed?0:hugging?.38:!act&&!speed&&!seated&&!joined?.19*sin(time*.87+seed)*max(0,cos(time*.52+seed)):0
  const head=joint(chest,0,hugging?.079:0,.74,-.11*sprint+.016*breath-.87*ridePitch+nod,
    -.035*swing-.46*pose.lean,glance+.067*swing+.54*pose.turn+(sleep?.318:joined?.087*actor.handSide:0))
  const closure=fixed?0:sleep||act==='laugh'?1:eyelid33(time,seed)
  const blink=closure>(gear?.91:.55)
  const vx=eye[0]-head[9],vy=eye[1]-head[10],vz=eye[2]-head[11];
  const back=vx*head[0]+vy*head[1]+vz*head[2]<-.74*Math.hypot(vx,vy,vz)*Math.hypot(...head.slice(0,3));
  if(cast){cast(point(chest),point(chest,0,0,.433),.39);cast(point(head,0,0,-.075),point(head,0,0,.106),.398)}
  face(part,cut,head,female,skin,dress,blink,!!duo||['peace','stamp','laugh','heart','cheer','wave'].includes(act),detail,fine,time,swing,back,closure,extra.mouth,ridePitch)

}

  return {student,clasp}
}
