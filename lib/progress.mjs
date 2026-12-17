import {termFrom} from './market26.mjs'
import {restoreFields} from './campus.mjs'
import {journalFrom} from '../public/places22.mjs'
// Store only individual game statistics. No nickname, room code or network address.
import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import {randomUUID,createHash} from 'node:crypto'
import {join} from 'node:path'
import {tracks} from '../public/race.mjs'
import {places} from '../public/life.mjs'
const key=token=>createHash('sha256').update(token).digest('hex')
export function progress(dir){
  if(!dir)return {attach(){},store(){},flush(){}}
  mkdirSync(dir,{recursive:true})
  const file=join(dir,'campus.json')
  let records
  try{
    const data=existsSync(file)?JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,'')):[]
    if(!Array.isArray(data)||!data.every(row=>Array.isArray(row)&&row.length===2&&
      typeof row[0]==='string'&&/^[0-9a-f]{64}$/.test(row[0])&&row[1]&&
      typeof row[1]==='object'&&!Array.isArray(row[1])))throw Error('invalid save')
    records=new Map(data)
    if(records.size!==data.length)throw Error('duplicate save')
  }catch{
    // Never replace an unreadable save or issue a new token over the player's original one.
    console.warn('无法读取校园存档，已保护原文件。本次只使用临时进度，请检查 local-data/campus.json 后重启。')
    return {attach(){},store(){},flush(){}}
  }
  const active=new Set()
  let dirty=false
  function attach(session,request){
    if(typeof request!=='string'||request.length>100)return
    const token=request&&records.has(key(request))?request:randomUUID()
    const hash=key(token)
    if(active.has(hash)||records.size>=1000&&!records.has(hash))return
    const player=session.game.players.get(session.id),data=records.get(hash)
    if(data){
      Object.assign(player.life,restoreFields(data))
      player.life.term=termFrom(data.term,player.lifeClock.readyAt)
      player.life.journal=journalFrom(data.journal||{})
      for(const k of ['energy','hunger','mood','coins','credits'])if(Number.isSafeInteger(data[k])&&data[k]>=0)player.life[k]=data[k]
      for(const track of tracks){
        const ms=data.best?.[track.id]
        if(Number.isSafeInteger(ms)&&ms>0&&ms<=track.limit*1000)player.life.best[track.id]=ms
      }
      for(const k of ['done','stamps'])player.life[k]=places.filter(p=>p.inside===(k==='done')&&Array.isArray(data[k])&&data[k].includes(p.id)).map(p=>p.id)
    }
    active.add(hash)
    session.profile=token
    store(session)
  }
  function store(entry,leaving=false){
    if(!entry.profile)return
    const life=entry.game.players.get(entry.id)?.life
    const id=key(entry.profile)
    if(leaving)active.delete(id)
    if(!life||JSON.stringify(life)===JSON.stringify(records.get(id)))return
    records.set(id,structuredClone(life));dirty=true
  }
  function flush(){
    if(!dirty)return
    try{
      writeFileSync(file+'.tmp',JSON.stringify([...records]))
      renameSync(file+'.tmp',file)
      dirty=false
    }catch(e){console.error('无法写入校园存档，进度暂留内存',e.message)}
  }
  return {attach,store,flush}
}
