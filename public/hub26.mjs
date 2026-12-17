import {shelves,themes,themeCost,dailyGoals,badges,countFor} from './market26.mjs'
import {teamPanel} from './team26.mjs'
const pages=[['today','今日'],['badges','成就'],['team','组队'],['closet','宿舍']]
const colors=['#fc714b','#3585dc','#f1b232','#14856b','#7c5ac8','#fc92b9']
const targets={steps:['avenue','大道'],fish:['lake','湖畔'],pets:['ginger','找猫'],stop:['food','食堂'],tries:['hoop','球场'],ship:['food','接单'],scored:['goal','球场'],teams:['team','组队'],fishCount:['pond','水岸'],deliveries:['food','接单'],credits:['study','自习'],decorCount:['dorm','回宿舍']}
export function hubBody(tab,state,p,{btn,esc}){
 const a=state.life,t=a.term
 const act=(label,msg,style='get26')=>btn('market',label,style,JSON.stringify(msg))
 const go=(code,label)=>{
   if(code==='team')return btn('hub',label,'go26','team')
   if(label==='接单')return btn('terminal',label,'go26','orders')
   return btn('travel',label,'go26',code)
 }
 const shop=tab==='shop',tea=p.inside==='tea'
 const head='<div class="balance26"><div><small>'+(shop?(tea?'紫荆园  /  二楼':'玫瑰园  /  二楼'):'旗山校区　·　校园卡')+'</small><b>'+(shop?(tea?'旗山茶铺':'校园便利店'):'¥ '+a.coins)+'</b></div><span>'+(shop?'余额 ¥'+a.coins:'学分 '+a.credits+'　命中 '+t.scored+' / '+t.shots)+'</span></div>'
 const nav=shop?'':'<nav class="nav26">'+pages.map(([key,text])=>btn('hub',text,tab===key?'on26':'',key)).join('')+'</nav>'
 let view=''
 if(shop){
   for(const item of shelves.filter(i=>i.site===p.inside)){
     const cost=item.price
     view+='<section class="row26"><div><b>'+item.name+'</b><small>'+item.info+'</small></div>'+(cost<=a.coins?act('¥'+cost+' 购买',{action:'shop',id:item.id}):'<em>需 ¥'+cost+'</em>')+'</section>'
   }
   view+='<p>饮品和食物购买后立即享用。猫粮放进手帐。</p>'
 }else if(tab==='team')view=teamPanel(state,p,{btn,esc})
 else if(tab==='closet'){
   if(p.inside!=='dorm')view='<section class="row26"><div><b>64 号楼 · 衣橱与布置</b><small>进宿舍后可以换发型、穿搭和房间配色。</small></div>'+go('dorm','去宿舍')+'</section>'
   else{
     const wear=(key,k)=>({action:'wear',[key]:k})
     for(const [key,label,names] of [['hair','发型',p.gender==='female'?['马尾','短发','双丸子']:['短发','侧分','卷发']],['outfit','穿搭',['校服','运动','休闲']],['color','配色',colors]]){
       const chips=names.map((word,k)=>act(key==='color'?'<i class="dye26" style="background:'+word+'" aria-label="'+['橘红','天蓝','金黄','薄荷','紫罗兰','樱粉'][k]+'"></i>':word,wear(key,k),p[key]===k?'on26':'')).join('')
       view+='<div class="wear26"><b>'+label+'</b>'+chips+'</div>'
     }
     view+='<h3>宿舍布置</h3>'
     for(const [i,title] of themes.entries()){
       const owned=t.owned.includes(i)
       view+='<section class="row26"><b><i class="fabric26" style="background:'+['#d7b080','#5187b1','#54886f','#d7888b'][i]+'"></i>'+title+'</b>'+(i===t.decor?'<em>使用中</em>':act(owned?'换上':'¥'+themeCost[i]+' 解锁',{action:'theme',id:i},owned?'go26':'get26'))+'</section>'
     }
     view+='<p>宿舍布置只改变自己的视角。更换造型后，同房间的伙伴也能看到。</p>'
   }
 }else{
   const daily=tab==='today',list=daily?dailyGoals:badges,collected=daily?t.claimed:t.badges
   view+='<p>'+(daily?'北京时间零点刷新，已达标后点击领取。':'累计进度保存在校园卡，每项奖励可领取一次。')+'</p>'
   for(const [id,label,desc,n,reward] of list){
     const count=Math.min(n,countFor(a,id,daily)),done=collected.includes(id)
     view+='<section class="row26"><div><b>'+label+'</b> <em>¥'+reward+'</em><small>'+desc+'　'+count+'/'+n+'</small><progress max="'+n+'" value="'+count+'"></progress></div>'+
       (done?'<em>✓ 已领</em>':count>=n?act('领取',{action:'claim',tab,id}):go(...targets[id]))+'</section>'
   }
 }
 return '<div class="hub26">'+head+nav+view+'</div>'
}

