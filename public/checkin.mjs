// Qishan • shared passport catalogue. Coordinates in campus metres; interiors have local frames.
import {maps} from './rules.mjs'
import {destinations} from './life.mjs'
import {spots} from './spots.mjs'

const site=id=>[...maps,...destinations,...spots].find(p=>p.id===id)
const point=(x,y,r=2.3,inside=null)=>({x,y,r,inside})
const stop=(id,name,x,y,az)=>({id:'pass-'+id,name,x,y,az})
const avenueStart=stop('avenue','嘉锡大道东端',594,239.915,Math.atan2(153.342-239.915,303-594))
const stadiumStart=stop('stadium','田径场北弯道',-3,-697,-Math.PI/7)
export const passportStops=[avenueStart,stadiumStart]
export const ridePath=[avenueStart,...Array.from({length:8},(_,i)=>{
 const t=(i+1)/8
 return point(594-291*t,239.915-86.573*t,7.5)
})]
// 665613211: 84.39 m straights, 36.5–46.26 m inner/outer turn radii.
export const stadiumPath=[stadiumStart,...[[25,-709],[37,-738],[37,-780],[37,-822],[25,-850],[-3,-863],
 [-31,-850],[-43,-822],[-43,-780],[-43,-738],[-31,-709],[-3,-697]].map(([x,y])=>point(x,y,7.5))]
export const books=['旗山的风','湖光日记','猫的校园地图']
export const bookSites=[point(277,142),point(258,140),point(254,132),point(274,122),point(270,128)]
export const catSites=[point(344,80),point(359,91),point(352,77),point(359,79)]
export const snacks=['鱼丸','肉燕','芋泥']
export const classSites=[
 {...point(-1.65,-1.2,1.45,'class'),name:'101 · 左后排'},
 {...point(1.65,-1.2,1.45,'class'),name:'102 · 右后排'},
 {...point(-1.65,2.65,1.45,'class'),name:'201 · 左前排'},
 {...point(1.65,2.65,1.45,'class'),name:'202 · 右前排'}
]
export const pageColors=['榕荫薄荷','霞光杏粉','星夜靛蓝']
export const dailyLimit=25*60*1000
export const dailyBonus=30
export const quiz={question:'日晷上刻着福州大学的创办年份。是哪一年？',choices:['1949 年','1958 年','1978 年']}
const entry=(id,warp,name,kind,reward,glyph,hint,r=4,at=null)=>{
 const s=site(id)??site(warp)??passportStops.find(p=>p.id===warp)
 return {id,warp,name,kind,reward,glyph,hint,x:s.x,y:s.y,r,at:at??point(s.x,s.y,r)}
}
export const CHECKINS=[
 entry('gate','gate','东门','photo','福大人','门','在东门集合点按「与校名合影」，自动转身对准校名石。',5),
 entry('library','study','图书馆广场','book','书虫','书','寻找广场上随机出现的指定书目，靠近后拾取。'),
 entry('avenue','pass-avenue','嘉锡大道','ride','嘉锡大道车神','风','前往大道东端，借车后开始挑战。90 秒内向西穿过 8 个路标，解锁骑行头盔。',6,{...avenueStart,r:6}),
 entry('jinjiang','jinjiang','晋江楼','visit','登高望远','楼','在晋江楼前的室外集合点盖章，无需进楼。',6),
 entry('canteen','food','紫荆园食堂','dish','干饭人','食','进入一楼，在前方窗口领取限量荔枝肉。每 30 秒开售 20 秒，限 5 份，解锁厨师帽。',4,point(0,3.9,1.48,'food')),
 entry('dorm','dorm','64 号楼','alarm','早八战士','晨','进宿舍向前走，设下闹钟。3 秒后铃响，在 20 秒内出门。',4,point(0,2,2.6,'dorm')),
 entry('stadium','pass-stadium','田径场','lap','运动达人','跑','从北弯道出发，按顺序通过 12 个路标。3 分钟内步行或跑步完成一圈。',6,{...stadiumStart,r:6}),
 entry('cat','lake','图书馆湖畔','cat','猫猫图鉴','猫','在水岸找到藏起来的橘猫，走近收录图鉴。'),
 entry('class','class','公共教学楼','seat','学霸','课','进入教学楼，找到分配教室的座区。坐满 30 秒，中途移动即离座。'),
 entry('snacks','rose','玫瑰园小吃铺','snack','美食家','味','进入玫瑰园，上二楼到便利店柜前，买齐三种福州小吃，每样 ¥2。',4,point(0,3.2,1.8,'mart')),
 entry('history','dial','日晷','quiz','知校','晷','在日晷前回答校史问题。看看晷面上的数字。',5),
 entry('night','study','图书馆阶顶','night','夜福大','月','校园时钟 22:00 至午夜，从图书馆广场走上正门长阶，在 5 米高的平台拍夜景。',3.4,point(226.8,127.4,3.4))
]
export const checkinById=id=>CHECKINS.find(q=>q.id===id)
export const pageDone=(stamps,n)=>CHECKINS.slice(n*4,n*4+4).every(q=>stamps.includes(q.id))
export const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
export const atTarget=(p,t)=>(p.inside??null)===(t.inside??null)&&distance(p,t)<=t.r
export function missionTarget(q,s){
 if(!q||!s)return null
 const run=s.task?.id===q.id?s.task:null
 switch(q.id){
   case 'library':return {...bookSites[s.bookAt],name:'《'+books[s.book]+'》',kind:'book'}
   case 'cat':return {...catSites[s.cat],name:'湖畔橘猫',kind:'cat'}
   case 'class':return classSites[s.seat]
   case 'avenue':case 'stadium':
     if(run){
       const route=q.id==='avenue'?ridePath:stadiumPath
       return {...route[run.next],name:'路标 '+run.next+' / '+(route.length-1)}
     }
     break
 }
 return {...q.at,name:q.name}
}
