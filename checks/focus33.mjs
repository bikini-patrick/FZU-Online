// Run node checks/focus33.mjs to capture, or --verify to check the saved report.
// Inspect checks/focus33/index.html offline. Only a local copy of the V3.3 game is used.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createLan} from '../server.mjs'
import {focus33} from '../public/manifest33.mjs'

const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}
catch{pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}

const dir=fileURLToPath(new URL('./focus33/',import.meta.url))
const file=name=>join(dir,name)
const sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=sha(JSON.stringify(focus33))
const width=1440,height=810
const views=[
  ['library','图书馆','门廊与大台阶','11:15',[247.74,132,3.15,-3.012,.145],11.25],
  ['dial','日晷','晷面与石座','14:30',[291.13,137.04,3.16,2.986,-.263],14.5],
  ['canteen','紫荆园食堂','立柱与挑檐','09:30',[-393,-618,3.7,1.18,.246],9.5],
  ['dorm','64 号楼','外墙与窗沿','09:00',[-472,-683,7,-2.83,.4],9]
].map(([id,label,detail,time,eye,hour])=>({id,label,detail,time,eye,hour}))
const assets=id=>Object.entries(focus33.zones[id].files).map(([n,v])=>['/bakes33/'+id+'/'+n,v.bytes])
const total=id=>assets(id).reduce((a,[,n])=>a+n,0)
function validate(report){
  assert.equal(report.manifest,manifest)
  for(const v of views)for(const [n,spec] of Object.entries(focus33.zones[v.id].files)){
    const bytes=readFileSync(new URL('../public/bakes33/'+v.id+'/'+n,import.meta.url))
    assert.equal(sha(bytes),spec.sha,'resource checksum '+v.id+'/'+n)
  }
  assert.deepEqual(report.views,views)
  assert.equal(report.rows.length,views.length)
  assert.equal(report.width,width)
  assert.equal(report.height,height)
  for(const [i,v] of views.entries()){
    const row=report.rows[i]
    const ids=views.filter(p=>{
      const {x,y}=focus33.zones[p.id]
      return Math.hypot(v.eye[0]-x,v.eye[1]-y,v.eye[2]*.5)<160
    }).map(p=>p.id).sort()
    assert.deepEqual(row.active,ids,v.id+' resident map set')
    assert.ok(row.active.includes(v.id)&&row.active.length<=2)
    const already=i?report.rows[i-1].active.filter(id=>ids.includes(id)).length:0
    assert.equal(row.beforeLoad,already,v.id+' cold/delayed activation')
    assert.deepEqual(row.stats,[0,ids.length,0])
    assert.ok(row.changed>=100&&row.changed<=width*height&&row.max>2,v.id+' insignificant pixel change')
    assert.equal(row.restore,0,v.id+' not restored to Ultra')
    assert.equal(row.files.length,3)
    for(const [j,item] of row.files.entries()){
      assert.equal(item.name,v.id+['-ultra','-plus','-diff'][j]+'.png')
      const b=readFileSync(file(item.name))
      assert.equal(b.readUInt32BE(16),width)
      assert.equal(b.readUInt32BE(20),height)
      assert.equal(sha(b),item.sha)
    }
  }
}

// Render fixed stills in a browser with the normal scene, signage and finishing passes.
// Compare RGB before PNG encoding. The return to Ultra catches stale VAO bindings.
async function run({views,width,height}){
  const {g,loadCampus}=await import('./world.mjs')
  const {createPack28}=await import('./packs28.mjs')
  const {createSigns}=await import('./signs.mjs')
  const {dateLight}=await import('./options.mjs')
  const {createSky}=await import('./sky.mjs')
  const {makeFinish}=await import('./finish.mjs')
  const world=await loadCampus(()=>{})
  const signs=createSigns(g),sky=createSky(g),finish=makeFinish(g)
  const packs=createPack28(g)
  g.canvas.width=width;g.canvas.height=height
  const renderer=g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??g.RENDERER)
  const draw=({eye:[x,y,z,a,p],hour},save=true)=>{
    const eye=[x,y,z],q=3,t=13
    const opts={...dateLight(hour),hour,time:t,quality:q,weather:'sunny',pack28:packs.active,bake30:true,bakeGround30:true,beacons:[],lamps:[]}
    g.viewport(0,0,width,height)
    g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL)
    const vp=world.render(eye,a,p,.56*width/height,.56,opts.sunDir,false,opts)
    signs(vp,eye,opts)
    sky(hour,'sunny',t,false,opts)
    finish(q,width,height,opts)
    const {terrainTier,bakeTier29,zoneCount30,focus33}=world.stats
    if(terrainTier!==2||bakeTier29!==2||zoneCount30!==2||!packs.active.ground30)throw Error('Ultra fallback')
    const bytes=new Uint8Array(4*width*height)
    g.readPixels(0,0,width,height,g.RGBA,g.UNSIGNED_BYTE,bytes)
    if(g.isContextLost()||g.getError())throw Error('GPU error')
    return {bytes,focus33,png:save?g.canvas.toDataURL().split(',')[1]:null}
  }
  await packs.select(2)
  draw(views[0],false)
  const base=views.map(v=>draw(v))
  const pack=await packs.select(3)
  const focus=pack.focus33
  if(!focus||focus.ids.length)throw Error('No deferred Ultra+')
  const plus=[]
  for(const v of views){
    // The normal render, not prepare(), must trigger selection and unload.
    const beforeLoad=draw(v,false).focus33
    if(!focus.ids.includes(v.id))throw Error('Streaming not triggered for '+v.id)
    await focus.prepare(v.eye)
    const frame=draw(v)
    if(!focus.ids.includes(v.id)||frame.focus33!==focus.ids.length)throw Error('Missing focus map '+v.id)
    plus.push({...frame,beforeLoad,ids:focus.ids.sort()})
  }
  await packs.select(2)
  if(focus.ids.length||packs.active.focus33)throw Error('Stale map')
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')
  const rows=views.map((v,i)=>{
    const a=base[i],b=plus[i],c=draw(v,false)
    const diff=ctx.createImageData(width,height)
    let changed=0,max=0,restore=0
    for(let j=0;j<a.bytes.length;j+=4){
      let d=0
      for(let k=j;k<j+3;k++){
        d=Math.max(d,Math.abs(a.bytes[k]-b.bytes[k]))
        if(a.bytes[k]!==c.bytes[k])restore++
      }
      if(d>2)changed++
      max=Math.max(max,d)
      const p=(height-1-Math.floor(j/(width*4)))*width*4+j%(width*4)
      diff.data[p]=diff.data[p+1]=diff.data[p+2]=d*12
      diff.data[p+3]=255
    }
    ctx.putImageData(diff,0,0)
    return {active:b.ids,beforeLoad:b.beforeLoad,stats:[a.focus33,b.focus33,c.focus33],changed,max,restore,
      images:[a.png,b.png,canvas.toDataURL().split(',')[1]]}
  })
  packs.dispose()
  return {rows,renderer}
}
async function capture(browser){
  const app=createLan(),page=await browser.newPage(),requests=[],errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_'))errors.push(m.text())})
  try{
    const port=await app.listen(0,'127.0.0.1')
    await page.route('**/__focus33',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><canvas id="scene"></canvas>'}))
    page.on('request',r=>{
      const path=new URL(r.url()).pathname
      if(path.startsWith('/bakes33/'))requests.push(path)
    })
    await page.goto('http://127.0.0.1:'+port+'/__focus33')
    const result=await page.evaluate(run,{views,width,height})
    assert.deepEqual(errors,[])
    const expected=views.flatMap(v=>assets(v.id).map(([n])=>n))
    assert.deepEqual(requests.sort(),expected.sort(),'unexpected region downloads')
    mkdirSync(dir,{recursive:true})
    for(const [i,row] of result.rows.entries()){
      const id=views[i].id
      console.log(id,row.stats,row.active,'changed',row.changed,'max',row.max,'restore',row.restore)
      row.files=row.images.map((raw,j)=>{
        const name=id+['-ultra','-plus','-diff'][j]+'.png',b=Buffer.from(raw,'base64')
        writeFileSync(file(name),b)
        return {name,sha:sha(b)}
      })
      delete row.images
    }
    const report={manifest,width,height,views,chrome:browser.version(),...result}
    validate(report)
    writeFileSync(file('measurements.json'),JSON.stringify(report,null,2)+'\n')
    writeFileSync(file('index.html'),html(report))
  }finally{await page.close();await app.close()}
}
function html(report){
  const cards=views.map((v,i)=>{
    const row=report.rows[i],spec=focus33.zones[v.id]
    const resident=row.active.map(id=>views.find(p=>p.id===id).label).join('、')
    const amount=(row.active.reduce((n,id)=>n+total(id),0)/1048576).toFixed(2)
    return {...v,imgs:row.files.map(f=>f.name),area:(spec.texels/spec.baseTexels).toFixed(2),
      rate:(100*row.changed/(width*height)).toFixed(2),max:row.max,resident,amount,
      count:row.stats[1]}
  })
  const escape=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>旗山光影 · Ultra+ 近景实测</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#182f2b;background:#f5f6f1;font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}main{max-width:1280px;margin:auto;padding:0 3vw 24px}
header,footer,section,.bar,nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}header,footer{padding:18px 0;font-size:14px}header{border-bottom:1px solid #d5dcd2}
b{font-weight:680}a{color:#126250;text-underline-offset:4px}h1{font-size:clamp(23px,3vw,34px);margin:0;letter-spacing:.02em}p{color:#536661;margin:4px 0;overflow-wrap:anywhere}section{margin:20px 0 14px}
button{cursor:pointer;font:inherit;color:#27423d;background:transparent;border:1px solid #bdccc4;padding:6px 14px;border-radius:24px}button[aria-pressed=true]{background:#11473f;border-color:#11473f;color:white}
#stage{position:relative;aspect-ratio:16/9;overflow:hidden;border-radius:12px;background:#243832;--pct:50%;isolation:isolate}
#stage img,#stage input{position:absolute;inset:0;width:100%;height:100%}#base{clip-path:inset(0 calc(100% - var(--pct)) 0 0)}
#stage input{margin:0;opacity:0;cursor:ew-resize;touch-action:pan-y}#stage:focus-within,button:focus-visible{outline:3px solid #c98b27;outline-offset:2px}
#rule{position:absolute;left:var(--pct);height:100%;width:2px;transform:translateX(-50%);background:white;box-shadow:0 0 5px #0007}
#rule:after{content:"↔";background:white;color:#152f27;border-radius:100%;position:absolute;top:50%;transform:translate(-50%,-50%);font:600 19px/40px system-ui;width:40px;text-align:center;box-shadow:0 2px 8px #0004}
.tag{position:absolute;top:14px;left:14px;background:#082620de;color:white;padding:4px 12px;border-radius:20px;font-size:13px}
#r{left:auto;right:14px}#bar{margin-top:12px}.bar nav{font-size:13px;gap:14px} #tabs{display:grid;grid-template-columns:repeat(4,1fr);margin:14px 0 18px}
#tabs button{display:flex;align-items:center;gap:12px;border-radius:10px;text-align:left;min-width:0;padding:5px;line-height:1.45}
#tabs img{display:block;width:38%;aspect-ratio:1.6;object-fit:cover;border-radius:6px}#tabs small{display:block;opacity:.85}
article{padding:14px 0 20px;border-block:1px solid #d5dcd2;font-size:14px}
dl{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:0 0 12px}
dt{color:#536661;font-size:13px}dd{margin:0;font-size:24px;font-weight:650;color:#164b40}summary{cursor:pointer;margin-top:12px}
@media(max-width:780px){body{font-size:14px}main{padding-inline:12px}header,footer{font-size:12px}#tabs,dl{grid-template-columns:repeat(2,1fr)}#tabs button{gap:7px;font-size:13px}#tabs small{font-size:11px}button{padding:5px 10px}.tag{top:8px;left:8px;font-size:11px;padding:2px 7px}#r{right:8px}#rule:after{width:30px;line-height:30px}nav{gap:6px}section{margin:14px 0 10px}dd{font-size:21px}}
</style>
<main>
<header><b>福大 Online　/　V3.3</b><a href="../comparison33/index.html">全校园画质与帧率 ↗</a></header>
<section><div><h1>Ultra+ 近景光照</h1><p>拖动分界线，比较同一机位的两档烘焙光照。</p></div>
<nav id="modes" aria-label="对比方式"><button data-mode="100">Ultra</button><button data-mode="50">滑动对比</button><button data-mode="0">Ultra+</button><button data-mode="-1">差异 ×12</button></nav></section>
<div id="stage">
<img id="plus" alt="Ultra+"><img id="base" alt="Ultra">
<span class="tag" id="l">Ultra</span><span class="tag" id="r">Ultra+</span>
<div id="rule"></div><input id="slide" type="range" min="0" max="100" value="50" aria-label="Ultra 画面占比">
</div>
<div class="bar" id="bar"><b id="label" aria-live="polite"></b>
<nav><a id="ultraLink">Ultra 原图</a><a id="plusLink">Ultra+ 原图</a></nav></div>
<nav id="tabs" aria-label="实测机位">${cards.map((card,i)=>`<button data-view="${i}"><img src="${card.imgs[1]}" alt=""><span><b>${card.label}</b><small>${card.detail}</small></span></button>`).join('')}</nav>
<article>
<dl>
<div><dt>像素变化占比</dt><dd id="rate"></dd></div>
<div><dt>本地标贴图覆盖面积比</dt><dd id="area"></dd></div>
<div><dt>附近已加载光照图</dt><dd id="count"></dd></div>
<div><dt>附近资源文件合计</dt><dd id="amount"></dd></div>
</dl>
<p id="caption"></p>
<p>任一 RGB 通道变化超过 2 / 255 的像素计入统计。差异图将每个像素的最大通道差乘以 12 后显示为灰度，越亮表示变化越大。占比和面积比都不代表画质评分。</p>
<details><summary>如何测量</summary>
<p>两侧均使用同一版游戏、极致画质、晴天、相同相机和固定动画时刻，保留招牌与后处理，隐藏角色与操作界面。浏览器直接导出 ${width} × ${height} 无损 PNG。切回 Ultra 后，四处画面均逐像素复核。</p>
<p>Ultra 采用多处共用的 4K 烘焙图集。Ultra+ 临近时换用独立 2K 光照贴图，最多同时保留两张。面积比为本地标接收面的 UV 纹素面积之和相对原共用图集的倍数。文件大小只计相应光照图和 UV 数据，不代表显存开销。</p>
<p>Chrome ${escape(report.chrome)} · WebGL 2 · ${escape(report.renderer)}</p>
</details></article>
<footer><span>福州大学旗山校区 · 本地实测</span><a href="measurements.json">机位与校验数据</a></footer>
</main>
<script>
const cards=${JSON.stringify(cards)},el=id=>document.getElementById(id)
let index=0,mode=50
function display(){
  const p=cards[index],diff=mode<0
  el('stage').style.setProperty('--pct',mode+'%')
  el('plus').src=p.imgs[diff?2:1]
  el('plus').alt=diff?'光照差异放大 12 倍':'Ultra+'
  el('base').src=p.imgs[0]
  el('base').hidden=el('slide').hidden=diff
  el('slide').value=diff?50:mode
  el('l').hidden=diff||mode<25
  el('r').hidden=mode>75
  el('r').textContent=diff?'差异 ×12':'Ultra+'
  el('rule').hidden=mode<=0||mode===100
  el('label').textContent=p.label+' · '+p.detail+'　'+p.time
  el('ultraLink').href=p.imgs[0]
  el('plusLink').href=p.imgs[1]
  el('rate').textContent=p.rate+'%'
  el('area').textContent=p.area+' ×'
  el('count').textContent=p.count+' 张'
  el('amount').textContent=p.amount+' MiB'
  el('caption').textContent='该机位加载了'+p.resident+'的光照贴图。最大通道变化为 '+p.max+' / 255。'
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.view===index))
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.mode===(mode>0&&mode<100?50:mode)))
}
el('slide').oninput=e=>{mode=+e.target.value;display()}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=+b.dataset.mode;display()})
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{index=+b.dataset.view;display()})
display()
</script></html>`
}
async function verify(browser){
  const report=JSON.parse(readFileSync(file('measurements.json'),'utf8'))
  validate(report)
  assert.equal(readFileSync(file('index.html'),'utf8'),html(report),'stale dashboard')
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',req=>{if(!req.url().startsWith('file:'))errors.push(req.url())})
  try{
    await page.goto(pathToFileURL(file('index.html')).href)
    for(const viewport of [{width:1280,height:850},{width:360,height:720}]){
      await page.setViewportSize(viewport)
      for(const [i,v] of views.entries()){
        await page.click('[data-view="'+i+'"]')
        const label=await page.textContent('#label')
        assert.ok(label.includes(v.label))
        for(const mode of [100,0,-1,50]){
          await page.click('[data-mode="'+mode+'"]')
          const ok=await page.evaluate(async({mode,id,width,height})=>{
            const el=id=>document.getElementById(id)
            const a=el('base'),b=el('plus')
            await Promise.all([a.decode(),b.decode()])
            const imgs=[a,b].every(img=>img.naturalWidth===width&&img.naturalHeight===height)
            return imgs&&a.src.endsWith(id+'-ultra.png')&&b.src.endsWith(id+(mode<0?'-diff':'-plus')+'.png')&&
              el('slide').hidden===(mode<0)&&el('rule').hidden===(mode!==50)&&
              document.documentElement.scrollWidth<=innerWidth
          },{mode,id:v.id,width,height})
          assert.ok(ok,v.id+' mode '+mode+' at '+viewport.width)
        }
      }
      const slide=page.locator('#slide')
      await slide.press('ArrowLeft')
      assert.equal(await slide.inputValue(),'49')
      const box=await slide.boundingBox(),x=box.x+box.width*.49,y=box.y+box.height*.5
      await page.mouse.move(x,y);await page.mouse.down()
      await page.mouse.move(box.x+box.width*.7,y,{steps:5});await page.mouse.up()
      const result=Number(await slide.inputValue())
      assert.ok(result>62&&result<80,'slider drag '+result)
    }
    assert.deepEqual(errors,[])
    console.log('PASS four-zone report, 12 PNG hashes, desktop and mobile-width offline controls')
  }finally{await page.close()}
}
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  if(!process.argv.includes('--verify'))await capture(browser)
  await verify(browser)
}finally{await browser.close()}
