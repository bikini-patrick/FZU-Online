// 新进入时 prev 为空。同一会话短线重连保留 prev，按序号补齐漏看的个人通知。
export function personalNotice(prev,data){
  const seen=prev?.note?.seq??0
  if(prev?.mode!=='passport'||data.mode!=='passport'||!(data.note?.seq>seen))return ''
  return (data.notes??[data.note]).filter(n=>n.seq>seen).map(n=>n.text).join(' · ')
}

// 校园事件、聊天和个人结算共用一个浮层。同一份状态只能写一次。
export function stateNotice(prev,data,chat=''){
  const event=prev&&prev.phase===data.phase&&prev.event?.id!==data.event?.id?(data.events?.map(e=>e.text).join(' · ')||data.event?.text):''
  return [event,personalNotice(prev,data),chat].filter(Boolean).join(' · ')
}

export const goods=[
 {id:'umbrella',name:'透明雨伞',price:10,desc:'下雨时自动撑开，与 3 米内的同学共伞'},
 {id:'mint',name:'湖蓝限定配色',price:8,desc:'解锁后自动换上湖蓝色套装'},
 {id:'charm',name:'星星挂件',price:6,desc:'装饰背包，永久保留'},
 {id:'day',name:'单车日卡',price:12,desc:'今天借车免费，次日北京时间零点到期'},
 {id:'short',name:'单车短租',price:2,desc:'室外借用 90 秒，期满自动还车'}
]
export const gestures=[
 ['wave','👋','招手'],['sit','🪑','坐下'],['cheer','🎉','欢呼'],['eat','🍚','约饭吗？'],['photo','📷','来合影！'],
 ['heart','❤️','比心'],['stretch','🙆','伸懒腰'],['salute','🙋','敬礼'],
 ['clap','👏','鼓掌'],['laugh','😂','吃瓜'],['study','📚','自习去']
]
export const chinaDay=now=>Math.floor((now+28800000)/86400000)
export function passActive(life,now){return life.dayPass===chinaDay(now)}
export function owns(life,id,now){return id==='day'?passActive(life,now):life.items.includes(id)}

