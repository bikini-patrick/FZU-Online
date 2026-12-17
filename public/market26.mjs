// Prices and objectives are shared with the authoritative game.
export const shelves=[
 {id:'jasmine',site:'tea',name:'茉莉奶绿',info:'饱腹 +14 · 心情 +9',price:5,hunger:14,mood:9},
 {id:'taro',site:'tea',name:'芋泥鲜奶',info:'饱腹 +22 · 体力 +16',price:7,hunger:22,energy:16},
 {id:'lime',site:'tea',name:'青柠冰茶',info:'体力 +12 · 心情 +5',price:4,energy:12,mood:5},
 {id:'rice',site:'mart',name:'海苔饭团',info:'饱腹 +26',price:4,hunger:26},
 {id:'kibble',site:'mart',name:'猫粮两份',info:'放进手帐，可分两次喂猫',price:3,food:2},
 {id:'oat',site:'mart',name:'能量棒',info:'体力 +24',price:5,energy:24}
]
export const themes=['原木白','海盐蓝','森林绿','晚霞粉']
export const themeCost=[0,12,16,18]
export const dailyGoals=[
 ['steps','校园慢跑','室外累计跑满 120 米',120,4],
 ['fish','湖畔来信','收获并放流一条鱼',1,4],
 ['pets','毛茸茸的朋友','给校园猫喂一次食',1,3],
 ['stop','课间补给','到二楼的店铺消费一次',1,3],
 ['tries','球场练习','在球场完成三次出手',3,5],
 ['ship','顺路帮个忙','亲自完成一次配送',1,4]
]
export const badges=[
 ['scored','空心入网','投篮或射门累计命中 3 次',3,8],
 ['teams','好搭档','完成 1 次组队挑战',1,6],
 ['fishCount','水岸常客','累计放流 5 条鱼',5,6],
 ['deliveries','旗山骑手','完成 3 单配送',3,9],
 ['credits','自习达人','获得 10 学分',10,8],
 ['decorCount','我的小窝','收集全部 4 款宿舍风格',4,10]
]
export function countFor(life,key,daily){
 const t=life.term
 if(daily)return t.daily[key]||0
 if(key==='decorCount')return t.owned.length
 if(key==='fishCount')return Object.values(life.journal.fish).reduce((n,f)=>n+f.count,0)
 return (Object.hasOwn(t,key)?t[key]:life[key])||0
}
export const inShop=p=>['tea','mart'].includes(p?.inside)&&Math.hypot(p.x,p.y-3)<=2.25

