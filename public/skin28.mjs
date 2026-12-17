// Flexible garments and hands use a local palette of up to four affine transforms.
// One instance per limb, no per-vertex JavaScript deformation or extra framebuffer.
export const material28 = mat=>({skin:1,hair:2,cloth:3,shoe:4}[mat]||0)
export const skinVs28=`#version 300 es
precision highp float;
layout(location=0) in vec4 aNormal;
layout(location=1) in vec4 position;
layout(location=2) in vec4 weights;
layout(location=3) in vec4 paint;
layout(location=4) in mat3x4 bone0;
layout(location=7) in mat3x4 bone1;
layout(location=10) in mat3x4 bone2;
layout(location=13) in mat3x4 bone3;
uniform mat4 vp;
out vec3 world,normal,tint28,surface28;
out vec2 uv;
flat out vec4 color;
void main(){
  mat3x4 skin=bone0*weights.x+bone1*weights.y+bone2*weights.z+bone3*weights.w;
  world=vec4(position.xyz,1.)*skin;
  normal=vec4(aNormal.xyz,0.)*skin;
  tint28=vec3(mod(aNormal.w,4096.),floor(aNormal.w/4096.),position.w)/1024.;
  color=paint;
  surface28=position.xyz;
  uv=vec2(0.);
  gl_Position=vp*vec4(world,1.);
}`

export function skinBatch28(gl,shape){
 const {vertices:v,indices,joints,weights,tint}=shape
 const n=v.length/6
 if(n!==Math.floor(n)||joints.length!==4*n||weights.length!==4*n)throw Error('Invalid wardrobe geometry')
 const attr=new Float32Array(12*n)
 const pack=x=>Math.min(4095,Math.max(0,Math.round(x*1024)))
 for(let i=0;i<n;i++){
   for(let k=0;k<3;k++){attr[12*i+k]=v[i*6+k];attr[12*i+4+k]=v[i*6+3+k]}
   const t=i*3
   attr[12*i+3]=pack(tint?.[t]??1)+4096*pack(tint?.[t+1]??1)
   attr[12*i+7]=pack(tint?.[t+2]??1)
   let total=0
   for(let k=0;k<4;k++){
     const j=joints[4*i+k],w=weights[4*i+k]
     if(j>=4||w<0||!Number.isFinite(w))throw Error('Invalid skin weight')
     attr[12*i+8+j]+=w
     total+=w
   }
   if(Math.abs(total-1)>.001)throw Error('Unnormalised skin weight')
 }
 const vao=gl.createVertexArray(),buffer=gl.createBuffer()
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,attr,gl.STATIC_DRAW)
 for(let i=0;i<3;i++){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16)
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 for(let i=3;i<=15;i++){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,4,gl.FLOAT,false,52*4,(i-3)*16)
   gl.vertexAttribDivisor(i,1)
 }
 gl.bindVertexArray(null)
 const batch={vao,buffer,material:material28(shape.material),count:indices.length,data:new Float32Array(52*32),used:0,stride:52}
 batch.add=(bones,color,shine=.03)=>{
   if(!bones[0]||bones.length>4)throw Error('Invalid bone palette')
   if(batch.used===batch.data.length){
     const copy=new Float32Array(batch.used*2)
     copy.set(batch.data);batch.data=copy
   }
   const a=batch.data,c=parseInt(color.slice(1),16)
   let t=batch.used
   a[t++]=(c>>16)/255;a[t++]=((c>>8)&255)/255;a[t++]=(c&255)/255;a[t++]=shine
   for(let i=0;i<4;i++){
     const frame=bones[i]||bones[0]
     for(let k=0;k<3;k++){
       a[t++]=frame[k];a[t++]=frame[k+3];a[t++]=frame[k+6];a[t++]=frame[k+9]
     }
   }
   batch.used=t
 }
 return batch
}

// UVs live in the rest pose; no screen-space crawling when bending or walking.
// Signed micro-normals, occlusion and roughness occupy RGBA, four tileable quadrants.
export const actorMaterial28=`
uniform int surfaceKind28;
uniform highp sampler2D fabric28;
uniform float packStrength28;
in vec3 tint28, surface28;
vec4 materialLight28(inout vec3 N,vec3 V,vec3 L,vec4 base){
  base.rgb *= tint28;
  if(surfaceKind28==0)return base;
  bool face=surfaceKind28==5,skin=surfaceKind28==1||face,hair=surfaceKind28==2;
  if(packStrength28>0.){
    vec3 p=surface28;
    vec2 uv28=vec2(p.y+.57*p.x,p.z-.12*p.x)*(hair?4.3:skin?6.0:2.9);
    vec2 tile=vec2((skin||surfaceKind28==3)?0.:.5,(skin||hair)?0.:.5);
    vec4 s=textureGrad(fabric28,tile+.003+.494*fract(uv28),dFdx(uv28)*.494,dFdy(uv28)*.494);
    vec3 tangent=normalize(cross(abs(N.z)>.95?vec3(0.,1.,0.):vec3(0.,0.,1.),N));
    vec3 bitangent=cross(N,tangent);
    vec2 slope=s.rg*2.-1.;
    float str=packStrength28*(skin?.09:hair?.21:.34);
    N=normalize(N+(slope.x*tangent+slope.y*bitangent)*str);
    base.rgb*=1.+(s.b-.5)*packStrength28*(skin?.15:hair?.58:.41);
    base.a*=mix(1.,1.47-s.a,packStrength28);
  }
  if(skin)base.rgb+=vec3(.028,.004,.001)*clamp(.8-dot(N,L),0.,1.);
  // Rest-space shading stays attached to skinned geometry through poses.
  if(face){
    vec3 p=surface28;
    float front=smoothstep(.03,.08,p.x);
    float brow=smoothstep(.009,.064,p.z)*front;
    float jaw=1.-smoothstep(-.111,-.071,p.z);
    float cheek=max(0.,1.-length((vec2(abs(p.y),p.z)-vec2(.045,-.023))*vec2(30.,50.)))*front;
    base.rgb*=1.-.22*brow-.21*jaw;
    base.rgb+=vec3(.032,-.017,-.009)*cheek;
    float wrap=max(0.,1.-abs(dot(N,V)));
    base.rgb+=vec3(.051,.012,.004)*wrap*max(0.,-dot(N,L));
    base.a*=1.7-.4*cheek;
  }
  if(hair){
    vec3 p=surface28;
    // Sub-pixel fibres blend back to their group average at game distance.
    float strand=(p.y+.31*p.x+.23*p.z+.005*sin(32.*p.z+18.*p.x))*2400.;
    float close=1.-smoothstep(.42,3.1,fwidth(strand));
    float fibres=close*(.078*sin(strand)+.05*sin(strand*1.63+.55));
    vec3 halfDir=normalize(L+V);
    float facing=max(0.,dot(N,halfDir));
    float crown=smoothstep(-.094,.024,p.z);
    base.rgb*=(.86+.14*crown)*(1.+fibres);
    base.a+=.024*crown+.059*pow(facing,6.)*(1.+fibres*2.);
  }
  if(surfaceKind28==3){
    // Fold shading and woven contrast follow the rest pose, with no extra texture reads.
    vec3 p=surface28;
    float fold=p.z*73.+2.1*sin(24.*p.y+12.*p.x);
    float close=1.-smoothstep(.55,2.6,fwidth(fold));
    float edge=1.-abs(dot(N,V));
    base.rgb*=1.+.028*close*sin(fold)*sin(15.*p.z)+.061*edge*edge;
    base.a*=.71;
  }
  return base;
}`

