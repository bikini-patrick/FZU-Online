// The course and the server share the same world-space polyline and checkpoint order.
export function raceCourse(g){
 const program=g.createProgram()
 function compile(type,code){
   const sh=g.createShader(type)
   g.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+code)
   g.compileShader(sh)
   if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh))
   g.attachShader(program,sh);g.deleteShader(sh)
 }
 compile(g.VERTEX_SHADER,`
 layout(location=0) in vec3 pos;
 layout(location=1) in vec4 tint;
 layout(location=2) in float index;
 uniform mat4 vp;
 uniform float cp;
 out vec4 color;
 void main(){
   gl_Position=vp*vec4(pos,1.);
   float dist=gl_Position.w;
   color=tint;
   if(index>=0.){
    if(index<cp-.5||index>cp+1.5){gl_Position=vec4(3.,3.,3.,1.);return;}
    if(index>cp+.5)color=vec4(.7,.91,1.,.4);
   }
   color.a*=1.-smoothstep(54.,110.,dist);
 }`)
 compile(g.FRAGMENT_SHADER,`in vec4 color;out vec4 frag;
 void main(){frag=color;}`)
 g.linkProgram(program)
 if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program))
 const uniform=g.getUniformLocation(program,'vp'),index=g.getUniformLocation(program,'cp')
 const vao=g.createVertexArray(),buffer=g.createBuffer()
 g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,buffer)
 for(const [i,n,offset] of [[0,3,0],[1,4,12],[2,1,28]]){
   g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,32,offset)
 }
 g.bindVertexArray(null)
 let path=null,size=0
 function build(track,height){
   const array=[]
   const quad=(a,b,c,d,col,ix=-1)=>{for(const point of [a,b,c,a,c,d])array.push(...point,...col,ix)}
   const cyan=[.06,.8,1,.97],gold=[1,.64,.11,.98],ink=[.035,.135,.226,1],white=[.99,.99,.98,1]
   const pts=track.points
   let acc=0
   for(let i=1;i<pts.length;i++){
     const [x,y]=pts[i-1],[a,b]=pts[i]
     const l=Math.hypot(a-x,b-y)
     if(!l)continue
     const c=(a-x)/l,s=(b-y)/l
     const xyz=(at,side)=>{
       const u=x+at*c-side*s,v=y+at*s+side*c
       return [u,v,Math.max(0,height(u,v))+.072]
     }
     for(let at=0;at<l;at+=1){
       const end=Math.min(l,at+1)
       quad(xyz(at,-.09),xyz(end,-.09),xyz(end,.09),xyz(at,.09),[.07,.83,1,.64])
     }
     if((acc+=l)>=5.4){
       acc=0
       for(const d of [-1,1])quad(xyz(l-.86,.65*d),xyz(l-.61,.65*d),xyz(l+.15,0),xyz(l-.15,0),[.5,1,.98,.95])
     }
   }
   let last=0
   track.checks.forEach(([x,y],i)=>{
     let k=pts.findIndex(([a,b],j)=>j>=last&&Math.hypot(a-x,b-y)<.01)
     if(k<0)k=1
     last=k+1
     const [a,b]=pts[Math.max(0,k-1)],[u,v]=pts[Math.min(k+1,pts.length-1)],angle=Math.atan2(v-b,u-a),s=Math.sin(angle),c=Math.cos(angle),z=Math.max(0,height(x,y))
     const at=(w,h,f=0)=>[x-w*s+c*f,y+w*c+s*f,z+h]
     const rect=(l,r,low,hi,col,f=0)=>quad(at(l,low,f),at(r,low,f),at(r,hi,f),at(l,hi,f),col,i)
     const finish=i===track.checks.length-1,tone=finish?gold:cyan
     for(const d of [-1,1]){
       rect(3.2*d,3.52*d,-.12,4.6,ink)
       rect(3.2*d,3.34*d,0,4.6,tone,-.03)
       rect(3.51*d,3.62*d,.02,4.6,tone,-.03)
       for(let j=0;j<4;j++)rect(3.34*d,3.51*d,.36*j,.36*j+.15,white,-.03)
     }
     rect(-3.62,3.62,4.04,4.64,ink)
     rect(-3.62,3.62,4.62,4.73,tone)
     rect(-3.25,3.25,3.96,4.05,tone)
     if(finish){
       for(let j=0;j<24;j++)rect(-3.6+j*.3,-3.3+j*.3,4.05+.29*(j%2),4.34+.29*(j%2),white,-.04)
     }else{
       for(const d of [-1,1])for(let j=0;j<3;j++){
         const q=(1+j*.58)*d
         for(const h of [-.24,.24])quad(at(q,4.33+h,-.03),at(q+.24*d,4.33+h,-.03),at(q-.02*d,4.33,-.03),at(q-.26*d,4.33,-.03),white,i)
       }
     }
     quad(at(-3.2,.08,-.25),at(3.2,.08,-.25),at(3.2,.08,.25),at(-3.2,.08,.25),tone,i)
   })
   g.bindBuffer(g.ARRAY_BUFFER,buffer);g.bufferData(g.ARRAY_BUFFER,new Float32Array(array),g.STATIC_DRAW)
   size=array.length/8;path=track
 }
 return (vp,track,passed,height)=>{
   if(path!==track)build(track,height)
   g.useProgram(program);g.bindVertexArray(vao)
   g.enable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.depthMask(false)
   g.enable(g.BLEND);g.blendEquation(g.FUNC_ADD);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA)
   g.uniformMatrix4fv(uniform,false,vp);g.uniform1f(index,passed)
   g.drawArrays(g.TRIANGLES,0,size)
   g.disable(g.BLEND);g.depthMask(true);g.bindVertexArray(null)
 }
}
