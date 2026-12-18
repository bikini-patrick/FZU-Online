import { places } from './life.mjs'
import {doorAt,nearStop} from './entrances.mjs'

export const orders = [
  { id:'parcel', name:'代取快递', from:'gate', to:'dorm', recipient:'64号楼宿舍', seconds:360, pay:10 },
  { id:'noodles', name:'打包鱼丸面', from:'food', to:'study', recipient:'图书馆 · 小林', seconds:255, pay:9 },
  { id:'icedtea', name:'奶茶外送', from:'food', to:'study', recipient:'图书馆 · 阿茗', seconds:225, pay:10 },
  { id:'notes', name:'递送教案', from:'class', to:'jinjiang', recipient:'晋江楼 · 阿晋', seconds:125, pay:8 },
]
export const lapSites = ['avenue','study','dial','jinjiang']
export const cards = [
  { id:'dial_sunset', name:'日晷夕阳', hint:'17:30–19:00，在日晷附近朝日晷取景' },
  { id:'rain_gate', name:'烟雨东门', hint:'雨天站在东门附近，面向校门取景' },
  { id:'library_night', name:'深夜图书馆', hint:'21:00–次日 05:00，在图书馆广场面向图书馆' },
  { id:'food', name:'紫荆干饭人', hint:'进入紫荆园食堂拍照' },
  { id:'dorm_family', name:'宿舍全家福', hint:'在 64 号楼宿舍内，让至少两名玩家同框' },
  { id:'avenue_morning', name:'嘉锡漫步', hint:'晴天 06:00–12:00，在嘉锡大道沿道路取景' },
]
export const site = id => places.find(q => q.id === id)
export const orderById = id => orders.find(o => o.id === id)
export const closeTo = (p,id) => !p.inside && Math.hypot(p.x-site(id).x,p.y-site(id).y) <= 5
export const lapTime = ms => Math.floor(ms/60000)+':'+(ms%60000/1000).toFixed(3).padStart(6,'0')
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const clock = sec => Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')

// 实际校园导航网格上的可行折线。给出下一段行进方向，引导绕过水面、院墙和台阶。
export const trails = {
  parcel:[[637,229],[620,208],[568,149],[543,104],[542,68],[505,45],[502,44],[479,35],[473,34],[436,22],[341,-71],[337,-72],[323,-83],[263,-137],[239,-160],[227,-165],[212,-172],[181,-197],[126,-252],[123,-253],[83,-293],[73,-298],[63,-307],[60,-308],[38,-331],[35,-331],[6,-352],[-36,-393],[-38,-396],[-54,-412],[-57,-413],[-96,-447],[-133,-496],[-182,-532],[-205,-618],[-207,-619],[-212,-620],[-462,-628],[-485,-628],[-492,-636],[-488,-681],[-486,-683],[-483,-683],[-482,-682]],
  noodles:[[-211,-620],[-206,-619],[-180,-542],[-180,-530],[-133,-496],[-84,-444],[-80,-441],[-17,-376],[-17,-374],[-9,-366],[-9,-361],[26,-322],[73,-274],[74,-272],[110,-233],[155,-158],[156,-155],[157,-154],[165,-127],[166,-126],[171,-117],[210,-34],[227,27],[222,33],[264,117],[267,120]],
  notes:[[231,186],[248,203]],
  study:[[301,152],[294,147],[279,142]],
  dial:[[284,144],[288,143]],
  jinjiang:[[305,156],[331,164],[384,207],[427,225]],
}
trails.icedtea=trails.noodles
export function taskTrail(job){
 if(!job)return []
 const end=site(job.target)
 const run=job.kind==='lap'
 const start=run?site(job.cp?lapSites[job.cp-1]:'study'):job.parcel&&site(job.order&&orderById(job.order).from)
 if(!start||!end)return []
 const inner=run?(job.cp?trails[end.id]:trails.study.slice().reverse()):trails[job.order]
 return [[start.x,start.y],...inner,[end.x,end.y]]
}
// Project onto the nearest segment. Distances along the route avoid jitter on short bends.
export function trailGuide(job,p){
 const route=taskTrail(job),steps=[]
 if(route.length<2)return {route,steps}
 let best=Infinity,closest=0,distance=0
 for(let i=1;i<route.length;i++){
   const [a,b]=route[i-1],[u,v]=route[i],dx=u-a,dy=v-b,len=Math.hypot(dx,dy)
   if(!len)continue
   const t=Math.max(0,Math.min(1,((p.x-a)*dx+(p.y-b)*dy)/(len*len)))
   const gap=Math.hypot(p.x-a-dx*t,p.y-b-dy*t)
   if(gap<best){best=gap;closest=distance+len*t}
   distance+=len
 }
 let offset=0,at=Math.max(5,Math.ceil((closest+3)/7)*7),aim
 const ahead=Math.min(distance,closest+Math.max(3,10-best))
 for(let i=1;i<route.length;i++){
   const [a,b]=route[i-1],[u,v]=route[i],dx=u-a,dy=v-b,len=Math.hypot(dx,dy)
   if(!len)continue
   if(!aim&&ahead<=offset+len)aim=[a+dx*(ahead-offset)/len,b+dy*(ahead-offset)/len]
   while(at<=offset+len&&at<distance-4&&at<closest+50){
     const t=(at-offset)/len
     if(best<22)steps.push({kind:'trail',x:a+dx*t,y:b+dy*t,az:Math.atan2(dy,dx),lap:job.kind==='lap'})
     at+=7
   }
   offset+=len
 }
 return {route,steps,aim,metres:Math.ceil(best+distance-closest)}
}
function arrow(p,job,target) {
  const {aim,metres}=trailGuide(job,p)
  const [x,y]=aim??[target.x,target.y]
  const delta=p.az-Math.atan2(y-p.y,x-p.x)
  return '↑↗→↘↓↙←↖'.at((Math.round(delta*4/Math.PI)%8+8)%8)+' '+target.name+' '+(metres??Math.ceil(Math.hypot(p.x-x,p.y-y)))+' m'
}

export function errandMarkers(state,p) {
  const job=state.errand?.job
  if (!job || p.inside) return []
  const {x,y}=site(job.target)
  return [{kind:job.kind,x,y,z:job.z}]
}

export function errandHud(state,p,quick) {
  const job=state.errand?.job
  if (!job) return null
  const button=(action,label,key,hot=false)=>quick('errand',label,key,hot,JSON.stringify({action}))
  const cancel=button('cancel','放弃',p.inside?'F':'Q')
  if(p.inside)return {hint:'请先出门取件 · '+clock(job.remaining),bar:quick('exit','出门','Q',true)+cancel}
  const target=site(job.target), near=closeTo(p,target.id)
  const walk=arrow(p,job,target)
  const atBuilding=!!doorAt(p)||places.some(q=>(q.inside||q.id==='jinjiang')&&nearStop(p,q))
  if(job.kind==='lap'){
    const progress = job.cp ? job.cp+'/4 · '+lapTime(job.elapsed) : '到达起点开始计时'
    return {hint:(atBuilding?'校园跑中 · 经过室外检查点，暂不能进楼 · ':'')+progress+' · '+walk+' · 剩 '+clock(job.remaining),bar:cancel}
  }
  const title=(job.urgent?'急单 ':'')+(job.parcel?'送达':'取件')
  const use=near ? button(job.parcel?'complete':'pickup',job.parcel?'交给收件人':'取件','E',true) : ''
  const tip=near?'室外橙色标记 · 无需进楼':atBuilding?'任务中暂不能进楼 · 前往室外橙色标记':''
  return {hint:title+' · '+walk+' · '+clock(job.remaining)+(tip?' · '+tip:''),bar:use+cancel}
}

export function errandPanel(state,p,btn) {
  const e=state.errand
  if(!e)return ''
  const button=(data,label,style='choice')=>btn('errand',label,style,JSON.stringify(data))
  const entry=(order,urgent=false)=>{
    const action=urgent?{action:'accept',order:'rush',round:e.rush.round}:{action:'accept',order:order.id}
    const title=(urgent?'全校急单 · ':'')+order.name+'　¥'+(urgent?15:order.pay)
    return '<div class="line"><span><b>'+title+'</b><br>'+site(order.from).name+' → '+order.recipient+' · '+order.seconds+' 秒</span>'+
      (urgent&&e.rush.closed?'<b>已送达</b>':button(action,urgent?'抢单':'接单',urgent?'primary':'choice'))+'</div>'
  }
  const active=e.job
  let html='<h3>校园跑腿　已送 '+state.life.deliveries+' 单</h3>'
  if(active){
    html+='<div class="line"><span>'+(active.kind==='lap'?'校园跑':active.parcel?'送达':'取件')+' · '+site(active.target).name+'</span>'+button({action:'cancel'},'放弃任务')+'</div>'
  }else{
    html+=entry(orderById(e.rush.order),true)+'<p>急单 <b id="rushClock22">'+clock(e.rush.seconds)+'</b> 后刷新。首位送达者独得 ¥15，其他接单人获 ¥3。刷新不影响在途订单。</p>'
    html+=orders.map(o=>entry(o)).join('')+'<p>接单后 12 分钟内取件，取件后开始配送倒计时。可骑车，不能传送。在室外橙色标记 5 米内按 E 取件或交付，任务期间不能进楼。</p>'
  }
  html+='<h3>旗山校园跑　体育学分 '+state.life.peCredits+'</h3><p>嘉锡大道 → 图书馆广场 → 日晷 → 晋江楼。穿过首环开始计时，4 分钟内跑完，获得体育学分 +2、¥6、心情 +10。</p>'
  if(!active)html+=closeTo(p,'avenue')||closeTo(p,'study')?button({action:'lap'},'开始校园跑','primary'):'<p>在嘉锡大道或图书馆广场打开此页即可参跑。</p>'
  html+='<h3>校园前三名　个人最佳 '+(state.life.lapBest?lapTime(state.life.lapBest):'—')+'</h3>'
  return html+(e.leaders.length?e.leaders.map((r,i)=>'<div class="line"><span>'+(i+1)+'. '+esc(r.name)+'</span><b>'+lapTime(r.ms)+'</b></div>').join(''):'<p>等待首位同学完赛</p>')
}
