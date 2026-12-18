// Only share plain LAN roots advertised by this host. Never copy the current URL's query or fragment.
export function inviteUrls(urls,origin){
 const list=new Set()
 for(const candidate of Array.isArray(urls)?urls:[]){
   try{
     const url=new URL(candidate)
     if(!['http:','https:'].includes(url.protocol)||url.href!==url.origin+'/'||
        !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(url.hostname)||
        !/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname))continue
     list.add(url.href)
   }catch{}
 }
 return [...list].sort((a,b)=>Number(b===origin+'/')-Number(a===origin+'/'))
}
export async function mountInvite(el){
 try{
   const res=await fetch('/api/info',{cache:'no-store'})
   if(!res.ok)throw Error()
   const urls=inviteUrls((await res.json()).urls,location.origin)
   if(!el.isConnected)return
   if(!urls.length){
     el.textContent='没有可分享的局域网地址。请让房主连接 Wi-Fi 或有线网络，再重启局域网版。'
     return
   }
   const {default:qrcode}=await import('./qr.mjs')
   el.innerHTML='<div class="lanCode"></div><section><b>同一 Wi-Fi，扫码加入</b><p>也可以把地址发给同学，手机打开后请横屏游玩。</p><select aria-label="选择房主的局域网地址"></select><input type="text" readonly aria-label="加入地址"><button type="button" class="primary">复制地址</button><small role="status"></small></section>'
   const input=el.querySelector('input'),select=el.querySelector('select'),note=el.querySelector('small')
   for(const u of urls)select.add(new Option(new URL(u).host,u))
   select.hidden=urls.length<2
   const draw=()=>{
     input.value=select.value
     note.textContent=select.hidden?'请保持房主的游戏服务开启。':'有多个地址时，选择同一网络的地址。'
     const qr=qrcode(0,'M')
     qr.addData(input.value);qr.make()
     el.querySelector('.lanCode').innerHTML=qr.createSvgTag({cellSize:5,margin:20,scalable:true,alt:'扫码加入校园'})
   }
   select.onchange=draw;draw()
   input.onclick=()=>input.select()
   el.querySelector('button').onclick=async()=>{
     const url=input.value
     let copied=false
     try{await navigator.clipboard.writeText(url);copied=true}catch{
       input.focus();input.select()
       try{copied=document.execCommand('copy')}catch{}
     }
     if(url===input.value)note.textContent=copied?'地址已复制':'请长按或选中上方地址复制。'
   }
 }catch{el.textContent='获取邀请信息失败，请检查房主电脑上的游戏服务是否开启。'}
}
