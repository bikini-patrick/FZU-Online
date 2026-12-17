// Independent room coordinates in metres. The furnishings are an interpretation for the game.
export const interiors=[
 {id:'foyer',site:'jinjiang',name:'晋江楼 · 一层门厅',action:'迎新签到',inside:true,next:'gallery',stairs:'上楼看展',point:[0,3],walls:[[-2.8,2.8,4.4,6.15],[-6.35,-3.35,-2.9,2.55],[3.35,6.35,-2.9,2.55]]},
 {id:'gallery',site:'jinjiang',name:'晋江楼 · 二层展厅',action:'参观沙盘',inside:true,next:'foyer',stairs:'回一层门厅',point:[0,1],walls:[[-2.25,2.25,2.3,5.15],[-6.35,-4.25,-1.7,3.4],[4.25,6.35,-1.7,3.4]]},
 {id:'stacks',site:'study',name:'图书馆 · 二层书库',action:'借阅图书',inside:true,next:'study',stairs:'回自习室',point:[0,3],walls:[[-2.35,2.35,4.35,6.15],[-6.35,-2.65,-2.6,-1.35],[2.65,6.35,-2.6,-1.35],[-6.35,-2.65,.65,1.95],[2.65,6.35,.65,1.95],[-6.35,-3.25,3.7,6.15]]},
 {id:'tea',site:'food',name:'紫荆园 · 旗山茶铺',action:'茶铺点单',inside:true,next:'food',stairs:'回紫荆园一楼',point:[0,3],walls:[[-2.94,2.94,4.33,6.15],[-6.35,-3.37,-3.13,3.54],[3.37,6.35,-3.13,3.54],[-6.35,-3.48,4.7,6.15]]},
 {id:'mart',site:'rose',name:'玫瑰园 · 校园便利店',action:'便利店结账',inside:true,next:'rose',stairs:'回玫瑰园一楼',point:[0,3],walls:[[-2.94,2.94,4.33,6.15],[-6.35,-2.83,-2.92,-1.38],[2.83,6.35,-2.92,-1.38],[-6.35,-2.83,.83,2.37],[2.83,6.35,.83,2.37],[-6.35,-3.48,4.7,6.15]]}
]
export const roomById=id=>interiors.find(r=>r.id===id)
export const stairs=id=>id==='study'?{next:'stacks',stairs:'上楼借书'}:
 id==='food'?{next:'tea',stairs:'上楼喝奶茶'}:id==='rose'?{next:'mart',stairs:'上楼逛便利店'}:roomById(id)
export const books=[
  {title:'旗山的风',line:'穿过嘉锡大道，风带来一阵车铃声。你在新借的书里，发现了一枚去年秋天的叶子。'},
  {title:'湖光日记',line:'湖面平静的时候，图书馆在水里也有一座。浮漂轻轻一抖，两座楼的窗户一起亮了。'},
  {title:'猫的校园地图',line:'这张地图上没有路名，只有三种标记。晒得到太阳的台阶，雨天能躲的屋檐，还有你坐过的长椅。'}
]
export const cats=[
  {id:'ginger',name:'橘宝',coat:'橘色虎斑',color:'#e89739'},
  {id:'snow',name:'雪团',coat:'奶白',color:'#a49389'},
  {id:'tux',name:'墨点',coat:'黑白花',color:'#364657'}
]
export const fishes=[
 {id:'gold',name:'金鲫',color:'#e99a31',size:[12,27]},
 {id:'silver',name:'银鲫',color:'#819dab',size:[14,31]},
 {id:'green',name:'草鱼',color:'#208979',size:[23,56]},
 {id:'koi',name:'锦鲤',color:'#d96843',size:[25,65]}
]
export const catById=id=>cats.find(c=>c.id===id)
export const fishById=id=>fishes.find(c=>c.id===id)
export const REEL_MS=3200
export const FEED_MS=30000
export const BOOK_MS=12000
export function journalFrom(raw={}){
 if(!raw||typeof raw!=='object')raw={}
 const num=(v,max=1e7)=>Number.isSafeInteger(v)&&v>=0?Math.min(v,max):0
 const journal={food:raw.food==null?3:num(raw.food,99),cats:{},fish:{},tours:[],books:[],loan:null}
 for(const c of cats){
   const a=raw.cats?.[c.id]
   journal.cats[c.id]={feeds:num(a?.feeds),bond:num(a?.bond,5),last:num(a?.last,9e15),pet:num(a?.pet,9e15)}
 }
 for(const f of fishes){
   const a=raw.fish?.[f.id]
   journal.fish[f.id]={count:num(a?.count),max:num(a?.max,100)}
 }
 journal.books=books.map((_,i)=>i).filter(i=>Array.isArray(raw.books)&&raw.books.includes(i))
 if(Number.isInteger(raw.loan?.id)&&books[raw.loan.id]&&!journal.books.includes(raw.loan.id)&&num(raw.loan.at,9e15)===raw.loan.at&&raw.loan.at<=Date.now())journal.loan={id:raw.loan.id,at:num(raw.loan.at,9e15)}
 journal.tours=interiors.map(r=>r.id).filter(id=>Array.isArray(raw.tours)&&raw.tours.includes(id))
 return journal
}
