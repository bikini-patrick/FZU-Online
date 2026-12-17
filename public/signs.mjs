import {traceGlyph} from './lettering23.mjs'
import {program} from './world.mjs'
import {atmosphere} from './landscape.mjs'

const chinese='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC","Source Han Sans SC",sans-serif'

function artwork(name){
  const canvas=document.createElement('canvas')
  const w=canvas.width=1536,h=canvas.height=name?280:182
  const c=canvas.getContext('2d',{alpha:false})
  const enamel=c.createLinearGradient(0,0,0,h)
  enamel.addColorStop(0,name?'#266aa9':'#303d47')
  enamel.addColorStop(1,name?'#10447f':'#18242e')
  c.fillStyle=enamel
  c.fillRect(0,0,w,h)
  c.fillStyle='#ffffff42'
  c.fillRect(0,0,w,4)
  c.fillStyle='#00000055'
  c.fillRect(0,h-5,w,5)
  c.textAlign='center'
  c.textBaseline='alphabetic'
  function label(text,x,y,limit=w){
    const m=c.measureText(text)
    c.fillText(text,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2,limit)
  }
  if(name){
    c.font='bold 227px '+chinese
    c.fillStyle='#fff'
    c.shadowColor='#002453'
    c.shadowOffsetY=5
    c.shadowBlur=4
    for(let i=0;i<name.length;i++)label(name[i],w/2+(i-2)*275,h/2-2)
  }else{
    c.fillStyle=c.strokeStyle='#e9c98b'
    for(const y of [17,h-22])c.fillRect(26,y,w-52,5)
    for(const y of [28,h-30])c.fillRect(26,y,w-52,2)
    c.lineWidth=6
    c.lineCap='round'
    c.beginPath()
    c.arc(122,89,40,0,Math.PI)
    c.closePath()
    for(const x of [104,122,140]){
      c.moveTo(x,75)
      c.bezierCurveTo(x+10,66,x-10,60,x,49)
    }
    c.stroke()
    c.font='bold 72px '+chinese
    label('校园餐厅',348,h/2)
    c.fillRect(546,55,3,72)
    c.fillStyle='#fff1d3'
    c.font='bold 47px Arial,sans-serif'
    label('FUZHOU UNIVERSITY  ·  CAMPUS DINING',1014,h/2,866)
  }
  return canvas
}

// V8.1 museum, library, gate and sundial. The original extruded letters keep
// their depth and cast shadows. These thin faces put the original outlines back
// on the relief, instead of asking the distance LOD to preserve every stroke.
const {cos,sin,PI}=Math
const axis=Math.atan2(.2853,.95844)
const incl=8.4*PI/180
const smallScreen=matchMedia('(pointer:coarse)').matches
const X=284.64712,Y=138.2594,Z=2.22

function canvas2D(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  return canvas.getContext('2d')
}

function relief(c,path,colors,bevel,y0,y1){
  const metal=c.createLinearGradient(0,y0,0,y1)
  colors.forEach((col,i)=>metal.addColorStop(i/(colors.length-1),col))
  c.save()
  c.lineJoin='round'
  c.strokeStyle=colors.at(-1)
  c.lineWidth=bevel*2.2
  c.stroke(path)
  c.translate(0,-bevel*.72)
  c.strokeStyle=colors[1]
  c.lineWidth=bevel*1.34
  c.stroke(path)
  c.fillStyle=metal
  c.fill(path,'evenodd')
  c.restore()
}
const brass=['#efb543','#fff3ba','#ffda75','#e9a53c','#ffdd87','#b37420']
const patina=['#7d4928','#ebb976','#b2743c','#673820','#955631','#492612']

// The enamelled fasciae have narrow metal returns and two inset fillets.
// The other two façades keep the underlying rock or porcelain visible.
function face(kind,text,w,h,length,height,size,pitch){
  if(smallScreen){w/=2;h/=2}
  const c=canvas2D(w,h),path=new Path2D()
  const sx=w/length,sy=h/height
  for(let i=0;i<text.length;i++){
    const offset=(i-(text.length-1)*.5)*pitch
    traceGlyph(path,text[i],(x,y)=>[w*.5+(x*size+offset)*sx,h*.5-y*size*sy])
  }
  if(kind==='panel'){
    const enamel=c.createLinearGradient(0,0,0,h)
    for(const [p,color] of [[0,'#080e13'],[.12,'#23313a'],[.57,'#121c24'],[.9,'#0f151b'],[1,'#05090b']])
      enamel.addColorStop(p,color)
    c.fillStyle=enamel
    c.fillRect(0,0,w,h)
    const edge=h*.06
    c.strokeStyle='#b38b50'
    c.lineWidth=Math.max(1,h*.011)
    c.strokeRect(edge,edge,w-2*edge,h-2*edge)
    c.strokeStyle='#67543a'
    c.lineWidth=Math.max(1,h*.005)
    c.strokeRect(edge*1.4,edge*1.4,w-2.8*edge,h-2.8*edge)
    for(const x of [edge,w-edge])for(const y of [edge,h-edge]){
      c.fillStyle='#dfb572'
      c.fillRect(x-edge*.23,y-edge*.23,edge*.46,edge*.46)
    }
    c.save()
    c.shadowBlur=h*.041
    c.shadowColor='#000a'
    c.shadowOffsetY=h*.028
    c.fillStyle='#05090b'
    c.fill(path,'evenodd')
    c.restore()
  }
  const margin=kind==='gate'?.19:.061
  relief(c,path,kind==='tower'?patina:brass,Math.max(.9,sy*size*.014),h*margin,h*(1-margin))
  return c.canvas
}

// Polar hour angle follows sundial.py, rather than an evenly spaced clock.
// Keep the original 8.4 degree tilt and the latitude used by the bronze rod.
function angle(hour){
  const a=PI*(hour-12)/12,lat=26.061*PI/180
  const sx=-sin(a),sy=-sin(lat)*cos(a),sz=cos(lat)*cos(a)
  const p=sin(incl)*sin(axis)*cos(lat)+cos(incl)*sin(lat)
  const s=sin(incl)*(cos(axis)*sx+sin(axis)*sy)+cos(incl)*sz
  const x=-sx*p,y=s*cos(lat)-sy*p,z=s*sin(lat)-sz*p
  return Math.atan2(-sin(axis)*x+cos(axis)*y,cos(incl)*(cos(axis)*x+sin(axis)*y)-sin(incl)*z)
}
const dialRadius=3.6
function etchedDial(){
  const n=smallScreen?768:1280,c=canvas2D(n,n),scale=768/dialRadius
  c.scale(n/1536,n/1536)
  // Instrument X points to the east approach, so it goes down on the image.
  const polar=(r,a)=>[768+scale*r*sin(a),768+scale*r*cos(a)]
  const circle=(r,w,color)=>{
    c.strokeStyle=color;c.lineWidth=w*scale
    c.beginPath();c.arc(768,768,r*scale,0,2*PI);c.stroke()
  }
  const line=(a,start,end,w,color)=>{
    c.strokeStyle=color;c.lineWidth=w*scale
    c.beginPath();c.moveTo(...polar(start,a));c.lineTo(...polar(end,a));c.stroke()
  }
  for(const r of [.366,1.956,2.63]){
    circle(r,.021,'#805d38')
    circle(r-.004,.008,'#e7bb78')
  }
  for(let i=0;i<96;i++){
    const a=angle(i/4)
    if(i%8===4)line(a,.469,1.93,.019,'#b67b3e')
    else if(i%4===0)line(a,.479,1.93,.012,'#765231')
    line(a,i%4===0?1.747:i%2===0?1.807:1.862,1.931,i%4?.016:.026,'#503720')
  }
  for(const [i,char] of [...'子丑寅卯辰巳午未申酉戌亥'].entries()){
    const a=angle(i*2),path=new Path2D()
    traceGlyph(path,char,(x,y)=>{
      const r=2.278-.483*y,t=.483*x
      return [768+scale*(r*sin(a)+t*cos(a)),768+scale*(r*cos(a)-t*sin(a))]
    })
    const cy=polar(2.278,a)[1]
    relief(c,path,['#886038','#dcb774','#856344','#775335','#573b25'],1.9,cy-43,cy+43)
  }
  // The date and title are sunk into the outer inclined stone slab.
  const angles=[-.460,-.223,-.111,-.037,.037,.111,.223,.460]
  for(const [i,char] of [...'福州1958大学'].entries()){
    const h=i>=2&&i<=5?.468:.612,path=new Path2D()
    traceGlyph(path,char,(x,y)=>polar(3.138-y*h,angles[i]+x*h/3.138))
    c.fillStyle=c.strokeStyle='#593e26'
    c.lineWidth=1.9
    c.lineJoin='round'
    c.stroke(path)
    c.fill(path,'evenodd')
  }
  return c.canvas
}

export function createSigns(g){
  const {p,u}=program(`
    layout(location=0) in vec3 position;
    layout(location=1) in vec2 st;
    uniform mat4 vp;
    out vec2 uv;
    void main(){uv=st;gl_Position=vp*vec4(position,1.);}
  `,atmosphere+`
    in vec2 uv;
    uniform sampler2D lettering,grit,mineral;
    uniform float fog, material, glint;
    out vec4 frag;
    void main(){
      // Premultiplied alpha mipmaps preserve fine calligraphy at a grazing angle.
      vec4 ink=texture(lettering,uv);
      if(material>=5.){
        float soft=texture(lettering,uv+vec2(.004,-.014),1.9).a;
        float shade=(ink.a*.18+.42*soft)*(1.-fog);
        frag=vec4(.052,.039,.031,1.)*shade;
        if(material==6.){
          // The inscription is dressed into the middle of the monolith. Fade
          // into the existing rough silhouette, keeping its 3D edges intact.
          vec2 r=abs((uv-vec2(.493,.489))*vec2(2.22,2.47));
          float mask=1.-smoothstep(.18,1.,dot(pow(r,vec2(5.)),vec2(1.)));
          float bed=cloudNoise(uv*vec2(8.,11.))-.5;
          vec2 stdUV=vec2(uv.x*2.5,uv.y)+bed*.065;
          float fines=texture(grit,mat2(2.34,-1.54,1.54,2.34)*stdUV).g-.45;
          float flecks=texture(mineral,mat2(1.31,.64,-.64,1.31)*stdUV).g-.35;
          flecks=clamp(flecks,-.063,.12);
          vec3 rock=vec3(.392,.309,.235)+.53*fines+.49*flecks+.092*bed;
          rock*=mix(vec3(.24,.29,.4),vec3(.87+.2*max(dot(sun.xy,vec2(.95844,.2853)),0.)),mood.x);
          float opacity=mask*.77*(1.-shade);
          frag+=vec4(mix(rock,horizon(),fog),1.)*opacity;
        }
        return;
      }
      if(ink.a<.002)discard;
      vec3 rgb=ink.rgb/ink.a;
      if(uv.x<0.)rgb*=.68;
      float lit=smoothstep(.41,.92,rgb.r);
      float strength=material==0. ? .48+.38*lit : material==4. ? .31 : material==3. ? .43 : .34+.74*lit;
      if(material>0.){
        // A broad moving reflection across the brushed face, not a screen overlay.
        float streak=1.-smoothstep(.014,.21,abs(uv.x+.125*uv.y-glint));
        rgb+=vec3(.16,.13,.08)*streak*lit*(1.-.68*mood.y);
      }
      rgb*=mix(strength,1.-.09*mood.y,mood.x);
      frag=vec4(mix(rgb,horizon(),fog)*ink.a,ink.a);
    }
  `)
  const aniso=g.getExtension('EXT_texture_filter_anisotropic')
  const oldTexture=g.getParameter(g.TEXTURE_BINDING_2D)
  const oldPremultiplied=g.getParameter(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL)
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
  function texture(canvas){
    const t=g.createTexture()
    g.bindTexture(g.TEXTURE_2D,t)
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,canvas)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
    if(aniso)g.texParameterf(g.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,g.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
    g.generateMipmap(g.TEXTURE_2D)
    canvas.width=1
    return t
  }
  const lintel=texture(artwork()),vertices=[],panels=[]
  function entrance(name,x0,y0,x1,y1,width){
    const length=Math.hypot(x1-x0,y1-y0),dx=(x1-x0)/length,dy=(y1-y0)/length
    function panel(t,offset,depth,z,w,h){
      const x=(x0+x1)/2+offset*dx+depth*dy,y=(y0+y1)/2+offset*dy-depth*dx
      const first=vertices.length/5
      // Return the sides to the model fascia so no gap opens at oblique angles.
      const corner=(s,v,d)=>[x+s*w*dx+d*dy,y+s*w*dy-d*dx,z+v*h]
      const corners=[[-.5,0],[.5,0],[.5,1],[-.5,1]]
      const front=corners.map(([s,v])=>corner(s,v,.12))
      const back=corners.map(([s,v])=>corner(s,v,-.01))
      for(const i of [0,1,2,0,2,3])vertices.push(...front[i],corners[i][0]+.5,1-corners[i][1])
      for(let i=0;i<4;i++){
        const j=(i+1)%4
        for(const pt of [front[i],back[i],back[j],front[i],back[j],front[j]])vertices.push(...pt,-1,.5)
      }
      panels.push({x,y,z:z+h/2,dx,dy,t,first,count:vertices.length/5-first})
    }
    panel(texture(artwork(name)),0,0,5.963,length,1.079)
    panel(lintel,-.27,-3.3535,4.956,width,.905)
  }
  entrance('紫荆园食堂',-386.1388,-599.4881,-380.243,-599.9533,7.638)
  entrance('玫瑰园食堂',-324.3407,-602.6981,-318.4317,-602.9595,7.234)
  const gate=texture(face('gate',['gate'],1536,616,10,4,1,0))
  const tower=texture(face('tower',[...'晋江楼'],1088,320,10.2,3,2.4,3.32))
  const library=texture(face('panel',[...'福州大学图书馆'],1536,238,12.46,1.93,1.18,1.581))
  const hall=texture(face('panel',[...'福州大学校史馆'],1536,96,12.05,.57,.46,.83))
  const dial=texture(etchedDial())
  // World anchor + front vector from library.py / eastgate.py / landmarks.py.
  // Opaque lintels return to the original wall. Free-standing letters only
  // cover their own glyphs: no opaque box over the title stone or ceramic.
  function plaque(t,x,y,z,a,w,h,depth,material){
    const dx=-sin(a),dy=cos(a)
    const corners=[[-.5,0],[.5,0],[.5,1],[-.5,1]]
    const ring=d=>corners.map(([s,v])=>[x+s*w*dx+d*dy,y+s*w*dy-d*dx,z+(v-.5)*h])
    const front=ring(depth),back=ring(0)
    function layer(c,kind){
      const first=vertices.length/5
      for(const i of [0,1,2,0,2,3])vertices.push(...c[i],corners[i][0]+.5,1-corners[i][1])
      if(kind===1)for(let i=0;i<4;i++){
        const j=(i+1)%4
        for(const pt of [front[i],back[i],back[j],front[i],back[j],front[j]])vertices.push(...pt,-1,.5)
      }
      panels.push({x,y,z,dx,dy,t,first,count:vertices.length/5-first,material:kind})
    }
    if(material!==1)layer(back,material===2?6:5)
    layer(front,material)
  }
  plaque(library,236.02109,130.15519,10.375,16.7*PI/180,12.46,1.93,.097,1)
  plaque(hall,552.63209,323.13802,3.465,1.85876959-PI,12.05,.57,.049,1)
  plaque(gate,626.48433,240.01450,2.158,axis,10,4,.059,2)
  plaque(tower,510.29037,304.22370,12.72,1.85876959-PI,10.2,3,.16,3)
  // One draw call with three levels. Each patch follows the inclined stone
  // face, the raised second ring or the bottom of the recessed inscription.
  const first=vertices.length/5
  function point(r,a,z){
    const x=r*cos(a),y=r*sin(a),d=x*cos(incl)+z*sin(incl)
    vertices.push(X+cos(axis)*d-sin(axis)*y,Y+sin(axis)*d+cos(axis)*y,
      Z+cos(incl)*z-sin(incl)*x,.5+y/(2*dialRadius),.5+x/(2*dialRadius))
  }
  function band(lo,hi,z,start,end,n){
    for(let i=0;i<n;i++){
      const a=start+(end-start)*i/n,b=start+(end-start)*(i+1)/n
      point(lo,a,z);point(hi,a,z);point(hi,b,z)
      point(lo,a,z);point(hi,b,z);point(lo,b,z)
    }
  }
  band(.30,1.938,.10,0,2*PI,96)
  band(1.938,2.70,.13,0,2*PI,96)
  band(2.77,3.53,-.014,-.59,.59,36)
  // A narrow inlay on the existing inner lip, below the pin.
  band(.337,.397,.16,0,2*PI,72)
  panels.push({x:X,y:Y,z:Z,dx:-sin(axis),dy:cos(axis),t:dial,first,
    count:vertices.length/5-first,material:4})
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,oldPremultiplied)
  g.bindTexture(g.TEXTURE_2D,oldTexture)
  const vao=g.createVertexArray(),oldVao=g.getParameter(g.VERTEX_ARRAY_BINDING)
  const oldBuffer=g.getParameter(g.ARRAY_BUFFER_BINDING)
  g.bindVertexArray(vao)
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
  g.bufferData(g.ARRAY_BUFFER,new Float32Array(vertices),g.STATIC_DRAW)
  g.enableVertexAttribArray(0)
  g.enableVertexAttribArray(1)
  g.vertexAttribPointer(0,3,g.FLOAT,false,20,0)
  g.vertexAttribPointer(1,2,g.FLOAT,false,20,12)
  g.bindVertexArray(oldVao)
  g.bindBuffer(g.ARRAY_BUFFER,oldBuffer)

  // world.render leaves texture unit 0 active and depth writes on. The
  // following course, actors and sky passes bind their own programs.
  return (vp,eye,opts)=>{
    let active=false
    const rain=opts.weather==='rain'?1:opts.weather==='cloudy'?.52:0
    for(const {x,y,z,dx,dy,t,first,count,material=0} of panels){
      const a=eye[0]-x,b=eye[1]-y,c=eye[2]-z,d2=a*a+b*b+c*c
      const dial=material===4
      if(d2>(dial?53**2:140**2))continue
      const front=a*dy-b*dx
      if((dial?front*sin(incl)+c*cos(incl):front)<=0)continue
      const behind=vp[3]*x+vp[7]*y+vp[11]*z+vp[15]
      if(behind< -7)continue
      if(!active){
        g.useProgram(p)
        g.bindVertexArray(vao)
        g.uniformMatrix4fv(u.vp,false,vp)
        g.uniform3fv(u.sun,opts.sunDir)
        g.uniform4f(u.mood,opts.daylight??1,rain,0,0)
        g.uniform1i(u.lettering,0)
        // The world pass leaves the concrete and aggregate mipmaps on units 4 and 5.
        g.uniform1i(u.grit,4);g.uniform1i(u.mineral,5)
        g.enable(g.BLEND);g.blendEquation(g.FUNC_ADD);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA)
        active=true
      }
      const d=Math.sqrt(d2)
      g.uniform1f(u.fog,1-Math.exp(-(.00189+.0037*rain)*Math.max(d-28,0)))
      g.uniform1f(u.material,material)
      g.uniform1f(u.glint,.38+.55*(a*dx+b*dy)/Math.max(.01,d)+.24*opts.sunDir[0])
      g.depthMask(material<=1)
      g.bindTexture(g.TEXTURE_2D,t)
      g.drawArrays(g.TRIANGLES,first,count)
    }
    if(active){
      g.depthMask(true);g.disable(g.BLEND);g.blendFunc(g.ONE,g.ZERO)
      g.bindTexture(g.TEXTURE_2D,null)
      g.bindVertexArray(null)
      g.useProgram(null)
    }
  }
}
