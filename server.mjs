import {gzipSync} from 'node:zlib'
import http from 'node:http'
import https from 'node:https'
import {voiceRelay} from './lib/voice26.mjs'
import {networkInterfaces} from 'node:os'
import {randomInt,randomUUID} from 'node:crypto'
import {readdirSync,readFileSync,createReadStream,statSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {WebSocketServer} from 'ws'
import {progress} from './lib/progress.mjs'
import {Game} from './lib/game.mjs'

const root=fileURLToPath(new URL('./public/',import.meta.url))
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.bin':'application/octet-stream','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg'}
const assets=new Map()
for(const file of readdirSync(root,{recursive:true})){
 const type=mime[path.extname(file)]
 if(type)assets.set('/'+file.split(path.sep).join('/'),{type,file:path.join(root,file)})
}
const local=ip=>/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip)
const addresses=()=>Object.entries(networkInterfaces()).flatMap(([name,list])=>
 list.filter(a=>a.family==='IPv4'&&!a.internal&&local(a.address)&&!/Karing|TUN |TAP-|Tailscale|VPN|Wireguard|ZeroTier|vEthernet|WSL|VirtualBox|VMware|docker/i.test(name)).map(a=>({ip:a.address,virtual:/virtual|wsl|vmware|vEthernet|docker/i.test(name)})))
 .sort((a,b)=>a.virtual-b.virtual).map(a=>a.ip)
const send=(s,msg)=>{if(s.readyState===1&&s.bufferedAmount<96000)s.send(JSON.stringify(msg))}
export function createLan({hideSeconds=60,seekSeconds=300,saveDir,tls}={}){
 const profiles=progress(saveDir)
 const rooms=new Map(),sessions=new Map(),ws=new WebSocketServer({noServer:true,maxPayload:16384,perMessageDeflate:{
   // 只压缩较大的连续房间快照。每帧独立压缩，兼容不支持扩展的客户端。
   serverNoContextTakeover:true,clientNoContextTakeover:true,
   threshold:1200,concurrencyLimit:4,zlibDeflateOptions:{level:1,memLevel:5}
 }})
 const voice=voiceRelay(sessions)
 let urls=[],secureUrls=[],hosts=new Set(),secureHosts=new Set(),timer,alive,autosave
 function allowed(req){return local(req.socket.remoteAddress)&&(req.socket.encrypted?secureHosts:hosts).has(req.headers.host)}
 function handle(req,res){
   res.setHeader('X-Content-Type-Options','nosniff')
   res.setHeader('Referrer-Policy','no-referrer')
   res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors 'none'; object-src 'none'")
   if(!allowed(req)||!['GET','HEAD'].includes(req.method)){res.writeHead(403).end();return}
   const pathname=req.url.split('?')[0]
   if(pathname==='/api/info'){
     res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
     res.end(JSON.stringify({urls:req.socket.encrypted?secureUrls:urls,secureUrls,limit:8,hideSeconds,seekSeconds}));return
   }
   const item=assets.get(pathname==='/'?'/index.html':pathname)
   if(!item){res.writeHead(404).end();return}
   try{
     const stat=statSync(item.file)
     const compressed=stat.size>1200&&/^(text|image\/svg)/.test(item.type)&&/(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding']||'')
     const tag='"'+stat.size+'-'+Math.trunc(stat.mtimeMs)+(compressed?'-gzip':'')+'"'
     res.setHeader('Vary','Accept-Encoding')
     res.setHeader('ETag',tag)
     if(req.headers['if-none-match']===tag){res.writeHead(304).end();return}
     if(compressed){
       if(item.tag!==tag){item.gz=gzipSync(readFileSync(item.file),{level:5});item.tag=tag}
       res.setHeader('Content-Encoding','gzip')
     }
     res.writeHead(200,{'Content-Type':item.type,'Content-Length':compressed?item.gz.length:stat.size,'Cache-Control':'no-cache'})
     if(req.method==='HEAD')return res.end()
     if(compressed)return res.end(item.gz)
     createReadStream(item.file).on('error',()=>res.destroy()).pipe(res)
   }catch(error){
     // A missing optional asset should never close rooms or discard progress.
     if(res.headersSent)res.destroy()
     else res.writeHead(error.code==='ENOENT'?404:500,{'Cache-Control':'no-store'}).end()
   }
 }
 const server=http.createServer(handle),secure=tls?https.createServer({key:tls.key,cert:tls.cert},handle):null
 const listeners=secure?[server,secure]:[server]
 for(const listener of listeners)listener.on('upgrade',(req,s,head)=>{
   if(!allowed(req)||req.url!='/play'||req.headers.origin!==(req.socket.encrypted?'https://':'http://')+req.headers.host||ws.clients.size>=64){s.destroy();return}
   ws.handleUpgrade(req,s,head,c=>ws.emit('connection',c))
 })
 function remove(entry){
   voice.leave(entry)
   const {game,id,token}=entry
   game.settle(id,Date.now());profiles.store(entry,true);profiles.flush()
   sessions.delete(token);game.leave(id,Date.now())
   if(!game.players.size)rooms.delete(game.code)
 }
 ws.on('connection',socket=>{
   let entry,windowStart=Date.now(),count=0,voiceCount=0
   socket.alive=true
   socket.on('error',()=>socket.terminate())
   socket.on('pong',()=>socket.alive=true)
   socket.on('close',()=>{
     if(!entry||entry.socket!==socket)return
     if(!entry.restore)return remove(entry)
     voice.leave(entry)
     entry.game.connection(entry.id,false,Date.now())
     entry.socket=null;entry.until=Date.now()+12500
   })
   socket.on('message',(raw,isBinary)=>{
     const now=Date.now()
     if(now-windowStart>=1000){windowStart=now;count=0;voiceCount=0}
     if(isBinary)return socket.close(1008)
     if(socket.readyState!==1)return
     try{
       let m
       try{m=JSON.parse(raw.toString())}catch{}
       // 只有已进房的语音信令允许超过 2 KiB，单独计数以兼容多人同时交换 ICE 候选。
       if(m?.type==='voice'&&entry?.socket===socket){
         if(++voiceCount>150)return socket.close(1008)
         if(raw.length>2048&&m.action!=='signal')return socket.close(1009)
         return voice.receive(entry,m,now,raw.length)
       }
       if(raw.length>2048)return socket.close(1009)
       if(++count>80)return socket.close(1008)
       if(m===undefined)throw Error('无法识别的消息')
       if(!m||typeof m.type!=='string')throw Error('消息格式错误')
       if(!entry){
         if(m.type==='resume'){
           const old=sessions.get(m.token)
           if(!old?.restore||(!old.socket&&old.until<now))throw Error('重连已超时，请重新加入')
           if(old.socket){
             voice.leave(old)
             old.game.connection(old.id,false,now)
             old.socket.close(4001)
           }
           entry=old;entry.socket=socket
           entry.game.connection(entry.id,true,now)
         }else{
           if(!['create','join'].includes(m.type))throw Error('请先加入房间')
           let code=String(m.code||''),game
           if(m.type==='create'){
             if(rooms.size>=24)throw Error('当前房间过多')
             do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
             game=new Game({code,map:m.map,track:m.track,mode:m.mode,now,hideSeconds,seekSeconds})
           }else game=rooms.get(code)
           if(!game)throw Error('没有找到房间，请检查房间号')
           const id=randomUUID().slice(0,12)
           game.join({id,name:m.name,color:m.color,gender:m.gender,hair:m.hair,outfit:m.outfit},now)
           rooms.set(code,game)
           entry={game,id,token:randomUUID(),restore:m.restore===true,socket}
           sessions.set(entry.token,entry)
           profiles.attach(entry,m.profile)
         }
         send(socket,{type:'joined',id:entry.id,code:entry.game.code,token:entry.token,profile:entry.profile,temporary:!!saveDir&&!entry.profile})
         voice.sync(entry)
       }else if(entry.socket===socket){
         if(m.type==='leave'){remove(entry);entry=null;return socket.close()}
         const feedback=entry.game.action(entry.id,m,now)
         if(typeof feedback==='string'&&feedback){
           if(['use','bike','feed','pet','read','refill','reel','errand','lesson','buy','market','sport'].includes(m.type))saveRoom(entry.game)
           send(socket,{type:'notice',message:feedback})
         }
       }
     }catch(e){send(socket,{type:'error',message:e.message.slice(0,120)})}
   })
 })
 function saveRoom(game){
   for(const entry of sessions.values())if(entry.game===game)profiles.store(entry)
   profiles.flush()
 }
 let prior=Date.now()
 function pulse(){
   const now=Date.now(),dt=Math.min(.15,Math.max(0,(now-prior)/1000));prior=now
   for(const game of rooms.values()){
     const running=game.phase==='racing'
     game.tick(dt,now)
     let paid=false
     for(const p of game.players.values())if(p.ridePaid||p.teamPaid){delete p.ridePaid;delete p.teamPaid;paid=true}
     if(paid||running&&game.phase==='end')saveRoom(game)
   }
   for(const entry of sessions.values()){
     if(!entry.socket){if(now>=entry.until)remove(entry);continue}
     send(entry.socket,{type:'state',...entry.game.state(entry.id,now),now})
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
     const httpPort=await bind(server,port,host)
     const ips=host==='0.0.0.0'?addresses():[]
     const allowedHosts=p=>new Set(['127.0.0.1','localhost',...ips].map(ip=>ip+':'+p))
     if(secure){
       try{
         const requested=port===0?0:Number(tls.port??process.env.FZU_TLS_PORT??8453)
         const httpsPort=await bind(secure,requested,host)
         secureUrls=(host==='127.0.0.1'?[host]:ips).map(ip=>'https://'+ip+':'+httpsPort+'/')
         secureHosts=allowedHosts(httpsPort)
       }catch(error){await stop(server);throw error}
     }
     urls=ips.map(ip=>'http://'+ip+':'+httpPort+'/')
     hosts=allowedHosts(httpPort)
     timer=setInterval(pulse,50)
     autosave=setInterval(()=>{for(const e of sessions.values())profiles.store(e);profiles.flush()},12000)
     alive=setInterval(()=>{for(const s of ws.clients){if(!s.alive)s.terminate();else{s.alive=false;s.ping()}}},10000)
     return httpPort
   },
   close(){clearInterval(autosave);for(const e of sessions.values()){e.game.settle(e.id,Date.now());profiles.store(e)}profiles.flush();clearInterval(timer);clearInterval(alive);for(const s of ws.clients)s.terminate();ws.close()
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
 if(!tls&&process.argv.includes('--lan-voice')){
   try{
     const {ensureTls}=await import('./tools/https26.mjs')
     tls=ensureTls(path.join(saveDir,'tls'),addresses())
     console.log('  本机语音证书（只将 .cer 交给同网受邀设备）\n ',tls.caPath,'\n  SHA-256',tls.fingerprint)
   }catch(err){
     console.warn('  无法准备 HTTPS。可继续本机语音和局域网文字聊天。请检查 OpenSSL 或按 README 配置证书。',err.message)
   }
 }
 const app=createLan({tls,saveDir})
 let port
 try{port=await app.listen(Number(process.env.FZU_PORT||8093))}catch(e){if(e.code!=='EADDRINUSE')throw e;port=await app.listen()}
 const url='http://127.0.0.1:'+port+'/'
 console.log('\n  福大 Online   /   V3.3  ·  局域网版\n\n  本机打开  '+url)
 for(const u of app.urls)console.log('  同网设备  '+u)
 if(app.securePort)console.log('  本机安全  https://127.0.0.1:'+app.securePort+'/')
 for(const u of app.secureUrls)console.log('  同网语音  '+u)
 console.log('\n  请保持窗口打开，按 Ctrl+C 关闭所有房间。\n')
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
