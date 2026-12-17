// WebGL 2. z up, metres, linear light. All assets are local.
const $=s=>document.querySelector(s), D=DATA, cvs=$('#scene'), gl=cvs.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
const {cos,sin,atan2,hypot,sqrt,PI,tan,abs,min,max,floor}=Math, rad=PI/180;
const clamp=(x,a,b)=>max(a,min(x,b)), norm=v=>{let l=hypot(...v);return v.map(a=>a/l)}, dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
function fatal(e){$('#load').hidden=false;$('#loading').textContent='打开失败 · '+(e.message||e);console.error(e)}
if(!gl)throw new Error('请使用支持 WebGL 2 的浏览器并开启图形加速。');
const g=gl;
const bytes=s=>{if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);let p=atob(s),a=new Uint8Array(p.length);for(let i=0;i<p.length;i++)a[i]=p.charCodeAt(i);return a};
async function unpack(id){let a=bytes(D[id]);delete D[id];const stream=new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'));return new Uint8Array(await new Response(stream).arrayBuffer())}
function program(v,f){
 const p=g.createProgram();
 for(const [type,code] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
   const s=g.createShader(type);g.shaderSource(s,'#version 300 es\nprecision highp float;\n'+code);g.compileShader(s);
   if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));
   g.attachShader(p,s);g.deleteShader(s);
 }
 g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
 let u={};for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){let n=g.getActiveUniform(p,i).name;u[n]=g.getUniformLocation(p,n)}
 return {u,p}
}
const quad=`out vec2 uv;
void main(){
vec2 xy=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
gl_Position=vec4(xy,.9999999,1.);uv=xy;}`;
const ray=`vec2 sphere(vec3 d) {
 return vec2(.5-atan(d.y,d.x)*.159154943,.5-asin(clamp(d.z,-1.,1.))*.318309886);
}`;
const bg=program(quad,`in vec2 uv;uniform mat3 basis;uniform sampler2D image;out vec4 frag;
`+ray+`
void main(){
 vec3 d=normalize(basis*vec3(uv,1.));vec2 t=sphere(d);
 vec2 dx=dFdx(t),dy=dFdy(t);dx.x-=round(dx.x);dy.x-=round(dy.x);
 vec3 rgb=textureGrad(image,t,dx,dy).rgb;
 frag=vec4(rgb*(1.-.026*dot(uv,uv)),1.);
}`);
function makeTex(unit){
 let t=g.createTexture();g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,t);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
 return t
}
const aniso=g.getExtension('EXT_texture_filter_anisotropic');
async function imageTex(unit,data,type='jpeg',rotate=false){
 let bmp=await createImageBitmap(new Blob([bytes(data)],{type:'image/'+type}),{premultiplyAlpha:'none',colorSpaceConversion:'none'});
 if(bmp.width>g.getParameter(g.MAX_TEXTURE_SIZE)){
   let w=g.getParameter(g.MAX_TEXTURE_SIZE),h=Math.round(bmp.height*w/bmp.width);
   let small=await createImageBitmap(bmp,{resizeWidth:w,resizeHeight:h,resizeQuality:'high'});bmp.close();bmp=small;
 }
 let tex=makeTex(unit);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,bmp);bmp.close();
 if(rotate)g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
 g.generateMipmap(g.TEXTURE_2D);
 if(aniso&&!rotate)g.texParameterf(g.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,min(4,g.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 return tex
}
const bind=(t,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t)};
function background(t,az,alt,h,v){
 const c=cos(az),s=sin(az),co=cos(alt),si=sin(alt);
 g.disable(g.DEPTH_TEST);g.bindVertexArray(null);g.useProgram(bg.p);bind(t,0);g.uniform1i(bg.u.image,0);
 g.uniformMatrix3fv(bg.u.basis,false,[h*s,-h*c,0,-si*c*v,-si*s*v,co*v,co*c,co*s,si]);g.drawArrays(g.TRIANGLES,0,3);
}
// Quantized coordinates are local to each spatial cell, not to the whole site.
const geo=`
layout(location=0) in vec3 p;
layout(location=1) in vec4 data;
uniform vec3 lo,span;
uniform vec4 root;
uniform vec3 scale;
uniform mat4 vp;
out vec3 world;
flat out vec4 color;
void main(){
 vec3 m=(lo+p*span)*scale;
 float c=cos(root.w),s=sin(root.w);
 world=vec3(m.x*c-m.y*s,m.y*c+m.x*s,m.z)+root.xyz;
 color=data;gl_Position=vp*vec4(world,1.);
}`;
const lighting=`
uniform vec3 eye,sun;
uniform mat4 light;
uniform highp sampler2DShadow shadows;
uniform float radius;
out vec4 frag;
float visibility(vec3 pos,vec3 n){
 vec3 uv=(light*vec4(pos+(.00021*radius+.0015)*n,1.)).xyz*.5+.5;
 vec2 border=abs(uv.xy-.5);
 float edge=max(border.x,border.y);
 if(edge>.5)return 1.;
 float stepSize=.7/float(textureSize(shadows,0).x);
 uv.z-=radius<21.?.0000012:.000006+.00000017*radius;
 float a=texture(shadows,uv+vec3(-stepSize,stepSize,0.))
       +texture(shadows,uv+vec3(stepSize,stepSize,0.))
       +texture(shadows,uv+vec3(-stepSize,-stepSize,0.))
       +texture(shadows,uv+vec3(stepSize,-stepSize,0.));
 return mix(.25*a,1.,smoothstep(.395,.5,edge));
}
vec3 haze(vec3 c,float distance){
 return mix(c,vec3(.714,.798,.864),1.-exp(-.00049*max(distance-29.,0.)));
}`;
const surface=`in vec3 world;flat in vec4 color;
uniform bool dial; uniform sampler2D grass,concrete,road,tile,env,grassN,concreteN,roadN,tileN;
`+lighting+ray+`
void main(){
 vec3 e=eye-world;float d=length(e);vec3 V=e/max(d,.00001);
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));if(dot(n,V)<0.)n=-n;
 int k=int(.5+255.*color.a);
 vec3 a=pow(color.rgb,vec3(2.2));
 if(k==9){frag=vec4(mix(color.rgb,vec3(.76,.828,.88),.29),1);return;}
 vec2 uv=abs(n.z)>.64?world.xy:vec2(abs(n.x)>abs(n.y)?world.y:world.x,world.z);
 vec2 m=vec2(0);
 if(k==0&&dial){
   vec2 granite=uv/.39;
   a*=.45+1.24*texture(concrete,granite).g+.55*(texture(road,granite*.66).g-.37);m=(texture(concreteN,granite).xy-.5)*.35;
 }else if(k==2){
   vec3 q=texture(grass,uv/7.4).rgb;
   a*=.43+dot(q,q)*1.77;m=texture(grassN,uv/7.4).xy-.5;
 }else if(k==3){
   a*=.49+4.2*pow(texture(road,uv/3.8).g,2.2);m=(texture(roadN,uv/3.8).xy-.5)*.65;
 }else if(k==4){
   a*=.43+1.76*pow(texture(tile,uv/4.2).g,2.2);m=texture(tileN,uv/4.2).xy-.5;
 }else if(k==8){
   a*=.66+1.25*pow(texture(concrete,uv/5.5).g,2.2);m=(texture(concreteN,uv/5.5).xy-.5)*.25;
 }else if(k==1){
   m=.34*(texture(grassN,world.xy/vec2(13.,4.1)).xy-.5)+.055*(texture(roadN,world.xy/vec2(5.,2.)).xy-.5);
 }
 float vis=visibility(world,n);
 n=normalize(n+(abs(n.z)>.65?vec3(m,0):abs(n.x)>abs(n.y)?vec3(0,m):vec3(m.x,0,m.y)));
 float nd=dot(n,sun);vec3 sunCol=mix(vec3(1.32,.76,.47),vec3(1.32,1.1,.914),smoothstep(.03,.65,sun.z));
 vec3 ambient=vec3(.322,.389,.495)*(.87+.24*n.z);
 vec3 lin=a*(ambient+sunCol*max(nd,0.)*vis);
 if(k==7){
  lin=a*(ambient*.75+sunCol*(.38+.65*abs(nd))*(.065+.97*vis));
 }else if(k==5||k==6||k==1){
  float fres=pow(1.-abs(dot(V,n)),4.);
  vec3 refl=reflect(-V,n);
  vec3 envC=pow(textureLod(env,sphere(refl),k==6?4.:1.5).rgb,vec3(2.2));
  envC=mix(vec3(.102,.137,.126),envC,smoothstep(-.1,.14,refl.z));
  if(k==5)lin=lin*.43+envC*(.16+.49*fres)*(.38+.62*vis);
  if(k==1)lin=lin*.74+envC*(.21+.38*fres);
  if(k==6)lin+=envC*a*(.28+.39*fres);
  lin+=vec3(.78,.65,.54)*vis*pow(max(0.,dot(refl,sun)),k==6?66.:332.);
 }else if(k==10){lin+=a*.78;}
 vec3 rgb=pow(lin/(.86+.36*lin),vec3(.4545));frag=vec4(haze(rgb,d),1.);
}`;
const billboard=`
layout(location=2) in vec4 pos;
layout(location=3) in vec2 size;
uniform mat4 vp;uniform vec3 right,up;
out vec2 uv;out vec3 world;
void main(){
 int i=gl_VertexID;
 float x=(i==0||i==3||i==5)?0.:1.,y=(i==0||i==1||i==3)?0.:1.;
 world=pos.xyz+right*(x-.5)*16.*size.x+vec3(0,0,5.1)*size.y+up*(y-.5)*16.*size.y;
 gl_Position=vp*vec4(world,1.);
 uv=vec2((pos.w+.01+.98*x)/15.,1.-y);
}`;
const sprites=`in vec2 uv;in vec3 world;uniform sampler2D woods;`+lighting+`
void main(){
 vec4 p=texture(woods,uv);
 if(p.a<.36)discard;
 frag=vec4(haze(p.rgb*1.05,length(eye-world)),1.);
}`;
function makeMatrix(r,u,f,at,w,h,ortho=false){
 const a=new Float32Array(16);
 let far=6500,near=.12,depth=ortho?1/3500:(far+near)/(far-near);
 for(let i=0;i<3;i++){
  a[i*4]=r[i]/w;a[i*4+1]=u[i]/h;a[i*4+2]=f[i]*depth;a[i*4+3]=ortho?0:f[i]
 }
 a[12]=-dot(at,r)/w;a[13]=-dot(at,u)/h;a[14]=-dot(at,f)*depth-(ortho?0:2*far*near/(far-near));a[15]=ortho?1:-dot(at,f);return a
}
function worldPass(){
 const beauty=program(geo,surface),depth=program(geo,'void main(){}'),trees=program(billboard,sprites),treeDepth=program(billboard,'in vec2 uv;uniform sampler2D woods;void main(){if(texture(woods,uv).a<.4)discard;}');
 let all=[],kinds=[],forest=[],nav,atlas,sky,base=[],sunMat,sunAt,sunR,litDir;
 function buffer(data,usage=g.STATIC_DRAW){const b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,data,usage);return b}
 const treeVao=g.createVertexArray();g.bindVertexArray(treeVao);const treeBuf=buffer(1,g.DYNAMIC_DRAW);
 for(let j=0;j<2;j++){g.enableVertexAttribArray(j+2);g.vertexAttribPointer(j+2,j?2:4,g.FLOAT,false,24,j*16);g.vertexAttribDivisor(j+2,1)}
 g.bindVertexArray(null);
 const res=min(g.getParameter(g.MAX_TEXTURE_SIZE),3072);
 const shadow=makeTex(1);g.texStorage2D(g.TEXTURE_2D,1,g.DEPTH_COMPONENT24,res,res);
 for(const [k,v] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE],[g.TEXTURE_COMPARE_FUNC,g.LEQUAL]])g.texParameteri(g.TEXTURE_2D,k,v);
 const fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,shadow,0);g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);
 if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('阴影缓冲不可用');
 g.bindFramebuffer(g.FRAMEBUFFER,null);
 const names=['grass','concrete','road','tile','grassN','concreteN','roadN','tileN'];
 async function load(){
    const meta=JSON.parse(new TextDecoder().decode(await unpack('chunks.gz')));
    const bytes=await unpack('world.gz');let offset=0;
    const meshBuffer=buffer(bytes);
    for(let item of meta.parts){
        const [id,n,x,y,z,a,b,c,k]=item;
        const vao=g.createVertexArray();g.bindVertexArray(vao);
        g.bindBuffer(g.ARRAY_BUFFER,meshBuffer);
        for(let i=0;i<2;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,i?4:3,i?g.UNSIGNED_BYTE:g.UNSIGNED_SHORT,true,10,offset+(i?6:0))}
        offset+=n*30;
        const o={id,vao,n:n*3,lo:[x,y,z],s:[a,b,c],center:[x+a/2,y+b/2,z+c/2],r:.5*hypot(a,b,c)};
        if(k>=0)kinds[k]=o;else all.push(o);
    }
    g.bindVertexArray(null);
    if(offset!==bytes.length)throw Error('网格长度不符');
    for(let k=0;k<meta.trees.length;k++)for(let a of meta.trees[k])forest.push({k,a});
    nav=await unpack('walk.bin.gz');
    const files=['grass','wall','road','pave','grassN','wallN','roadN','paveN'];
    [sky,atlas,...base]=await Promise.all([imageTex(0,D['sky.jpg'],'jpeg',true),imageTex(2,D['woods.png'],'png'),...files.map((name,i)=>imageTex(i+3,D[name+'.jpg']))]);
    for(const k in D)if(k!='stops')delete D[k];
 }
 function height(x,y){
    let i=floor((x+1024)*4),j=floor((y+1024)*4);
    if(i<0||i>8191||j<0||j>8191)return -1;
    let p=nav[i+j*8192];return p===255?-1:p*.1
 }
 const spritesCPU=new Float32Array(6*21000);
 function render(eye,az,alt,h,v,lightDir,clockMode){
   const forward=[cos(alt)*cos(az),cos(alt)*sin(az),sin(alt)],right=[sin(az),-cos(az),0],up=cross(right,forward);
   const fovH=hypot(h,1),fovV=hypot(v,1);
   const shadowR=clockMode?18:eye[2]>55?min(935,eye[2]*2.4):79;
   const vp=makeMatrix(right,up,forward,eye,h,v);
   function visible(x,y,z,r){
     let a=x-eye[0],b=y-eye[1],c=z-eye[2],d=a*forward[0]+b*forward[1]+c*forward[2];
     return d>-r&&abs(a*right[0]+b*right[1])<=d*h+r*fovH&&abs(a*up[0]+b*up[1]+c*up[2])<=d*v+r*fovV;
   }
   function closeToLight(x,y,z,r){
     return abs(x-sunAt[0])<sunR*1.6+r+z*1.6&&abs(y-sunAt[1])<sunR*1.6+r+z*1.6
   }
   function pass(shade){
     const {p,u}=shade?depth:beauty;
     const mat=shade?sunMat:vp;
     g.useProgram(p);g.uniformMatrix4fv(u.vp,false,mat);
     if(!shade){
       bind(shadow,1);g.uniform1i(u.shadows,1);g.uniform1i(u.env,0);g.uniform3fv(u.eye,eye);g.uniform3fv(u.sun,lightDir);g.uniform1f(u.radius,sunR);
       g.uniformMatrix4fv(u.light,false,sunMat);
       base.forEach((t,i)=>{bind(t,i+3);g.uniform1i(u[names[i]],i+3)});
     }
     function object(o){
       if(!shade)g.uniform1i(u.dial,o.id===19?1:0);
       g.bindVertexArray(o.vao);
       g.uniform3fv(u.lo,o.lo);g.uniform3fv(u.span,o.s);g.drawArrays(g.TRIANGLES,0,o.n)
     }
     g.uniform4f(u.root,0,0,0,0);g.uniform3f(u.scale,1,1,1);
     for(const o of all){
       if(shade?(o.id==17||!closeToLight(...o.center,o.r)):!visible(...o.center,o.r))continue;
       object(o);
     }
     let count=0,near=[];
     for(const {k,a} of forest){
        const x=a[0],y=a[1],z=a[2]+a[6]*5.1,r=8*a[6];
        if(shade?!closeToLight(x,y,z,r):!visible(x,y,z,r))continue;
        const d=(eye[0]-x)**2+(eye[1]-y)**2+(eye[2]-z)**2;
        if(d<31*31)near.push({a,k,d});else sprite(a,k);
     }
     function sprite(a,k){
        let i=count++*6;
        spritesCPU[i++]=a[0];spritesCPU[i++]=a[1];spritesCPU[i++]=a[2];spritesCPU[i++]=k;
        spritesCPU[i++]=(a[4]+a[5])*.5;spritesCPU[i]=a[6];
     }
     near.sort((a,b)=>a.d-b.d);
     for(let i=0;i<near.length;i++){
        let {k,a}=near[i];
        if(i>=16){sprite(a,k);continue;}
        g.uniform4f(u.root,a[0],a[1],a[2],a[3]);g.uniform3f(u.scale,a[4],a[5],a[6]);object(kinds[k])
     }
     if(count){
       const {p,u}=shade?treeDepth:trees;
       g.useProgram(p);g.uniformMatrix4fv(u.vp,false,mat);
       g.uniform3fv(u.right,shade?norm([lightDir[1],-lightDir[0],0]):right);
       g.uniform3fv(u.up,shade?[0,0,1]:norm([up[0]*abs(sin(alt)),up[1]*abs(sin(alt)),max(.16,up[2])]));
       if(!shade)g.uniform3fv(u.eye,eye);
       bind(atlas,2);g.uniform1i(u.woods,2);
       g.bindVertexArray(treeVao);g.bindBuffer(g.ARRAY_BUFFER,treeBuf);
       g.bufferData(g.ARRAY_BUFFER,spritesCPU.subarray(0,count*6),g.DYNAMIC_DRAW);
       g.drawArraysInstanced(g.TRIANGLES,0,6,count);
     }
   }
   g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
   if(!sunAt||abs(sunR-shadowR)>2||hypot(...sunAt.map((x,i)=>x-eye[i]))>shadowR*.24||dot(lightDir,litDir)<.999999){
     litDir=lightDir;sunAt=eye.slice();sunR=shadowR;
     let side=norm([-lightDir[1],lightDir[0],0]),tip=cross(lightDir,side);
     sunMat=makeMatrix(side,tip,lightDir.map(x=>-x),sunAt,sunR,sunR,true);
     g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,res,res);g.clear(g.DEPTH_BUFFER_BIT);
     pass(true);g.bindFramebuffer(g.FRAMEBUFFER,null);
   }
   g.viewport(0,0,cvs.width,cvs.height);g.clear(g.DEPTH_BUFFER_BIT);
   background(sky,az,alt,h,v);
   g.enable(g.DEPTH_TEST);
   pass(false);
   g.bindVertexArray(null)
 }
 return {load,render,height}
}
