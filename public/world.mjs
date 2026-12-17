import {stampPanes33,paneVertex33,spriteLook33,atmosphere,skyFragment,details,surfaceFragment,reflectedSurface,lampVertex,lampFragment,grassVertex,grassFragment} from './landscape.mjs'
// WebGL 2. z up, metres, linear light. All assets are local.
const $=s=>document.querySelector(s), D={}, cvs=$('#scene'), gl=cvs.getContext('webgl2',{antialias:!matchMedia('(pointer:coarse)').matches,alpha:false,powerPreference:'high-performance'});
const {cos,sin,atan2,hypot,sqrt,PI,tan,abs,min,max,floor}=Math, rad=PI/180;
const clamp=(x,a,b)=>max(a,min(x,b)), norm=v=>{let l=hypot(...v);return v.map(a=>a/l)}, dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
if(!gl)throw new Error('请使用支持 WebGL 2 的浏览器并开启图形加速。');
const g=gl;
const bytes=s=>s;
export {g,makeMatrix,worldPass,program};
export async function loadCampus(progress){
 const layout=[["world.gz", 0, 8857997], ["chunks.gz", 8857997, 9158290], ["sky.jpg", 9158290, 9431370], ["woods.png", 9431370, 10471841], ["grass.jpg", 10471841, 10540268], ["wall.jpg", 10540268, 10549552], ["road.jpg", 10549552, 10623572], ["pave.jpg", 10623572, 10705294], ["grassN.jpg", 10705294, 10806239], ["wallN.jpg", 10806239, 10833184], ["roadN.jpg", 10833184, 10926943], ["paveN.jpg", 10926943, 10939474]]
 // Keep parallel downloads independent of shader/mesh preparation, including retries.
 const controller=new AbortController()
 try{
   const urls=['world.bin','nav.bin','landscape.bin','facade.bin','daylight33.bin']
   const responses=await Promise.all(urls.map(file=>fetch('/assets/'+file,{signal:controller.signal})))
   if(!responses.every(r=>r.ok))throw Error('校园资源加载失败')
   const sizes=responses.map(r=>Number(r.headers.get('Content-Length')))
   const total=sizes.every(n=>n>0)?sizes.reduce((a,b)=>a+b,0):0
   let received=0,last=-1
   const step=n=>{
     received+=n
     const pct=total?Math.min(100,Math.floor(100*received/total)):Math.floor(received/100000)
     if(pct===last)return
     progress(total?'正在下载校园资源 · '+pct+'%':'已下载 '+(received/1e6).toFixed(1)+' MB')
     last=pct
   }
   const [data,walk,extra,facade,daylight33]=await Promise.all(responses.map(async r=>{
     if(!r.body?.getReader){const a=new Uint8Array(await r.arrayBuffer());step(a.length);return a}
     const rd=r.body.getReader(),parts=[]
     let len=0
     while(true){
       const {value,done}=await rd.read()
       if(done)break
       len+=value.length;parts.push(value);step(value.length)
     }
     const out=new Uint8Array(len)
     let pos=0
     for(const p of parts){out.set(p,pos);pos+=p.length}
     return out
   }))
   if(data.length!==layout.at(-1)[2])throw Error('校园数据版本不一致')
   for(const [name,a,b] of layout)D[name]=data.subarray(a,b)
   D['walk.bin.gz']=walk;D['landscape.gz']=extra;D['facade.gz']=facade;D.daylight33=daylight33
 }catch(error){controller.abort();throw error}
 const world=worldPass()
 progress('正在载入建筑与树木')
 await world.load()
 return world
}
async function unpack(id){let a=bytes(D[id]);delete D[id];const stream=new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'));return new Uint8Array(await new Response(stream).arrayBuffer())}
function program(v,f){
 const p=g.createProgram();
 for(const [type,code] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
   const s=g.createShader(type);g.shaderSource(s,'#version 300 es\nprecision highp float;\n'+code);g.compileShader(s);
   if(!g.getShaderParameter(s,g.COMPILE_STATUS)){const why=g.getShaderInfoLog(s);g.deleteShader(s);g.deleteProgram(p);throw Error(why)}
   g.attachShader(p,s);g.deleteShader(s);
 }
 g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS)){const why=g.getProgramInfoLog(p);g.deleteProgram(p);throw Error(why)}
 let u={};for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){let n=g.getActiveUniform(p,i).name;u[n]=g.getUniformLocation(p,n)}
 return {u,p}
}
const quad=`out vec2 uv;
void main(){
vec2 xy=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
gl_Position=vec4(xy,1.,1.);uv=xy;}`;
const ray=`vec2 sphere(vec3 d) {
 return vec2(.5-atan(d.y,d.x)*.159154943,.5-asin(clamp(d.z,-1.,1.))*.318309886);
}`;
const bg=program(quad,`in vec2 uv;uniform mat3 basis;uniform sampler2D image;out vec4 frag;
`+ray+atmosphere+skyFragment);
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
function background(t,az,alt,h,v,lightDir,mood){
 const c=cos(az),s=sin(az),co=cos(alt),si=sin(alt);
 g.depthMask(false);g.bindVertexArray(null);g.useProgram(bg.p);bind(t,0);g.uniform1i(bg.u.image,0);
 g.uniform3fv(bg.u.sun,lightDir);g.uniform4fv(bg.u.mood,mood);
 g.uniformMatrix3fv(bg.u.basis,false,[h*s,-h*c,0,-si*c*v,-si*s*v,co*v,co*c,co*s,si]);g.drawArrays(g.TRIANGLES,0,3);
}
// Quantized coordinates are local to each spatial cell, not to the whole site.
const geo=`
invariant gl_Position;
layout(location=0) in vec3 p;
layout(location=1) in vec4 data;
layout(location=4) in float ambientAccess;
#ifdef CAMPUS_BAKED29
layout(location=5) in vec2 bakedUV;
out vec2 uvBake29;
#endif
out float skyAccess;
out vec2 paneUV33;
uniform vec3 lo,span;
uniform vec4 root;
uniform vec2 breeze;
uniform vec3 scale;
uniform mat4 vp;
out vec3 world;
flat out vec4 color;
void main(){
 skyAccess=ambientAccess;
#ifdef CAMPUS_BAKED29
 uvBake29=bakedUV;
#endif
 vec3 m=(lo+p*span)*scale;
 float c=cos(root.w),s=sin(root.w);
 world=vec3(m.x*c-m.y*s,m.y*c+m.x*s,m.z)+root.xyz;
 // The trunk stays rooted. Only tree instances receive a non-zero gust.
 float flex=smoothstep(1.2,10.5,m.z);
 world.xy+=vec2(1.,.46)*flex*(breeze.x+breeze.y*flex);
 color=data;${paneVertex33}if(root.z!=0.&&data.a<.001)color.a=11./255.;gl_Position=vp*vec4(world,1.);
}`;
const lighting=atmosphere+`
uniform vec3 eye;
uniform mat4 light;
uniform highp sampler2DShadow shadows;
uniform float radius;
uniform highp sampler2DShadow closeDepth;
uniform mat4 closeLight;
uniform bool dual;
out vec4 frag;
float filtered(highp sampler2DShadow mapTex,vec3 uv,float width){
 vec3 s=vec3(width/float(textureSize(mapTex,0).x),0.,0.);
 return .25*(texture(mapTex,uv+s.xxy)+texture(mapTex,uv-s.xxy)
            +texture(mapTex,uv+vec3(s.x,-s.x,0.))+texture(mapTex,uv+vec3(-s.x,s.x,0.)));
}
float visibility(vec3 pos,vec3 n){
 if(mood.x<=.001)return 1.;
 float contact=1.,weight=0.;
#ifdef CAMPUS_PACK28
 // Cover both the PCF offset and the hardware linear footprint on level ground.
 // The orthographic light spans 7000 m in depth. A fixed offset alone produces
 // dark bands at low sun that look like corrugation in the stone and grass.
 float slope=n.z>.98?min(3.6,length(sun.xy)/max(.12,sun.z)):0.;
#endif
 if(dual){
   vec3 p=(closeLight*vec4(pos+.009*n,1.)).xyz*.5+.5;
   vec2 rim=abs(p.xy-.5);
   weight=1.-smoothstep(.388,.495,max(rim.x,rim.y));
   if(weight>0.){
#ifdef CAMPUS_PACK28
     p.z-=max(.0000037,1.82*50./7000.*slope/float(textureSize(closeDepth,0).x));
#else
     p.z-=.0000037;
#endif
     contact=filtered(closeDepth,p,.78);
     if(weight>=1.)return contact;
   }
 }
 vec3 uv=(light*vec4(pos+(.00021*radius+.0015)*n,1.)).xyz*.5+.5;
 vec2 border=abs(uv.xy-.5);
 float edge=max(border.x,border.y);
 if(edge>.5)return mix(1.,contact,weight);
 float bias=radius<21.?.0000012:.000006+.00000017*radius;
#ifdef CAMPUS_PACK28
 bias=max(bias,1.75*radius/3500.*slope/float(textureSize(shadows,0).x));
#endif
 uv.z-=bias;
 float farShade=filtered(shadows,uv,.7);
 return mix(mix(farShade,1.,smoothstep(.395,.5,edge)),contact,weight);
}
vec3 haze(vec3 c,float distance){
 float dawn=smoothstep(.28,.66,sun.x)*(1.-smoothstep(.13,.52,sun.z))*mood.x;
 float fog=(.00189+.0037*mood.y+.00335*dawn)*max(distance-28.+19.*dawn,0.);
 return mix(c,horizon()+vec3(.03,.043,.055)*dawn,1.-exp(-fog));
}`;
const surface=`in vec3 world;flat in vec4 color;
in float skyAccess;
uniform highp sampler3D daylight33;
uniform bool film;
uniform bool dial; uniform sampler2D grass,concrete,road,tile,env,grassN,concreteN,roadN,tileN;
`+lighting+ray+details+surfaceFragment;
const billboard=`
layout(location=2) in vec4 pos;
layout(location=3) in vec2 size;
uniform mat4 vp;uniform vec3 right,up;
uniform vec2 breeze;
out vec2 uv;out vec3 world;
void main(){
 int i=gl_VertexID;
 float x=(i==0||i==3||i==5)?0.:1.,y=(i==0||i==1||i==3)?0.:1.;
 world=pos.xyz+right*(x-.5)*16.*size.x+vec3(0,0,5.1)*size.y+up*(y-.5)*16.*size.y;
 if(breeze.y>0.)world.xy+=vec2(1.,.46)*y*breeze.y*sin(breeze.x+dot(pos.xy,vec2(.098,.174)));
 gl_Position=vp*vec4(world,1.);
 uv=vec2((pos.w+.01+.98*x)/15.,1.-y);
}`;
const sprites=`in vec2 uv;in vec3 world;uniform sampler2D woods;`+lighting+`
void main(){
 vec4 p=texture(woods,uv);
 if(p.a<.36)discard;
 `+spriteLook33+`
 frag=vec4(haze(p.rgb,length(eye-world)),1.);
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
 const standard=program(geo,surface),depth=program(geo,'void main(){}'),trees=program(billboard,sprites),treeDepth=program(billboard,'in vec2 uv;uniform sampler2D woods;void main(){if(texture(woods,uv).a<.4)discard;}');
 let premium
 const materialPrograms=[],bakedPrograms=[],parts29=[]
 // Check both gzip footers before attaching optional UVs by vertex offset.
 const meshCRC=['world.gz','chunks.gz'].map(id=>{
   const v=D[id]
   return v&&new DataView(v.buffer,v.byteOffset,v.byteLength).getUint32(v.byteLength-8,true)
 })
 function attach29(light){
   if(light.detach||light.failed)return !!light.detach
   if(!light.meshCRC?.every((v,i)=>v===meshCRC[i])){light.failed=true;return false}
   const entries=light.parts.map(([part,start,n])=>{
     const o=parts29[part]
     return o&&o.start===start&&o.n===n?o:null
   })
   if(!entries.every(Boolean)){light.failed=true;return false}
   const prev=g.getParameter(g.ARRAY_BUFFER_BINDING),vao=g.getParameter(g.VERTEX_ARRAY_BINDING)
   const buf=g.createBuffer()
   if(!buf){light.failed=true;return false}
   try{
     g.bindBuffer(g.ARRAY_BUFFER,buf)
     g.bufferData(g.ARRAY_BUFFER,light.uv,g.STATIC_DRAW)
     if(g.getError()!==g.NO_ERROR){g.deleteBuffer(buf);light.failed=true;return false}
     let offset=0
     for(const o of entries){
       g.bindVertexArray(o.vao)
       if(light.focus){
         o.prior33=o.light29
         o.savedUV33=o.uv29
       }
       o.light29=light
       o.uv29={buf,offset}
       g.enableVertexAttribArray(5)
       g.vertexAttribPointer(5,2,g.UNSIGNED_SHORT,true,4,offset)
       offset+=o.n*4
     }
     light.uv=null
     light.detach=()=>{
       const original=g.getParameter(g.VERTEX_ARRAY_BINDING),binding=g.getParameter(g.ARRAY_BUFFER_BINDING)
       for(const o of entries){
         if(o.light29!==light)continue
         g.bindVertexArray(o.vao)
         if(light.focus&&o.savedUV33){
           o.light29=o.prior33;o.uv29=o.savedUV33
           o.prior33=o.savedUV33=null
           g.bindBuffer(g.ARRAY_BUFFER,o.uv29.buf)
           g.vertexAttribPointer(5,2,g.UNSIGNED_SHORT,true,4,o.uv29.offset)
           continue
         }
         o.light29=o.uv29=o.prior33=o.savedUV33=null
         g.disableVertexAttribArray(5)
         g.bindBuffer(g.ARRAY_BUFFER,o.geometry)
         g.vertexAttribPointer(5,2,g.UNSIGNED_SHORT,true,10,0)
       }
       g.bindVertexArray(original);g.bindBuffer(g.ARRAY_BUFFER,binding)
       g.deleteBuffer(buf);light.detach=null
     }
     return true
   }finally{
     g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,prev)
   }
 }
 let all=[],kinds=[],forest=[],nav,atlas,sky,base=[],sunMat,sunAt,sunR,gradeLut;
 function buffer(data,usage=g.STATIC_DRAW){const b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,data,usage);return b}
 const treeVao=g.createVertexArray();g.bindVertexArray(treeVao);const treeBuf=buffer(1,g.DYNAMIC_DRAW);
 for(let j=0;j<2;j++){g.enableVertexAttribArray(j+2);g.vertexAttribPointer(j+2,j?2:4,g.FLOAT,false,24,j*16);g.vertexAttribDivisor(j+2,1)}
 g.bindVertexArray(null);
 const mobile=matchMedia('(pointer:coarse)').matches
 // Independent cache lifetimes keep the near pass from rerendering the whole map.
 const maxSize=g.getParameter(g.MAX_TEXTURE_SIZE)
 const layer=()=>({fb:null,tex:null,res:0,at:null,requested:0})
 const farMap=layer(),nearMap=layer()
 function release(layer){
   if(layer.fb)g.deleteFramebuffer(layer.fb)
   if(layer.tex)g.deleteTexture(layer.tex)
   layer.fb=null;layer.tex=null;layer.at=null;layer.res=0;layer.requested=0
 }
 function allocate(layer,size){
   if(layer.res===size)return true
   release(layer)
   layer.fb=g.createFramebuffer();layer.tex=makeTex(1)
   g.texStorage2D(g.TEXTURE_2D,1,g.DEPTH_COMPONENT24,size,size)
   for(const [k,v] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE],[g.TEXTURE_COMPARE_FUNC,g.LEQUAL]])g.texParameteri(g.TEXTURE_2D,k,v)
   g.bindFramebuffer(g.FRAMEBUFFER,layer.fb)
   g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,layer.tex,0)
   g.drawBuffers([g.NONE]);g.readBuffer(g.NONE)
   const complete=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE
   g.bindFramebuffer(g.FRAMEBUFFER,null)
   if(!complete){release(layer);return false}
   layer.res=size
   return true
 }
 function bindShadows(u){
   bind(farMap.tex,1);g.uniform1i(u.shadows,1)
   g.uniform1f(u.radius,farMap.r)
   g.uniformMatrix4fv(u.light,false,farMap.mat)
   const near=nearMap.at?nearMap:farMap
   bind(near.tex,13);g.uniform1i(u.closeDepth,13)
   g.uniform1i(u.dual,near!==farMap?1:0)
   g.uniformMatrix4fv(u.closeLight,false,near.mat)
 }
 const lake=program(geo,atmosphere+details+reflectedSurface);
 const mirroredTrees=program(billboard,'in vec2 uv;uniform sampler2D woods;uniform vec4 mood;out vec4 frag;void main(){vec4 c=texture(woods,uv);if(c.a<.4)discard;frag=vec4(c.rgb*(.36+.59*mood.x),1.);}');
 const bulbs=program(lampVertex,lampFragment);
 const lightVao=g.createVertexArray();
 let lightCount=0,ambient,water=[];
 const lakeFB=g.createFramebuffer(),lakeDepth=g.createRenderbuffer(),ref=makeTex(12)
 let mirror=new Float32Array(16),mw=0,mh=0,mirroredAt=-99,mirroredEye,mirroredDir,mirroredDay=-1
 for(const [k,v] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);
 function resizeLake(w,h){
   if(w===mw&&h===mh)return
   bind(ref,12);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null)
   g.bindFramebuffer(g.FRAMEBUFFER,lakeFB);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,ref,0);
   g.bindRenderbuffer(g.RENDERBUFFER,lakeDepth);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,w,h)
   g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,lakeDepth)
   if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('倒影缓冲不可用')
   g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindRenderbuffer(g.RENDERBUFFER,null)
   mw=w;mh=h;mirroredEye=null
 }
 resizeLake(1,1)
 const names=['grass','concrete','road','tile','grassN','concreteN','roadN','tileN'];
 async function load(){
    const [chunks,bytes,extra,walk,facade]=await Promise.all(['chunks.gz','world.gz','landscape.gz','walk.bin.gz','facade.gz'].map(unpack))
    const meta=JSON.parse(new TextDecoder().decode(chunks));
    const view=new DataView(extra.buffer), meshStart=8+view.getUint32(0,true), atlasStart=meshStart+view.getUint32(4,true)
    const info=JSON.parse(new TextDecoder().decode(extra.subarray(8,meshStart)))
    if(info.parts.filter(p=>p[8]>=0).length!==meta.trees.length||extra.length!==atlasStart+2048*2048*3||walk.length!==8192**2)throw Error('校园景观数据不完整')
    ambient=makeTex(11)
    g.texImage2D(g.TEXTURE_2D,0,g.RGB8,2048,2048,0,g.RGB,g.UNSIGNED_BYTE,extra.subarray(atlasStart))
    g.generateMipmap(g.TEXTURE_2D)
    lightCount=info.lights.length
    g.bindVertexArray(lightVao);buffer(new Float32Array(info.lights.flat()))
    g.vertexAttribPointer(0,3,g.FLOAT,false,0,0);g.enableVertexAttribArray(0)
    water=info.water.map(([x,y])=>[x*16-1016,y*16-1016])
    if(facade.length*10!==bytes.length||D.daylight33.length!==33*33*33*3)throw Error('校园光照数据版本不一致')
    // Sample a compact, log-spaced analytic daylight curve in the surface shader.
    gradeLut=g.createTexture();g.activeTexture(g.TEXTURE14)
    g.bindTexture(g.TEXTURE_3D,gradeLut)
    g.pixelStorei(g.UNPACK_ALIGNMENT,1)
    g.texImage3D(g.TEXTURE_3D,0,g.RGB8,33,33,33,0,g.RGB,g.UNSIGNED_BYTE,D.daylight33)
    g.pixelStorei(g.UNPACK_ALIGNMENT,4)
    for(const wrap of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T,g.TEXTURE_WRAP_R])g.texParameteri(g.TEXTURE_3D,wrap,g.CLAMP_TO_EDGE)
    for(const filter of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_3D,filter,g.LINEAR)
    function install(bytes,parts,ao){
    if(ao&&!mobile)stampPanes33(bytes,ao,parts)
    let offset=0;
    const meshBuffer=buffer(bytes),aoBuffer=ao&&buffer(ao);
    for(let item of parts){
        const [id,n,x,y,z,a,b,c,k,coarse,medium]=item;
        const vao=g.createVertexArray();g.bindVertexArray(vao);
        g.bindBuffer(g.ARRAY_BUFFER,meshBuffer);
        for(let i=0;i<2;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,i?4:3,i?g.UNSIGNED_BYTE:g.UNSIGNED_SHORT,true,10,offset+(i?6:0))}
        if(aoBuffer){
          g.bindBuffer(g.ARRAY_BUFFER,aoBuffer);g.enableVertexAttribArray(4)
          g.vertexAttribPointer(4,1,g.UNSIGNED_BYTE,true,1,offset/10)
        }
        offset+=n*30;
        const o={id,vao,coarse:3*coarse,medium:3*medium,n:n*3,lo:[x,y,z],s:[a,b,c],center:[x+a/2,y+b/2,z+c/2],r:.5*hypot(a,b,c)};
        if(aoBuffer){
          o.start=offset/10-o.n
          o.geometry=meshBuffer
          parts29.push(o)
        }
        o.half=[a*.5,b*.5,c*.5]
        if(id>=100){
          const [X,Y,Z,I,J,K]=item.slice(11)
          o.center=[(X+I)*.5,(Y+J)*.5,(Z+K)*.5];o.r=.5*hypot(I-X,J-Y,K-Z)
          o.half=[(I-X)*.5,(J-Y)*.5,(K-Z)*.5];o.id=id-100;o.detail=true
        }
        if(k>=0)kinds[k]=o;else all.push(o);
    }
    g.bindVertexArray(null);
    if(offset!==bytes.length)throw Error('网格长度不符');
    }
    install(bytes,meta.parts,facade);install(extra.subarray(meshStart,atlasStart),info.parts)
    // Keep sprite order stable. Only refresh the candidate list when the eye
    // has moved a significant distance. A guard band covers motion within it.
    for(let k=0;k<meta.trees.length;k++)for(let a of meta.trees[k])forest.push({k,a});
    nav=walk;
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
 // Distances, shadow resolution and tree budget scale independently of screen resolution.
 const tiers=[
   {res:768, end:360, first:44, second:105, trees:3, reach:19, reflected:0},
   {res:1024,end:455, first:70, second:158, trees:8, reach:27, reflected:0},
   {res:2048,end:650, first:116,second:241, trees:17,reach:43, reflected:448},
   {res:3072,end:805, first:165,second:315, trees:32,reach:62, reflected:768}
 ]
 const blades=program(grassVertex,lighting+grassFragment)
 const meadow=g.createVertexArray(), bladesCPU=new Float32Array(2*120*120)
 g.bindVertexArray(meadow)
 const stalks=buffer(1,g.DYNAMIC_DRAW)
 g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,8,0);g.vertexAttribDivisor(0,1)
 g.bindVertexArray(null)
 let fieldX=-1,fieldY=-1,stalkCount=0
 function fringe(eye,vp,mood){
   const q=mood[3]
   if(q<2||eye[2]>9)return
   // Use a 30 m patch. Rebuild only after crossing a two metre tile boundary.
   const X=8*floor(eye[0]/2),Y=8*floor(eye[1]/2)
   if(fieldX!==X||fieldY!==Y){
     fieldX=X;fieldY=Y;stalkCount=0
     for(let i=Y-56;i<Y+64;i++)for(let j=X-56;j<X+64;j++){
       const bits=(Math.imul(i,1327217885)^Math.imul(j,198491317))>>>0
       if((bits&7)>4)continue
       const x=(j+.156+((bits>>8)&255)*.00264)*.25
       const y=(i+.156+((bits>>16)&255)*.00264)*.25
       if(height(x,y)!==0)continue
       bladesCPU[stalkCount*2]=x;bladesCPU[stalkCount*2+1]=y;stalkCount++
     }
     g.bindBuffer(g.ARRAY_BUFFER,stalks);g.bufferData(g.ARRAY_BUFFER,bladesCPU.subarray(0,stalkCount*2),g.DYNAMIC_DRAW)
   }
   if(stalkCount){
     const {p,u}=blades
     g.useProgram(p);g.bindVertexArray(meadow)
     bindShadows(u)
     g.uniform3fv(u.eye,eye);g.uniform4fv(u.mood,mood);g.uniform1f(u.seconds,mood[2]);g.uniformMatrix4fv(u.vp,false,vp)
     g.drawArraysInstanced(g.TRIANGLES,0,q===2?9:15,stalkCount)
   }
 }
 // Camera depth is needed only for the desktop photo lens. Keep the regular
 // multisampled backbuffer for play and release both textures on leaving studio.
 let photo=null,photoFailed=false
 function releasePhoto(){
   if(!photo)return
   g.deleteTexture(photo.depth);g.deleteTexture(photo.color)
   g.deleteFramebuffer(photo.fb);photo=null
 }
 function photoTarget(w,h){
   if(photo?.w===w&&photo.h===h)return photo
   releasePhoto()
   const fb=g.createFramebuffer()
   g.bindFramebuffer(g.FRAMEBUFFER,fb)
   function attach(slot,format,type,storage){
     const tex=makeTex(0)
     for(const prop of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,prop,g.NEAREST)
     for(const prop of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,prop,g.CLAMP_TO_EDGE)
     g.texImage2D(g.TEXTURE_2D,0,storage,w,h,0,format,type,null)
     g.framebufferTexture2D(g.FRAMEBUFFER,slot,g.TEXTURE_2D,tex,0)
     return tex
   }
   photo={w,h,fb,color:attach(g.COLOR_ATTACHMENT0,g.RGBA,g.UNSIGNED_BYTE,g.RGBA8),
     depth:attach(g.DEPTH_ATTACHMENT,g.DEPTH_COMPONENT,g.UNSIGNED_INT,g.DEPTH_COMPONENT24)}
   if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE){
     photoFailed=true;releasePhoto()
   }
   g.bindFramebuffer(g.FRAMEBUFFER,null)
   return photo
 }
 const visibleStatic=[],occluders=[],nearbyForest=[]
 let lastForest=null,lastReach=0
 function refreshForest(eye,radius){
   if(lastForest&&lastReach===radius&&(lastForest[0]-eye[0])**2+(lastForest[1]-eye[1])**2<32**2)return
   lastForest=eye.slice();lastReach=radius
   nearbyForest.length=0
   const limit=(radius+33)**2
   for(const t of forest)if((t.a[0]-eye[0])**2+(t.a[1]-eye[1])**2<=limit)nearbyForest.push(t)
 }
 const stats={prepassDraws:0,prepassTriangles:0,bakeTier29:0,terrainTier:0,trees:0,billboards:0,reflections:0,shadows:0,nearUpdates:0,nearSize:0,farSize:0}
 function render(eye,az,alt,h,v,lightDir,clockMode,options={}){
   const quality=clamp(Math.round(options.quality??(mobile?1:2)),0,3),tier=tiers[quality]
   const W=options.width||cvs.width,H=options.height||cvs.height
   const day=options.daylight??1,rain=options.weather==='rain'?1:options.weather==='cloudy'?.52:0
   const time=options.time??performance.now()*.001
   const mood=[day,rain,time%32768,quality]
   // Keep the small shader on lower presets and cache the high variant on first use.
   const packed=options.pack28
   let level=packed?.terrain&&(packed.tier===1||packed.tier===2)?packed.tier:0
   // Never fetch or compile HD materials on devices that selected the base package.
   // HD and Ultra share shader programs. The pack owner controls texture lifetimes.
   const fine=quality>=2?1:0
   // Compile wet stone only for actual rain on detailed material presets.
   // A combined shader caused large stalls even on dry frames on the test GPU.
   const variant=fine&&rain>.93?2:fine
   if(level&&materialPrograms[variant]===undefined){
     try{
       const flags='#define CAMPUS_PACK28\n'+(fine?'#define CAMPUS_FINE\n':'')+(variant===2?'#define CAMPUS_DOWNPOUR28\n':'')
       materialPrograms[variant]=program(geo,flags+surface)
     }
     catch(e){
       materialPrograms[variant]=null
       console.warn('设备无法使用高清校园材质，保留人物资源。',e.message)
     }
   }
   if(!materialPrograms[variant])level=0
   const beauty=level?materialPrograms[variant]:fine?(premium??=program(geo,'#define CAMPUS_FINE\n'+surface)):standard
   const light=level&&options.bake29!==false&&packed.bake29
   let baked=false
   stats.zoneCount30=0
   if(light&&light.tier===level&&bakedPrograms[variant]!==null){
     if(!bakedPrograms[variant]){
       const flags='#define CAMPUS_PACK28\n#define CAMPUS_BAKED29\n'+(fine?'#define CAMPUS_FINE\n':'')+(variant===2?'#define CAMPUS_DOWNPOUR28\n':'')
       try{bakedPrograms[variant]=program(flags+geo,flags+surface)}
       catch(e){bakedPrograms[variant]=null;console.warn('设备不支持烘焙贴图，保留基础光照。',e.message)}
     }
     if(bakedPrograms[variant]&&attach29(light)){
       baked=true
       if(options.bake30!==false)for(const zone of packed.zones30??[]){
         if(zone.tier===level&&attach29(zone))stats.zoneCount30++
       }
     }
   }
   stats.focus33=0
   if(packed?.focus33){
     if(baked&&options.bake30!==false)stats.focus33=packed.focus33.update(eye,attach29)
     else packed.focus33.clear()
   }
   if(light&&(light.failed||packed.zones30?.some(z=>z.failed)))packed.pruneFailed?.()
   stats.bakeTier29=baked?level:0
   stats.terrainTier=level
   const forward=[cos(alt)*cos(az),cos(alt)*sin(az),sin(alt)],right=[sin(az),-cos(az),0],up=cross(right,forward)
   const fovH=hypot(h,1),fovV=hypot(v,1)
   const shadowR=clockMode?18:eye[2]>55?min(935,eye[2]*2.4):[49,61,78,89][quality]
   const vp=makeMatrix(right,up,forward,eye,h,v)
   function visible(x,y,z,r){
     let a=x-eye[0],b=y-eye[1],c=z-eye[2],d=a*forward[0]+b*forward[1]+c*forward[2]
     return d>-r&&abs(a*right[0]+b*right[1])<=d*h+r*fovH&&abs(a*up[0]+b*up[1]+c*up[2])<=d*v+r*fovV
   }
   // A thin floor or a facade can have a large bounding sphere. Project
   // the exact static cell bounds onto the four side planes after broad phase.
   const planes=[right,right,up,up].map((axis,j)=>{
     const sign=(j&1)?-1:1,side=j<2?h:v
     const a=forward[0]*side+axis[0]*sign,b=forward[1]*side+axis[1]*sign,c=forward[2]*side+axis[2]*sign
     return [a,b,c,abs(a),abs(b),abs(c)]
   })
   function inView(o,x,y,z){
     const a=x-eye[0],b=y-eye[1],c=z-eye[2],e=o.half
     for(let i=0;i<4;i++){
       const k=planes[i]
       if(a*k[0]+b*k[1]+c*k[2]+e[0]*k[3]+e[1]*k[4]+e[2]*k[5]<-.12)return false
     }
     return true
   }
   function closeToLight(x,y,z,r){
     const X=x-sunAt[0],Y=y-sunAt[1],Z=z-sunAt[2]
     // Reject by the two projection axes so low, oblique sun keeps distant casters.
     return abs(X*sunMat[0]+Y*sunMat[4]+Z*sunMat[8])<=1+r/sunR&&
       abs(X*sunMat[1]+Y*sunMat[5]+Z*sunMat[9])<=1+r/sunR
   }
   refreshForest(eye,max(245,tier.end*.74))
   stats.candidateTrees=nearbyForest.length
   const gust=quality>0?.075+.119*rain:0
   const hasMirror=!!tier.reflected&&eye[2]>-.1&&(
       !mobile&&quality>=3&&rain>.9&&eye[2]<16||
       water.some(([x,y])=>(x-eye[0])**2+(y-eye[1])**2<116**2&&visible(x,y,-.18,12)))
   function pass(shade,reflected=false){
     const main=!shade&&!reflected
     const mat=shade?sunMat:reflected?mirror:vp
     const regular=shade?depth:reflected?lake:beauty
     const landmarks=main&&baked?bakedPrograms[variant]:null
     let boundAtlas=null,active=regular,u=regular.u,prepared=false
     function setup({p,u},useAtlas){
       g.useProgram(p);g.uniformMatrix4fv(u.vp,false,mat)
       if(!shade){
         g.uniform4fv(u.mood,mood);g.uniform3fv(u.sun,lightDir)
         g.uniform1f(u.campusHour,options.hour??12)
       }
       if(main){
         bindShadows(u);bind(sky,0)
         g.uniform1i(u.env,0);g.uniform3fv(u.eye,eye)
         // Procedural landscaping VAOs have no baked access channel.
         g.vertexAttrib1f(4,1)
         if(useAtlas){
           // Main architecture is drawn before sprites reuse unit 2 for the tree atlas.
           g.vertexAttrib2f(5,0,0)
           g.uniform1i(u.lightAtlas29,2)
         }
         g.activeTexture(g.TEXTURE14);g.bindTexture(g.TEXTURE_3D,gradeLut)
         g.uniform1i(u.daylight33,14);g.uniform1i(u.film,options.film===false?0:1)
         base.forEach((t,i)=>{bind(t,i+3);g.uniform1i(u[names[i]],i+3)})
         bind(baked&&options.bakeGround30!==false&&packed.ground30?.texture||ambient,11);g.uniform1i(u.indirect,11)
         bind(ref,12);g.uniform1i(u.reflection,12)
         if(level){
           bind(packed.terrain,15);g.uniform1i(u.detailAtlas,15)
           g.uniform1f(u.ultra,level-1)
         }
         g.uniform1i(u.hasMirror,hasMirror?1:0);g.uniformMatrix4fv(u.mirror,false,mirror)
       }
       g.uniform4f(u.root,0,0,0,0);g.uniform3f(u.scale,1,1,1)
       g.uniform2f(u.breeze,0,0)
     }
     setup(regular,false)
     // Only visible receiver batches need the extra interpolator and fragment
     // sampling. Keep the original draw order, and prepare each program once.
     function choose(program){
       if(active===program)return
       active=program;u=program.u
       if(program===landmarks&&!prepared){setup(program,true);prepared=true}
       else g.useProgram(program.p)
     }
     function object(o,n,d=Infinity){
       if(!n)return
       if(landmarks){
         const map=d<143&&o.light29&&(o.light29===light||options.bake30!==false)?o.light29:null
         choose(map?landmarks:regular)
         if(map&&boundAtlas!==map){bind(map.texture,2);boundAtlas=map}
       }
       if(main)g.uniform1i(u.dial,o.id===19?1:0)
       g.bindVertexArray(o.vao);g.uniform3fv(u.lo,o.lo);g.uniform3fv(u.span,o.s)
       g.drawArrays(g.TRIANGLES,0,n)
     }
     if(main){
       for(const o of visibleStatic)object(o,o.visibleN,o.distance)
     }else for(const o of all){
       if(o.id===17||o.detail)continue
       const [x,y,z]=o.center
       if(shade?!closeToLight(x,y,z,o.r):!visible(x,y,-.36-z,o.r))continue
       const d=hypot(eye[0]-x,eye[1]-y)-o.r
       if(d>(reflected?270:tier.end))continue
       object(o,reflected?(d>45?o.coarse:o.medium):d>tier.second?o.coarse:o.medium)
     }
     if(landmarks)choose(regular)
     let count=0
     const near=[]
     function sprite(a,k){
        let i=count++*6
        spritesCPU[i++]=a[0];spritesCPU[i++]=a[1];spritesCPU[i++]=a[2];spritesCPU[i++]=k
        spritesCPU[i++]=(a[4]+a[5])*.5;spritesCPU[i]=a[6]
     }
     const outer=(reflected?245:tier.end*.74)**2
     for(const tree of nearbyForest){
        const {a,k}=tree,x=a[0],y=a[1],z=a[2]+a[6]*5.1,r=8*a[6]
        const d=(eye[0]-x)**2+(eye[1]-y)**2+(eye[2]-z)**2
        if(d>outer)continue
        if(shade?!closeToLight(x,y,z,r):!visible(x,y,reflected?-.36-z:z,r))continue
        if(!reflected&&d<tier.reach**2&&kinds[k]&&a[6]>.24)near.push({d,a,k})
        else sprite(a,k)
     }
     near.sort((a,b)=>a.d-b.d)
     for(let i=0;i<near.length;i++){
        let {k,a,d}=near[i]
        if(i>=tier.trees){sprite(a,k);continue}
        // Evaluate wind once per tree, not once per vertex.
        if(main){
          const wave=mood[2]*1.62+.098*a[0]+.174*a[1]
          g.uniform2f(u.breeze,gust*sin(wave),.36*gust*sin(2.29*wave+5.2))
        }
        g.uniform4f(u.root,a[0],a[1],a[2],a[3]);g.uniform3f(u.scale,a[4],a[5],a[6])
        object(kinds[k],shade||d>(tier.reach*.64)**2?kinds[k].medium:kinds[k].n)
     }
     if(main){stats.trees=min(near.length,tier.trees);stats.billboards=count}
     if(count){
       const {p,u}=shade?treeDepth:reflected?mirroredTrees:trees
       g.useProgram(p);g.uniformMatrix4fv(u.vp,false,mat)
       g.uniform3fv(u.right,shade?norm([lightDir[1],-lightDir[0],0]):right)
       g.uniform3fv(u.up,shade||reflected?[0,0,1]:norm([up[0]*abs(sin(alt)),up[1]*abs(sin(alt)),max(.16,up[2])]))
       g.uniform2f(u.breeze,mood[2]*1.62,main?gust:0)
       if(main)g.uniform3fv(u.eye,eye)
       if(!shade)g.uniform4fv(u.mood,mood)
       bind(atlas,2);g.uniform1i(u.woods,2)
       g.bindVertexArray(treeVao);g.bindBuffer(g.ARRAY_BUFFER,treeBuf)
       g.bufferData(g.ARRAY_BUFFER,spritesCPU.subarray(0,count*6),g.DYNAMIC_DRAW)
       g.drawArraysInstanced(g.TRIANGLES,0,6,count)
     }
   }
   g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(true)
   g.disable(g.CULL_FACE);g.disable(g.BLEND);g.disable(g.SCISSOR_TEST)
   g.colorMask(true,true,true,true);g.clearDepth(1)
   // Keep light space stable during camera motion. Snap the two axes to shadow texels.
   function updateMap(layer,size,r,near){
     const requested=min(maxSize,size)
     // A device under memory pressure can keep its smaller map until the preset changes.
     if(layer.requested!==requested){
       if(!allocate(layer,requested)&&!near&&!allocate(layer,768))throw Error('阴影缓冲不可用')
       layer.requested=requested
     }
     if(!layer.tex)return false
     if(layer.at&&abs(layer.r-r)<.25&&hypot(eye[0]-layer.at[0],eye[1]-layer.at[1],eye[2]-layer.at[2])<r*(near?.16:.24)
         &&dot(lightDir,layer.sun)>(near?.99996:.9997))return true
     const side=abs(lightDir[2])>.99999?[1,0,0]:norm([-lightDir[1],lightDir[0],0]),tip=cross(lightDir,side)
     const texel=2*r/layer.res
     const snap=axis=>Math.round(dot(eye,axis)/texel)*texel-dot(eye,axis)
     const dx=snap(side),dy=snap(tip)
     layer.at=eye.map((n,i)=>n+dx*side[i]+dy*tip[i])
     layer.sun=lightDir.slice();layer.r=r
     layer.mat=makeMatrix(side,tip,lightDir.map(x=>-x),layer.at,r,r,true)
     sunR=r;sunAt=layer.at;sunMat=layer.mat
     g.bindFramebuffer(g.FRAMEBUFFER,layer.fb)
     g.viewport(0,0,layer.res,layer.res);g.clear(g.DEPTH_BUFFER_BIT)
     pass(true);stats.shadows++
     if(near)stats.nearUpdates++
     return true
   }
   const dual=quality>=2&&!mobile&&!clockMode&&day>.045&&eye[2]<55&&options.nearShadow!==false
   updateMap(farMap,dual?(quality===3?2304:1792):tier.res,shadowR,false)
   if(dual)updateMap(nearMap,quality===3?2048:1536,25,true)
   else if(nearMap.requested)release(nearMap)
   stats.nearSize=nearMap.res;stats.farSize=farMap.res
   if(hasMirror){
     const scale=tier.reflected/max(W,H)
     resizeLake(max(1,Math.round(scale*W)),max(1,Math.round(scale*H)))
     // Mirror at z=-0.18 m. Reproject the last reflection between updates.
     if(!mirroredEye||abs(day-mirroredDay)>.04||time-mirroredAt>.14||time<mirroredAt||dot(forward,mirroredDir)<.9975||
         hypot(eye[0]-mirroredEye[0],eye[1]-mirroredEye[1],eye[2]-mirroredEye[2])>.68){
       mirror=vp.slice()
       for(let i=0;i<4;i++){
         mirror[12+i]-=.36*vp[8+i]
         mirror[8+i]*=-1
       }
       g.bindFramebuffer(g.FRAMEBUFFER,lakeFB);g.viewport(0,0,mw,mh)
       g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
       pass(false,true)
       mirroredDay=day;mirroredEye=eye.slice();mirroredDir=forward;mirroredAt=time;stats.reflections++
     }
   }
   if(options.photo&&!mobile&&quality>=2&&!options.framebuffer&&!photoFailed)photoTarget(W,H)
   else releasePhoto()
   if(options.photo||options.photoDepth)options.photoDepth=photo?.depth??null
   g.bindFramebuffer(g.FRAMEBUFFER,options.framebuffer??photo?.fb??null)
   g.viewport(0,0,W,H);g.clear(g.DEPTH_BUFFER_BIT)
   // Match geometry, LOD and transforms exactly: hide overdraw behind close
   // walls, paving and stepped plinths before running the surface shader.
   visibleStatic.length=0
   occluders.length=0
   stats.culled33=0
   stats.prepassTriangles=0
   for(const o of all){
     const [x,y,z]=o.center
     if(!visible(x,y,z,o.r))continue
     if(!inView(o,x,y,z)){stats.culled33++;continue}
     const d=hypot(eye[0]-x,eye[1]-y)-o.r
     if(o.id!==17&&d>tier.end)continue
     let n
     if(o.detail){
       if(d>(o.id===2||o.id===19?135:[12,26,47,77][quality]))continue
       n=(quality===0||d>tier.first*.31)&&o.id!==2?o.medium:o.n
     }else n=d>tier.second?o.coarse:d>tier.first?o.medium:o.n
     if(!n)continue
     o.distance=d;o.visibleN=n
     visibleStatic.push(o)
     if(o.id!==17&&!o.detail&&d<=68&&n>=36){
       occluders.push(o)
       stats.prepassTriangles+=n/3
     }
   }
   stats.prepassDraws=occluders.length
   if(occluders.length){
     const {p,u}=depth
     g.colorMask(false,false,false,false)
     g.useProgram(p);g.uniformMatrix4fv(u.vp,false,vp)
     g.uniform4f(u.root,0,0,0,0);g.uniform3f(u.scale,1,1,1)
     g.uniform2f(u.breeze,0,0)
     occluders.sort((a,b)=>a.distance-b.distance)
     for(const o of occluders){
       g.bindVertexArray(o.vao);g.uniform3fv(u.lo,o.lo);g.uniform3fv(u.span,o.s)
       g.drawArrays(g.TRIANGLES,0,o.visibleN)
     }
     g.colorMask(true,true,true,true)
   }
   pass(false)
   if(level)bind(null,15)
   if(baked)bind(null,2)
   // Depth at 1 selects only the visible sky. This avoids shading the clouds behind walls.
   background(sky,az,alt,h,v,lightDir,mood);g.depthMask(true)
   fringe(eye,vp,mood)
   if(day<.88){
     const {p,u}=bulbs
     g.useProgram(p);g.bindVertexArray(lightVao)
     g.enable(g.BLEND);g.blendEquation(g.FUNC_ADD);g.blendFunc(g.ONE,g.ONE);g.depthMask(false)
     g.uniform1f(u.gain,(.88-day)*1.18);g.uniform1f(u.pixels,1.57*H/v)
     g.uniformMatrix4fv(u.vp,false,vp)
     g.drawArrays(g.POINTS,0,lightCount)
     g.depthMask(true);g.disable(g.BLEND)
   }
   g.bindVertexArray(null);g.activeTexture(g.TEXTURE0)
   return vp
 }
 // Reuse the active light projection and lamp atlas when drawing people.
 function actorLight(){
   const map=nearMap.at?nearMap:farMap
   return map.at&&{depth:map.tex,light:map.mat,atlas:ambient}
 }
 return {load,render,height,stats,actorLight}
}

