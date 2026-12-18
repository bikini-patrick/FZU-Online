// IDs and palette indices are the only outfit data sent across the wire.
const dyes=['#ff7049','#3895ef','#ffbd32','#15b898','#9566ec','#ee6999','#f7f5ef','#2e3a59']
const hairDyes=['#2b2b33','#714632','#7a4a2b','#b08968','#d9b380','#5b7fa6']
export const collections=[
  {name:'榕荫薄荷',stamps:['gate','library','avenue','jinjiang'],colors:['#7ecfb3','#24494c','#ebf8e4','#337167','#a6e1ba']},
  {name:'霞光杏粉',stamps:['canteen','dorm','stadium','cat'],colors:['#ffa78b','#70435b','#ffe8d4','#bb6167','#ffd5b8']},
  {name:'星夜靛蓝',stamps:['class','snacks','history','night'],colors:['#4c55a1','#2b254b','#afb7eb','#59528c','#cebcfc']},
  {name:'湖蓝限定',item:'mint',stamps:[],colors:['#19b9d2','#185276','#e3faff','#3478aa','#5adce8']}
]
export const slots=['hair','top','bottom','shoes','bag','accessory']
export const canWear=(collection,progress)=>collection?.item?progress?.mint===true:!!collection&&Array.isArray(progress?.stamps)&&collection.stamps.every(id=>progress.stamps.includes(id))
export function isUnlocked(item,progress){
  return item?.unlock==='free'||(typeof item?.unlock==='string'&&item.unlock.startsWith('passport:')&&Array.isArray(progress?.stamps)&&progress.stamps.includes(item.unlock.slice(9)))
}
function clothes(slot,names,defaults,locks={}){
  return names.map((name,i)=>({id:slot+'_'+i,name,unlock:locks[i]||'free',
    colors:[defaults[i],...dyes,...collections.map(c=>c.colors[slots.indexOf(slot==='acc'?'accessory':slot)-1])]}))
}
const styles=(g,names)=>names.map((name,i)=>({id:'hair_'+g+i,name,colors:hairDyes,unlock:'free'}))
export const WARDROBE={
  hair:[...styles('f',['长直发','高马尾','双丸子','波波头','麻花辫','半扎发']),...styles('m',['清爽短发','侧分','微卷发','寸头','中分长发','丸子头'])],
  top:clothes('top',['白衬衫','连帽卫衣','条纹 T 恤','针织开衫','牛仔外套','运动外套'],['#fffdfb','#f2d492','#e2eeff','#e8b4b8','#4a6fa5','#2e3a59']),
  bottom:clothes('bottom',['深蓝长裤','牛仔裤','藏青长裙','百褶短裙','运动短裤'],['#2c3e63','#5b7fa6','#293c63','#7d8ca3','#333340']),
  shoes:clothes('shoes',['运动鞋','帆布鞋','乐福鞋'],['#fffdfa','#b6594a','#522f2e']),
  bag:clothes('bag',['双肩包','帆布托特包','斜挎小包'],['#345586','#fff1d8','#925c44']),
  accessory:clothes('acc',['无','棒球帽','围巾','厨师帽','骑行头盔'],['#fffaf0','#ff724a','#e5605b','#fffaf0','#248aaa'],{3:'passport:canteen',4:'passport:avenue'})
}
export const colorKey=slot=>slot==='accessory'?'accColor':slot+'Color'
const validGender=g=>g==='female'||g==='male'
const member=(list,n)=>Number.isInteger(n)&&n>=0&&n<list.length
export function defaultLook(gender){
  const female=gender==='female'
  return {gender:female?'female':'male',hair:female?'hair_f1':'hair_m0',hairColor:female?1:0,top:'top_0',topColor:0,
    bottom:female?'bottom_2':'bottom_0',bottomColor:0,shoes:'shoes_0',shoesColor:0,bag:'bag_0',bagColor:0,accessory:'acc_0',accColor:0}
}
const oldHair={male:['hair_m0','hair_m1','hair_m2'],female:['hair_f1','hair_f3','hair_f2']}
const oldTop=['top_4','top_5','top_1']
// Both initial save import and subsequent changes use the authoritative stamp list.
export function normalizeLook(look,legacy={},progress={}){
  const out=defaultLook(validGender(look?.gender)?look.gender:legacy?.gender)
  const hair=oldHair[out.gender]
  if(!look||typeof look!=='object'||Array.isArray(look)){
    if(member(hair,legacy?.hair))out.hair=hair[legacy.hair]
    if(member(oldTop,legacy?.outfit)){
      out.top=oldTop[legacy.outfit]
      if(legacy.outfit===2)out.bottom='bottom_1'
    }
    if(member(dyes,legacy?.color))out.topColor=legacy.color+1
    return out
  }
  for(const slot of slots){
    const item=WARDROBE[slot].find(it=>it.id===look[slot])
    if(!item||!isUnlocked(item,progress)||slot==='hair'&&item.id[5]!==out.gender[0])continue
    out[slot]=item.id
    const key=colorKey(slot),i=look[key]
    if(member(item.colors,i)&&(i<9||canWear(collections[i-9],progress)))out[key]=i
  }
  return out
}
export function legacyLook(look){
  return {gender:look.gender,hair:Math.max(0,oldHair[look.gender].indexOf(look.hair)),
    outfit:Math.max(0,oldTop.indexOf(look.top)),color:look.topColor>=1&&look.topColor<=6?look.topColor-1:look.gender==='female'?5:0,look}
}
// Resolve once per changed appearance. The renderer receives validated look IDs.
export function materials40(look){
  const dress={}
  for(const slot of slots){
    const item=WARDROBE[slot].find(it=>it.id===look[slot])||WARDROBE[slot][0]
    dress[slot]=Number(item.id.at(-1))
    dress[colorKey(slot)]=item.colors[look[colorKey(slot)]]||item.colors[0]
  }
  return dress
}
