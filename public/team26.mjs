// Shared presentation and scoring constants. No DOM or browser API on import.
export const teamTasks=Object.freeze({
 fish:{name:'湖畔共钓',goal:1,reward:6,unit:'条',tip:'图书馆湖畔集合，至少一名队友在岸边时，每人钓到一条鱼。'},
 jog:{name:'结伴慢跑',goal:120,reward:8,unit:'米',tip:'每人累计跑 120 米。与一名队友同向跑，保持 8 米以内，牵手跑也算。'},
 tour:{name:'校园同行',goal:3,reward:9,unit:'站',tip:'东门 → 晋江楼 → 日晷。全队步行站在同一打卡点 2 秒，也可集体打卡。'}
})
export const teamStops=['gate','jinjiang','dial']
const stopNames=['东门','晋江楼','日晷']
const timer=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')

export function teamHint(state,p){
 const m=state.team?.mine
 if(!m)return state.team?.open?.length?'有小队在招募':''
 const name=teamTasks[m.kind].name
 if(!m.active)return name+' · '+m.members.length+'/8 '+(m.leader===p.id&&m.members.length>1?'可开始':'招募中')
 const self=m.members.find(q=>q.id===p.id)
 const progress=m.kind==='tour'?stopNames[m.stage]:
   m.kind==='jog'?self?.value+'/120 米':m.members.filter(q=>q.value>=1).length+'/'+m.members.length+' 人上鱼'
 return name+' · '+progress+' · '+timer(m.seconds)
}
export function teamPanel(state,p,{btn,esc}){
 const {mine:t,open,cooldowns}=state.team??{mine:null,open:[],cooldowns:{}}
 const nick=id=>esc(state.players.find(q=>q.id===id)?.name??'同学')
 const act=(label,data,style='t26main')=>btn('team',label,style,JSON.stringify(data))
 const later=kind=>'<small class="t26wait">'+cooldowns[kind]+' 秒后</small>'
 let html=''
 if(!t){
   if(open.length){
     html+='<h3>正在招募</h3>'
     for(const m of open)html+='<section><div><b>'+teamTasks[m.kind].name+' · '+m.count+'/8</b><small>队长 '+nick(m.leader)+'</small></div>'+
       (cooldowns[m.kind]?later(m.kind):act('加入',{action:'join',id:m.id}))+'</section>'
   }
   html+='<h3>发起合作 · 2–8 人</h3>'
   for(const [kind,a] of Object.entries(teamTasks))html+='<section><div><b>'+a.name+'</b><em>每人 +¥'+a.reward+'</em><small>'+a.tip+'</small></div>'+
     (cooldowns[kind]?later(kind):act('发起',{action:'create',kind}))+'</section>'
   html+='<p>同一房间的同学可自愿加入。队长开始后有 6 分钟完成任务，同一项目完成后冷却 90 秒。</p>'
 }else{
   const a=teamTasks[t.kind],captain=p.id===t.leader,id=t.id
   html+='<div class="t26header"><b>'+a.name+'</b><em>每人 +¥'+a.reward+'</em><small>'+
     (t.active?'剩余 ':'招募 ')+timer(t.seconds)+'</small></div><p>'+a.tip+'</p>'
   if(t.active&&t.kind==='tour')html+='<b>第 '+(t.stage+1)+' 站 · '+stopNames[t.stage]+'</b>'
   if(!t.active)html+='<p>已加入 '+t.members.length+'/8 人 · '+(captain?'全员到齐后由你开始':'等待队长开始')+'</p>'
   for(const m of t.members){
     const value=m.value>=a.goal?'完成':m.value+'/'+a.goal+' '+a.unit
     html+='<section><div><b>'+nick(m.id)+'</b>'+(m.id===t.leader?'<em>队长</em>':'')+(m.id===p.id?'<em>我</em>':'')+
       (t.active?'<progress max="'+a.goal+'" value="'+m.value+'"></progress>':'')+'</div>'+
       (t.active?'<small>'+value+'</small>':'')+
       (captain&&m.id!==p.id?act('移出',{action:'remove',id,to:m.id},'t26muted'):'')+'</section>'
   }
   html+='<div class="t26controls">'+(captain&&!t.active&&t.members.length>=2?act('开始任务',{action:'start',id}):'')+
      act(captain?'解散小队':'退出小队',{action:'leave',id},'t26exit')+'</div>'+
      '<p>所有队员达标后自动结算。队长离开或任务中人数不足两人时，小队会解散。</p>'
 }
 return '<div class="team26">'+html+'</div>'
}
