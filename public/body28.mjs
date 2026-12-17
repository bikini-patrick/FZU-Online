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

export function createBody28({joint,point,blend,length,hinge,lineFrame,handHeart,bodyAction,restingRoot,loaded25,COLORS,monogram,pedalPoint,gripPoint,face,mesh,skin:skinMesh,add,getShape}){
 const lod=[],pairs=new Map()
 let lastSweep=0
 function wardrobe(tier){
   if(!mesh||!skinMesh)return null
   if(!lod[tier]){
     const raw=bodyShapes28(tier,getShape)
     // Taper into the jaw, widen into the collar, and darken under the chin.
   raw.neck33=rings('neck33','skin',[
     [0,.069,.072,-.011],[.028,.063,.061,-.009],[.063,.055,.051,-.006],
     [.092,.054,.049,-.002],[.124,.058,.053,.001],[.169,.059,.055,.004]
   ],16,null,(a,z)=>[1,1,.7+.22*sin(PI*z/.169)-.094*max(0,cos(a))*smooth((z-.07)/.06)])
   lod[tier]=Object.fromEntries(Object.entries(raw).map(([k,g])=>[k,g.joints?skinMesh(g):mesh(g)]))
   }
   return lod[tier]
 }
 function gestureHand(wardrobe,part,lower,fore,target,root,s,female,skin,act,t,linked,grip,extended,salute,nails){
   const size=female?.918:1
   const shake=act==='shake'&&s===-1,peace=grip==='peace',wave=act==='wave'
   const photo=grip==='photo',paired=linked||photo
   const open=extended||peace
   const hold=paired||shake||grip&&!open&&!['clap','sleep','sit','laugh','hug'].includes(act)
   const flat=act==='clap'||act==='hug'||salute
   let palm
   if(paired){
     palm=joint(root,0,0,0,-.12,0,s*1.49)
     if(linked){
     // A palm pad on either side of the shared target keeps the connected-hand
     // distance stable across peers and while the walking cycle reverses.
     const contact=joint(root,0,0,0,-.18,0,s*.14)
     for(let i=0;i<3;i++)contact[i+9]=target[i]
     part(contact,0,-s*.014,0,.086,.048,.087,skin,-1)
     }
   }else if(peace||extended&&!salute){
     palm=joint(root,0,0,0,.01,PI+(wave?.35*sin(12*t):peace?-.08*s:.12*s),s*.055)
   }else if(salute)palm=joint(root,0,0,0,.02,PI*.5,.07)
   else if(shake)palm=joint(root,0,0,0,-PI/2,0,s*.4)
   else if(grip==='bar')palm=joint(joint(root,0,0,0,-1.52,0,s*.07),0,0,0,0,0,PI)
   else if(hold)palm=joint(lower,0,0,0,-.14,0,-s*.69)
   else palm=joint(lower,0,0,0,-.035,0,-s*1.28)
   for(let i=0;i<3;i++)palm[9+i]=target[i]-(paired?.018*s*root[3+i]:0)+(grip==='bar'?.027*root[6+i]-.026*root[i]:0)
   const foreSize=fore/.30
   const stem=joint(lower,0,0,-fore)
   wardrobe.palm28([palette(stem,0,size,size,foreSize),palette(palm,0,size,size,size)],skin,.022)
   for(let k=0;k<5;k++){
     const thumb=!k,up=peace&&(k===1||k===2)
     const closed=hold||peace&&!up
     const amount=thumb?(closed?.58:.16):closed?(paired?.69:grip==='bar'?.97:.89):flat?.065:open?.026:.14+(k-1)*.052
     const base=thumb?[.015,.027*s,-.002]:[.001,spread[k]*s,-knuckles[k]]
     const d=k===0?1.16:k===4?.88:1
     const tip=digits[k]/.075*size
     const angle=thumb?(closed?.25:.67)*s:up?(k===1?.255:-.28)*s:closed||salute?0:(open?.13:.036)*(2.5-k)*s
     const f0=joint(palm,base[0]*size,base[1]*size,base[2]*size,-amount,angle)
     const f1=joint(f0,0,0,-.031*tip,-amount*(thumb?.41:1.18),thumb?-.34*s:0)
     const f2=joint(f1,0,0,-.023*tip,-amount*.73)
     wardrobe.digit28([palette(f0,0,d*size,d*size,tip),palette(f1,.031,d*size,d*size,tip),palette(f2,.054,d*size,d*size,tip)],skin,.022)
     if(nails&&!closed)part(f2,-.007*d*size,0,-.011*tip,.002,.009*d*size,.012*tip,'#f6d2bf',.0009,.08)
   }
 }


function arm(part,cut,root,chest,s,a,target,hue,skin,female,act,detail,t,linked,grip,outfit,cast,gear,nails) {
  const heart=act==='heart',salute=act==='salute'&&s===-1;
  const extended=act==='highfive'&&s===-1||act==='stretch'||act==='wave'&&s===-1||act==='cheer'||salute;
  const flex=heart||salute||act==='laugh'||act==='clap';
  const pole=[0,1,2].map(i=>root[i]*(-.61)+(flex?1.3:linked?.055:.45)*root[i+3]*s-root[i+6]*(linked?.32:1.0));
  const elbows=loaded25?.bones;
  const upperArm=elbows?elbows['Shoulder.L'][2]-elbows['Forearm.L'][2]:.3
  const elbow=hinge(a,target,pole,upperArm*(female?.95:1.01));
  const rig=gear&&bends28(chest,a,elbow,target,.3,female?.9:1)
  const upper=rig?.upper??lineFrame(a,elbow),lower=rig?.lower??lineFrame(elbow,target);
  const len=length(a,elbow), fore=length(elbow,target);
  if(cast){cast(a,elbow,.126);cast(elbow,target,.097)}
  const r=female?.061:.069, sleeve=outfit===1?ink:outfit===2?hue:female?hue:cream;
  if(gear){
    gear.sleeve28(rig.bones,sleeve,.021)
    if(extended||salute||act==='picture'||act==='hug'){
      const seam=joint(chest,-.002,s*(female?.152:.168),female?.415:.431)
      part(seam,0,0,0,.144,.152,.124,sleeve,-1)
    }
  }else{
  cut.leg(upper,sleeve,r,r,len);
  part(upper,0,0,.015,1.995*r,2*r,1.87*r,sleeve,-1);
  part(lower,0,0,.004,1.72*r,1.74*r,1.78*r,sleeve,-1);
  cut.leg(lower,sleeve,r*.87,r*.87,fore*.823);
  }
  const cuff=gear?.823:.794
  part(lower,0,0,-cuff*fore,1.51*r,1.51*r,.058,female?cream:hue,-2);
  if(detail){
    part(lower,0,0,-cuff*fore+.019,1.567*r,1.567*r,.008,ink,-2)
    if(gear)part(lower,0,0,-cuff*fore+.011,1.565*r,1.565*r,.004,female?hue:cream,-2)
    part(joint(upper,0,0,-.55*len,.054),0,0,0,1.953*r,1.95*r,.017,female?cream:hue,-2);
    part(joint(upper,0,0,-.62*len,.054),0,0,0,1.918*r,1.928*r,.009,female?cream:hue,-2);
  }
  if(gear&&!heart)return gestureHand(gear,part,lower,fore,target,root,s,female,skin,act,t,linked,grip,extended,salute,nails)
  part(lower,0,0,-.923*fore,.062,.058,.097,skin,-1);
  if(heart)return handHeart(part,chest,s,skin,t);
  if(act==='shake'&&s===-1){
    const q=joint(root,0,0,0,-.19,0,.093);
    for(let i=0;i<3;i++)q[9+i]=target[i];
    part(q,0,-.012,0,.121,.061,.083,skin,-1);
    for(let i=0;i<4;i++)part(q,.042,.009,.023-.016*i,.049,.062,.016,skin,-1);
    part(q,.021,-.012,.039,.069,.035,.025,skin,-1);
    return;
  }
  if(act==='picture'&&grip==='peace'){
    const q=joint(root,0,0,0,-.055,0,s*.1);
    for(let i=0;i<3;i++)q[9+i]=target[i];
    part(q,0,0,0,.051,.078,.105,skin,-1);
    for(const k of [-1,1]){
      part(joint(q,0,.022*k,.044,0,-.25*k),0,0,.026,.018,.018,.082,skin,-1);
      part(q,.014,.016*k,-.012,.031,.023,.052,skin,-1)
    }
    return;
  }
  if(salute){
    const q=joint(chest,.092,-.116,.711,-.06,.11);
    part(q,0,0,0,.059,.103,.039,skin,-1);
    for(let i=0;i<4;i++)part(q,.023-i*.014,.06,.004,.013,.089-i*.006,.014,skin,-1);
    return;
  }
  if(extended){
    const q=joint(root,0,0,0,0,act==='wave'?.35*sin(12*t):.19*s);
    for(let i=0;i<3;i++)q[i+9]=target[i];
    part(q,0,0,0,.043,.081,.099,skin,-1);
    for(let i=0;i<4;i++){
      const d=i-1.5;
      part(joint(q,0,d*.018,.031,0,-.127*d),0,0,.029,.017,.016,.077-.009*d*d,skin,-1);
    }
    part(joint(q,.008,-.039*s,.008,0,.65*s),0,0,0,.024,.026,.074,skin,-1);
    return;
  }
  if(linked){
    const q=joint(root,0,0,0,-.18,0,s*.14);
    for(let i=0;i<3;i++)q[i+9]=target[i];
    part(q,0,-s*.014,0,.086,.048,.087,skin,-1);
    for(let i=0;i<4;i++)part(q,.031-i*.019,s*.008,-.029,.019,.056,.043,skin,-1);
    part(q,.032,s*.008,.027,.032,.059,.033,skin,-1);
    return;
  }
  const l=grip?.86:1;
  part(lower,0,0,-fore,.067,.074,.113*l,skin,-1);
  if(!detail)return;
  part(lower,.026,0,-fore+.003,.03,.062,.045,skin,-1);
  for(let i=0;i<4;i++)part(lower,.003,(i-1.5)*.015,-fore-.042*l,.039,.016,.052*l,skin,-1);
}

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
  const tier=extra.tier===2?2:extra.tier===1?1:0
  const gear=fine&&!actor.ambient?wardrobe(tier):null
  const nails=!!gear&&tier>0&&hypot(eye[0]-root[9],eye[1]-root[10])<3.3
  const duo=peer&&!actor.pairing&&!peer.pairing?actor.duo:'';
  const bench=duo==='bench',passenger=duo==='ride'&&!actor.leading;
  const outfit=actor.outfit||0, sporty=outfit===1,casual=outfit===2;
  const hugging=duo==='hug',pic=duo==='picture',faceToFace=hugging||duo==='shake'||duo==='highfive';
  if(bench&&actor.leading)campus.bench(root,actor.handSide);
  if(passenger)root=joint(root,0,0,0,0,peer.lean||0);
  const female=actor.gender==='female'||(!actor.gender&&actor.role==='npc'&&actor.color%2===1);
  const hue=actor.mint?'#16c6d4':COLORS[actor.color]||COLORS[0];
  const skin=female?'#ffceb0':'#f3b58e', pants=casual?'#5675a0':sporty?'#1c273a':female?'#45648a':'#26364f';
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
  const breath=sin(time*1.89+seed+.25*sin(time*.62+seed))
  const stride=speed*(1-air), swing=sin(phase)*stride;
  const sofa=actor.inside==='dorm'&&actor.seat?.y>6;
  const bones=loaded25?.bones
  const standing=female?.855:(bones?.Pelvis[2]??.918), limb=(standing-(bones?.['Foot.L'][2]??.099))*.5;
  const hipHeight=passenger?.87:bench?.563:actor.shuttle?.852:floor?.127:seated?(sofa?.701:(actor.inside==='food'||actor.inside==='rose')?.55:.589):
    standing+(.81-standing)*mounted+.048*transfer-(.052+.06*sprint)*swing*swing-.035*air;
  const ridePitch=mounted*(.385+.027*pose.sprint+.095*pose.braking+.008*cos(2*pose.crank));
  const stair=pose.stair*stride;
  const pitch=hugging?.087:passenger?.097:act==='write'?.143:act==='dine'?.073:act==='laugh'?.101+.053*sin(time*13):act==='cheer'?-.115:floor?-.152:0;
  const bend=act==='stretch'?.102*sin(time*2.38):0;
  const body=joint(root,hipX,0,hipHeight,ridePitch+.055*speed+.14*sprint+pitch+.113*stair,.026*swing+.013*mounted*cos(pose.crank)+bend,-.095*swing);
  const relaxed=(1-speed)*(seated||floor||mounted||sleep?0:1)
  const chest=joint(body,0,0,(loaded25?.idle(time+seed)??0)+.0028*breath*relaxed,-.009*breath*relaxed,.004*cos(time*1.25+seed)*relaxed)
  const scale=female?.914:1, height=female?.966:1;
  part(body,0,0,-.041,.173,.284,.147,pants,.068);
  if(gear)gear.jacket28(chest,sporty?ink:casual?cream:hue,.021,scale,scale,height)
  else cut.jacket(chest,sporty?ink:casual?cream:hue,scale,scale,height);
  if(sporty){
    for(const s of [-1,1]){
      const panel=joint(chest,-.003,.175*s*scale,.22*height,0,-.012*s)
      part(panel,0,0,0,.155,.036,.427,hue,.018)
      if(detail)for(let i=0;i<2;i++)part(joint(chest,.105,.075*s,.338+.023*i,0,.38*s,.305*s),0,0,0,.043,.189,.018,i?hue:cream,.009)
    }
  }
  if(casual){
    part(chest,-.105,0,.45,.168,.346,.156,hue,-1)
    for(const s of [-1,1]){
      part(joint(chest,.124*scale,.037*s,.391,0,.11*s),0,0,0,.019,.012,.178,hue,.006)
      part(chest,.132*scale,.046*s,.296,.016,.012,.024,gold,.006)
    }
    part(chest,.118*scale,0,.117,.032,.205,.109,hue,.016)
    part(chest,.135*scale,0,.117,.01,.148,.079,ink,.004)
    monogram(part,joint(chest,.14*scale,0,.117),.006,0,.053)
  }
  cut.hem(joint(chest,0,0,-.033),ink,.14*scale,.194*scale,.031);
  cut.hem(joint(chest,0,0,-.042),cream,.141*scale,.195*scale,.005);
  if(gear)gear.neck33(joint(chest,0,0,.48*height),skin,.018,scale,scale,height)
  else part(chest,0,0,.54*height,.11,.105,.188,skin,-2);
  part(chest,-.017,0,.498*height,.256*scale,.279*scale,.108,casual||sporty?hue:female?cream:ink,-1);
  part(chest,.058,0,.482*height,.124,.157,.057,cream,-1);
  for(const s of [-1,1]){
    part(joint(chest,-.086,s*.077,.457*height,0,s*.19),0,0,0,.151,.173,.131,female?cream:hue,-1);
    if(!detail)continue;
    if(outfit!==0)continue;
    const collar=joint(chest,.081,s*.072,.47*height,0,-.58*s);
    part(collar,0,0,0,.072,.063,.127,female?cream:ink,-1);
    const pocket=joint(chest,.109*scale,s*.096*scale,.107,-.123,.4*s,-.48*s);
    part(pocket,0,0,0,.011,.016,.128,ink,.005);
    part(pocket,.005,s*.009,0,.011,.007,.133,cream,.003);
  }
  if(detail&&!casual){
    for(const [z,offset,pitch] of [[.053,.13,-.126],[.153,.122,.007],[.255,.129,.07],[.353,.131,-.044],[.438,.116,-.29]]){
      const zip=joint(chest,offset*scale,0,z*height,pitch);
      part(zip,0,0,0,.012,.015,.109*height,ink,.004);
      part(zip,.006,0,0,.006,.006,.109*height,cream,.002);
    }
    part(chest,.13*scale,0,.404*height,.023,.019,.043,gold,.005,.14);
    const patch=joint(chest,(sporty?.111:.122)*scale,.071*scale,(sporty?.419:.345)*height,.019,0,.284);
    part(patch,0,0,0,.014,.063,.073,ink,-1);
    monogram(part,patch,.01,0,.044);
  }
  const sharedRain=actor.sharedUmbrella||joined&&actor.umbrella&&peer.umbrella;
  const hands=(!mounted&&!rig&&((act&&!faceToFace&&!pic)||actor.umbrella)&&(!sharedRain||actor.leading))?
    campus.activity(root,chest,actor,time,pic?'':act,detail,sharedRain):null;

  for(const s of [-1,1]) {
    // Two-link legs anchor the sneaker to the floor or the pedal. The near
    // leg folds naturally on recovery instead of sliding through the ground.
    const lift=max(0,s*cos(phase))**2*stride*(.132+.121*sprint+.137*Math.abs(stair));
    const pedal=pedalPoint(pose,s);
    const gait=stride*(.42*sin(phase)+.58*2/PI*Math.asin(sin(phase)))
    const footX=kick&&s===-1?kick:passenger?.089:floor?.673:seated?(actor.shuttle?.39:.412):s*(gait*(.304+.091*sprint)+air*.2)+mounted*(pedal[0]-.067);
    const footY=s*(passenger?.203:.099+.077*mounted+.079*transfer+(floor?.067:0));
    const ground=gear&&!mounted&&!seated&&!sleep&&!actor.jump&&!actor.inside&&!kick&&!floor&&typeof extra.heightAt==='function'
    const sole=ground&&extra.distance<5.5?solePose33(root,footX,footY,extra.heightAt):null
    const slopeOffset=sole?sole.z:ground?floorOffset28(root,footX,footY,extra.heightAt):.124*s*swing*stair
    const footZ=kick&&s===-1?.103+.72*kick*kick:passenger?.338:bench?.103:seated?max(.104,hipHeight-.36):.103+lift+slopeOffset+air*(s===1?.117:.171)+mounted*(pedal[2]+.007)+transfer*(s===1?.186:.064);
    const ankle=point(root,footX,footY,footZ), hip=point(root,hipX,s*(.091+.012*mounted),hipHeight);
    const pole=[0,1,2].map(i=>root[i]+s*(floor?.52:.073+.21*mounted)*root[i+3]+(floor?.61:0)*root[i+6]);
    const knee=hinge(hip,ankle,pole,limb);
    const thigh=lineFrame(hip,knee),shin=lineFrame(knee,ankle);
    if(cast){cast(hip,knee,.174);cast(knee,ankle,.132)}
    const solePitch=sole?sole.pitch*(1-smooth(lift/.105)):0
    const boot=joint(root,footX,footY,footZ,solePitch+lift*1.04+.06*mounted*s*cos(pose.crank)+air*(s===1?-.18:.51),0,s*.048);
    if(contact&&!floor&&!mounted&&!seated&&!sleep&&footZ-(ground?slopeOffset:0)<.24)
      add(contact,joint(root,footX,footY,.016+(ground?slopeOffset:0),solePitch),.045,0,0,.456,.231,.01,'#14172c',0,.65*max(.0,1.-(footZ-.103-(ground?slopeOffset:0))*7.));
    const r=female?.077:.085;
    if(gear){
      const legs=bends28(root,hip,knee,ankle,.41,r/.085)
      gear.pants28(legs.bones,pants,.018)
      gear.shoe28(boot,cream,.052)
    }else{
    cut.leg(thigh,pants,r*1.06,r,length(hip,knee));
    cut.leg(shin,pants,r*.847,r*.84,length(knee,ankle)*.91);
    part(shin,0,0,.009,r*1.7,r*1.7,.15,pants,-1);
    part(boot,.043,0,-.038,.275,.137,.116,cream,.052);
    }
    part(boot,0,0,.024,.109,.112,.115,cream,-2);
    part(boot,.044,0,-.083,.286,.141,.04,ink,.019);
    part(boot,.044,0,-.068,.288,.145,.031,cream,.015);
    part(boot,-.063,0,-.018,.058,.134,.063,hue,.027);
    if(detail){
      part(shin,0,0,-.875*length(knee,ankle),.122,.119,.048,ink,-2);
      part(joint(boot,.021,s*.064,-.031,.38),0,0,0,.107,.014,.024,hue,.006);
      part(boot,.034,0,.009,.114,.09,.042,'#a6b4c9',-1);
      for(let j=0;j<3;j++){
        const lace=joint(boot,.024+.023*j,0,.031-.006*j,0,0,gear?.15*(j%2?1:-1):0)
        part(lace,0,0,0,.01,.078,.009,cream,.004);
        if(gear)for(const side of [-1,1])part(lace,0,side*.039,-.004,.013,.012,.01,ink,-1)
      }
      if(gear){
        part(boot,-.087,0,-.013,.015,.036,.061,ink,.005)
        part(boot,-.095,0,-.01,.008,.027,.014,cream,.002)
        for(let j=0;j<5;j++)part(boot,-.026+.028*j,s*.07,-.077,.008,.006,.018,'#7789a2',.002)
      }
    }

    const pivot=bones?.[s===1?'Shoulder.L':'Shoulder.R']
    const shoulder=point(chest,pivot?.[0]??-.002,(pivot?.[1]??s*.194)*scale,(pivot?pivot[2]-bones.Chest[2]:.431)*height);
    const walking=joint(chest,-.002,s*.194*scale,.431*height,
      s*(swing*(.59+.36*sprint)+air*.52)-.099,s*(.101+.063*speed+.84*air));
    const elbow=joint(walking,0,0,female?-.284:-.30,-.148-.39*speed-.54*sprint-.21*air);
    let target=point(elbow,0,0,female?-.282:-.298);
    const linked=joined&&s===actor.handSide;
    let grip=mounted||actor.shuttle?'bar':!!(rig||hands?.[s]);
    if(sport==='hoop'){
      const t=actor.follow26||0
      const at=actor.aim26?point(root,.277,s*.123,1.59):point(root,.39,s*.115,1.722)
      target=blend(target,at,actor.aim26?1:min(1,t*1.8))
    }else if(kick)target=point(root,-kick*s*.46,s*(.275+Math.abs(kick)*.45),.899+Math.abs(kick)*.48)
    else if(linked)target=joined;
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
    else if(rig)target=point(rig.root,...(s===1?rig.crank:rig.hand));
    else if(mounted>0)target=blend(target,gripPoint(joint,root,pose,s),mounted);
    else if(hands?.[s])target=hands[s];
    arm(part,cut,root,chest,s,shoulder,target,hue,skin,female,act,detail,time,linked,grip,outfit,cast,gear,nails);
    if(detail&&!seated&&!sleep&&!hugging&&duo!=='ride'){
      const strap=joint(chest,0,s*.132*scale,.377*height,.014,-s*.109);
      part(strap,-.01,0,.079,.243,.049,.072,ink,.025);
      part(strap,.088,0,-.03,.042,.052,.226,ink,.019);
      part(strap,.11,0,-.068,.013,.05,.049,'#738699',.006,.17);
      part(joint(strap,.066,s*.002,-.177,.443),0,0,0,.038,.048,.161,ink,.014);
      part(joint(strap,-.009,s*.031,-.248,.89,.354*s),0,0,0,.033,.038,.18,ink,.014);
    }
  }
  if(!seated&&!sleep&&duo!=='ride'&&!hugging){
    // Shoulder straps constrain the pack. A damped, lagged lateral and
    // vertical response gives the load inertia without drifting off the torso.
    const lag=sin(phase-.43)*stride
    const pack=joint(chest,(bones?.Bag[0]??-.194)-.006*stride,.014*lag,.237+.017*stride*cos(phase*2-.56)+.002*breath,-.055-.047*lag,.043*lag);
    if(gear){
      for(const sign of [-1,1]){
        part(pack,-.098,sign*.149,.014,.015,.012,.267,'#5b7191',.005)
        part(pack,-.031,sign*.045,.221,.045,.021,.069,ink,.008)
      }
      part(pack,-.035,0,.25,.043,.099,.018,ink,.008)
      for(let j=0;j<9;j++)part(pack,-.13,-.096+.024*j,.087,.008,.006,.012,'#f4cc88',.003,.16)
      for(let j=0;j<6;j++)part(pack,-.15,-.085+.034*j,-.135,.006,.019,.005,'#ffeac2',.002)
    }
    part(pack,0,0,0,.189,.333,.435,ink,.086);
    part(pack,-.053,0,0,.121,.316,.392,denim,.055);
    part(pack,-.109,0,-.055,.059,.296,.242,ink,.027);
    part(pack,-.123,0,-.052,.053,.259,.217,hue,.025);
    monogram(part,pack,-.154,-.05,.119);
    if(detail){
      part(pack,-.114,0,.086,.029,.247,.017,gold,.008);
      part(pack,-.128,-.094,.062,.019,.019,.058,gold,.009,.22);
      part(pack,-.114,0,.132,.017,.103,.032,ink,.008);
      part(pack,-.122,0,.132,.013,.071,.011,cream,.006);
      part(pack,-.011,.168,-.041,.081,.072,.159,'#79d8ec',.036,.12);
      part(pack,-.011,.168,.043,.057,.051,.037,cream,.017);
      part(pack,-.011,.168,-.095,.112,.087,.112,ink,.041);
    }
    if(actor.parcel||actor.charm)campus.accessories(pack,actor,time,swing);
    if(actor.umbrella&&((act&&!pic)||mounted||rig))campus.umbrella(pack,time,detail,true);
  }
  const nod=extra.mouth&&!(act||sleep)?.018*sin(time*6.8)*extra.mouth:act==='write'?.265:act==='dine'||act==='eat'?.086+.089*cos(time*6):act==='laugh'?-.17:0;
  const glance=hugging?.38:!act&&!speed&&!seated&&!joined?.19*sin(time*.87+seed)*max(0,cos(time*.52+seed)):0
  const head=joint(chest,bones?.Head[0]??.012,hugging?.079:0,female?.673:bones?bones.Head[2]-bones.Chest[2]:.692,-.035-.11*sprint+.016*breath-.87*ridePitch+nod,
    -.035*swing-.46*pose.lean,glance+.067*swing+.54*pose.turn+(sleep?.318:joined?.087*actor.handSide:0));
  const closure=sleep||act==='laugh'?1:eyelid33(time,seed)
  const blink=closure>(gear?.91:.55)
  const vx=eye[0]-head[9],vy=eye[1]-head[10],vz=eye[2]-head[11];
  const back=vx*head[0]+vy*head[1]+vz*head[2]<-.74*Math.hypot(vx,vy,vz);
  if(cast){cast(point(chest),point(chest,0,0,.433),.39);cast(point(head,0,0,-.075),point(head,0,0,.083),.242)}
  face(part,cut,head,female,skin,hue,blink,!!duo||['laugh','heart','cheer','wave'].includes(act),detail,fine,time,swing,back,actor.hair,closure?{...extra,closure}:extra);
}

  return {student,clasp}
}
