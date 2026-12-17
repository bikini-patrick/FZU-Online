// FXAA and a quarter-size separable lens glow. Only opaque scene pixels enter
// these passes. The HUD remains a crisp DOM layer and is excluded from photos.
const vertex=`out vec2 st;
void main(){
 st=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
 gl_Position=vec4(st*2.-1.,0.,1.);
}`
const prefilter=`
vec3 extractLight(vec2 p){
 vec3 c=texture(img,p).rgb;
 float peak=max(c.r,max(c.g,c.b));
 float value=dot(c,vec3(.25,.64,.11));
 return c*smoothstep(.76,.978,peak)*smoothstep(.43,.83,value);
}
void main(){
 vec2 d=1./vec2(textureSize(img,0));
 vec3 taps=extractLight(st+d)+extractLight(st-d)
          +extractLight(st+vec2(d.x,-d.y))+extractLight(st+vec2(-d.x,d.y));
 pixel=vec4(taps*.25,1.);
}`
const blur=`
uniform vec2 offset;
void main(){
 vec2 a=offset*1.384615,b=offset*3.230769;
 vec3 sum=texture(img,st).rgb*.227027;
 sum+=.316216*(texture(img,st+a).rgb+texture(img,st-a).rgb);
 sum+=.070270*(texture(img,st+b).rgb+texture(img,st-b).rgb);
 pixel=vec4(sum,1.);
}`
const finish=`
 uniform sampler2D halo;
 uniform float strength;
 uniform float detail;
 #ifdef PHOTO_LENS
 uniform highp sampler2D depthPhoto;
 uniform bool lens;
 // Perspective depth is affine in inverse metres. The aperture term therefore
 // uses the exact same 0.12 m near plane and 6500 m far plane as world.mjs.
 float focusDistance(vec2 point){
   float z=texture(depthPhoto,point).r;
   return (1.-z)/.12+z/6500.;
 }
 vec3 focus(vec3 sharp,vec2 px){
   float focal=focusDistance(vec2(.5));
   float d=focusDistance(st);
   float r=clamp((abs(d-focal)-.027)*13.,0.,4.3);
   if(r<.21)return sharp;
   // Reject closer in-focus samples so silhouettes stay crisp against bokeh.
   vec3 sum=sharp;float weight=1.;
   vec2 ray=vec2(1.,0.);
   for(int i=0;i<12;i++){
     vec2 q=st+ray*r*px*sqrt((float(i)+.5)/12.);
     float w=1.-smoothstep(.048,.17,focusDistance(q)-d);
     sum+=texture(img,q).rgb*w;weight+=w;
     ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
   }
   return sum/weight;
 }
 #endif
 float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
 void main(){
   vec2 px=1./vec2(textureSize(img,0));
   vec3 c=texture(img,st).rgb;
   vec3 a=texture(img,st+px*vec2(-1.,-1.)).rgb;
   vec3 b=texture(img,st+px*vec2(1.,-1.)).rgb;
   vec3 d=texture(img,st+px*vec2(-1.,1.)).rgb;
   vec3 e=texture(img,st+px).rgb;
   float ca=luma(a),cb=luma(b),cd=luma(d),ce=luma(e),mid=luma(c);
   float lo=min(mid,min(min(ca,cb),min(cd,ce)));
   float hi=max(mid,max(max(ca,cb),max(cd,ce)));
   if(hi-lo>max(.039,hi*.116)){
     vec2 dir=vec2(-ca-cb+cd+ce,ca-cb+cd-ce);
     dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+max(.0078,(ca+cb+cd+ce)*.03125)),vec2(-6.),vec2(6.))*px;
     vec3 nearC=(texture(img,st-dir/6.).rgb+texture(img,st+dir/6.).rgb)*.5;
     vec3 both=nearC*.5+.25*(texture(img,st-dir*.5).rgb+texture(img,st+dir*.5).rgb);
     float l=luma(both);
     c=mix(c,l<lo||l>hi?nearC:both,.82);
   }else c+=detail*clamp(c-(a+b+d+e)*.25,-.021,.021);
   #ifdef PHOTO_LENS
   if(lens)c=focus(c,px);
   #endif
   if(strength>0.)c+=texture(halo,st).rgb*strength*(1.-c);
   vec2 offset=st-.5;
   c=mix(c,c*c*(3.-2.*c),.068);
   pixel=vec4(c*(1.-.086*dot(offset,offset)),1.);
 }`

export function makeFinish(gl){
 const mobile=matchMedia('(pointer:coarse)').matches
 function pass(fragment){
   const p=gl.createProgram()
   for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,
       'in vec2 st;out vec4 pixel;uniform sampler2D img;\n'+fragment]]){
     const shader=gl.createShader(type)
     gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+src)
     gl.compileShader(shader)
     if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
     gl.attachShader(p,shader);gl.deleteShader(shader)
   }
   gl.linkProgram(p)
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
   const u={p}
   for(const k of ['img','halo','strength','detail','offset','depthPhoto','lens'])u[k]=gl.getUniformLocation(p,k)
   return u
 }
 const normal=pass(finish)
 let cameraShader
 const target=gl.TEXTURE_2D,fb=gl.FRAMEBUFFER
 let image,w=0,h=0,light,soft,layers=[],sw=0,sh=0,failed=false
 function tex(){
   const t=gl.createTexture()
   gl.bindTexture(target,t)
   for(const [prop,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(target,prop,v)
   return t
 }
 function release(){
   for(const l of layers){gl.deleteTexture(l.texture);gl.deleteFramebuffer(l.frame)}
   layers=[];sw=sh=0
 }
 function resize(){
   if(!light){light=pass(prefilter);soft=pass(blur)}
   const x=Math.ceil(w/4),y=Math.ceil(h/4)
   if(x===sw&&y===sh)return true
   release();sw=x;sh=y
   for(let i=0;i<2;i++){
     const texture=tex(),frame=gl.createFramebuffer()
     layers.push({texture,frame})
     gl.texImage2D(target,0,gl.RGBA8,sw,sh,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
     gl.bindFramebuffer(fb,frame)
     gl.framebufferTexture2D(fb,gl.COLOR_ATTACHMENT0,target,texture,0)
     if(gl.checkFramebufferStatus(fb)!==gl.FRAMEBUFFER_COMPLETE){
       gl.bindFramebuffer(fb,null);release();failed=true;return false
     }
   }
   return true
 }
 function filter(program,src,dst,x,y){
   gl.bindFramebuffer(fb,dst.frame);gl.bindTexture(target,src)
   gl.useProgram(program.p);gl.uniform1i(program.img,0)
   if(program.offset)gl.uniform2f(program.offset,x,y)
   gl.drawArrays(gl.TRIANGLES,0,3)
 }
 return (quality,width,height,opts={})=>{
   if(quality===0){
     if(layers.length)release()
     if(image){gl.deleteTexture(image);image=null;w=h=0}
     return
   }
   gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0)
   if(!image)image=tex()
   gl.bindTexture(target,image)
   if(w!==width||h!==height){
     w=width;h=height
     gl.texImage2D(target,0,gl.RGB8,w,h,0,gl.RGB,gl.UNSIGNED_BYTE,null)
   }
   gl.copyTexSubImage2D(target,0,0,0,0,0,w,h)
   if(opts.photoDepth)gl.bindFramebuffer(fb,null)
   gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE)
   let strength=0
   if(!mobile&&quality>=2&&opts.bloom!==false&&!failed&&resize()){
     gl.viewport(0,0,sw,sh)
     filter(light,image,layers[0])
     filter(soft,layers[0].texture,layers[1],1/sw,0)
     filter(soft,layers[1].texture,layers[0],0,1/sh)
     gl.bindFramebuffer(fb,null);gl.viewport(0,0,w,h)
     strength=opts.inside?.135:.11+.43*(1-(opts.daylight??1))
     gl.activeTexture(gl.TEXTURE1);gl.bindTexture(target,layers[0].texture)
     gl.activeTexture(gl.TEXTURE0)
   }else if(layers.length)release()
   gl.bindTexture(target,image)
   const useLens=!!opts.photoDepth&&!!opts.photo&&quality>=2&&!mobile
   const main=useLens?(cameraShader??=pass('#define PHOTO_LENS\n'+finish)):normal
   gl.useProgram(main.p);gl.uniform1f(main.detail,quality*.09)
   gl.uniform1i(main.lens,+useLens)
   gl.uniform1i(main.depthPhoto,useLens?2:0)
   if(useLens){
     gl.activeTexture(gl.TEXTURE2);gl.bindTexture(target,opts.photoDepth)
     gl.activeTexture(gl.TEXTURE0)
   }
   gl.uniform1i(main.img,0);gl.uniform1i(main.halo,strength?1:0);gl.uniform1f(main.strength,strength)
   gl.drawArrays(gl.TRIANGLES,0,3)
   gl.enable(gl.DEPTH_TEST);gl.depthMask(true)
 }
}
