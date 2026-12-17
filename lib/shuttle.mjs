import {busPoint,busLine} from '../public/shuttle.mjs'
export function park(p){
 p.bus=null;p.speed=0;p.input=null;p.moving=p.run=false
}
export function boardBus(p,msg,ctx){
 if(msg.action==='off'){
   if(!p.bus)throw Error('你没有乘车')
   park(p);return '已停稳下车'
 }
 const path=busLine(msg.place)
 if(!path||p.inside||Math.hypot(p.x-path.from.x,p.y-path.from.y)>6)throw Error('请步行到小白车站')
 if(p.bus||p.bike||p.hook||p.job||ctx.now-p.jumpedAt<720)throw Error('请先结束当前活动')
 if(ctx.players.some(v=>v.bus&&[path.to.id,path.from.id].includes(v.bus.path.from.id)))throw Error('这条线的小白车正在途中，请稍后再来')
 p.bus={path,metres:0}
 p.input=null;p.moving=p.run=false;p.speed=0
 Object.assign(p,busPoint(path,0))
 p.z=ctx.height(p.x,p.y)
 return '小白车开往'+path.to.name+' · 按 Q 可中途下车'
}
export function busTick(p,dt,ctx){
 const {path,metres}=p.bus
 const step=Math.max(0,Math.min(.15,dt))
 const left=path.length-metres
 p.speed=Math.min(10.5,p.speed+step*4,Math.sqrt(12*left))
 p.bus.metres=Math.min(path.length,metres+step*p.speed)
 const point=busPoint(path,p.bus.metres)
 const z=ctx.height(point.x,point.y)
 if(!(z>=0)){park(p);return '前方道路不可通行，已停车'}
 Object.assign(p,point,{z})
 if(path.length-p.bus.metres<.015){
   park(p)
   return '已抵达'+path.to.name+'，欢迎下次乘坐'
 }
}
