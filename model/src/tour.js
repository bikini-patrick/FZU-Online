const modes=['pano','walk','fly'],spots=D.stops, keys=new Set();
const pointNames=['LIBRARY','SUNDIAL','JINJIANG HALL','EAST GATE','JIAXI AVENUE','SIQIN LAKE','RESIDENCE 64','ZIJIN COLLEGE','CHEMISTRY','COMPUTING','SHAOWU HALL','LECTURE HALLS','SOUTH DINING','NORTH DINING','TAOLI GARDEN','CIVIL ENGINEERING','ZIJING GARDEN','ELECTRICAL ENGINEERING','MECHANICAL ENGINEERING'];
let at=0,mode=0,az=0,alt=0,eye=[0,0,0],baseAz=0,fov=82,world=null,prep=null,token=0,picture=null;
let oldT=0,frame=0,stopTimer=0,toastTimer=0,move=0,flyDown=0,drag=null,pad=null,stick=[0,0],zAim=2,hideTimer;
const coarse=matchMedia('(pointer:coarse)').matches;
const dialXY=[spots[1].loc[0]+6*cos(spots[1].az),spots[1].loc[1]+6*sin(spots[1].az)];
const isDial=()=>mode!==0&&eye[2]<20&&hypot(eye[0]-dialXY[0],eye[1]-dialXY[1])<(at===1?21:11);
function toast(t){clearTimeout(toastTimer);$('#toast').textContent=t;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,2300)}
function syncMenu(){
 document.body.classList.toggle('move',mode>0);
 for(let [i,n] of modes.entries())$('#'+n).setAttribute('aria-pressed',i===mode);
 for(let [i,b] of Array.from($('#places').children).entries())b.setAttribute('aria-pressed',i===at);
 $('#kicker').textContent=String(at+1).padStart(2,'0')+'   /   '+pointNames[at];
 $('#title').textContent=spots[at].title;
 $('#hint').textContent=mode?(coarse?'左侧摇杆移动　·　拖动画面环顾':(mode===1?'W A S D 行走　·　拖动环顾　·　Shift 快走　·　R 归位':'W A S D 移动　·　Q E 升降　·　Shift 加速　·　R 归位')):(coarse?'拖动环顾四周　·　轻触地点切换全景':'拖动环顾　·　滚轮变焦　·　按 W 开始步行');
 if(!mode&&at===1)$('#hint').textContent='切换到飞行，可俯看晷面并调节时间';
 $('#clock').hidden=!isDial();
 for(const b of document.querySelectorAll('#atlasList button'))b.setAttribute('aria-pressed',+b.dataset.n===at);
 $('#places').children[at].scrollIntoView({block:'nearest',inline:'center'});
}
function draw(){
 let w=cvs.clientWidth,h=cvs.clientHeight;
 const r=min(4608/max(w,h),max(1,devicePixelRatio),mode&&move?1900/max(w,h):2);
 if(cvs.width!==Math.round(w*r)||cvs.height!==Math.round(h*r)){cvs.width=Math.round(w*r);cvs.height=Math.round(h*r)}
 let x=tan(fov*.5*rad),y=x*h/w;
 if(h>w){y=x*1.16;x=y*w/h}
 g.viewport(0,0,cvs.width,cvs.height);
 if(!mode){if(picture)background(picture,az-baseAz,alt,x,y)}
 else{
    let dial=isDial(),hr=Number($('#time').value),a=(hr-12)*PI/12,L=26.061*rad;
    let dir=dial?[-sin(a),-sin(L)*cos(a),cos(L)*cos(a)]:norm([.823,-.568,1.112]);
    $('#clock').hidden=!dial;
    world.render(eye,az,alt,x,y,dir,dial);
 }
 $('#north').setAttribute('transform','rotate('+(az/rad-90)+')');
}
function schedule(moving=false){
 if(moving){
    move=1;clearTimeout(stopTimer);
    stopTimer=setTimeout(()=>{move=0;if(!frame)frame=requestAnimationFrame(tick)},155);
 }
 if(!frame)frame=requestAnimationFrame(tick);
}
function keyHeld(...codes){return codes.some(k=>keys.has(k))?1:0}
function step(dx,dy){
 const z=world.height(eye[0]+dx,eye[1]+dy);
 if(z<0||abs(z+1.68-zAim)>.401)return false;
 zAim=z+1.68;eye[0]+=dx;eye[1]+=dy;return true
}
function tick(t){
 frame=0;
 let dt=oldT?min(.073,max(.004,(t-oldT)/1000)):.016;oldT=t;
 let more=false;
 const a=keyHeld('KeyW','ArrowUp')-keyHeld('KeyS','ArrowDown')-stick[1],b=keyHeld('KeyD','ArrowRight')-keyHeld('KeyA','ArrowLeft')+stick[0],c=mode===2?(keyHeld('KeyE','PageUp')-keyHeld('KeyQ','PageDown')):0;
 if(mode&&(a||b||c)){
   let v=dt*(mode===2?(keyHeld('ShiftLeft','ShiftRight')?66:16):(keyHeld('ShiftLeft','ShiftRight')?6.5:2.35))/max(1,hypot(a,b,c));
   let d=a*(mode===2?cos(alt):1),dx=v*(cos(az)*d+sin(az)*b),dy=v*(sin(az)*d-cos(az)*b);
   if(mode===2){
     eye[0]=clamp(eye[0]+dx,-1010,1010);eye[1]=clamp(eye[1]+dy,-1010,1010);
     eye[2]=clamp(eye[2]+v*(c+a*sin(alt)),1.3,650);
   }else{
     let n=max(1,Math.ceil(hypot(dx,dy)/.105));
     for(let i=0;i<n;i++)if(!step(dx/n,dy/n)){step(dx/n,0);step(0,dy/n)}
   }
   more=true;
 }
 if(mode===1&&abs(zAim-eye[2])>.001){eye[2]+=(zAim-eye[2])*(1-Math.exp(-14*dt));more=true}
 if(more)schedule(true);
 draw();
}
function clearMovement(){keys.clear();stick=[0,0];$('#stick span').style.transform='';pad=null}
function initPose(i){
 let s=spots[i];at=i;az=baseAz=s.az;alt=s.alt;fov=s.fov;eye=s.loc.slice();zAim=eye[2];
 if(mode===1){
   let z=world.height(...eye);if(z<0)throw Error('站点不可达');
   zAim=eye[2]=z+1.68;
 }
 if(mode===2){
   let dis=[87,0,121,9,95,97,69,13,4,2,16,57,5,2,7,5,2,7,5][i];
   eye[0]-=cos(az)*dis;eye[1]-=sin(az)*dis;
   eye[2]=[43,9.7,49,9,38,48,46,17,12,13,36,39,22,21,18,13,9,14,11][i];
   alt=[-.228,-1.005,-.007,-.18,-.204,-.2,-.27,-.167,-.105,-.075,-.16,-.205,-.145,-.176,-.23,-.12,-.13,-.074,-.105][i];fov=[71,83,67,94,72,69,73,88,85,94,88,95,105,106,91,91,94,90,95][i]
 }
}
async function visit(i,wanted=mode,keep=false){
 let k=++token,s=spots[i];clearMovement();
 try{
  if(wanted&&!world){
    $('#loading').textContent='正在载入步道与建筑…';$('#load').hidden=false;
    if(!prep)prep=(async()=>{const env=worldPass();await env.load();return env})();
    world=await prep;if(k!==token)return;
  }
  if(!wanted){
    let tex=await imageTex(0,s.pano,'jpeg',true);
    if(k!==token){g.deleteTexture(tex);return}
    if(picture)g.deleteTexture(picture);picture=tex;
  }
  if(k!==token)return;
  const from=mode;mode=wanted;
  if(keep&&from===0&&mode===1){
    zAim=eye[2]=max(0,world.height(...eye))+1.68
  }else if(keep&&from===2&&mode===1&&world.height(...eye)>=0){
    zAim=eye[2]=world.height(...eye)+1.68;alt=clamp(alt,-.4,.5);
  }else{
    if(keep&&from===2&&mode===1)toast('脚下没有步道，已回到当前站点');
    initPose(i);
  }
  syncMenu();draw();$('#load').hidden=true;
 }catch(e){
  if(!picture)fatal(e);else{$('#load').hidden=true;toast('三维数据载入异常，可继续浏览全景');console.error(e)}
 }
}
for(let [i,s] of spots.entries()){
 let el=document.createElement('button');el.textContent=s.title;el.onclick=()=>visit(i);$('#places').appendChild(el)
}
for(const [label,ids] of [['校园与湖畔',[3,4,1,0,5,2,6]],['学院与教学楼',[8,15,10,9,17,18,7,11]],['餐厅与生活区',[12,16,13,14]]]){
 let h=document.createElement('h3');h.textContent=label;
 let section=document.createElement('section');$('#atlasList').append(h,section);
 for(const n of ids){
  if(!spots[n])continue;
  const el=document.createElement('button'),num=document.createElement('span');num.textContent=String(n+1).padStart(2,'0');el.append(num,spots[n].title);el.dataset.n=n;
  el.onclick=()=>{$('#atlas').close();visit(n)};section.appendChild(el);
 }
}
$('#directory').onclick=()=>{clearMovement();$('#atlas').showModal()};
$('#back').onclick=()=>$('#atlas').close();
$('#prev').onclick=()=>visit((at+spots.length-1)%spots.length);
$('#next').onclick=()=>visit((at+1)%spots.length);
$('#places').onwheel=e=>{if(abs(e.deltaY)>abs(e.deltaX)){e.preventDefault();$('#places').scrollLeft+=e.deltaY}};
modes.forEach((n,i)=>$('#'+n).onclick=()=>visit(at,i,i===1&&mode!==1));
function hide(){const hidden=document.body.classList.toggle('clean');$('#peek').hidden=!hidden}
$('#hide').onclick=$('#peek').onclick=hide;
$('#help').onclick=()=>{clearMovement();$('#guide').showModal()};
$('#close').onclick=()=>$('#guide').close();
$('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('当前窗口无法全屏，请按 F11')}};
$('#time').oninput=e=>{
 let m=Math.round(+e.target.value*60);$('#hour').textContent=String(floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');schedule(true);
};

cvs.onpointerdown=e=>{if(e.button!==0||drag)return;cvs.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};document.activeElement.blur()};
cvs.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 let k=fov*rad/(min(cvs.clientWidth,cvs.clientHeight*1.72));
 az+=(e.clientX-drag.x)*k;alt=clamp(alt+(e.clientY-drag.y)*k,-1.52,1.52);
 drag.x=e.clientX;drag.y=e.clientY;schedule(true)
};
cvs.onlostpointercapture=cvs.onpointercancel=()=>drag=null;
cvs.onwheel=e=>{e.preventDefault();fov=clamp(fov*Math.exp(clamp(e.deltaY,-250,250)*.001),26,108);schedule(true)};
function joystick(e){
 if(e.pointerId!==pad)return;
 let r=$('#stick').getBoundingClientRect(),x=e.clientX-r.x-r.width/2,y=e.clientY-r.y-r.height/2;
 let scale=max(34,hypot(x,y));stick=[x/scale,y/scale];
 $('#stick span').style.transform='translate('+stick[0]*34+'px,'+stick[1]*34+'px)';schedule(true)
}
$('#stick').onpointerdown=e=>{pad=e.pointerId;$('#stick').setPointerCapture(pad);joystick(e)};
$('#stick').onpointermove=joystick;$('#stick').onlostpointercapture=clearMovement;
const arrows=['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'],drive=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE',...arrows,'PageUp','PageDown','ShiftLeft','ShiftRight'];
window.onkeydown=e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||$('#guide').open||$('#atlas').open)return;
 if(e.target===$('#time')&&[...arrows,'PageUp','PageDown','Home','End'].includes(e.code))return;
 let code=e.code;
 if(!e.repeat&&/^Digit[1-9]$/.test(code)){visit(Number(code.slice(-1))-1);return}
 if(!e.repeat&&code==='KeyR'){visit(at);return}
 if(!e.repeat&&code==='KeyH'){hide();return}
 if(code==='Escape'&&document.body.classList.contains('clean'))hide();
 if(!drive.includes(code))return;e.preventDefault();
 if(!mode&&(arrows.includes(code)||['KeyA','KeyD','KeyW','KeyS'].includes(code))&&!e.repeat)visit(at,1,true);
 if(mode||$('#load').hidden===false)keys.add(code);schedule(true);
};
window.onkeyup=e=>keys.delete(e.code);window.onblur=clearMovement;
window.onresize=()=>schedule();
cvs.addEventListener('webglcontextlost',e=>{e.preventDefault();fatal(Error('图形内存不足，请刷新页面后使用全景模式。'))});
function visitLink(){
 const i=spots.findIndex(s=>s.id===location.hash.slice(1));
 visit(i<0?3:i,0);
}
window.addEventListener('hashchange',visitLink);
visitLink();
