import {section,facet} from './sheetMesh.mjs'

// Metric pivots, independent of camera FOV and the (older) accessory packs.
// The shirt is tucked under the waistband. Its cut length is not added to
// the inseam. The ankle pivot sits inside the 9 cm shoe.
export const sheet40=Object.freeze({
  female:1.60,male:1.68,head:.40,neck:.06,shoulders:.42,torso:.48,waist:.30,
  upper:.26,fore:.24,hand:.14,thigh:.38,shin:.36,ankle:.07,abduction:8*Math.PI/180
})
const {abs,sqrt,min,max,hypot,cos,sin}=Math
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
const unit=v=>{const n=hypot(...v)||1;return v.map(x=>x/n)}
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
export function solve40(a,end,pole,u,v){
  const delta=sub(end,a),d=max(.0001,hypot(...delta))
  const b=delta.map(x=>x/d),axis=dot(pole,b)
  let normal=pole.map((x,i)=>x-axis*b[i])
  if(hypot(...normal)<1e-7)normal=cross(b,abs(b[2])<.97?[0,0,1]:[1,0,0])
  const q=unit(normal),span=min(u+v,max(abs(u-v)+.0001,d))
  const at=(span*span+u*u-v*v)/(2*span),off=sqrt(max(0,u*u-at*at))
  return [a.map((x,i)=>x+at*b[i]+off*q[i]),a.map((x,i)=>x+b[i]*span)]
}

// Local -Z points down the bone. Adjacent bevel rings tuck just past each
// pivot so the exposed edge cannot separate when a limb bends.
export function bind40(){
  const shapes={}
  const make=(key,rows,n=8,power=1)=>shapes[key]=section('bind40-'+key,rows,n,{power})
  make('neck',[[0,.046,.046],[.006,.05,.05],[.055,.05,.05],[.06,.047,.047]],10)
  // The socket continues inside the jaw, above the visible six-centimetre neck.
  make('socket',[[.052,.047,.047],[.078,.05,.05],[.106,.045,.044]],10)
  make('arm',[[-.279,.022,.021],[-.26,.037,.037],[-.19,.044,.044],[-.08,.045,.045],[.012,.04,.04],[.025,.024,.024]])
  make('fore',[[-.247,.022,.023],[-.227,.026,.025],[-.17,.029,.028],[-.057,.04,.04],[0,.036,.036],[.018,.023,.022]])
  make('short',[[-.13,.061,.063],[-.116,.066,.067],[-.059,.066,.068],[.019,.063,.066],[.045,.044,.048],[.055,.015,.019]])
  make('edge',[[-.131,.061,.064],[-.129,.065,.067],[-.126,.066,.068],[-.113,.068,.069],[-.11,.068,.069],[-.106,.067,.068]])
  make('sleeve',[[-.28,.041,.041],[-.25,.052,.052],[-.08,.069,.066],[.023,.068,.068],[.048,.043,.043],[.053,.02,.02]])
  make('sleeveFore',[[-.238,.034,.034],[-.212,.041,.041],[-.196,.048,.048],[-.075,.052,.052],[0,.051,.051],[.024,.033,.033]])
  make('stripe',[[-.006,.069,.068],[.006,.069,.068]])
  make('palm',[[-.087,.026,.011],[-.067,.032,.017],[-.043,.032,.019],[-.012,.024,.019],[.009,.025,.022]],8,.72)
  make('finger',[[-.068,.0032,.004],[-.064,.0066,.0067],[-.034,.0076,.008],[.004,.0078,.0085]],5)
  make('grip',[[-.048,.022,.019],[-.035,.037,.027],[.006,.039,.033],[.03,.027,.028],[.039,.021,.016]],8,.7)
  make('thigh',[[-.399,.03,.033],[-.38,.049,.049],[-.26,.055,.056],[-.089,.065,.065],[.003,.063,.063],[.025,.042,.041]])
  make('shin',[[-.362,.032,.032],[-.306,.035,.034],[-.212,.037,.037],[-.108,.05,.05,-.006],[-.024,.045,.044],[.02,.04,.041]])
  make('calf',[[-.362,.032,.032],[-.304,.035,.034],[-.212,.037,.037],[-.116,.05,.05,-.006],[-.070,.044,.044,-.003],[-.041,.030,.031,-.002]])
  make('sock',[[-.36,.038,.037],[-.27,.04,.04],[-.261,.042,.043],[-.239,.042,.043],[-.234,.04,.041]])
  make('pants',[[-.403,.054,.054],[-.38,.066,.066],[-.24,.071,.07],[-.066,.081,.077],[.023,.077,.077],[.068,.059,.052]],8,.86)
  make('pantLeg',[[-.356,.05,.05],[-.345,.056,.056],[-.315,.057,.057],[-.309,.055,.055],[-.296,.056,.056],[-.181,.061,.06],[-.12,.064,.064],[.008,.062,.062],[.027,.039,.039]],8,.82)
  make('shorts',[[-.27,.075,.078],[-.255,.081,.081],[-.106,.087,.083],[.014,.083,.082],[.046,.069,.062]],8,.74)
  make('denim',[[-.348,.057,.057],[-.34,.059,.059],[-.301,.06,.06]])
  make('hips',[[-.08,.068,.115],[-.035,.105,.158],[.008,.106,.16],[.107,.105,.152],[.13,.103,.149]],12,.85)
  make('belt',[[.105,.109,.151],[.11,.111,.154],[.145,.11,.153],[.15,.103,.15]],12,.82)
  // Use the garment's own rings as the seam edges. Dyes still multiply all
  // vertices and the cuffs, creases and pocket remain in the base draw call.
  function stitch(key,rows,rim=0,n=8){
    const g=shapes[key],rgb=[]
    for(const row of rows)for(let i=0;i<n;i++){
      const shade=row*(1-rim*abs(sin(i*2*Math.PI/n)))
      rgb.push(shade,shade,shade)
    }
    g.tint=new Float32Array(rgb)
  }
  stitch('short',[.78,.86,.99,1,.98,1.02],.055)
  stitch('edge',[.6,.72,1.08,1.08,.8,.74])
  stitch('belt',[.65,.79,.87,.71],0,12)
  stitch('pants',[.74,.92,1.08,1.02,.96,.85],.18)
  stitch('pantLeg',[.72,.97,.99,.75,.92,1.07,1.08,.92,.81],.15)
  stitch('sock',[.76,.95,.82,1,.8])
  const trouser=shapes.pants
  const pocket=facet('pocket',[
    [-.068,-.039,-.094],[-.082,0,-.094],[-.068,.039,-.094],
    [-.065,-.037,-.151],[-.077,0,-.174],[-.065,.037,-.151],
    [-.068,-.039,-.103],[-.082,0,-.103],[-.068,.039,-.103]
  ],[[0,1,6],[6,1,7],[7,1,8],[8,1,2],[6,7,3],[3,7,4],[4,7,8],[4,8,5]])
  const offset=trouser.vertices.length/6
  trouser.indices=new Uint16Array([...trouser.indices,...pocket.indices.map(i=>i+offset)])
  trouser.vertices=new Float32Array([...trouser.vertices,...pocket.vertices])
  trouser.tint=new Float32Array([...trouser.tint,...[.55,.62,.55,.83,.92,.83,.79,.85,.79].flatMap(t=>[t,t,t])])
  return shapes
}

export function makeRig40(joint,mesh){
  const rig=Object.fromEntries(Object.entries(bind40()).map(([name,g])=>[name,mesh(g)]))
  function glove(base,forearm,s,skin,act,grip,linked,wrist,contact,detail){
    const peace=grip==='peace'
    const holding=!peace&&(linked||grip==='bar'||grip==='photo'||act==='shake'||act==='drive'||act==='stamp'||act==='dine')
    if(holding){
      const frame=joint(base,0,0,0,0,0,s*.2)
      frame.splice(9,3,...contact)
      rig.grip(frame,skin)
      return
    }
    const open=peace||act==='wave'&&s<0||act==='highfive'&&s<0||act==='cheer'||act==='stretch'||act==='salute'&&s<0
    let frame
    if(open){
      frame=joint(base,0,0,0,Math.PI,0,s*1.37)
      frame.splice(9,3,...wrist)
    }else{
      frame=joint(forearm,0,0,0,0,0,s*.48)
      frame.splice(9,3,...wrist)
    }
    rig.palm(frame,skin)
    if(!detail){rig.palm(joint(frame,0,0,-.052),skin,0,.8,.84,1);return}
    for(let j=0;j<4;j++){
      const bent=peace&&j<2
      const tilt=peace?(j===3?-.24:.22):-(j-1.5)*.043
      const t=joint(frame,(j-1.5)*.015,0,-.072,tilt,bent?1.49*s:.094*s)
      rig.finger(t,skin,0,.96,1,[.74,.94,1,.91][j])
    }
    rig.finger(joint(frame,.024,-.007*s,-.026,-.43,-.18*s),skin,0,1.36,1.42,.86)
  }
  function arm(root,chest,s,a,goal,skin,act,detail,t,linked,grip,dress,cast,frames,heart){
    const flex=act==='heart'||act==='salute'||act==='laugh'||act==='clap'
    const pole=[0,1,2].map(i=>root[i]*(-.59)+(flex?1.28:linked?.07:.42)*root[i+3]*s-root[i+6]*(linked?.3:1))
    const reach=hypot(...sub(goal,a)),contact=!!grip||linked||act==='shake'
    const wristGoal=contact&&grip!=='peace'?goal.map((x,i)=>x+(a[i]-x)*min(.16,.036/max(.001,reach))):goal
    const [elbow,wrist]=solve40(a,wristGoal,pole,.26,.24)
    const {upper,lower}=frames(chest,a,elbow,wrist,.26,1)
    if(cast){cast(a,elbow,.105);cast(elbow,wrist,.078)}
    const c=dress.topColor
    if(dress.top===0||dress.top===2){
      rig.arm(upper,skin);rig.fore(lower,skin)
      rig.short(upper,c)
      rig.edge(upper,dress.top===2?'#465b81':'#e1e6ef')
    }else{
      rig.sleeve(upper,c);rig.sleeveFore(lower,c)
      if(dress.top===5)for(const z of [-.105,-.127])rig.stripe(joint(upper,0,0,z),'#fbf8ec')
    }
    if(act==='heart'){heart(s,skin,t);return}
    const pos=goal.map((x,i)=>wrist[i]+(x-wrist[i])*min(1,.035/max(.001,hypot(...sub(goal,wrist)))))
    glove(chest,lower,s,skin,act,grip,linked,wrist,pos,detail)
  }
  return {rig,arm}
}
