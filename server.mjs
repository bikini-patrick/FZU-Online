import {coreFiles,resourcePath,resourceType} from './public/resources40.mjs'
import {gzipSync} from 'node:zlib'
import http from 'node:http'
import https from 'node:https'
import {packActor,compactState} from './public/network40.mjs'
import {isIP} from 'node:net'
import {networkInterfaces} from 'node:os'
import {randomUUID} from 'node:crypto'
import {readdirSync,readFileSync,createReadStream,statSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {WebSocketServer} from 'ws'
import {progress} from './lib/progress.mjs'
import {Game} from './lib/game.mjs'
import {voiceRelay} from './lib/voice26.mjs'

const root=fileURLToPath(new URL('./public/',import.meta.url))
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.bin':'application/octet-stream','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg'}
const assets=new Map()
for(const file of readdirSync(root,{recursive:true})){
 const type=mime[path.extname(file)]
 if(!type)continue
 const name='/'+file.split(path.sep).join('/'),item={type,file:path.join(root,file)}
 assets.set(name,item)
 // Alias only enumerated public assets. Never construct disk paths from a request.
 const route=resourcePath(name)
 if(route===name)continue
 if(assets.has(route))throw Error('重复的校园资源入口 '+route)
 assets.set(route,{...item,type:resourceType,inline:true})
 if(name.startsWith('/assets/')&&Object.hasOwn(coreFiles,name.slice(8))){
   assets.set(route+'/text',{...item,type:'text/plain; charset=us-ascii',inline:true,base64:true})
 }
}
const local=ip=>/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip)
const addresses=()=>Object.entries(networkInterfaces()).flatMap(([name,list])=>
 list.filter(a=>a.family==='IPv4'&&!a.internal&&local(a.address)&&!/Karing|TUN |TAP-|Tailscale|VPN|Wireguard|ZeroTier|vEthernet|WSL|VirtualBox|VMware|docker/i.test(name)).map(a=>({ip:a.address,virtual:/virtual|wsl|vmware|vEthernet|docker/i.test(name)})))
 .sort((a,b)=>a.virtual-b.virtual).map(a=>a.ip)
function streamAsset(res,file,encoding){
 const stream=createReadStream(file,{encoding})
 // An intercepted or cancelled response can close before the file is read.
 res.once('close',()=>stream.destroy())
 stream.on('error',()=>res.destroy()).pipe(res)
}
function send(s,msg){
 if(s.readyState!==1||s.bufferedAmount>=96000)return false
 s.send(JSON.stringify(msg))
 return true
}
function setting(value,low,high){
 const n=Number(value)
 if(!Number.isInteger(n)||n<low||n>high)throw Error('配置不在允许范围内 '+low+'–'+high)
 return n
}
export function createLan({saveDir,tls,capacity=50,aoi=100,hz=10,ipLimit=60}={}){
 capacity=setting(capacity,1,50)
 aoi=setting(aoi,40,150)
 hz=setting(hz,5,10)
 ipLimit=setting(ipLimit,1,100)
 const profiles=progress(saveDir)
 const game=new Game({capacity,aoi,now:Date.now()})
 const sessions=new Map(),voice=voiceRelay(sessions)
 // SDP can exceed 2 KiB. Only authenticated audio signals get the larger envelope.
 const ws=new WebSocketServer({noServer:true,maxPayload:20*1024,perMessageDeflate:{
   serverNoContextTakeover:true,clientNoContextTakeover:true,
   threshold:1200,concurrencyLimit:4,zlibDeflateOptions:{level:1,memLevel:5}
 }})
 const connections=new Map()
 let sent=0,lastMeter=Date.now(),broadcastAt=0,peak=0,lagMax=0,limitUntil=0,maxTick=0
 const online=()=>[...sessions.values()].filter(e=>e.socket).length
 const health=()=>({ok:true,version:'4.0.1',build:'voice1',online:online(),capacity,available:Math.max(0,capacity-game.players.size),storage:profiles.status().state,hz:Date.now()<limitUntil?5:hz,aoi:game.aoi})
 let urls=[],secureUrls=[],hosts=new Set(),secureHosts=new Set(),timer,alive,autosave
 function allowed(req){return local(req.socket.remoteAddress)&&(req.socket.encrypted?secureHosts:hosts).has(req.headers.host)}
 function handle(req,res){
   res.setHeader('X-Content-Type-Options','nosniff')
   res.setHeader('Referrer-Policy','no-referrer')
   res.setHeader('Permissions-Policy','camera=(), microphone=(self)')
   res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors 'none'; object-src 'none'")
   if(!allowed(req)||!['GET','HEAD'].includes(req.method)){res.writeHead(403).end();return}
   const pathname=req.url.split('?')[0]
   if(pathname==='/health'){
     res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
     res.end(JSON.stringify(health()));return
   }
   if(pathname==='/api/info'){
     res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
     res.end(JSON.stringify({urls:req.socket.encrypted?secureUrls:urls,secureUrls,limit:capacity}));return
   }
   const item=assets.get(pathname==='/'?'/index.html':pathname)
   if(!item){res.writeHead(404).end();return}
   try{
     const stat=statSync(item.file)
     if(item.inline)res.setHeader('Content-Disposition','inline')
     if(item.base64){
       res.writeHead(200,{'Content-Type':item.type,'Content-Length':4*Math.ceil(stat.size/3),'Cache-Control':'no-store'})
       if(req.method==='HEAD')return res.end()
       return streamAsset(res,item.file,'base64')
     }
     const compressed=stat.size>1200&&/^(text|image\/svg)/.test(item.type)&&/(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding']||'')
     const tag='"'+stat.size+'-'+Math.trunc(stat.mtimeMs)+(compressed?'-gzip':'')+'"'
     res.setHeader('Vary','Accept-Encoding')
     res.setHeader('ETag',tag)
     if(req.headers['if-none-match']===tag){res.writeHead(304).end();return}
     if(compressed){
       if(item.tag!==tag){item.gz=gzipSync(readFileSync(item.file),{level:5});item.tag=tag}
       res.setHeader('Content-Encoding','gzip')
     }
     res.writeHead(200,{'Content-Type':item.type,'Content-Length':compressed?item.gz.length:stat.size,'Cache-Control':item.inline?'private, no-cache':/^(image|model|application)/.test(item.type)?'public, max-age=1800, must-revalidate':'no-cache'})
     if(req.method==='HEAD')return res.end()
     if(compressed)return res.end(item.gz)
     streamAsset(res,item.file)
   }catch(error){
     // A missing optional asset should never close rooms or discard progress.
     if(res.headersSent)res.destroy()
     else res.writeHead(error.code==='ENOENT'?404:500,{'Cache-Control':'no-store'}).end()
   }
 }
 const server=http.createServer(handle),secure=tls?https.createServer({key:tls.key,cert:tls.cert},handle):null
 const listeners=secure?[server,secure]:[server]
 for(const listener of listeners)listener.on('upgrade',(req,s,head)=>{
   const source=(req.socket.encrypted?'https://':'http://')+req.headers.host
   const ip=req.socket.remoteAddress
   if(!allowed(req)||req.url!=='/play'||req.headers.origin!==source||!isIP(ip)||
      ws.clients.size>=capacity+12||(connections.get(ip)||0)>=ipLimit){s.destroy();return}
   ws.handleUpgrade(req,s,head,c=>ws.emit('connection',c,ip))
 })
 function flushSaves(){
   profiles.flush()
   const storage=profiles.status().state
   for(const e of sessions.values()){
     // A congested socket retries the latest status on the next save.
     if(e.socket&&e.profile&&e.storage!==storage&&send(e.socket,{type:'storage',storage}))e.storage=storage
   }
 }
 function remove(entry){
   const {id,token}=entry
   game.settle(id,Date.now());profiles.store(entry,true)
   sessions.delete(token);game.leave(id,Date.now())
   voice.leave(entry,Date.now())
 }
 ws.on('connection',(socket,ip)=>{
   let entry,windowStart=Date.now(),count=0,actions=0,signals=0
   connections.set(ip,(connections.get(ip)||0)+1)
   const deadline=setTimeout(()=>{if(!entry)socket.terminate()},10000)
   socket.alive=true
   socket.on('error',()=>socket.terminate())
   socket.on('pong',()=>socket.alive=true)
   socket.on('close',()=>{
     clearTimeout(deadline)
     const n=connections.get(ip)-1
     if(n>0)connections.set(ip,n);else connections.delete(ip)
     if(!entry||entry.socket!==socket)return
     if(!entry.restore)return remove(entry)
     game.connection(entry.id,false,Date.now())
     entry.socket=null;entry.until=Date.now()+12500
     voice.leave(entry,Date.now())
   })
   socket.on('message',(raw,isBinary)=>{
     const now=Date.now()
     if(now-windowStart>=1000){windowStart=now;count=0;actions=0;signals=0}
     if(isBinary)return socket.close(1008)
     if(socket.readyState!==1)return
     try{
       let m
       try{m=JSON.parse(raw.toString())}catch{}
       const signal=entry&&m?.type==='voice'&&m.action==='signal'
       if(!signal&&raw.length>2048)return socket.close(1009)
       if(signal?++signals>140:++count>80)return socket.close(1008)
       if(m===undefined)throw Error('无法识别的消息')
       if(!m||typeof m.type!=='string')throw Error('消息格式错误')
       if(!entry){
         if(m.type==='resume'){
           const old=sessions.get(m.token)
           if(!old?.restore||(!old.socket&&old.until<now))throw Error('重连已超时，请重新加入')
           if(old.socket){
             old.game.connection(old.id,false,now)
             voice.leave(old,now)
             old.socket.close(4001)
           }
           entry=old;entry.socket=socket
           entry.game.connection(entry.id,true,now)
         }else{
           if(!['create','join'].includes(m.type)||m.mode!=null&&!['passport','free'].includes(m.mode))throw Error('请进入福大护照')
           const id=randomUUID().slice(0,12)
           game.join({id,name:m.name,color:m.color,gender:m.gender,hair:m.hair,outfit:m.outfit,map:m.map},now)
           entry={game,id,token:randomUUID(),restore:m.restore===true,socket}
           sessions.set(entry.token,entry)
           profiles.attach(entry,m.profile)
           // Load trusted stamps before applying any requested unlock.
           if(m.look)game.dress(id,m.look)
         }
         entry.cache=new Map()
         entry.seen=game.event.id
         entry.storage=profiles.status().state
         send(socket,{type:'joined',id:entry.id,code:entry.game.code,token:entry.token,profile:entry.profile,storage:entry.storage,temporary:!!saveDir&&!entry.profile})

       }else if(entry.socket===socket){
         if(m.type==='leave'){remove(entry);flushSaves();entry=null;return socket.close()}
         if(m.type==='voice')return voice.receive(entry,m,now,raw.length)
         if(m.type!=='input'&&++actions>15)throw Error('操作太快，请稍后再试')
         const feedback=game.action(entry.id,m,now)
         if(['travel','team','enter','floor','exit','spawn','unstuck','shuttle'].includes(m.type))voice.refresh(now)
         if(typeof feedback==='string'&&feedback)send(socket,{type:'notice',message:feedback})
       }
     }catch(e){send(socket,{type:'error',message:e.message.slice(0,120)})}
   })
 })
 let prior=Date.now(),nextVoice=0
 function pulse(){
   const started=performance.now(),now=Date.now(),dt=Math.min(.15,Math.max(0,(now-prior)/1000))
   lagMax=Math.max(lagMax,now-prior-50);prior=now
   for(const e of sessions.values())if(!e.socket&&now>=e.until)remove(e)
   // 20 Hz simulation, 5–10 Hz snapshots. No skipped frames enter the delta cache.
   if(sessions.size)game.tick(dt,now)
   if(sessions.size&&now>=nextVoice){voice.refresh(now);nextVoice=now+100}
   if(sessions.size&&now+4>=broadcastAt){
     const period=1000/(now<limitUntil?5:hz)
     broadcastAt=Math.max(broadcastAt+period,now+period-15)
     const frame=game.frame(now)
     const packed=new Map()
     for(const [id,actor] of frame.actors)packed.set(id,packActor(actor))
     for(const entry of sessions.values()){
       const s=entry.socket
       if(!s||s.readyState!==1||s.bufferedAmount>96000)continue
       const state=game.state(entry.id,now,frame,entry.seen)
       entry.seen=state.event.id
       const data=JSON.stringify({type:'state',...compactState(state,packed,entry.cache),now})
       sent+=Buffer.byteLength(data)
       s.send(data)
     }
   }
   maxTick=Math.max(maxTick,performance.now()-started)
   if(now-lastMeter>=10000){
     const mbps=sent*8/(now-lastMeter)/1000,rss=Math.round(process.memoryUsage().rss/1048576)
     peak=Math.max(peak,mbps)
     if(rss>950||mbps>50||maxTick>60)limitUntil=now+30000
     game.aoi=now<limitUntil?Math.min(aoi,80):aoi
     if(process.env.FZU_METRICS==='1')console.log(JSON.stringify({...health(),saves:profiles.status(),rssMiB:rss,
       rawMbps:+mbps.toFixed(2),peakRawMbps:+peak.toFixed(2),tickMaxMs:Math.round(maxTick),lagMaxMs:lagMax}))
     lastMeter=now;sent=lagMax=maxTick=0
   }
 }
 function bind(listener,port,host){
   return new Promise((resolve,reject)=>{
     function onError(error){
       listener.off('error',onError)
       listener.off('listening',onListening)
       reject(error)
     }
     function onListening(){
       listener.off('error',onError)
       resolve(listener.address().port)
     }
     listener.once('error',onError)
     listener.once('listening',onListening)
     try{listener.listen(port,host)}catch(error){onError(error)}
   })
 }
 function stop(listener){
   return new Promise(resolve=>{listener.close(()=>resolve());listener.closeAllConnections()})
 }
 return {
   get urls(){return urls},
   get secureUrls(){return secureUrls},
   get securePort(){return secure?.address()?.port},
   async listen(port=0,host='0.0.0.0'){
     if(!['0.0.0.0','127.0.0.1'].includes(host))throw Error('FZU_HOST 只支持 0.0.0.0（局域网）或 127.0.0.1（仅本机）')
     const httpPort=await bind(server,port,host)
     const ips=host==='0.0.0.0'?addresses():[]
     const allowedHosts=(port,standard)=>new Set(['127.0.0.1','localhost',...ips].flatMap(ip=>port===standard?[ip,ip+':'+port]:[ip+':'+port]))
     if(secure){
       try{
         const requested=port===0?0:Number(tls.port??process.env.FZU_TLS_PORT??8453)
         const httpsPort=await bind(secure,requested,host)
         secureUrls=(host==='127.0.0.1'?[host]:ips).map(ip=>new URL('https://'+ip+':'+httpsPort).href)
         secureHosts=allowedHosts(httpsPort,443)
       }catch(error){await stop(server);throw error}
     }
     urls=ips.map(ip=>new URL('http://'+ip+':'+httpPort).href)
     hosts=allowedHosts(httpPort,80)
     timer=setInterval(pulse,50)
     autosave=setInterval(()=>{for(const e of sessions.values())profiles.store(e);flushSaves()},3000)
     alive=setInterval(()=>{for(const s of ws.clients){if(!s.alive)s.terminate();else{s.alive=false;s.ping()}}},10000)
     return httpPort
   },
   close(){clearInterval(autosave);for(const e of sessions.values()){e.game.settle(e.id,Date.now());profiles.store(e)}flushSaves();clearInterval(timer);clearInterval(alive);for(const s of ws.clients)s.terminate();ws.close()
     return Promise.all(listeners.map(stop))}
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {FZU_TLS_KEY:key,FZU_TLS_CERT:cert}=process.env
 if(!!key!==!!cert)throw Error('请同时设置 FZU_TLS_KEY 和 FZU_TLS_CERT')
 let tls=key?{key:readFileSync(key),cert:readFileSync(cert)}:undefined
 const saveDir=process.env.FZU_SAVE_DIR||path.resolve(root,'../local-data')
 const {guardSaves}=await import('./lib/save-lock.mjs')
 const lock=await guardSaves(saveDir).catch(err=>{console.error(err.message);process.exit(1)})
 const autoTls=process.argv.includes('--voice')&&!tls
 if(autoTls){
   const {ensureTls}=await import('./tools/https26.mjs')
   tls=ensureTls(path.join(saveDir,'tls'),process.env.FZU_HOST==='127.0.0.1'?[]:addresses())
 }
 const env=process.env
 const app=createLan({tls,saveDir,capacity:env.FZU_CAPACITY,hz:env.FZU_HZ,
   aoi:env.FZU_AOI,ipLimit:env.FZU_IP_LIMIT??60})
 let port
 try{port=await app.listen(Number(env.FZU_PORT||8094),env.FZU_HOST)}
 catch(e){if(e.code!=='EADDRINUSE'||env.FZU_PORT)throw e;port=await app.listen(0,env.FZU_HOST)}
 const url='http://127.0.0.1:'+port+'/'
 console.log('\n  福大 Online   /   V4.0.1 语音版  ·  局域网\n\n  本机打开  '+url)
 for(const u of app.urls)console.log('  同网设备  '+u)
 if(app.securePort)console.log('  本机安全  https://127.0.0.1:'+app.securePort+'/')
 for(const u of app.secureUrls)console.log('  同网安全  '+u)
 if(autoTls)console.log('\n  语音版 · 手机开麦需要信任本次局域网证书，请先阅读「语音使用指南.md」。\n  仅分享此公用证书  '+tls.caPath+'\n  请当面核对 SHA-256  '+tls.fingerprint+'\n  请勿分享私钥或整个 local-data 目录。')
 console.log('\n  请保持窗口打开，按 Ctrl+C 关闭校园服务。\n')
 if(process.argv.includes('--open')&&process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true}).on('error',()=>{})
 let stopping=false
 async function stopHost(){
   if(stopping)return
   stopping=true
   await app.close()
   lock.close(()=>process.exit(0))
 }
 process.on('SIGINT',stopHost)
 process.on('SIGTERM',stopHost)
}
