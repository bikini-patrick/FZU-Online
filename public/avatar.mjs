import {skinVs28,actorMaterial28,material28,skinBatch28} from './skin28.mjs'
import {createBody28} from './body28.mjs'
import {createStudentFace40,studentFaceShader} from './face28.mjs'
import { loaded25 } from './rig25.mjs'
import { animalRenderer, earMesh } from './animals.mjs'
import { bodyAction, campusProps, canopyMesh, restingRoot, windscreenMesh } from './props22.mjs'
import { animateRide, bikeRenderer, pedalPoint, gripPoint, ringMesh } from './rider.mjs';
export const COLORS = ['#ff7049', '#3895ef', '#ffbd32', '#15b898', '#9566ec', '#ee6999'];

const { sin, cos, PI, max, min } = Math;
const ink = '#202b46', denim = '#34496b', cream = '#fffaf0', gold = '#ffcb4b';

// Rigid frames in metres: three local axes followed by the origin. +X is forward.
function joint(p, x, y, z, pitch = 0, roll = 0, yaw = 0) {
  const c = cos(pitch), s = sin(pitch), a = cos(roll), b = sin(roll), u = cos(yaw), v = sin(yaw);
  const q = [
    u*c, v*c, -s,
    u*s*b-v*a, v*s*b+u*a, c*b,
    u*s*a+v*b, v*s*a-u*b, c*a,
    x, y, z
  ];
  if (!p) return q;
  for (let j = 0; j < 12; j += 3) {
    const i = q[j], k = q[j+1], l = q[j+2];
    for (let r = 0; r < 3; r++)
      q[j+r] = p[r]*i + p[r+3]*k + p[r+6]*l + (j === 9 ? p[r+9] : 0);
  }
  return q;
}

// Split the unit sphere at every quadrant. Separating the eight patches in
// the vertex shader turns their shared edges into flat faces and rounded rails.
function mesh(steps) {
  const vertices = [], indices = [];
  const cols = 4*(steps+1);
  for (let row = 0; row < 2*(steps+1); row++) {
    const lat = (row - (row > steps ? 1 : 0) - steps) * PI / (2*steps);
    for (let col = 0; col < cols; col++) {
      const quadrant = Math.floor(col / (steps+1));
      const lon = (col-quadrant) * PI / (2*steps);
      vertices.push(cos(lon)*cos(lat), sin(lon)*cos(lat), sin(lat),
        quadrant === 0 || quadrant === 3 ? 1 : -1, quadrant < 2 ? 1 : -1, row > steps ? 1 : -1);
      if (!row) continue;
      const i = (row-1)*cols+col, j = (row-1)*cols+(col+1)%cols;
      indices.push(i, j, i+cols, j, j+cols, i+cols);
    }
  }
  // The four coincident poles separate into a rectangle on a rounded cuboid.
  const q = steps+1, top = (2*q-1)*cols;
  indices.push(0,2*q,q, 0,3*q,2*q, top,top+q,top+2*q, top,top+2*q,top+3*q);
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

const vertex = `#version 300 es
layout(location=0) in vec3 n;
layout(location=1) in vec3 corner;
layout(location=2) in vec4 axisX;
layout(location=3) in vec4 axisY;
layout(location=4) in vec4 axisZ;
layout(location=5) in vec4 center;
layout(location=6) in vec4 paint;
layout(location=7) in vec3 tint;
out vec3 tint28,surface28;
uniform mat4 vp;
uniform float stroke40;
uniform bool shadow;
out vec3 world, normal;
out vec2 uv;
flat out vec4 color;
void main() {
  mat3 basis = mat3(axisX.xyz,axisY.xyz,axisZ.xyz);
  vec3 h = vec3(axisX.w,axisY.w,axisZ.w);
  float r = center.w;
  vec3 pos;
  if (shadow) {
    uv = vec2((gl_VertexID & 1)*2-1, (gl_VertexID >> 1)*2-1);
    pos = vec3(uv*h.xy,0.);
    normal = vec3(0.,0.,1.);
  } else {
    uv = vec2(0.);
    // Tailored surfaces (-3) use per-axis scale and its inverse for normals.
    if (r < -2.5) {
      pos = corner*h;
      normal = basis*(n/h);
      // Only the open-eye mesh carries this optional per-instance value.
      // Slide both lid outlines towards a curved seam. Clamp the iris to the
      // lid aperture rather than scaling the entire eye (including the brows).
      if(r < -3.5){
        float b=clamp(-r-4.,0.,1.);
        float t=clamp((abs(pos.y)-.033)/.018,-1.,1.);
        float seam=.0016*t-.0029*(1.-t*t);
        float mask=1.-smoothstep(.008,.015,pos.z);
        float aperture=.010*(1.-b);
        float opening=clamp(pos.z-seam,-.54*aperture,aperture);
        pos.z=mix(pos.z,seam+opening,mask*smoothstep(0.,.29,b));
        pos.x-=mask*b*.0014;
      }
    } else {
      // Negative radii select an ellipsoid (-1) or an oval band (-2).
      vec3 axes = vec3(h.xy, r < -1.5 ? h.z*.38 : h.z);
      pos = r < 0. ? axes*n+(h-axes)*corner : (h-r)*corner+r*n;
      normal = basis*(r < 0. ? n/axes : n);
    }
  }
  surface28=pos;
  tint28=dot(tint,tint)>0.?tint:vec3(1.);
  color = paint;
  world = center.xyz+basis*pos;
  gl_Position = vp*vec4(world+(stroke40>0.?normalize(normal)*stroke40:vec3(0.)),1.);
}`;

const fragment = `#version 300 es
precision highp float;
#ifdef CAMPUS_LIGHT
uniform highp sampler2DShadow canopy;
uniform highp sampler2D lampField;
uniform mat4 toSun;
#endif
uniform vec3 eye, sunDir;
uniform float stroke40;
uniform bool lineShade40;
uniform float daylight, cloud;
uniform bool inside;
uniform bool translucent;
uniform bool shadow;
in vec3 world, normal;
in vec2 uv;
flat in vec4 color;
out vec4 frag;
${actorMaterial28}
${studentFaceShader}
void main() {
  if (shadow) {
    float t = max(0.,1.-dot(uv,uv));
    frag = vec4(color.rgb,color.a*t*t);
    return;
  }
  if(stroke40>0.){frag=vec4(.139,.102,.142,1.);return;}
  vec3 N = normalize(normal), V = normalize(eye-world);
  vec3 L = normalize(sunDir);
  float dusk = 1.-smoothstep(.12,.64,L.z);
  float key = daylight * (1.-cloud*.76);
  vec3 direct = mix(vec3(.47,.40,.34),vec3(.57,.34,.17),dusk);
  vec3 fill = mix(vec3(.305,.368,.505),vec3(.688,.726,.789),daylight);
  fill *= 1.-cloud*.038;
  if(inside) {
    L = normalize(vec3(1.,-.34,.93));
    fill = mix(vec3(.75,.662,.60),vec3(.766,.778,.814),daylight);
    direct = vec3(.32,.278,.245);
    key = .84;
  }
  #ifdef CAMPUS_LIGHT
  // The static depth pass contains terrain, tree crowns and buildings. Actors
  // are drawn later, so a narrow bias suffices even on the coarser mobile map.
  vec3 proj=(toSun*vec4(world,1.)).xyz*.5+.5;
  float edgeUV=max(abs(proj.x-.5),abs(proj.y-.5));
  float exposure=texture(canopy,vec3(proj.xy,proj.z-.000009));
  exposure=mix(exposure,1.,smoothstep(.415,.499,edgeUV));
  key*=mix(.09,1.,exposure);
  fill*=mix(vec3(.81,.86,.93),vec3(1.),mix(1.,exposure,daylight*(1.-cloud*.72)));
  float lamp=texture(lampField,(world.xy+1024.5)/2048.).g;
  fill+=vec3(.54,.326,.127)*lamp*(1.-daylight)*(1.-smoothstep(2.,5.5,world.z));
  #endif
  bool paper=surfaceKind28==8||surfaceKind28==7||surfaceKind28==6||surfaceKind28==2;
  vec3 nf=cross(dFdx(world),dFdy(world));
  if(paper&&dot(nf,nf)>1.e-18)N=normalize(mix(N,normalize(nf),surfaceKind28==6?.10:.74));
  vec4 pigment=surfaceKind28==6?cartoonFace40(surface28,color):paper?vec4(color.rgb*tint28,0.):materialLight28(N,V,L,color);
  if(surfaceKind28==8){
    // Reconstruct the pleat coordinate from the two ridge colours baked
    // into drapeShape. It follows the skinned cloth, even on the bike.
    float fold=clamp((1.086-tint28.x)/(.245-.054*surface28.z),0.,1.);
    float w=max(.002,fwidth(fold));
    float inset=smoothstep(.91-w,.91+w,fold);
    float lip=1.-smoothstep(.09-w,.09+w,fold);
    float nearFold=1.-smoothstep(.14,.48,w);
    float hem=surface28.z+1.;
    float h=max(.001,fwidth(hem));
    float seam=1.-smoothstep(.002,.002+h,abs(hem-.023));
    pigment.rgb*=mix(1.,1.045-.43*inset+.065*lip-.26*smoothstep(.64,.72,fold),nearFold);
    pigment.rgb*=1.-.36*seam*(1.-smoothstep(.005,.027,h));
  }
  float d = max(0.,dot(N,L)*.82+.18);
  float edge = pow(1.-clamp(dot(N,V),0.,1.),3.);
  if(surfaceKind28!=0)d=mix(d,smoothstep(.15,.41,d)*.52+.23*smoothstep(.71,.84,d),.41);
  vec3 light = fill*(1.+.126*N.z)+direct*d*key;
  // Sky-blue rim light at night, a soft warm edge near sunset.
  vec3 rgb = pigment.rgb*light + vec3(.085,.095,.12)*edge;
  rgb += max(0.,pigment.a)*pow(max(0.,dot(N,normalize(L+V))),26.)*key;
  rgb += vec3(.11,.057,.017)*dusk*key*edge;
  rgb += pigment.rgb*max(0.,-pigment.a);
  if(surfaceKind28!=0)rgb=mix(rgb,vec3(.12,.074,.10),.62*smoothstep(.48,.94,edge));
  if(paper){
    float f=clamp(dot(N,L)*.62+.38,0.,1.);
    float ramp=.21+.27*step(.23,f)+.21*step(.48,f)+.22*step(.77,f);
    vec3 level=fill*1.055+direct*key*(.63*ramp+.17*f);
    level=mix(level,vec3(1.005,.987,.987),.16*daylight);
    rgb=pigment.rgb*level*(.973+.032*N.z);
    // A single silhouette band saves an extra pass on the two mobile tiers.
    if(lineShade40)rgb=mix(rgb,vec3(.137,.084,.111),.89*(1.-smoothstep(.045,.24,abs(dot(normalize(normal),V)))));

  }
  if(!inside)rgb=mix(rgb,rgb*vec3(.91,.952,1.08),cloud*.43);
  float haze = 1.-exp(-.00049*max(length(eye-world)-29.,0.));
  float alpha = translucent ? .285+.33*edge : 1.;
  frag = vec4(mix(rgb,mix(vec3(.128,.164,.256),vec3(.714,.798,.864),daylight),haze),alpha);
}`;

function program(gl,receive,soft=false) {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, soft?skinVs28:vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, receive&&type===gl.FRAGMENT_SHADER?source.replace('precision highp float;', '#define CAMPUS_LIGHT\nprecision highp float;'):source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  return p;
}

function batch(gl, steps, shape) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const { vertices, indices } = shape || mesh(steps);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);
  }
  if(shape?.tint){
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,shape.tint,gl.STATIC_DRAW)
    gl.enableVertexAttribArray(7)
    gl.vertexAttribPointer(7,3,gl.FLOAT,false,12,0)
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (let i = 0; i < 5; i++) {
    gl.enableVertexAttribArray(i+2);
    gl.vertexAttribPointer(i+2,4,gl.FLOAT,false,80,i*16);
    gl.vertexAttribDivisor(i+2,1);
  }
  gl.bindVertexArray(null);
  return { vao, buffer, material:shape?.name?.startsWith("head-")?5:material28(shape?.material), count: indices.length, data: new Float32Array(20*256), used: 0 };
}

function add(batch, p, x,y,z, w,d,h, color,r, shine = .035) {
  const j = batch.used;
  if (j === batch.data.length) {
    const larger = new Float32Array(j*2);
    larger.set(batch.data);
    batch.data = larger;
  }
  const a = batch.data;
  for (let i = 0; i < 3; i++) {
    a[j+i] = p[i]; a[j+4+i] = p[i+3]; a[j+8+i] = p[i+6];
    a[j+12+i] = p[i]*x+p[i+3]*y+p[i+6]*z+p[i+9];
  }
  a[j+3] = w*.5; a[j+7] = d*.5; a[j+11] = h*.5;
  a[j+15] = min(r,w*.5,d*.5,h*.5);
  const rgb = parseInt(color.slice(1),16);
  a[j+16] = (rgb>>16)/255; a[j+17] = ((rgb>>8)&255)/255;
  a[j+18] = (rgb&255)/255; a[j+19] = shine;
  batch.used += 20;
}

// The letter sits on the outward face. Local +Y is screen right on the front.
function monogram(part, p, x, z, s) {
  const y = x > 0 ? -1 : 1;
  part(p,x,y*.29*s,z,.012,.21*s,s,cream,.004);
  part(p,x,0,z+.39*s,.012,.78*s,.22*s,cream,.004);
  part(p,x,y*.07*s,z+.015*s,.012,.62*s,.20*s,cream,.004);
}

// Continuous cross-sections keep the jaw, shoulders, jacket and trouser legs
// smooth without loading extra models. Each surface is instanced across players.
function surface(rows, segments, sample) {
  const vertices = [], indices = [], p = [];
  for (let i=0;i<rows;i++) {
    p.push([]);
    for (let j=0;j<segments;j++) p[i].push(sample(i,j*2*PI/segments));
  }
  for (let i=0;i<rows;i++) for (let j=0;j<segments;j++) {
    const k=(j+1)%segments, h=(j+segments-1)%segments;
    const a=p[i][k].map((x,c)=>x-p[i][h][c]);
    const b=p[min(i+1,rows-1)][j].map((x,c)=>x-p[max(i-1,0)][j][c]);
    const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const len=Math.hypot(...n)||1;
    vertices.push(...n.map(x=>x/len),...p[i][j]);
    if(i){
      const u=(i-1)*segments+j,v=(i-1)*segments+k;
      indices.push(u,v,u+segments,v,v+segments,u+segments);
    }
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}

function outline(profile,n=16) {
  return surface(profile.length,n,(i,a)=>{
    const [z,x,y,offset=0]=profile[i];
    return [offset+x*cos(a),y*sin(a),z];
  });
}

// In metres from the eye line. Flatten the front of the cranium a little and
// shape nose bridge, eye sockets and cheeks continuously in the same surface.
function portraitMesh() {
  const face=[
    [-.116,.001,.001,.067],[-.112,.022,.026,.051],[-.105,.043,.043,.034],
    [-.09,.069,.061,.014],[-.077,.082,.071,.004],[-.063,.090,.08,.001],
    [-.055,.093,.084,0],[-.048,.096,.087,-.002],[-.043,.097,.088,-.003],
    [-.038,.097,.089,-.003],[-.034,.097,.09,-.003],[-.029,.097,.091,-.003],
    [-.021,.098,.092,-.003],[-.012,.098,.091,-.003],[.001,.099,.091,-.004],
    [.013,.1,.092,-.004],[.02,.101,.093,-.004],[.032,.102,.094,-.004],
    [.049,.102,.094,-.005],[.077,.096,.086,-.009],[.097,.08,.072,-.012],
    [.111,.056,.05,-.014],[.12,.001,.001,-.014]
  ];
  const bell=x=>Math.exp(-x*x);
  return surface(face.length,64,(i,a)=>{
    const [z,rx,ry,o]=face[i],y=ry*sin(a),c=cos(a);
    if(c<=0)return [o+rx*c,y,z];
    const bridge=bell(y/.012)*(.011*bell((z+.013)/.036)+.013*bell((z+.033)/.009));
    const wing=.006*bell((Math.abs(y)-.012)/.006)*bell((z+.039)/.006);
    const cheek=bell((Math.abs(y)-.045)/.024)*(.003*bell((z+.023)/.018)-.004*bell(z/.012));
    return [o+rx*c**.63+bridge+wing+cheek,y,z];
  });
}

export function patterns25(){
  return {
    face:portraitMesh(),
    jacket:outline([[-.021,.129,.173],[-.012,.136,.188],[.001,.138,.189],[.009,.136,.181],
      [.024,.139,.187],[.051,.131,.178],[.119,.12,.167],[.205,.125,.17],[.315,.132,.191],
      [.388,.126,.203],[.44,.111,.2],[.478,.095,.188],[.501,.083,.134],[.526,.066,.076],[.532,.04,.049]],24),
    hem:outline([[-1,.77,.84],[-.94,.974,.969],[-.81,.995,.994],[0,1,1],[.94,.99,.99],[1,.93,.94]],20),
    leg:outline([[-1.048,.18,.2],[-1,.74,.76],[-.95,.84,.83],[-.9,.86,.86],
      [-.79,.83,.83],[-.69,.86,.87],[-.64,.9,.87],[-.56,.91,.87],[-.29,1,1],[-.07,1.01,1],
      [.02,.96,.97],[.1,.79,.78],[.16,.37,.4],[.17,.02,.02]],12),
    lock:outline([[-1,.01,.015,.25],[-.78,.22,.34,.17],[-.41,.63,.68,.044],
      [-.08,.87,.94,-.1],[.24,1,1,-.12],[.51,.89,.84,-.065],[.77,.64,.59,.03],[.97,.21,.25,.1],[1,.01,.01,.114]],10)
  };
}

function tailoring(gl) {
  const batches=[];
  function shape(geometry) {
    const b=batch(gl,1,geometry);
    batches.push(b);
    return (p,col,x=1,y=1,z=1,shine=.019)=>add(b,p,0,0,0,2*x,2*y,2*z,col,-3,shine);
  }
  const models = loaded25?.shapes || patterns25()
  const cut = {batches}
  for(const [id,g] of Object.entries(models)) cut[id]=shape(g)
  return cut
}

function lineFrame(a,b) {
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
  return joint(null,...a,Math.atan2(Math.hypot(x,y),-z),0,Math.atan2(-y,-x));
}
const point=(p,x=0,y=0,z=0)=>[0,1,2].map(i=>p[9+i]+p[i]*x+p[i+3]*y+p[i+6]*z);
const blend=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

// Pick the solution pointing toward the elbow or knee pole. A collapsed
// elbow (straight arm) stays finite, including during a network correction.
function hinge(a,b,pole,limb) {
  const v=b.map((n,i)=>n-a[i]),len2=max(.000001,v[0]**2+v[1]**2+v[2]**2);
  const dot=(pole[0]*v[0]+pole[1]*v[1]+pole[2]*v[2])/len2;
  const q=pole.map((n,i)=>n-v[i]*dot);
  const h=Math.sqrt(max(.00003,limb*limb-len2*.25))/max(.001,Math.hypot(...q));
  return a.map((n,i)=>n+.5*v[i]+h*q[i]);
}

function handHeart(part,chest,s,skin,t){
  // Index fingers trace the two arches, thumbs meet in a point below them.
  const loop=joint(chest,.289,0,.479+.016*sin(4.3*t));
  const points=[[.066,-.006],[.068,.035],[.05,.06],[.023,.061],[0,.04]];
  function finger(a,b,r){
    const start=point(loop,0,s*a[0],a[1]),end=point(loop,0,s*b[0],b[1]);
    const p=lineFrame(start,end),d=length(start,end);
    part(p,0,0,-d/2,r,r,d+r,skin,r/2);
  }
  for(let i=1;i<points.length;i++)finger(points[i-1],points[i],.0175);
  finger([.058,-.012],[0,-.055],.021);
  part(loop,-.01,s*.078,-.007,.048,.053,.079,skin,-1);
}

function animate(poses, actor, now) {
  const key = actor.id ?? actor;
  let pose = poses.get(key);
  const moving = actor.moving ? 1 : 0, running = actor.run ? moving : 0;
  if (!pose) {
    const seed = (poses.size+1)*2.4;
    pose = { time: now, phase: seed, seed, speed: moving, sprint: running };
    poses.set(key,pose);
  }
  const dt = min(.12,max(0,now-pose.time));
  const k = 1-Math.exp(-dt*15);
  const slope=Number.isFinite(actor.stair)?actor.stair:((actor.z-(pose.z??actor.z))/max(.003,dt*1.23))||0;
  pose.z=actor.z
  const last=pose.stair||0
  pose.stair=last+((moving&&!actor.bike&&!actor.jump?min(1,max(-1,slope)):0)-last)*k
  pose.speed += (moving-pose.speed)*k;
  pose.sprint += (running-pose.sprint)*k;
  pose.phase = (pose.phase + dt*(10+5*pose.sprint)) % (2*PI);
  if(actor.shuttle||actor.car){
    pose.cartSpin=((pose.cartSpin||0)+(actor.speed||0)*dt/.284)%(2*PI);
    // New observers need the crank and wheel state initialized even if the first frame is a cart.
    animateRide(pose,{bike:false,inside:true},dt);
  }else animateRide(pose,actor,dt);
  pose.time = now;
  return pose;
}

function actorShader(gl,receive=false,soft=false) {
  const shader=program(gl,receive,soft)
  const loc=k=>gl.getUniformLocation(shader,k)
  const lighting=Object.fromEntries(['stroke40','lineShade40','sunDir','daylight','cloud','inside','toSun','canopy','lampField','surfaceKind28','packStrength28','fabric28'].map(k=>[k,loc(k)]))
  return {shader,lighting,vpLoc:loc('vp'),eyeLoc:loc('eye'),shadowLoc:loc('shadow'),filmLoc:loc('translucent')}
}

// Project each animated bone onto a ground plane and soften its silhouette.
// Reuse the contact-shadow batch, with no extra shadow target or draw calls.
function projectBones(shade,sun,z,power){
  const k=1/max(.43,sun[2]),dx=sun[0]*k,dy=sun[1]*k;
  return (a,b,r)=>{
    const ax=a[0]-dx*(a[2]-z),ay=a[1]-dy*(a[2]-z);
    const bx=b[0]-dx*(b[2]-z),by=b[1]-dy*(b[2]-z);
    const plane=joint(null,.5*(ax+bx),.5*(ay+by),z+.025,0,0,Math.atan2(by-ay,bx-ax));
    add(shade,plane,0,0,0,Math.hypot(bx-ax,by-ay)*1.56+1.63*r,r*1.91,.01,'#172336',0,.46*power);
  }
}

export function createActors(gl,actorLight) {
  const basic=actorShader(gl)
  const outdoor=actorLight&&actorShader(gl,true)
  const rods = batch(gl,1), wheels = batch(gl,1,ringMesh(36,8));
  const bicycle = bikeRenderer(joint,add.bind(null,rods),add.bind(null,wheels));
  const near = batch(gl,4), far = batch(gl,2), shade = batch(gl,1);
  const poses = new Map(), cut = tailoring(gl);
  gl.bindBuffer(gl.ARRAY_BUFFER,null);
  const fullPart = add.bind(null,near), simplePart = add.bind(null,far);
  // Very small features (laces, zipper, fingertips) share the existing coarser batches.
  // This keeps all details at portrait distance without tessellating every button like a head.
  function scaledPart(p,x,y,z,w,d,h,color,r,shine){
    const size=max(w,d,h);
    add(size<.057?rods:size<.177?far:near,p,x,y,z,w,d,h,color,r,shine)
  }
  function lightPart(p,x,y,z,w,d,h,color,r,shine){
    add(max(w,d,h)<.098?rods:far,p,x,y,z,w,d,h,color,r,shine)
  }

  const ears = batch(gl,1,earMesh());
  const film = batch(gl,1,canopyMesh());
  const glass = batch(gl,1,windscreenMesh());
  const campus = campusProps(joint,simplePart,add.bind(null,rods),add.bind(null,wheels),add.bind(null,ears),add.bind(null,shade),add.bind(null,film),add.bind(null,glass));
  const pets = animalRenderer(joint,fullPart,simplePart,add.bind(null,rods),add.bind(null,wheels),add.bind(null,ears),add.bind(null,shade));

  const skins=[],decor=[],compiled=new Map()
  let atlasShapes,activeMaterial,lighting28,inking=false
  const prepare=(shape,soft)=>{
    const key=shape.name||shape
    if(compiled.has(key))return compiled.get(key)
    const raw=atlasShapes?.get(shape.name)||shape
    const b=soft?skinBatch28(gl,raw):batch(gl,1,raw)
    ;(soft?skins:decor).push(b)
    const apply=soft?b.add:(frame,color,shine=.03,x=1,y=1,z=1,blink=0)=>add(b,frame,0,0,0,2*x,2*y,2*z,color,blink>0?-4-blink:-3,shine)
    const render=(...args)=>{
      apply(...args)
      if(inking)b.inkEnd=b.used
    }
    compiled.set(key,render)
    return render
  }
  const mesh28=shape=>prepare(shape,false)
  const faceNear=createStudentFace40({surface,joint,mesh:mesh28})
  const {student}=createBody28({
    joint,point,blend,length,hinge,lineFrame,handHeart,bodyAction,restingRoot,loaded25,
    COLORS,monogram,pedalPoint,gripPoint,add,mesh:mesh28,skin:shape=>prepare(shape,true),
    face:faceNear,
    getShape:name=>atlasShapes?.get(name)
  })
  const softBasic=actorShader(gl,false,true), softSun=actorLight&&actorShader(gl,true,true)
  const white=gl.createTexture()
  gl.activeTexture(gl.TEXTURE12)
  gl.bindTexture(gl.TEXTURE_2D,white)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,128]))
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0)
  function flush(b,ink=false) {
    if (!b.used) return;
    const mat=b.material||0
    if(activeMaterial!==mat){
      gl.uniform1i(lighting28.surfaceKind28,mat)
      activeMaterial=mat
    }
    gl.bindVertexArray(b.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,b.buffer);
    if(!b.uploaded)gl.bufferData(gl.ARRAY_BUFFER,b.data,gl.STREAM_DRAW,0,b.used);
    if (b === shade) gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,b.used/20);
    else gl.drawElementsInstanced(gl.TRIANGLES,b.count,gl.UNSIGNED_SHORT,0,(ink?b.inkEnd:b.used)/(b.stride||20));
    if(!ink){b.used=0;b.inkEnd=0;b.uploaded=false}else b.uploaded=true
  }

  // Called after the opaque campus pass, using its LEQUAL depth buffer.
  return function draw(vp, actors, timeSeconds, eye, options = {}) {
    const { quality=2, sunDir=[.73,-.42,.93],daylight=1,inside=false,weather='sunny' }=options;
    const cloud=weather==='rain'?1:weather==='cloudy'?.6:0;
    const padX = 1.4*(1+Math.hypot(vp[0],vp[4],vp[8]));
    const padY = 1.4*(1+Math.hypot(vp[1],vp[5],vp[9]));
    const now=options.now??timeSeconds*1000;
    const pack=options.pack28
    atlasShapes=pack?.shapes
    for(const marker of options.beacons||[])campus.beacon(marker,eye,timeSeconds);
    if(!inside){
      for(const c of options.cats||[])pets.cat(c,timeSeconds,eye,quality);
      pets.wildlife?.(options.wildlife,timeSeconds,eye,quality);
      const user=options.angler;
      if(user?.fishing && !actors.some(p=>p.id===user.id))
        pets.fishingGear(pets.tackle(joint(null,user.x,user.y,user.z,0,0,user.az),user,now,true));
    }
    // A dense group may face the same landmark. Reserve finger meshes for
    // the nearest students. More distant players keep their colors and poses.
    const budget=quality>=3?14:quality>=2?10:6
    const nearIds=actors.length>budget?new Set(actors.filter(a=>!a.ambient&&!a.car)
      .map(a=>({id:a.id,d:(a.x-eye[0])**2+(a.y-eye[1])**2+(a.z-eye[2])**2}))
      .sort((a,b)=>a.d-b.d).slice(0,budget).map(v=>v.id)):null
    // Contiguous near instances can share the VBO with distant instances,
    // while the silhouette pass draws only the near prefix.
    const order=actors.length<2?actors:actors.slice().sort((a,b)=>{
      const d=p=>p.ambient?Infinity:(p.x-eye[0])**2+(p.y-eye[1])**2+(p.z-eye[2])**2
      return d(a)-d(b)
    })
    for (const actor of order) {
      const anchor=!actor.shuttle&&actor.pose&&actor.seat||actor;
      const {x,y,z} = anchor, jump = actor.pose||actor.shuttle?0:actor.jump || 0, mid = z+jump+.87;
      const w = vp[3]*x+vp[7]*y+vp[11]*mid+vp[15];
      const size = actor.car?2.5:actor.shuttle?1.7:1;
      if (w < -1.4*size || Math.abs(vp[0]*x+vp[4]*y+vp[8]*mid+vp[12]) > w+padX*size ||
        Math.abs(vp[1]*x+vp[5]*y+vp[9]*mid+vp[13]) > w+padY*size) continue;
      const root = joint(null,x,y,z+jump,0,0,anchor.az || 0);
      const detail = w < (actor.ambient?5+quality*1.65:9+quality*4)
      const focus=!nearIds||nearIds.has(actor.id)
      const fine = focus&&w < (actor.ambient?2+quality*.65:4+quality*2.5);
      const part = w<1.9?fullPart:!fine||quality<2?lightPart:scaledPart;
      let ride=0;
      {
        const pose=animate(poses,actor,timeSeconds);
        if(actor.car){campus.car(root,actor,pose,detail,daylight);continue}
        if(actor.shuttle)campus.shuttle(root,actor,pose,detail,daylight);
        ride=pose.mounted;
        const base=ride>0?bicycle(root,pose,simplePart,COLORS[actor.color]||COLORS[0],detail,fine,daylight,actor):root;
        const rig=actor.fishing&&!inside&&!actor.bike&&!actor.shuttle?pets.tackle(root,actor,now):null;
        if(rig)pets.fishingGear(rig);
        const peer=actor.partner?(options.partners||actors).find(p=>p.id===actor.partner):null;
        const cast=!inside&&daylight>.08&&quality>0&&detail&&!actor.shuttle?
          projectBones(shade,sunDir,z,daylight*(1-.8*cloud)):null;
        const distance=Math.hypot(eye[0]-x,eye[1]-y,eye[2]-mid)
        const tier=actor.ambient||distance>14?0:distance>7?Math.min(1,pack?.tier||0):pack?.tier||0
        const hero=focus&&!actor.ambient&&distance<6.5
        inking=quality>=2&&focus&&!actor.ambient&&distance<8
        student(part,base,actor,pose,timeSeconds,detail||hero,rig,campus,cut,fine||hero,peer,!jump&&detail?shade:null,eye,cast,
          {tier,actor,eye,time:timeSeconds,mouth:options.mouth28?.(actor.id)||0,heightAt:options.heightAt,distance,sheet:options.sheet});
      }
      const radius = (actor.shuttle?2.45:1.15)+jump*.33;
      add(shade,root,-.07,.04,.019-jump,radius+ride*.83,radius*(.91-.233*ride),.01,'#182338',0,.43/(1+jump));
      if (ride) for (const x of [-.55,.535])
        add(shade,root,x,0,.022-jump,.52,.29,.01,'#131822',0,.63*ride);
      if (ride>.95 && daylight<.7 && !inside && quality>0) {
        const beam=joint(root,.62,0,.024,0,0,-(actor.steer||0)*.205);
        add(shade,beam,1.38,0,0,3.69,1.24,.01,'#ffebc9',0,.34*(1.-daylight));
      }
      if(!inside && daylight>.05 && quality>0 && (!detail||actor.shuttle)) {
        const dx=sunDir[0],dy=sunDir[1],len=Math.min(1.24,.55/(sunDir[2]+.13));
        const patch=joint(null,x-dx*len,y-dy*len,z+.017,0,0,Math.atan2(dy,dx));
        add(shade,patch,0,0,0,radius+len*1.62,radius*.76,.01,'#332d3c',0,.28*daylight*(1-.77*cloud));
      }
    }
    atlasShapes=null
    for (const [key, pose] of poses) if (timeSeconds-pose.time > 3) poses.delete(key);
    if (!shade.used&&!rods.used&&!near.used&&!far.used&&!wheels.used&&!decor.some(b=>b.used)&&!skins.some(b=>b.used)) return;
    const lit=actorLight&&!inside&&quality>=1&&actorLight()
    gl.activeTexture(gl.TEXTURE12)
    gl.bindTexture(gl.TEXTURE_2D,pack?.actor||white)
    gl.activeTexture(gl.TEXTURE0)
    function use({shader,lighting,vpLoc,eyeLoc,shadowLoc,filmLoc}){
    activeMaterial=-1
    lighting28=lighting
    gl.useProgram(shader);
    gl.uniform1i(lighting.lineShade40,quality<2?1:0)
    gl.uniform1i(lighting.fabric28,12)
    gl.uniform1f(lighting.packStrength28,pack?.actor?(pack.tier===2?1:.84):0)
    if(lit){
      gl.activeTexture(gl.TEXTURE13);gl.bindTexture(gl.TEXTURE_2D,lit.depth)
      gl.uniform1i(lighting.canopy,13)
      gl.activeTexture(gl.TEXTURE11);gl.bindTexture(gl.TEXTURE_2D,lit.atlas)
      gl.uniform1i(lighting.lampField,11)
      gl.uniformMatrix4fv(lighting.toSun,false,lit.light)
      gl.activeTexture(gl.TEXTURE0)
    }
    gl.uniformMatrix4fv(vpLoc,false,vp);
    gl.uniform3fv(eyeLoc,eye);
    gl.uniform3fv(lighting.sunDir,sunDir);
    gl.uniform1f(lighting.daylight,daylight);
    gl.uniform1f(lighting.cloud,cloud);
    gl.uniform1i(lighting.inside,inside?1:0);
    gl.uniform1i(shadowLoc,0);
    gl.uniform1i(filmLoc,0);
    }
    // Draw the expanded back faces before the flat fills. Off-screen geometry
    // and building props never enter this pass.
    const outline=quality>=2&&actors.some(a=>Math.hypot(eye[0]-a.x,eye[1]-a.y)<9)
    function paint(list){
      if(outline){
        const culling=gl.isEnabled(gl.CULL_FACE)
        gl.enable(gl.CULL_FACE)
        gl.cullFace(gl.FRONT)
        gl.uniform1f(lighting28.stroke40,options.fitting?.0032:.00195)
        for(const b of list)if(b.inkEnd&&[2,6,7].includes(b.material)){
          flush(b,true)
        }
        gl.uniform1f(lighting28.stroke40,0)
        gl.cullFace(gl.BACK)
        if(!culling)gl.disable(gl.CULL_FACE)
      }
      for(const b of list)flush(b)
    }
    if(skins.some(b=>b.used)){
      use(lit?softSun:softBasic)
      paint(skins)
    }
    const main=lit?outdoor:basic
    const {shadowLoc,filmLoc}=main
    use(main)
    paint(decor)
    for(const b of cut.batches)flush(b);
    flush(near);
    flush(far);
    flush(rods);
    flush(wheels);
    flush(ears);
    gl.uniform1i(shadowLoc,1);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    flush(shade);
    if(film.used||glass.used){
      gl.uniform1i(shadowLoc,0);
      gl.uniform1i(filmLoc,1);
      flush(glass);
      flush(film);
    }
    gl.activeTexture(gl.TEXTURE12);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0)
    gl.disable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ZERO);
    gl.depthMask(true);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER,null);
  };
}
