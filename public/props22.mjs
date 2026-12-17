// Campus props use the same instanced meshes, depth buffer and lighting as the avatar.
const {sin,cos,PI,hypot,atan2,max}=Math
const tau=2*PI, ink='#1b3552', white='#fff9e5', gold='#ffbf27', aqua='#50e7df'

// Ten curved, scalloped panels. The open underside is visible through the rainproof film.
function panel(u,v) {
  const a=u*tau/10, fold=sin(PI*u)**2
  const r=v*(1-.04*fold*v)
  return [r*cos(a),r*sin(a),-v*v*(1-.11*fold)]
}
export function canopyMesh(){
  const vertices=[],indices=[]
  for(let i=0;i<=60;i++)for(let j=0;j<=8;j++){
    const u=i/6,v=j/8,[x,y,z]=panel(u,v)
    vertices.push(x*.92,y*.92,1,x,y,z)
    const k=i*9+j
    if(i&&j)indices.push(k-10,k-9,k-1,k-9,k,k-1)
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
}

// Rib and trim points are fixed in canopy space, shared across players and frames.
const canopyEdges=[2,5].map(n=>{
  const edge=(u,v)=>panel(u,v).map((a,i)=>a*(i===2?.427:.934))
  return Array.from({length:10},(_,i)=>({
    ribs:Array.from({length:n+1},(_,j)=>edge(i,j/n)),
    hem:Array.from({length:n+1},(_,j)=>edge(i+j/n,1)),
    strut:edge(i,.535)
  }))
})

// A single pane, with no rear face to double the glass tint.
export function windscreenMesh(){
  return {vertices:new Float32Array([1,0,0,0,-1,-1, 1,0,0,0,1,-1, 1,0,0,0,1,1, 1,0,0,0,-1,1]),
    indices:new Uint16Array([0,1,2,0,2,3])}
}
export function campusProps(joint,part,pipe,ring,wedge,shade,film,glass){
  function bar(base,a,b,d,col,shine=.065){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const q=joint(base,...a,-atan2(dz,hypot(dx,dy)),0,atan2(dy,dx))
    part(q,hypot(dx,dy,dz)*.5,0,0,hypot(dx,dy,dz)+d*.9,d,d,col,d*.5,shine)
  }
  function hoop(base,r,d,col,shine){
    ring(base,0,0,0,r*2+d,d,r*2+d,col,d*.5,shine)
  }
  function sparkle(base,s,col){
    for(let j=0;j<2;j++)part(base,0,0,0,.12*s,s*(j?.22:1),s*(j?1.33:.22),col,-1,-.55)
  }
  function box(p){
    part(p,0,0,0,.276,.443,.325,'#ce8549',.025)
    part(p,0,0,.131,.285,.451,.07,'#e9a15a',.016)
    part(p,0,0,.167,.28,.071,.008,'#ffdc89',.003)
    for(const s of [-1,1]){
      part(p,s*.141,0,.107,.009,.071,.123,'#ffdc89',.004)
      part(p,s*.14,-.042,-.047,.015,.221,.113,white,.005)
      for(let i=0;i<6;i++)pipe(p,s*.15,-.123+i*.017,-.048,.006,i%2?.011:.006,.067,ink,.002)
      part(p,s*.149,.018,-.043,.008,.041,.041,'#ed5a24',.003)
    }
  }
  function accessories(pack,actor,time,swing){
    if(actor.parcel)box(joint(pack,-.285,0,-.032))
    if(!actor.charm)return
    const link=joint(pack,-.167,-.171,.112,0,.174*sin(time*3.24)+.35*swing)
    hoop(joint(link,0,0,0,0,0,PI/2),.032,.014,gold,.22)
    bar(link,[0,0,-.026],[-.03,-.047,-.092],.013,gold)
    const star=joint(link,-.031,-.064,-.135,0,-.13+.2*sin(time*2),.21)
    part(star,0,0,0,.051,.122,.12,gold,-1,-.22)
    for(let j=0;j<5;j++)wedge(joint(star,0,0,0,0,j*tau/5),0,0,.068,.038,.066,.081,gold,0,-.22)
    for(const s of [-1,1])part(star,-.024,s*.021,0,.012,.013,.023,ink,-1)
  }
  // The driver's seat is the network position. Only the wheels use odometry.
  function shuttle(root,actor,pose,detail,daylight){
    const paint='#f7fbfc',teal='#008d76',orange='#ff8728',tyre='#18202b',steel='#a3bdc8',pad='#234f61'
    const panel=(x,y,z,w,d,h,col,r=.024)=>part(root,x,y,z,w,d,h,col,r,.115)
    shade(root,-.201,0,.022,4.27,2.295,.01,'#101929',0,.61)
    panel(-.198,0,.363,2.675,1.263,.174,ink,.079)
    panel(-.198,0,.434,2.691,1.304,.11,paint,.047)
    panel(-.198,0,.488,2.642,1.251,.032,'#527080',.014)
    panel(.883,0,.715,.57,1.342,.586,paint,.139)
    panel(.797,0,.998,.508,1.297,.122,ink,.056)
    panel(.611,0,1.044,.185,.407,.159,pad,.067)
    panel(-1.473,0,.743,.295,1.326,.612,paint,.103)
    for(const [x,front] of [[1.139,1],[-1.594,-1]]){
      panel(x,0,.467,.147,1.37,.102,tyre,.048)
      panel(x,0,.723,.072,1.326,.113,teal,.027)
      panel(x,0,.809,.071,1.285,.043,orange,.015)
      if(detail){
        const seal=joint(root,x+front*.048,0,.855,0,0,front===1?0:PI)
        part(seal,0,0,0,.037,.173,.173,teal,-1)
        pipe(seal,.02,-.03,0,.014,.023,.107,white,.006)
        pipe(seal,.02,0,.043,.014,.083,.022,white,.006)
        pipe(seal,.02,0,0,.014,.063,.022,white,.006)
      }
      panel(x+.04*front,0,.559,.03,.352,.117,ink,.012)
      if(detail)for(let k=-2;k<=2;k++)panel(x+.057*front,k*.054,.558,.01,.028,.058,white,.004)
    }
    // Separate roof liner and drip moulding keep an open silhouette from behind.
    panel(-.344,0,2.203,2.628,1.407,.092,teal,.045)
    panel(-.344,0,2.271,2.691,1.487,.142,paint,.071)
    panel(-.344,0,2.333,2.449,1.281,.052,paint,.026)
    const pane=joint(root,.786,0,1.605,-.203)
    glass(pane,0,0,0,.001,1.211,1.156,'#8ddbef',0,.19)
    for(const s of [-1,1]){
      const y=s*.618
      bar(root,[.908,y,1.007],[.668,y,2.203],.055,ink)
      for(const x of [-1.458,-.37])panel(x,y,1.481,.057,.056,1.419,ink)
      panel(-.24,y,.574,2.12,.078,.145,paint,.037)
      panel(-.24,y+s*.039,.577,2.09,.012,.063,teal,.005)
      for(const x of [-1.206,.812]){
        panel(x,y,.706,.761,.167,.157,paint,.069)
        panel(x,y+s*.084,.701,.726,.013,.073,teal,.006)
        panel(x,y+s*.084,.754,.715,.01,.025,orange,.005)
        const pivot=joint(root,x,s*.614,.284,0,0,x>0?-.25*(actor.steer||0):0)
        const wheel=joint(pivot,0,0,0,pose.cartSpin)
        hoop(wheel,.201,.166,tyre,.023)
        part(wheel,0,s*.073,0,.35,.078,.35,ink,-1)
        hoop(joint(wheel,0,s*.095,0),.144,.032,steel,.23)
        if(detail)for(let j=0;j<5;j++){
          const spoke=joint(wheel,0,s*.113,0,j*tau/5)
          part(spoke,.068,0,0,.11,.019,.034,paint,.009)
        }
        part(wheel,0,s*.119,0,.087,.036,.087,orange,-1)
        shade(root,x,s*.615,.028,.694,.435,.01,'#0d1421',0,.72)
      }
      if(detail){
        bar(root,[.84,y,1.384],[.86,s*.754,1.447],.031,ink)
        panel(.86,s*.768,1.46,.092,.159,.21,ink,.041)
        panel(.817,s*.768,1.46,.026,.137,.177,steel,.012)
        bar(root,[-1.483,y,1.039],[-.814,y,1.039],.042,steel)
        bar(root,[-.814,y,1.039],[-.814,y,.614],.042,steel)
        for(const x of [-.59,.181])panel(x,s*.698,.333,.591,.184,.059,ink)
      }
      panel(1.158,s*.449,.877,.059,.28,.133,ink,.027)
      part(root,1.189,s*.435,.88,.032,.19,.078,white,.016,-.82)
      part(root,1.189,s*.555,.88,.034,.045,.078,orange,.015,-.46)
      part(root,-1.619,s*.469,.898,.038,.204,.112,actor.brake?'#ff3723':'#bb2936',.019,actor.brake?-1:-.15)
      if(daylight<.64)shade(root,2.46,s*.445,.028,3.879,1.466,.01,'#ffebbe',0,.46*(1-daylight))
    }
    // Twin benches with piping, grab handles and a steering wheel the hands can grip.
    for(const x of [0,-1.036]){
      panel(x-.045,0,.593,.469,1.107,.209,paint,.072)
      panel(x-.025,0,.681,.479,1.148,.097,orange,.048)
      panel(x-.025,0,.715,.501,1.165,.112,pad,.056)
      panel(x-.259,0,.973,.145,1.15,.49,pad,.069)
      panel(x-.329,0,.959,.042,1.092,.426,paint,.021)
      if(detail)bar(root,[x-.294,-.492,1.22],[x-.294,.492,1.22],.048,steel)
    }
    const steering=joint(root,.405,0,1.199,0,-.587,-PI/2)
    hoop(steering,.19,.034,tyre,.13)
    bar(root,[.405,0,1.199],[.642,0,1.031],.053,ink)
    bar(steering,[-.192,0,0],[.192,0,0],.039,ink)
    part(steering,0,0,0,.115,.079,.115,teal,-1)
    if(actor.parcel)box(joint(root,-1.036,0,.937))
  }
  function bench(root,side){
    const base=joint(root,0,.41*side,0)
    for(let i=0;i<5;i++)part(base,-.183+.101*i,0,.424,.094,1.736,.057,i%2?'#a96437':'#bc7b46',.012)
    for(let i=0;i<3;i++)part(joint(base,-.239-.017*i,0,.565+i*.123,-.142),0,0,0,.057,1.736,.111,i%2?'#a96437':'#bc7b46',.012)
    for(const s of [-1,1]){
      bar(base,[-.216,.704*s,.4],[.22,.704*s,.4],.066,ink)
      bar(base,[-.212,.704*s,.04],[-.276,.704*s,.843],.054,ink)
      bar(base,[.222,.704*s,.04],[.184,.704*s,.4],.054,ink)
      part(base,0,.704*s,.036,.56,.081,.06,ink,.017)
    }
    shade(base,0,0,.018,1.29,2.485,.01,'#172036',0,.49)
  }
  // Compact hatchback. Paint, wheel hubs and lamps share the prop batches.
  function car(root,actor,pose,detail,daylight){
    const paint=['#3e8099','#ede8dc','#ab4545','#35425d','#afbeb9','#e8aa51'][actor.color%6]||white
    const tyre='#151d29',glassTint='#37546b',alloy='#c9d6dc'
    const panel=(x,y,z,w,d,h,c,r=.025,g=.146)=>part(root,x,y,z,w,d,h,c,r,g)
    shade(root,-.04,0,.02,5.28,2.81,.01,tyre,0,.76)
    panel(0,0,.509,3.887,1.735,.546,paint,.22)
    panel(-.11,0,.793,3.598,1.727,.316,paint,.147)
    panel(-.2,0,1.077,2.526,1.57,.726,glassTint,.263,.37)
    panel(-.242,0,1.388,1.975,1.503,.17,paint,.085)
    panel(1.597,0,.761,.636,1.614,.254,paint,.11)
    panel(1.923,0,.453,.076,1.203,.188,tyre,.038)
    panel(-1.943,0,.453,.067,1.628,.149,tyre,.028)
    for(const s of [-1,1]){
      panel(1.887,.585*s,.659,.104,.413,.128,'#fff5d9',.052,-.1-.78*(1-daylight))
      panel(-1.894,.641*s,.687,.138,.386,.196,'#ec3a31',.058,-.19)
      panel(-.232,.773*s,1.139,.092,.052,.517,tyre,.024)
      panel(.883,.905*s,1.013,.216,.216,.113,paint,.047)
      panel(-.108,.863*s,.327,2.374,.061,.085,tyre,.023)
      if(detail){
        panel(-.22,.787*s,1.312,1.917,.037,.027,alloy,.012)
        for(const x of [-1.089,-.077])panel(x,.857*s,.879,.203,.038,.043,alloy,.013)
      }
      for(const x of [-1.216,1.152]){
        const wheel=joint(root,x,.816*s,.309,pose.cartSpin)
        hoop(wheel,.224,.17,tyre,.015)
        part(wheel,0,.068*s,0,.453,.093,.453,alloy,-1,.23)
        if(detail){
          part(wheel,0,.105*s,0,.319,.039,.319,tyre,-1)
          for(let i=0;i<3;i++)pipe(joint(wheel,0,.127*s,0,i*PI/3),0,0,0,.372,.019,.048,alloy,.009,.23)
        }
      }
    }
  }
  function umbrella(base,t,detail,onPack=false,side=1,sharedRain=false){
    const shaft=onPack?joint(base,-.192,.224,.037,.183,.161):joint(base,.254,(sharedRain?.119:.341)*side,1.09,-.145,side*((sharedRain?.377:.128)+.016*sin(t*2)))
    if(onPack)part(base,-.192,.195,-.036,.1,.099,.272,ink,.038)
    part(shaft,0,0,-.031,.047,.047,.295,ink,-2)
    part(shaft,0,0,.713,.022,.022,1.31,'#d5edf4',-2,.32)
    part(shaft,0,0,1.315,.105,.105,.147,ink,-1)
    part(shaft,0,0,1.39,.051,.051,.065,gold,-1)
    const top=joint(shaft,0,0,1.302,0,sharedRain?-.34*side:0)
    film(top,0,0,0,1.868,1.868,.854,'#85d6ff',0,.35)
    for(const {ribs,hem,strut} of canopyEdges[detail?1:0]){
      for(let j=1;j<ribs.length;j++){
        bar(top,ribs[j-1],ribs[j],.012,'#abe6ff')
        bar(top,hem[j-1],hem[j],.021,aqua)
      }
      if(detail)bar(top,[0,0,-.338],strut,.009,white)
      part(top,...hem[0],.043,.043,.043,gold,-1)
    }
  }
  function tray(root,dish,carrying){
    const p=joint(root,carrying?.427:.558,0,carrying?.893:.815)
    part(p,0,0,0,.386,.597,.045,'#218e91',.022)
    part(p,0,0,.02,.354,.558,.019,'#9dd7c5',.009)
    part(p,.013,-.053,.081,.291,.291,.113,white,-2)
    part(p,.013,-.053,.13,.254,.254,.031,dish==='salad'?'#61a344':'#ffbe55',-1)
    const palette=({salad:['#69be44','#f34836','#e9ef8c'],lychee:['#c44126','#61ac38','#ed6f23'],
      fishball:['#fff1cc','#f9edd9','#76b14a'],shaomai:['#ffd974','#ffefa3','#faab4d']})[dish]||['#c44126','#61ac38','#ed6f23']
    for(let i=0;i<7;i++){
      const a=i*tau/6, r=i===6?0:.083
      const x=.013+r*cos(a),y=-.053+r*sin(a)
      part(p,x,y,i===6?.168:.149,.073,.071,.068,palette[i%3],dish==='shaomai'?-2:-1)
      if(dish==='shaomai')part(p,x,y,i===6?.202:.183,.037,.037,.01,'#f15c24',-1)
    }
    part(p,.044,.166,.074,.145,.146,.099,'#f7d88f',-2)
    part(p,.044,.166,.121,.144,.143,.042,white,-1)
    if(carrying)for(const y of [-.239,-.217])bar(p,[-.144,y,.042],[.15,y,.042],.014,'#924426')
  }
  function notebook(q){
    part(q,0,0,0,.298,.442,.022,ink,.01)
    for(const s of [-1,1]){
      part(q,0,s*.103,.015,.287,.202,.019,white,.008)
      for(let i=-2;i<=2;i++)pipe(q,i*.04,s*.105,.026,.005,.146,.004,'#7da6bd',.001)
    }
    part(q,-.115,.046,.028,.095,.022,.006,'#e65137',.002)
  }
  function camera(p,t){
    part(p,0,0,0,.115,.336,.202,ink,.03)
    part(p,0,0,.068,.126,.338,.056,'#bed9dc',.019)
    part(p,0,-.091,.103,.074,.065,.03,gold,.014)
    part(p,0,.072,.125,.073,.107,.067,ink,.02)
    part(p,.038,.072,.125,.018,.083,.044,white,.009,-.32)
    part(p,.068,0,0,.098,.165,.165,white,-1)
    part(p,.104,0,0,.057,.133,.133,ink,-1)
    part(p,.132,0,0,.031,.101,.101,'#27799a',-1,.4)
    const flash=max(0,sin(t*5.1))**20
    if(flash>.05)sparkle(joint(p,.067,.072,.125,0,.23),flash*.31,white)
  }
  // Return world-space grips so the same arm rig reaches steering wheel,
  // handheld objects and gesture targets, including a moving torso.
  function activity(root,chest,actor,t,action,detail,sharedRain=false){
    const hands={}
    if(action==='drive'){
      for(const s of [-1,1])hands[s]=joint(root,.405,s*.19,1.199).slice(9)
      return hands
    }
    const seated=actor.pose==='eat',carrying=actor.holding==='tray'&&!seated
    if(seated||carrying)tray(root,actor.dish,carrying)
    if(action==='write')notebook(joint(root,actor.inside==='class'?.485:.576,0,.88))
    if(action==='photo')camera(joint(chest,.416,0,.599+.026*sin(t*4)),t)
    if(action==='eat')part(chest,.349,.121,.387,.265,.258,.138,white,-2)
    if(action==='eat')part(chest,.349,.121,.452,.227,.224,.108,'#ffd770',-1)
    const held=actor.umbrella&&!actor.pose&&!carrying&&!action
    const side=actor.handSide===1?-1:1
    const umbrellaBase=actor.duo==='bench'?joint(root,.041,0,-.32):root
    if(held)umbrella(umbrellaBase,t,detail,false,side,sharedRain)
    for(const s of [-1,1]){
      let v
      if(held&&s===side){hands[s]=joint(umbrellaBase,.254,(sharedRain?.119:.341)*s,1.09).slice(9);continue}
      else if(carrying){hands[s]=joint(root,.339,s*.28,.878).slice(9);continue}
      else if(action==='dine'||action==='eat'){
        const lift=.5+.5*sin(6*t)
        if(s===1)v=action==='eat'?[.293,.225,.348]:[.394,.228,.325]
        else{
          v=[.428-.071*lift,-.177,.37+.22*lift]
          for(const a of [-1,1])bar(chest,[v[0]-.094,v[1]-.091,v[2]+a*.027],[v[0]+.087-.062*lift,-.038,v[2]+a*.007],.014,'#804328')
          part(chest,v[0]+.087-.062*lift,-.038,v[2],.057,.051,.057,'#df5436',-1)
        }
      }else if(action==='write'){
        const x=.384+.018*sin(t*8.3),y=-.092+.053*sin(t*3.2)
        v=s===1?[.382,.198,.347]:[x,y,.396]
        if(s===-1)bar(chest,[x-.041,y-.081,.524],[x+.083,y+.029,.357],.019,gold)
      }else if(action==='sleep')v=[.211,s*.127,.226+.016*sin(t*2)]
      else if(action==='sit')v=[.267,s*.175,.106]
      else if(action==='wave'&&s===-1)v=[.077,-.503+.108*sin(t*12),.732+.036*cos(t*12)]
      else if(action==='cheer')v=[.108,s*(.528+.053*cos(t*9)),.724+.102*sin(t*9)]
      else if(action==='clap')v=[.363,s*(.119+.091*cos(t*13)),.451+.047*sin(t*6.5)]
      else if(action==='photo')v=[.397,s*.153,.589+.026*sin(t*4)]
      else if(action==='laugh')v=s===1?[.344,.077,.553+.034*sin(t*12)]:[.227,-.083,.248]
      else if(action==='heart')v=[.289,s*.078,.472+.016*sin(4.3*t)]
      else if(action==='stretch')v=[.034,s*(.253+.106*sin(t*2.38)),.992+.024*cos(t*4.76)]
      else if(action==='salute'&&s===-1)v=[.092,-.116,.711]
      if(v)hands[s]=joint(chest,...v).slice(9)
    }
    return hands
  }
  function beacon({kind,x,y,z=0,az:heading,lap},eye,t){
    if(kind==='trail'){
      const base=joint(null,x,y,z+.115+.025*sin(t*4),0,0,heading)
      for(const sign of [-1,1]){
        const arm=joint(base,0,sign*.26,0,0,0,-sign*.63)
        part(arm,0,0,-.021,.91,.237,.033,'#254046',.012)
        part(arm,0,0,.015,.84,.165,.038,lap?aqua:'#ff9a35',.012,-.42)
      }
      return
    }
    const dx=eye[0]-x,dy=eye[1]-y,az=atan2(dy,dx),d=hypot(dx,dy)
    const ground=joint(null,x,y,z,0,0,az),pulse=.5+.5*sin(4*t)
    const col=kind==='delivery'?'#ff711d':kind==='lap'?aqua:kind==='hunt'?'#ffd533':'#5bffbb'
    const disc=joint(ground,0,0,.04,0,PI/2)
    const r=kind==='lap'?1.5:kind==='delivery'?1.1:.49
    hoop(disc,r,.044+.02*pulse,col,-.62)
    shade(ground,0,0,.028,r*3,r*3,.01,col,0,.32+.18*pulse)
    if(kind==='lap'){
      const hoopBase=joint(ground,0,0,1.59,0,0,PI/2)
      hoop(hoopBase,1.57,.108,col,-.5)
      hoop(hoopBase,1.71+.044*pulse,.026,white,-.39)
      for(let j=0;j<14;j++){
        const a=j*tau/14+t*.65
        part(hoopBase,1.71*cos(a),0,1.71*sin(a),.092,.092,.092,gold,-1,-.42)
      }
      return
    }
    const h=(kind==='hunt'?1.08:kind==='delivery'?2.36:1.98)+.112*sin(t*3.45+x)
    const icon=joint(ground,0,0,h)
    const haze=joint(icon,-.15,0,0,PI/2)
    shade(haze,0,0,0,1.95,1.95,.01,col,0,.34+.24*pulse)
    if(kind==='hunt'){
      const q=joint(icon,0,0,0,.06,.125*sin(t*2),.91*sin(1.65*t+x))
      part(q,0,0,0,.048,.813,.509,col,.023,-.33)
      part(q,.02,0,0,.028,.757,.448,white,.013,-.125)
      part(q,.036,0,.153,.01,.745,.116,'#207786',.005)
      part(q,.037,-.216,-.05,.011,.186,.212,'#b5e4e8',.005)
      part(q,.049,-.216,-.016,.016,.083,.094,'#28566a',-1)
      part(q,.049,-.216,-.122,.016,.142,.105,'#28566a',-1)
      for(let i=0;i<3;i++)part(q,.04,.088-.026*i,.023-i*.066,.012,.309-.053*i,.026,ink,.006)
      part(q,.044,-.219,.152,.014,.209,.027,white,.006)
    }else if(kind==='delivery'){
      hoop(joint(icon,0,0,0,0,0,PI/2),.471,.117,col,-.26)
      box(joint(icon,0,0,0,.12,0,.24*sin(t*2)))
      wedge(joint(icon,0,0,-.65,0,PI),0,0,0,.138,.419,.328,col,0,-.32)
    }else if(kind==='shelf'){
      notebook(joint(icon,0,0,0,PI/2))
      hoop(joint(icon,0,0,0,0,0,PI/2),.409,.042,col,-.29)
    }
    if(d<55)for(let j=0;j<4;j++){
      const a=t*1.38+j*PI/2
      sparkle(joint(icon,0,.56*cos(a),.44*sin(a),0,a),.045+.104*sin(a*1.6)**4,white)
    }
  }
  return {activity,accessories,beacon,umbrella,shuttle,bench,car}
}

export function bodyAction(actor){
  if(actor.pose==='sleep')return 'sleep'
  if(actor.pose==='eat')return 'dine'
  if(actor.pose==='sit'){
    if(actor.gesture==='clap'||actor.gesture==='laugh')return actor.gesture
    return actor.inside==='study'||actor.inside==='class'?'write':'sit'
  }
  if(actor.holding==='tray')return 'carry'
  return actor.gesture==='sit'&&(actor.moving||actor.jump)?'':actor.gesture||''
}

export function restingRoot(joint,root){
  // Supine on the mattress with feet towards local -X and face pointing up.
  return joint(root,-.86,0,.103,-PI/2+.115,0,PI)
}
