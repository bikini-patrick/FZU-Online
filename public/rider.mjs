// +X is forward, +Y is left. Dimensions match the student's proportions in metres.
const { PI, sin, cos, min, max, hypot, atan2 } = Math
const TAU = 2*PI
const tire = '#1e293b', navy = '#1c3851', chrome = '#cad7d9', enamel = '#007a83'
const butter = '#ffbf36', bone = '#f6f2de', rubber = '#41323b', spoke = '#9aaeb9'
const radius = .321, crank = .112, axleX = -.09, axleZ = .346
const smooth = t => t*t*(3-2*t)

// Reuse the rounded-part shader: position = (halfSize - radius) * corner + radius * normal.
// Here "corner" is the centre line of the torus, so each tyre is one continuous mesh.
export function ringMesh(segments, sides) {
  const vertices = [], indices = []
  for (let i=0; i<segments; i++) {
    const a = TAU*i/segments
    for (let j=0; j<sides; j++) {
      const b = TAU*j/sides, x = cos(a), z = -sin(a)
      vertices.push(x*cos(b),sin(b),z*cos(b),x,0,z)
      const next = (i+1)%segments*sides, k = (j+1)%sides
      indices.push(i*sides+j,next+j,i*sides+k,i*sides+k,next+j,next+k)
    }
  }
  return { vertices:new Float32Array(vertices),indices:new Uint16Array(indices) }
}

export function animateRide(pose, actor, dt) {
  const bike = !!actor.bike && !actor.inside
  if (pose.ride === undefined) {
    pose.ride = Number(bike)
    pose.crank = pose.seed
    pose.wheel = pose.seed
    pose.steer = pose.braking = 0
  }
  // A freewheel allows the pedals to stop during coasting and braking.
  const speed = bike ? actor.speed || 0 : 0
  const travel = speed*dt / radius
  pose.wheel = (pose.wheel+travel)%TAU
  if (bike && !actor.ebike && !actor.brake && (actor.pedal ?? actor.moving))
    pose.crank = (pose.crank+travel/2.68)%TAU
  pose.ride = actor.inside ? 0 : max(0,min(1,pose.ride + dt*(bike ? 2.5 : -2.5)))
  const damp = 1-Math.exp(-dt*13)
  pose.steer += ((bike ? actor.steer || 0 : 0)-pose.steer)*damp
  pose.braking += (Number(!!actor.brake && bike)-pose.braking)*damp
  pose.lean = pose.steer * min(.215,Math.abs(speed)*.024)
  pose.turn = -pose.steer * (.102+.31/(1+Math.abs(speed)*.48))
  pose.mounted = smooth(pose.ride)
}

export function pedalPoint(pose,side) {
  return [axleX+side*crank*cos(pose.crank),side*.176,axleZ-side*crank*sin(pose.crank)]
}

export function bikeRenderer(joint, pipe, torus) {
  function bar(base,x,y,z,u,v,w,diameter,color,shine=.14) {
    const dx=u-x,dy=v-y,dz=w-z
    const q=joint(base,(x+u)*.5,(y+v)*.5,(z+w)*.5,atan2(-dz,hypot(dx,dy)),0,atan2(dy,dx))
    pipe(q,0,0,0,hypot(dx,dy,dz)+diameter,diameter,diameter,color,diameter*.5,shine)
  }
  function loop(base,r,wire,color,shine=.1) {
    const d=(r+wire)*2
    torus(base,0,0,0,d,wire*2,d,color,wire,shine)
  }
  function wheel(hub,phase,detail,fine) {
    loop(hub,.289,.032,tire,.018)
    loop(hub,.253,.013,chrome,.25)
    if (detail) loop(hub,.273,.006,butter,.16)
    bar(hub,0,-.073,0,0,.073,0,.062,navy)
    const count=fine ? 16 : detail ? 10 : 6
    for(let j=0;j<count;j++) {
      const a=phase+TAU*j/count
      const q=joint(hub,0,0,0,a)
      bar(q,.018,j%2 ? -.029 : .029,0,.253,0,0,fine ? .006 : .01,spoke,.1)
      if(detail && j%(count/2)===0)pipe(q,.173,0,0,.087,.017,.035,butter,.008,.19)
    }
  }
  return function bicycle(base,pose,part,hue,detail,fine,day,actor={}) {
    const t=pose.mounted
    const root=joint(base,0,0,0,0,pose.lean*t)
    // Roll the bike in beside the rider, keeping both wheels at full size.
    const chassis=joint(root,-.36*(1-t),-.405*(1-t),0,0,-.148*(1-t))
    const front=joint(chassis,.435,0,0,0,0,pose.turn)
    wheel(joint(chassis,-.55,0,radius),pose.wheel,detail,fine)
    wheel(joint(front,.1,0,radius),pose.wheel,detail,fine)
    // Low-step frame, wheel stays, fork and seat post.
    bar(chassis,-.09,0,axleZ,.434,0,.63,.088,enamel)
    bar(chassis,-.155,0,.525,.432,0,.714,.045,butter)
    bar(chassis,-.09,0,axleZ,-.181,0,.634,.056,enamel)
    bar(chassis,-.156,0,.56,-.19,0,.695,.038,chrome)
    bar(chassis,.435,0,.605,.435,0,.804,.077,enamel)
    bar(front,0,0,.805,0,0,1.035,.041,chrome)
    bar(front,0,0,.8,0,0,.85,.059,navy)
    part(chassis,-.199,0,.684,.274,.25,.077,rubber,.038)
    part(chassis,-.13,0,.685,.239,.138,.067,rubber,.033)
    part(chassis,-.2,0,.653,.261,.229,.039,butter,.018)
    for (const s of [-1,1]) {
      bar(chassis,-.55,.069*s,radius,-.142,.026*s,.57,.031,enamel)
      bar(chassis,-.55,.069*s,radius,-.09,.062*s,axleZ,.034,enamel)
      bar(front,.1,.064*s,radius,0,.039*s,.7,.041,enamel)
      bar(front,0,s*.04,.722,0,0,.722,.048,navy)
      if (detail) {
        bar(chassis,-.55,.078*s,.34,-.658,.083*s,.709,.019,navy)
        bar(chassis,-.55,.078*s,.34,-.408,.083*s,.709,.019,navy)
        bar(chassis,-.674,.083*s,.709,-.382,.083*s,.709,.026,enamel)
      }
      // Swept handlebars, brake levers and contrasting rubber grips.
      bar(front,0,0,1.035,-.059,.218*s,1.103,.029,chrome)
      bar(front,-.059,.218*s,1.103,-.161,.39*s,1.103,.039,rubber)
      bar(front,-.156,.381*s,1.103,-.165,.397*s,1.103,.045,butter)
      if(detail) {
        bar(front,-.061,.21*s,1.11,-.035,.232*s,1.128,.017,navy)
        bar(front,-.035,.232*s,1.128,-.064-pose.braking*.028,.346*s,1.12,.015,navy)
        bar(front,-.066,.23*s,1.111,.079,.154*s,.981,.009,navy)
        bar(front,.079,.154*s,.981,0,.036*s,.785,.009,navy)
      }
      const [x,y,z]=pedalPoint(pose,s)
      bar(chassis,axleX,s*.097,axleZ,x,s*.097,z,.026,chrome)
      bar(chassis,x,s*.097,z,x,y,z,.023,navy)
      pipe(chassis,x,y,z,.131,.157,.026,navy,.01)
      pipe(chassis,x,y+s*.079,z,.058,.013,.022,butter,.005)
    }
    if(fine) {
      // Mudguards are fixed to the frame and fork, never the rotating hub.
      for(const [base,x,start,end] of [[chassis,-.55,.87,3.4],[front,.1,1.22,2.49]]){
        const steps=Math.ceil((end-start)*5)
        for(let i=0;i<steps;i++){
          const a=start+(end-start)*(i+.5)/steps
          const guard=joint(base,x+.343*cos(a),0,radius+.343*sin(a),PI*.5-a)
          pipe(guard,0,0,0,.351*(end-start)/steps+.014,.069,.018,enamel,.008)
        }
      }
    }
    if(actor.duo==='ride'){
      part(chassis,-.685,0,.709,.417,.313,.042,navy,.02)
      part(chassis,-.702,0,.757,.399,.297,.083,rubber,.041)
      part(chassis,-.863,0,.795,.063,.268,.119,enamel,.031)
      for(const s of [-1,1]){
        bar(chassis,-.55,s*.089,radius,-.815,s*.099,.699,.039,enamel)
        bar(chassis,-.61,s*.074,.33,-.61,s*.256,.236,.036,chrome)
        part(chassis,-.602,s*.222,.239,.193,.097,.027,navy,.013)
      }
    }
    if(actor.ebike){
      part(chassis,.063,0,.362,.617,.264,.201,hue,.07)
      part(chassis,.071,0,.459,.581,.251,.045,navy,.019)
      part(chassis,.399,0,.669,.139,.309,.417,hue,.058)
      part(chassis,.403,0,.81,.157,.346,.119,navy,.046)
      part(chassis,-.552,0,.32,.291,.179,.284,chrome,-1,.181)
      for(const s of [-1,1]){
        bar(front,-.003,.203*s,1.101,-.033,.302*s,1.266,.018,navy)
        part(front,-.039,.302*s,1.264,.043,.127,.081,navy,-1)
      }
    }
    // Drive and chainguard on the right side.
    part(chassis,axleX,0,axleZ,.15,.18,.15,navy,-1)
    part(chassis,axleX,-.084,axleZ,.166,.034,.166,enamel,-1)
    if (detail) {
      bar(chassis,-.545,-.079,.363,-.094,-.079,.419,.027,chrome)
      bar(chassis,-.545,-.079,.28,-.094,-.079,.275,.014,navy)
      for(let i=0;i<4;i++)bar(chassis,-.664+i*.086,-.082,.707,-.664+i*.086,.082,.707,.022,navy)
      part(front,-.009,.164,1.136,.058,.065,.052,butter,-1,.31)
    }
    // Front basket with a two-tone rolled rim and vertical wires.
    part(front,.203,0,.751,.299,.38,.031,navy,.014)
    for(const s of [-1,1]) {
      bar(front,.03,s*.21,.972,.371,s*.21,.972,.022,navy)
      bar(front,.2+s*.17,-.21,.972,.2+s*.17,.21,.972,.022,navy)
      if(detail)bar(front,.102,s*.169,.752,.1,s*.068,radius,.014,navy)
    }
    const n=fine ? 8 : detail ? 5 : 2
    for(let i=0;i<=n;i++) {
      const v=2*i/n-1
      for(const s of [-1,1]) {
        bar(front,.2+v*.145,s*.18,.76,.2+v*.17,s*.21,.966,.011,navy)
        bar(front,.2+s*.144,v*.181,.76,.2+s*.171,v*.21,.966,.011,navy)
      }
    }
    part(front,.368,0,.889,.034,.202,.097,hue,.017)
    part(front,.392,0,.884,.017,.12,.025,bone,.008)
    // A negative shine coefficient is an emissive lens.
    part(front,.356,0,.736,.091,.158,.069,navy,.032)
    part(front,.397,0,.736,.029,.128,.051,bone,.014,-(.21+.68*(1-day)))
    part(chassis,-.696,0,.692,.058,.161,.066,navy,.022)
    part(chassis,-.728,0,.692,.021,.137,.05,pose.braking>.15?'#ff4721':'#ca272a',.009,-(.26+pose.braking*.88))
    return root
  }
}

// The avatar now solves all arm poses in the same rig.
export function gripPoint(joint,body,pose,s) {
  const stem=joint(body,.435,0,0,0,0,pose.turn)
  return joint(stem,-.115,.312*s,1.107).slice(9)
}
