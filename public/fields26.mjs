// 与 V8.1 sports.py 保持一致。场地为 665613168 的北侧罚球线与 665613211 的北侧点球点。
const {sin,cos,hypot,PI}=Math
const field=(id,name,x,y,az,d,tz)=>({id,name,x,y,az,tx:x+d*cos(az),ty:y+d*sin(az),tz,kind:'sport'})
export const fields=[
 field('hoop','篮球场 · 定点投篮',-74.67829,-659.63801,1.58222,4.225,3.22),
 field('goal','足球场 · 点球挑战',-3.62622,-738.76171,1.57986,11,1.32)
]
export function nearField(p){
 if(p&&!p.inside)return fields.find(f=>hypot(p.x-f.x,p.y-f.y)<=2.35)
}
export const aimSample=ms=>1-Math.abs((ms%3200)/800-2)
export function shotResult(s){
 // 篮圈按球心落点到圆心的平面距离，足球按球门面上整个球是否在框内。
 if(s.field==='hoop')return hypot(s.side*.29,s.power*.29)<=.115
 const z=1.32+s.power*2.15
 return Math.abs(s.side*7.45)<3.45&&z>.31&&z<2.5
}
export function ballPoint(s,age){
 const hoop=s.field==='hoop',f=fields[hoop?0:1]
 const t=Math.max(0,age/1000),duration=hoop?1.23:.78,u=Math.min(t/duration,1)
 const r=hoop?.119:.11
 const x=s.x+cos(f.az)*(hoop?.28:.37),y=s.y+sin(f.az)*(hoop?.28:.37),z=s.z+(hoop?1.74:r)
 const ahead=hoop?s.power*.29:0,side=(hoop?.29:7.45)*s.side
 const endX=f.tx+cos(f.az)*ahead-sin(f.az)*side,endY=f.ty+sin(f.az)*ahead+cos(f.az)*side
 const endZ=hoop?f.tz:f.tz+2.15*s.power
 // 低平球在地面滚动，过网后受网绳阻力减速，未进球时继续飞行并反弹。
 const z0=.2+r,extra=Math.max(0,t-duration)
 const speed=(endZ-z)/duration-4.905*duration
 let h=z+(endZ-z)*u+4.905*duration*duration*u*(1-u)
 let forward=0
 if(extra>0){
   const drop=Math.max(0,endZ-z0)
   const contact=(speed+Math.sqrt(speed*speed+19.62*drop))/9.81
   h=endZ+speed*extra-4.905*extra*extra
   if(extra>contact){
     let e=extra-contact,v=(9.81*contact-speed)*.47
     for(let i=0;i<4&&e>v/4.905;i++){e-=v/4.905;v*=.47}
     h=z0+Math.max(0,e*(v-4.905*e))
   }
   if(s.hit)forward=hoop?.035*(1-Math.exp(-extra*10)):1.32*(1-Math.exp(-extra*8))
   else if(hoop)forward=-.85*extra
   else forward=6.6*(1-Math.exp(-extra*1.8))
 }
 return [x+(endX-x)*u+cos(f.az)*forward,y+(endY-y)*u+sin(f.az)*forward,Math.max(z0,h)]
}
export function sportNext(state,p){
 if(!state?.sports||state.mode!=='passport'||!nearField(p)||p.bike||p.shuttle||p.partner||p.fishing||p.seat||p.parcel||state.errand?.job||state.hand||state.now<state.sports.ready)return null
 return state.sports.aim?.stage||'aim'
}
export function sportHud(state,p,{btn,esc}){
 const f=nearField(p),s=state?.sports,action=sportNext(state,p)
 if(!f||!s||(!action&&state.now>=s.ready))return ''
 const hoop=f.id==='hoop'
 const shot=s.flights.find(q=>q.by===p.id&&q.field===f.id)
 const rows=s.scores.slice(0,3).map(r=>{
   const nick=state.players.find(q=>q.id===r.id)?.name
   return nick?'<span><b>'+esc(nick)+'</b> '+r.scored+'/'+r.shots+'</span>':''
 }).join('')
 // 在摇摆阶段保持标签稳定，其他玩家进球也不会重建指针并重置 CSS 动画。
 const interactive=action==='lock'||action==='shoot'
 const hint=interactive?'<span>'+(action==='lock'?'方向 · 选中正前方':'力度 · 瞄准金色中心')+'</span>':rows
 const top='<div class="s26top"><strong>'+(hoop?'投篮':'点球')+'</strong>'+(hint||'<span>同场挑战 · 比一比谁进得多</span>')+'</div>'
 if(!action)return top+'<div class="s26result">'+(!shot||state.now-shot.at<(hoop?1230:780)?'球在空中…':shot.hit?'好球！命中 +1':'未命中 · 再来一球')+'</div>'
 const label=interactive?(action==='lock'?'锁定方向':hoop?'投篮':'射门'):'开始瞄准'
 const meter=interactive?'<div class="s26bar '+(hoop?'s26basket':'')+'" data-since="'+s.aim.at+'"><i></i></div>':''
 return top+meter+'<div class="s26controls">'+(interactive?'<small>在色带内按下</small>':'')+
   btn('sport','<kbd>E</kbd>'+label,'s26go',action)+(interactive?btn('sport','取消','s26cancel','cancel'):'')+'</div>'
}

// 世界坐标以米为单位，沿球场纵轴为 +X。直接给 V8.1 原有篮板、篮圈和球门补充近景细节。
const sub=(a,b)=>a.map((v,i)=>v-b[i])
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
const norm=v=>{const len=hypot(...v)||1;return v.map(n=>n/len)}
function mesh(){
 const points=[]
 const tri=(a,b,c,tint,smooth=false)=>{
   const n=norm(cross(sub(b,a),sub(c,a)))
   for(const point of [a,b,c])points.push(...point,...(smooth?norm(point):n),...tint)
 }
 const quad=(a,b,c,d,tint,smooth=false)=>{
   tri(a,b,c,tint,smooth)
   tri(a,c,d,tint,smooth)
 }
 const tube=(a,b,r,col,n=6)=>{
   const d=norm(sub(b,a)),u=norm(cross(d,Math.abs(d[2])>.8?[1,0,0]:[0,0,1])),v=cross(d,u)
   const pos=(p,i)=>p.map((x,k)=>x+r*(u[k]*cos(i*2*PI/n)+v[k]*sin(i*2*PI/n)))
   for(let i=0;i<n;i++)quad(pos(a,i),pos(a,i+1),pos(b,i+1),pos(b,i),col)
 }
 const circle=(x,y,z,r,w,col,n)=>{
   const at=i=>[x+r*cos(2*PI*i/n),y+r*sin(2*PI*i/n),z]
   for(let i=0;i<n;i++)tube(at(i),at(i+1),w,col,5)
 }
 return {points,quad,tube,circle,tri}
}
function fixtures(f){
 const {points,tube,circle}=mesh()
 const white=[.93,.965,.972],ink=[.045,.185,.265],orange=[1,.32,.067],aqua=[.07,.78,.69]
 const hoop=f.id==='hoop',distance=hoop?4.225:11
 circle(-distance,0,.225,2.32,.022,aqua,48)
 for(let i=0;i<16;i++){
   const at=r=>[-distance+r*cos(i*PI/8),r*sin(i*PI/8),.226]
   tube(at(2.20),at(2.31),.024,white)
 }
 if(hoop){
   // 收口的交叉式篮网。边框尺寸跟随原球架，避免重叠两副篮圈。
   circle(0,0,3.235,.299,.025,orange,36)
   const cord=(i,j)=>[(.233-.017*j)*cos((i+j*.5)*PI/6),(.233-.017*j)*sin((i+j*.5)*PI/6),3.204-.073*j]
   for(let i=0;i<12;i++)for(let j=0;j<6;j++){
     for(const k of [i,i-1])tube(cord(i,j),cord(k,j+1),.0065,white,4)
   }
   circle(0,0,2.766,.13,.007,white,12)
   const rect=(w,z0,z1,col,width)=>{
     for(const k of [-w,w])tube([.291,k,z0],[.291,k,z1],width,col)
     for(const k of [z0,z1])tube([.291,-w,k],[.291,w,k],width,col)
   }
   rect(.884,3.079,4.102,ink,.032)
   rect(.30,3.25,3.708,orange,.023)
   for(const dy of [-.84,.84])tube([.25,dy,3.09],[.25,dy,3.36],.038,aqua)
   tube([2.396,0,.204],[2.396,0,2.16],.22,ink,8)
   for(const z of [.515,.606,1.92,2.07])circle(2.396,0,z,.22,.021,aqua,8)
 }else{
   // 球网顶深 0.8 米，底深 1.9 米。球门网及两翼都可从场外和背面看见。
   const net=[.81,.91,.955]
   for(let i=0;i<=36;i++){
     const y=(i/36-.5)*7.32
     tube([.06,y,2.63],[.81,y,2.63],.009,net,4)
     tube([.81,y,2.63],[1.9,y,.20],.009,net,4)
   }
   for(let j=0;j<=12;j++){
     const z=.20+2.43*j/12,x=1.9-1.09*j/12
     tube([x,-3.66,z],[x,3.66,z],.008,net,4)
     for(const y of [-3.66,3.66])tube([.06,y,z],[x,y,z],.008,net,4)
   }
   for(const y of [-3.66,3.66]){
     tube([.08,y,2.65],[.82,y,2.65],.033,ink)
     tube([.82,y,2.65],[1.9,y,.19],.036,ink)
     tube([.08,y,.21],[1.9,y,.21],.038,ink)
     for(let j=1;j<=6;j++)tube([j*.81/7,y,2.63],[j*1.9/7,y,.21],.009,net,4)
     for(const z of [.28,2.49])tube([-.026,y,z],[-.026,y,z+.07],.122,aqua,8)
   }
   tube([1.9,-3.66,.215],[1.9,3.66,.215],.035,white)
 }
 return points
}
function sphere(hoop){
 const {points,quad}=mesh()
 const r=hoop?.119:.11
 const at=(i,j)=>{
   const phi=i*PI/12,theta=j*PI/14
   return [r*cos(theta)*cos(phi),r*cos(theta)*sin(phi),r*sin(theta)]
 }
 for(let i=0;i<24;i++)for(let j=-7;j<7;j++)
   quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),hoop?[1,.31,.045]:[.99,.985,.952],true)
 return points
}
export function createFields(g){
 let previous=0,stamp=0,buffers=null
 const setup=()=>{
   const program=g.createProgram()
   function stage(type,body){
     const shader=g.createShader(type)
     g.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+body)
     g.compileShader(shader)
     if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader))
     g.attachShader(program,shader);g.deleteShader(shader)
   }
   stage(g.VERTEX_SHADER,`
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 nrm;
    layout(location=2) in vec3 tint;
    uniform mat4 vp;
    uniform vec3 origin;
    uniform vec2 rotation;
    out vec3 color,normal,axis;
    vec3 turn(vec3 p){
      vec2 cs=cos(rotation),sn=sin(rotation);
      vec3 v=vec3(cs.y*p.x+sn.y*p.z,p.y,cs.y*p.z-sn.y*p.x);
      return vec3(cs.x*v.x-sn.x*v.y,sn.x*v.x+cs.x*v.y,v.z);
    }
    void main(){
      normal=turn(nrm);color=tint;axis=pos;
      gl_Position=vp*vec4(origin+turn(pos),1.);
    }`)
   stage(g.FRAGMENT_SHADER,`
    in vec3 color,normal,axis;
    uniform float daylight;
    uniform vec3 sun;
    uniform int ball;
    out vec4 frag;
    void main(){
      vec3 col=color;
      if(ball>0){
        vec3 p=normalize(axis);
        float seam;
        if(ball==1){
          seam=min(min(abs(p.z),abs(p.y)),abs(abs(p.x)-.55+.26*p.y*p.y));
          col=mix(vec3(.11,.057,.035),col,smoothstep(.008,.046,seam));
        }else{
          vec3 q=abs(p);
          float m=max(max(dot(q.xy,vec2(.526,.851)),dot(q.yz,vec2(.526,.851))),dot(q.zx,vec2(.526,.851)));
          col=mix(col,vec3(.055,.129,.19),smoothstep(.942,.96,m));
        }
      }
      float shade=.78+.24*max(0.,dot(normal,sun));
      frag=vec4(col*shade*(.39+.63*daylight),1.);
    }`)
   g.linkProgram(program)
   if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program))
   const uniform=k=>g.getUniformLocation(program,k)
   function upload(data){
     const vao=g.createVertexArray()
     g.bindVertexArray(vao)
     g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
     g.bufferData(g.ARRAY_BUFFER,new Float32Array(data),g.STATIC_DRAW)
     for(let i=0;i<3;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,3,g.FLOAT,false,36,12*i)}
     g.bindVertexArray(null)
     return {vao,count:data.length/9}
   }
   const courts=fields.map(f=>upload(fixtures(f))),balls=[upload(sphere(true)),upload(sphere(false))]
   const {tri,points}=mesh()
   for(let i=0;i<20;i++){
     const at=j=>[.125*cos(j*PI/10),.104*sin(j*PI/10),0]
     tri([0,0,0],at(i),at(i+1),[.104,.239,.211])
   }
   const shadow=upload(points)
   const vpLoc=uniform('vp'),light=uniform('daylight'),sun=uniform('sun'),origin=uniform('origin'),rot=uniform('rotation'),mode=uniform('ball')
   const draw=(mesh,loc,az,spin=0,style=0)=>{
     g.uniform3fv(origin,loc)
     g.uniform2f(rot,az,spin)
     g.uniform1i(mode,style)
     g.bindVertexArray(mesh.vao)
     g.drawArrays(g.TRIANGLES,0,mesh.count)
   }
   return (vp,eye,opts,state,p,now)=>{
     g.enable(g.DEPTH_TEST);g.depthMask(true);g.disable(g.CULL_FACE)
     g.useProgram(program)
     g.uniformMatrix4fv(vpLoc,false,vp);g.uniform1f(light,opts.daylight??1);g.uniform3fv(sun,opts.sunDir||[.2,.5,.8])
     for(let i=0;i<fields.length;i++){
       const f=fields[i]
       if(hypot(eye[0]-f.tx,eye[1]-f.ty)>85)continue
       draw(courts[i],[f.tx,f.ty,0],f.az)
       const ball=(loc,spin)=>{
         draw(shadow,[loc[0],loc[1],.215],f.az)
         draw(balls[i],loc,f.az,spin,i+1)
       }
       for(const s of state.sports?.flights||[]){
         if(s.field!==f.id)continue
         const age=Math.max(0,now-s.at)
         ball(ballPoint(s,age),age*(i?.016:-.007))
       }
       const ready=nearField(p)===f&&state.sports&&state.now>=state.sports.ready&&!p.partner&&!p.bike
       for(const a of state.players||[]){
         if(a.id===p.id||a.aim26!==f.id||a.inside)continue
         ball([a.x+cos(a.az)*(i?.37:.31),a.y+sin(a.az)*(i?.37:.31),a.z+(i?.11:1.64)],0)
       }
       if(ready){
         const aimed=!!state.sports.aim,d=aimed?(i?.37:.31):.35,v=aimed?0:.21
         ball([p.x+cos(f.az)*d+sin(f.az)*v,p.y+sin(f.az)*d-cos(f.az)*v,p.z+(aimed&&!i?1.64:.118)],0)
       }
     }
     g.bindVertexArray(null)
   }
 }
 return (vp,eye,opts,state,p)=>{
   if(state.mode!=='passport'||p.inside||!fields.some(f=>hypot(eye[0]-f.tx,eye[1]-f.ty)<85))return
   if(!buffers)buffers=setup()
   if(state.now!==previous){previous=state.now;stamp=performance.now()}
   const now=opts.serverNow??state.now+Math.min(100,performance.now()-stamp)
   buffers(vp,eye,opts,state,p,now)
 }
}
