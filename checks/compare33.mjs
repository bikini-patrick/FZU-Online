// Run from the V3.3 root: node checks/compare33.mjs
// --fps or --shots runs just that stage. --report rebuilds the local page from matching measurements.
// --smoke checks both builds and all three packs on one route and does not replace any measurements.
// --verify checks the existing page, measurements, images and mobile controls.
import {createRequire} from 'node:module'
import {cpus,homedir} from 'node:os'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const releases=['V3.0','V3.3'],packs=['标准包','HD','Ultra']
const versions=['standard','HD','Ultra'].flatMap(k=>releases.map(r=>r+'-'+k))
const names=packs.flatMap(k=>releases.map(r=>r+' '+k))
const presets=[1,2]
const titles=['流畅','标准','高清','极致']
const args=process.argv.slice(2),has=key=>args.includes('--'+key)
const smoke=has('smoke'),reportOnly=has('report')
if(smoke&&(reportOnly||has('verify'))&&!has('preview'))throw Error('Use --preview to inspect a smoke report')
const preview=smoke&&has('preview')
const out=preview?join(root,'tools','local33','work','bench','preview'):join(root,'checks','comparison33')
const shots=!has('fps')||has('shots'),fps=!has('shots')||has('fps')
const folders=[resolve(root,'..','FZU-Online-V3.0','public'),join(root,'public')]
function integer(key,fallback,min,max){
  const x=Number(args.find(v=>v.startsWith('--'+key+'='))?.split('=')[1]??fallback)
  assert(Number.isInteger(x)&&x>=min&&x<=max,'--'+key+' must be '+min+'…'+max)
  return x
}
const n=integer('frames',68,5,240),warm=integer('warmup',9,2,48)
const width=integer('width',1280,320,2560),height=Math.round(width*9/16)
const still=[1440,810],size=[width,height]
const view=(id,label,eye,hour,weather='sunny',q=3)=>({id,label,eye,hour,weather,q})
const cameras=[
  view('library','图书馆 · 台阶与廊檐',[253.04,134.42,2.5,-2.820,.292],8.5),
  view('dial','日晷 · 石阶近看',[291.13,137.04,3.16,2.986,-.263],14.5),
  view('gate','东门 · 题名石',[636.21,244.25,2.16,-2.73,.017],9),
  view('tower','晋江楼 · 入口',[511,285.8,2.4,1.50,.372],15),
  view('library-close','图书馆 · 台阶近看',[247.74,132,3.15,-3.012,.145],11.25),
  view('library-night','图书馆 · 夜灯',[252.19,134.96,2.4,-2.8501,.398],21),
  view('dial-high','日晷 · 俯视',[291.3562,140.2565,5.2,-2.8523,-.42285],9,'cloudy'),
  view('gate-dusk','东门 · 斜照',[635.42,247.68,2.44,-2.434,-.03],17.69),
  view('tower-rain','晋江楼 · 雨天',[521.41,292.23,2.14,2.299,.275],13,'rain'),
  view('lake','湖面 · 水光与树影',[350,86.5,1.82,2.368,-.26],17),
  view('canopy','树荫 · 午间透光',[-499,-525,1.73,.158,-.38],12),
  view('canteen','紫荆园 · 食堂入口',[-393,-618,3.7,1.18,.246],9.5),
  view('dorm','64 号楼 · 宿舍',[-472,-683,7,-2.83,.4],9),
  view('lecture','公共教学楼 · 门廊',[29,196,3,2.583,.328],10.5),
  view('sports','运动场 · 看台',[-22,-783,5.25,-3,.018],11.5),
  view('rose','玫瑰园 · 食堂',[-313,-616,2.6,1.982,.265],16.5,'cloudy'),
  view('ground','宿舍区 · 路面与绿地',[-470,-683,12,-2.84,-.64],11.5)
]
const additions=cameras.slice(-6)
const runs=[...cameras.slice(0,4),...additions.slice(0,2)]
const views=smoke?[cameras[0],...additions]:cameras
const timed=smoke?runs.slice(0,1):runs
const groups=timed.length===1?[{name:'预览',indices:[0]}]:[
  {name:'全部六处',indices:timed.map((_,i)=>i)},
  {name:'原四地标',indices:[0,1,2,3]},
  {name:'生活区两处',indices:[4,5]}
]
const scopes=[...groups,...timed.map((scene,r)=>({name:scene.label,indices:[r]}))]
function totals(metrics,v,q,scope){
  const rows=metrics.results.filter(d=>d.v===v&&d.q===q&&scope.indices.includes(d.r))
  assert.deepEqual(rows.map(d=>d.r).sort((a,b)=>a-b),scope.indices)
  assert(rows.every(d=>d.dt.length===metrics.n))
  return summary(rows.flatMap(d=>d.dt))
}
const gallery=cams=>[...cams.filter(c=>additions.some(a=>a.id===c.id)),...cams.filter(c=>!additions.some(a=>a.id===c.id))]
const stamp=()=>new Date().toISOString()
function digest(dir){
  const h=createHash('sha256')
  for(const f of readdirSync(dir,{recursive:true}).filter(p=>/\.(mjs|bin|glb|webp)$/.test(p)).sort()){
    h.update(f);h.update(readFileSync(join(dir,f)))
  }
  return h.digest('hex')
}
const filename=name=>join(out,name)
const save=(name,data)=>writeFileSync(filename(name),JSON.stringify(data,null,2)+'\n')
const read=name=>JSON.parse(readFileSync(filename(name),'utf8'))
function summary(values){
  const a=values.slice().sort((x,y)=>x-y)
  const total=a.reduce((x,y)=>x+y,0),half=Math.floor(a.length/2)
  assert(a.length>0&&a.every(v=>v>0&&Number.isFinite(v)))
  return {frames:a.length,total,fps:a.length*1000/total,median:(a[half]+a[(a.length-1)>>1])/2,p95:a[Math.ceil(a.length*.95)-1]}
}
async function createPage(browser,v){
  const page=await browser.newPage({viewport:{width:still[0],height:still[1]},deviceScaleFactor:1,serviceWorkers:'block'})
  const dir=folders[v],errors=[],cache=new Map(),served=new Map(),common=new Map()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_'))errors.push(m.text())})
  await page.route('**/*',route=>{
    const u=new URL(route.request().url())
    if(u.origin!=='http://localhost')return route.abort()
    if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><body style="margin:0"><canvas id="scene"></canvas>'})
    if(!/^\/(?:[\w-]+\.mjs|bakes(?:29|30|33)\/(?:[\w-]+\/)*[\w.-]+\.(?:webp|bin|mjs)|assets\/[\w-]+\.(?:bin|glb)|packs28\/(?:manifest\.mjs|(?:standard|hd|ultra)\/(?:students\.glb|actor\.webp|terrain\.webp)))$/.test(u.pathname))return route.abort()
    const file=join(dir,u.pathname.slice(1))
    if(!existsSync(file))return route.fulfill({status:404})
    if(!cache.has(file))cache.set(file,readFileSync(file))
    const body=cache.get(file)
    if(/^\/(?:bakes(?:29|30|33)|packs28)\/.+\.(?:bin|webp|glb)$/.test(u.pathname))served.set(u.pathname,body.length)
    if(u.pathname.startsWith('/assets/'))common.set(u.pathname,body.length)
    return route.fulfill({body,contentType:file.endsWith('.mjs')?'text/javascript':file.endsWith('.webp')?'image/webp':'application/octet-stream',headers:{'Content-Length':String(body.length)}})
  })
  await page.goto('http://localhost/')
  const gpu=await page.evaluate(async revised=>{
    const {g,loadCampus}=await import('./world.mjs')
    const canvas=document.querySelector('#scene')
    const world=await loadCampus(()=>{})
    const {campusHeight}=await import('./entrances.mjs')
    world.height=campusHeight(world.height)
    const draw=(await import('./avatar.mjs')).createActors(g,world.actorLight)
    const signs=(await import('./signs.mjs')).createSigns(g)
    const sky=(await import('./sky.mjs')).createSky(g)
    const finish=(await import('./finish.mjs')).makeFinish(g)
    const {npcs,wildlife}=await import('./life.mjs')
    const fields=wildlife?(await import('./fields26.mjs')).createFields(g):null
    const {dateLight}=await import('./options.mjs')
    const packs=(await import('./packs28.mjs')).createPack28(g)
    window.selectPack=async tier=>{
      await packs.select(tier)
      const p=packs.active
      if(p.tier!==Math.min(2,tier)||(tier===3&&!p.focus33)||!p.actor||!p.shapes?.size||Boolean(p.terrain)!==(tier>0))throw Error('Pack unavailable: '+tier)
      if(!!p.bake29!==(tier>0))throw Error('Unexpected bake state for pack '+tier)
      if(revised&&tier>0&&p.zones30?.length!==2)throw Error('Missing campus zone, tier '+tier)
      return p.tier
    }
    const reset=()=>draw(new Float32Array(16),[],99999,[0,0,1],{inside:true})
    const next=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
    function size([w,h]){
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      if(g.drawingBufferWidth!==w||g.drawingBufferHeight!==h)throw Error('Drawing buffer size mismatch')
    }
    function paint({eye:[x,y,z,a,p],q,hour,weather,id},seconds,offset,zone=true,ground=true){
      const eye=[x+Math.sin(a)*offset,y-Math.cos(a)*offset,z]
      const opts={...dateLight(hour),bake30:zone,bakeGround30:ground,heightAt:world.height,pack28:packs?.active,hour,weather,time:seconds,quality:q,inside:false,beacons:[],lamps:[]}
      g.viewport(0,0,canvas.width,canvas.height)
      g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL)
      const vp=world.render(eye,a,p,.56*canvas.width/canvas.height,.56,opts.sunDir,false,opts)
      if(world.stats.terrainTier!==packs.active.tier)throw Error('Material package mismatch')
      if(world.stats.bakeTier29!==packs.active.tier)throw Error('Unexpected bake shader tier '+world.stats.bakeTier29+' for '+id)
      if(fields)fields(vp,eye,opts,{mode:'free',now:seconds*1000},{x:eye[0],y:eye[1]})
      signs(vp,eye,opts)
      const actors=npcs(seconds,world.height,{...opts,player:{x:eye[0],y:eye[1]},players:[]}).filter(o=>{
        const d=Math.hypot(o.x-eye[0],o.y-eye[1])
        return d<47&&d>4.5
      })
      opts.now=seconds*1000
      if(wildlife)opts.wildlife=wildlife(seconds,world.height,eye,opts)
      draw(vp,actors,seconds,eye,opts)
      sky(hour,weather,seconds,false,opts)
      finish(q,canvas.width,canvas.height,opts)
    }
    const pixel=new Uint8Array(4)
    const drain=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel)
    const check=()=>{
      const error=g.getError()
      if(error||g.isContextLost())throw Error('WebGL error '+error)
      if(document.hidden)throw Error('Background tab')
    }
    window.photo=async({camera,dims,zone=true,ground=true})=>{
      size(dims);reset()
      await next();paint(camera,12.95,0,zone,ground)
      await next();paint(camera,13,0,zone,ground)
      const img=canvas.toDataURL('image/png')
      check()
      return {png:img.split(',')[1],bakeTier:world.stats.bakeTier29??0}
    }
    window.measure=async({camera,dims,n,warm})=>{
      size(dims);reset()
      await packs.active.focus33?.prepare(camera.eye)
      for(let i=warm;i>0;i--){
        await next();paint(camera,13-i/30,-1.6)
      }
      drain();check()
      const times=[]
      const before={...world.stats}
      // No readback or screenshots between measured frames. Flush the last frame
      // before yielding to the browser so queued GPU work can't escape the run.
      for(let i=0;i<n;i++){
        times.push(await next())
        paint(camera,13+i/30,3.2*i/(n-1)-1.6)
      }
      drain()
      times.push(await next());check()
      return {dt:times.slice(1).map((t,i)=>t-times[i]),before,after:{...world.stats}}
    }
    const debug=g.getExtension('WEBGL_debug_renderer_info')
    return {name:g.getParameter(debug?.UNMASKED_RENDERER_WEBGL??g.RENDERER),
      vendor:g.getParameter(debug?.UNMASKED_VENDOR_WEBGL??g.VENDOR),
      version:g.getParameter(g.VERSION),antialias:g.getContextAttributes().antialias,
      concurrency:navigator.hardwareConcurrency}
  },v===1)
  assert.deepEqual(errors,[])
  console.log(releases[v],gpu)
  return {page,gpu,served,common,check:()=>assert.deepEqual(errors,[])}
}
function playwright(){
  const require=createRequire(import.meta.url)
  try{return require('playwright')}catch{return require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
}
// Decode lossless PNGs after measurement. Count changed pixels, not a subjective
// quality score. This detects silently identical frames even if a uniform was set.
async function pixelDelta([left,right]){
  const raw=async png=>{
    const img=new Image()
    img.src='data:image/png;base64,'+png
    await img.decode()
    const c=document.createElement('canvas')
    c.width=img.naturalWidth;c.height=img.naturalHeight
    const ctx=c.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(img,0,0)
    return ctx.getImageData(0,0,c.width,c.height).data
  }
  const [a,b]=await Promise.all([raw(left),raw(right)])
  let changed=0,total=0,max=0
  for(let i=0;i<a.length;i+=4){
    const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
    if(d>2)changed++
    total+=d;max=Math.max(max,d)
  }
  return {changed,pixels:a.length/4,mean:total*4/a.length,max}
}
async function run(){
  const pw=playwright()
  const started=stamp(),hashes=folders.map(digest)
  const prior=has('repeat-pairs')?read('trial2.json'):null
  if(prior){
    assert(!smoke&&fps&&!shots&&prior.n===n&&prior.warm===warm)
    assert.deepEqual(prior.hashes,hashes)
    assert.deepEqual(prior.runs,timed)
    assert.deepEqual(prior.size,size)
  }
  const flags=['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--enable-unsafe-swiftshader']
  if(has('software'))flags.push('--use-gl=angle','--use-angle=swiftshader')
  const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:flags})
  try{
    const tabs=[]
    if(has('plus')){
      const tab=await createPage(browser,1),results=[]
      const tracks=cameras.filter(c=>['library','dial','dorm','canteen'].includes(c.id))
      for(const [r,scene] of tracks.entries()){
        for(const tier of r%2?[3,2]:[2,3]){
          assert.equal(await tab.page.evaluate(k=>window.selectPack(k),tier),2)
          const result=await tab.page.evaluate(args=>window.measure(args),{camera:{...scene,q:2},dims:size,n,warm})
          tab.check()
          for(const k of ['before','after'])assert.equal(!!result[k].focus33,tier===3,'lighting inactive at '+scene.id)
          results.push({id:scene.id,tier,...result,...summary(result.dt)})
          console.log(scene.id,tier,summary(result.dt).fps)
        }
      }
      assert.deepEqual(folders.map(digest),hashes)
      save('plus.json',{hashes,started,ended:stamp(),gpu:tab.gpu,n,warm,size,tracks,results})
      return
    }
    for(const i of [0,1])tabs.push(await createPage(browser,i))
    const gpu=tabs[0].gpu
    for(const t of tabs)assert.equal(t.gpu.name,gpu.name)
    const header={started,versions,presets,packageInfo:[],common:tabs.map(t=>Object.fromEntries([...t.common].sort())),hashes,chrome:browser.version(),cpu:cpus()[0]?.model,gpu,flags,contexts:tabs.map(t=>t.gpu)}
    const healthy=()=>{
      for(const t of tabs)t.check()
      if(!smoke)assert.deepEqual(folders.map(digest),hashes,'Renderer files changed during comparison')
    }
    const results=[],pics=[],repeated=[]
    // A long stall in either version triggers a fresh measurement for both.
    // Keep both complete trials on disk. No individual frames are filtered.
    // Keep both releases at the same tier. Alternate measuring order by route
    // and preset so neither release is always measured immediately after a switch.
    for(const [tier,name] of packs.entries()){
      for(const [release,tab] of tabs.entries()){
        await tab.page.bringToFront()
        tab.served.clear()
        assert.equal(await tab.page.evaluate(k=>window.selectPack(k),tier),tier)
        const files=Object.fromEntries([...tab.served].sort())
        const bytes=Object.values(files).reduce((s,b)=>s+b,0)
        const extra=Object.entries(files).filter(([k])=>k.startsWith('/bakes')).reduce((s,[,b])=>s+b,0)
        const zone=Object.entries(files).filter(([k])=>k.startsWith('/bakes30/')).reduce((s,[,b])=>s+b,0)
        assert.equal(extra>0,!!tier,'Baseline lighting missing or unexpectedly loaded')
        assert.equal(zone>0,!!tier,'Campus lighting missing or unexpectedly loaded')
        assert(bytes>0)
        header.packageInfo.push({tier,name,release,files,bytes,extra,zone})
      }
      if(fps)for(const [r,scene] of timed.entries()){
        for(const q of presets){
          if(prior){
            const prev=prior.results.filter(v=>(v.v>>1)===tier&&v.q===q&&v.r===r)
            assert.equal(prev.length,2)
            if(prev.every(entry=>Math.max(...entry.dt)<1000)){results.push(...prev);continue}
            repeated.push({tier,r,q})
          }
          const order=(tier+r+q)%2?[1,0]:[0,1]
          for(const release of order){
            const build=tier*2+release
            const tab=tabs[release];await tab.page.bringToFront()
            const result=await tab.page.evaluate(args=>window.measure(args),{camera:{...scene,q},dims:size,n,warm})
            tab.check()
            const stats=summary(result.dt)
            results.push({v:build,q,r,...result,...stats})
            console.log(versions[build],scene.id,titles[q],stats.fps.toFixed(2)+' fps',stats.p95.toFixed(1)+' ms p95')
          }
        }
      }
      if(shots){
        const originals=new Map()
        for(const [release,t] of tabs.entries()){
          const build=tier*2+release
          await t.page.bringToFront()
          for(const camera of views){
            const {png,bakeTier}=await t.page.evaluate(args=>window.photo(args),{camera,dims:still})
            const image=Buffer.from(png,'base64')
            assert(image.length>25000&&image.readUInt32BE(16)===still[0]&&image.readUInt32BE(20)===still[1])
            assert.equal(bakeTier,tier)
            const diff=release?await t.page.evaluate(pixelDelta,[originals.get(camera.id),png]):null
            if(!release)originals.set(camera.id,png)
            // Isolate the new lightmaps from any geometry or renderer changes.
            // Comparing the two releases alone would conflate those changes.
            let zoneDiff=null
            if(release&&tier&&additions.includes(camera)){
              const onlyGround=camera.id==='ground'
              const off=await t.page.evaluate(args=>window.photo(args),{camera,dims:still,zone:onlyGround,ground:!onlyGround})
              assert.equal(off.bakeTier,tier)
              zoneDiff=await t.page.evaluate(pixelDelta,[off.png,png])
              assert(zoneDiff.changed>100,camera.id+' has no measurable campus lighting')
              assert(Number.isFinite(diff.changed))
            }
            t.check()
            const file=camera.id+'-'+versions[build]+'.png'
            if(!smoke||preview)writeFileSync(filename(file),image)
            pics.push({file,id:camera.id,v:build,bakeTier,diff,zoneDiff,sha:createHash('sha256').update(image).digest('hex')})
            console.log(file,Math.round(image.length/1024)+' KiB',diff?diff.changed+' changed px':'',zoneDiff?'zone '+zoneDiff.changed:'')
          }
        }
      }
    }
    healthy()
    if(!smoke||preview){
      if(prior){
        for(const key of ['versions','presets','packageInfo','common','hashes','chrome','gpu','contexts','flags','cpu'])assert.deepEqual(prior[key],header[key])
        header.repeat={started,priorEnd:prior.ended,thresholdMs:1000,pairs:repeated}
        header.started=prior.started
      }
      if(fps)save('timings.json',{...header,ended:stamp(),size,n,warm,runs:timed,results})
      if(shots)save('pictures.json',{...header,ended:stamp(),still,cameras:views,pics})
    }
    console.log('PASS',smoke?'smoke':'WebGL',((Date.now()-Date.parse(started))/1000).toFixed(1)+' seconds')
  }finally{await browser.close()}
}
if(!has('verify')&&(!smoke||preview))mkdirSync(out,{recursive:true})
if(has('verify'))await verify()
else{
  if(!reportOnly)await run()
  if(!has('plus')&&(!smoke||preview)&&(reportOnly||(fps&&shots)))report()
}

async function verify(){
  const metrics=read('timings.json'),pics=read('pictures.json')
  for (const [i,d] of folders.entries())if(existsSync(d))assert.equal(metrics.hashes[i],digest(d))
  assert.deepEqual(metrics.presets,presets)
  assert.deepEqual(pics.still,still)
  assert.deepEqual(metrics.contexts,pics.contexts)
  assert.deepEqual(metrics.gpu,pics.gpu)
  assert.deepEqual(metrics.chrome,pics.chrome)
  assert.deepEqual(metrics.hashes,pics.hashes)
  assert.deepEqual(metrics.versions,versions)
  assert.equal(metrics.results.length,versions.length*presets.length*metrics.runs.length)
  assert.deepEqual(metrics.runs,timed)
  assert.deepEqual(pics.cameras,views)
  assert.equal(pics.pics.length,versions.length*pics.cameras.length)
  assert.deepEqual(metrics.packageInfo,pics.packageInfo)
  assert.equal(metrics.packageInfo.length,versions.length)
  assert.equal(new Set(metrics.results.map(r=>[r.v,r.q,r.r].join('/'))).size,metrics.results.length)
  for(const [v,p] of metrics.packageInfo.entries()){
    assert.equal(p.tier,v>>1)
    assert.equal(p.release,v%2)
    assert.equal(p.bytes,Object.values(p.files).reduce((s,b)=>s+b,0))
    assert.equal(p.extra>0,!!p.tier)
    assert.equal(p.zone>0,!!p.tier)
    for(const [k,prefix] of [['extra','/bakes'],['zone','/bakes30/']])
      assert.equal(p[k],Object.entries(p.files).filter(([name])=>name.startsWith(prefix)).reduce((s,[,n])=>s+n,0))
    if(p.zone){
      const expected=['east','west'].flatMap(dir=>['uv.bin',p.tier===1?'hd.webp':'ultra.webp'].map(n=>'/bakes30/'+dir+'/'+n))
      expected.push('/bakes30/ground.webp')
      assert.deepEqual(Object.keys(p.files).filter(k=>k.startsWith('/bakes30/')).sort(),expected.sort())
    }
    for(const [file,bytes] of Object.entries(p.files)){
      assert(/^\/(?:bakes(?:29|30|33)|packs28)\/(?:[\w-]+\/)*[\w.-]+\.(?:bin|webp|glb)$/.test(file))
      if(existsSync(folders[p.release]))assert.equal(readFileSync(join(folders[p.release],file)).length,bytes)
    }
  }
  assert.deepEqual(metrics.common,pics.common)
  for(const [i,assets] of metrics.common.entries()){
    assert(Object.keys(assets).length)
    for(const [file,bytes] of Object.entries(assets)){
      assert(/^\/assets\/[\w-]+\.(?:bin|glb)$/.test(file)&&bytes>0)
      if(existsSync(folders[i]))assert.equal(readFileSync(join(folders[i],file)).length,bytes)
    }
  }
  for(const v of versions.keys()){
    for(const camera of pics.cameras){
      const pic=pics.pics.find(a=>a.id===camera.id&&a.v===v)
      assert.equal(pic.file,camera.id+'-'+versions[v]+'.png')
      assert.equal(pic.bakeTier,v>>1)
      const extended=v%2&&v>1&&additions.some(c=>c.id===camera.id)
      if(extended){
        assert(Number.isFinite(pic.diff?.changed))
        assert(pic.zoneDiff?.changed>100,'Campus map inactive: '+pic.file)
      }else assert.equal(pic.zoneDiff,null)
    }
  }
  for(const d of metrics.results){
    assert.equal(d.after.terrainTier,d.v>>1)
    assert.equal(d.after.bakeTier29,d.v>>1)
    assert(presets.includes(d.q))
    assert.equal(d.dt.length,metrics.n)
    const actual=summary(d.dt)
    for(const k of Object.keys(actual))assert.equal(actual[k],d[k])
  }
  for(const pic of pics.pics){
    const bytes=readFileSync(filename(pic.file))
    assert.equal(createHash('sha256').update(bytes).digest('hex'),pic.sha)
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],still)
  }
  const browser=await playwright().chromium.launch({channel:'chrome',headless:true})
  try{
    for(const width of [1366,390]){
      const mobile=width<480
      const page=await browser.newPage({viewport:{width,height:820},isMobile:mobile,hasTouch:mobile})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('requestfailed',r=>errors.push(r.url()))
      await page.goto(pathToFileURL(filename('index.html')).href)
      const click=selector=>mobile?page.tap(selector):page.click(selector)
      assert.equal(await page.locator('.tabs button').count(),pics.cameras.length)
      assert.equal(await page.textContent('#label'),gallery(pics.cameras)[0].label)
      for(const [tier,name] of packs.entries()){
        const profile=page.locator('.packs div').nth(tier)
        assert.equal(await profile.locator('strong').textContent(),name)
        const total=v=>metrics.packageInfo[2*tier+v].bytes+Object.values(metrics.common[v]).reduce((s,n)=>s+n,0)
        assert.equal(await profile.locator('em').last().textContent(),[0,1].map(v=>(total(v)/1048576).toFixed(2)).join(' → '))
      }
      const rows=await page.locator('tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.cells,c=>c.textContent)))
      assert.equal(rows.length,presets.length*scopes.length)
      for(const [i,cells] of rows.entries()){
        const scope=scopes[Math.floor(i/presets.length)]
        for(const v of versions.keys()){
          assert.equal(cells[v+1],totals(metrics,v,presets[i%presets.length],scope).fps.toFixed(1))
        }
      }
      for(const field of ['median','p95','delta','fps']){
        await page.selectOption('#metric',field)
        const target=metrics.results.filter(t=>t.v===5&&t.q===presets[0])
        const a=summary(target.flatMap(t=>t.dt)),base=summary(metrics.results.filter(t=>t.v===4&&t.q===presets[0]).flatMap(t=>t.dt))
        const cell=await page.locator('tbody tr').first().locator('td').last().innerText()
        assert.equal(parseFloat(cell),+(field==='delta'?(a.fps/base.fps-1)*100:a[field]).toFixed(1))
      }
      for(const [i,c] of gallery(pics.cameras).entries()){
        await click('[data-index="'+i+'"]')
        await page.evaluate(async()=>{await Promise.all([...document.querySelectorAll('#stage img')].map(i=>i.decode()))})
        assert.equal(await page.textContent('#label'),c.label)
        assert.ok((await page.textContent('#focus')).length>10)
        for(const [v,selector] of [[4,'#old'],[5,'#recent']]){
          const got=await page.locator(selector).evaluate(i=>[i.getAttribute('src'),i.naturalWidth,i.naturalHeight])
          assert.deepEqual(got,[c.id+'-'+versions[v]+'.png',...pics.still])
        }
      }
      for(const tier of [0,1,2]){
        await page.selectOption('#tier',String(tier))
        for(const [release,target] of ['#old','#recent'].entries()){
          const v=tier*2+release
          await page.locator(target).evaluate(i=>i.decode())
          assert.equal(await page.textContent(release?'#after':'#before'),names[v])
          assert.equal(await page.getAttribute(target,'src'),gallery(pics.cameras).at(-1).id+'-'+versions[v]+'.png')
        }
      }
      await click('#swap')
      assert.equal(await page.textContent('#before'),names[5])
      assert.equal(await page.textContent('#after'),names[4])
      for(const x of [100,0,50]){
        await click('[data-mode="'+x+'"]')
        assert.equal(await page.inputValue('#slide'),String(x))
        assert.equal(await page.isVisible('#line'),x===50)
      }
      await page.locator('#slide').press('ArrowRight')
      assert.equal(await page.inputValue('#slide'),'51')
      assert.equal(await page.locator('#stage').evaluate(e=>e.style.getPropertyValue('--edge')),'51%')
      await click('summary')
      assert(await page.isVisible('details table'))
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
      assert(await page.evaluate(()=>[...document.querySelectorAll('.scroll th:first-child')].every(el=>el.getBoundingClientRect().width>=90)))
      if(!smoke){
        await click('a[href="../rooms30/index.html"]')
        await page.waitForURL('**/rooms30/index.html')
        assert.equal(await page.locator('nav button').count(),9)
        for(const button of await page.locator('nav button').all()){
          await button.click()
          await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()))})
          assert.equal(await button.getAttribute('aria-pressed'),'true')
          assert(await page.evaluate(()=>document.images.length===2&&[...document.images].every(i=>i.naturalWidth===960&&i.naturalHeight===540)&&document.body.scrollWidth<=innerWidth))
        }
        await page.locator('input').press('ArrowRight')
        assert.equal(await page.locator('figure').evaluate(e=>e.style.getPropertyValue('--divider')),'51%')
        console.log('PASS indoor',width,'9 rooms, 18 images, slider')
      }
      assert.deepEqual(errors,[])
      await page.close()
      console.log('PASS local view',width,pics.cameras.length,'scenes, PNG dimensions, slider, buttons, frame tables')
    }
  }finally{await browser.close()}
}

// Report generation is independent of Playwright, the old project and the network.
function report(){
  const m=read('timings.json'),p=read('pictures.json')
  for(const key of ['versions','presets','packageInfo','common','hashes','chrome','gpu','contexts','flags','cpu'])assert.deepEqual(m[key],p[key],'Mismatched A/B reports: '+key)
  assert.deepEqual(m.versions,versions)
  const html=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const f=n=>n.toFixed(1)
  let plusReport=''
  if(existsSync(filename('plus.json'))){
    const a=read('plus.json')
    for(const k of ['gpu','hashes','size','warm','n'])assert.deepEqual(a[k],m[k])
    const stats=tier=>{
      const rows=a.results.filter(r=>r.tier===tier)
      assert.deepEqual(rows.map(t=>t.id),['library','dial','canteen','dorm'])
      rows.forEach(r=>{assert.equal(r.dt.length,a.n);assert.equal(!!r.after.focus33,tier===3)})
      return summary(rows.flatMap(r=>r.dt))
    }
    const base=stats(2),extra=stats(3)
    plusReport='<article><h2>四个近景 · Ultra 与 Ultra+</h2><p>V3.3 高清预设 · '+a.size.join(' × ')+' · 先载入图集再计时。四个机位为图书馆、日晷、紫荆园和 64 号楼，统计范围与上表不同。</p><p>Ultra　<b>'+f(base.fps)+' FPS</b>　P95 '+f(base.p95)+' ms　/　Ultra+　<b>'+f(extra.fps)+' FPS</b>　P95 '+f(extra.p95)+' ms</p><p><a href="../focus33/index.html">看四个近景对比</a>　<a href="plus.json">查看原始数据</a></p></article>'
  }
  const clock=h=>[Math.floor(h),Math.round(h*60)%60].map(n=>String(n).padStart(2,'0')).join(':')
  const data=gallery(p.cameras).map(c=>{
    const files=versions.map((title,v)=>{
      const a=p.pics.find(a=>a.id===c.id&&a.v===v)
      assert(a&&a.file===c.id+'-'+title+'.png'&&/^[a-z0-9-]+$/.test(c.id))
      assert.equal(createHash('sha256').update(readFileSync(filename(a.file))).digest('hex'),a.sha)
      return a.file
    })
    const weather=({sunny:'晴',cloudy:'多云',rain:'雨'})[c.weather]
    const differences=[1,3,5].map(v=>p.pics.find(a=>a.id===c.id&&a.v===v).diff)
    const probes=[1,3,5].map(v=>p.pics.find(a=>a.id===c.id&&a.v===v).zoneDiff)
    return {...c,files,differences,probes,desc:[clock(c.hour),weather,titles[c.q]].join(' · ')}
  })
  const software=/swiftshader|llvmpipe|software|microsoft basic render/i.test(m.gpu.name)
  const device=software?'软件渲染':/ANGLE|NVIDIA|AMD|Intel|Apple|Glenfly/i.test(m.gpu.name)?'图形加速':'WebGL 2'
  function row(q,scope){
    const pair=versions.map((_,v)=>totals(m,v,q,scope))
    const title=scope.name+' · '+titles[q]
    if(groups.includes(scope))console.log(title,pair.map((t,i)=>names[i]+' '+f(t.fps)+' fps · P95 '+f(t.p95)+' ms').join(' | '))
    const cells=pair.map(({fps,median,p95},v)=>{
      const delta=(fps/pair[v-v%2].fps-1)*100
      const text=v%2===0?'—':(delta>.05?'+':'')+f(delta)+'%'
      return `<td data-fps="${f(fps)}" data-median="${f(median)}" data-p95="${f(p95)}" data-delta="${text}">${f(fps)}</td>`
    })
    return `<tr><th scope="row">${html(title)}</th>${cells.join('')}</tr>`
  }
  const table=rows=>`<div class="scroll"><table><thead><tr><th>画质档位</th>${names.map(n=>'<th>'+n+'</th>').join('')}</tr></thead><tbody>${rows}</tbody></table></div>`
  const mib=n=>(n/1048576).toFixed(2)
  const shared=m.common.map(files=>Object.values(files).reduce((s,b)=>s+b,0))
  const sizes=packs.map((name,i)=>{
    const old=m.packageInfo[2*i],recent=m.packageInfo[2*i+1]
    const diff=recent.bytes+shared[1]-old.bytes-shared[0]
    const measure=(label,a,b)=>`<span>${label}<em>${mib(a)} → ${mib(b)}</em></span>`
    return `<div><strong>${name}</strong><b>${diff>0?'+':''}${mib(diff)} MiB</b>
      ${measure('公共场景',...shared)}
      ${measure('角色和地表',old.bytes-old.extra,recent.bytes-recent.extra)}
      ${measure('原四地标',old.extra-old.zone,recent.extra-recent.zone)}
      ${measure('建筑分区',old.zone-(old.files['/bakes30/ground.webp']||0),recent.zone-(recent.files['/bakes30/ground.webp']||0))}
      ${measure('地表光照',old.files['/bakes30/ground.webp']||0,recent.files['/bakes30/ground.webp']||0)}
      ${measure('合计',old.bytes+shared[0],recent.bytes+shared[1])}</div>`
  }).join('')
  const date=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'short',day:'numeric',timeZone:'Asia/Shanghai'}).format(new Date(m.started))
  const first=data[0],path=filename('index.html')
  writeFileSync(path,`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>光落旗山 · 福大 Online V3.3 烘焙实测</title>
<style>
:root{--ink:#153b38;--green:#066957;--line:#d3ded9;--muted:#566d69;--gold:#b58646}
*{box-sizing:border-box}body{margin:0;background:#f4f6f2;color:var(--ink);font:15px/1.6 "Microsoft YaHei","PingFang SC",sans-serif}
main{max-width:1240px;margin:auto;padding:0 clamp(14px,4vw,46px) 44px}
header,.bar,.meta,.tabs,.buttons,.links,footer,nav{display:flex;align-items:center;gap:12px}
header,.bar,footer{justify-content:space-between;flex-wrap:wrap}header{padding:21px 0 17px;border-bottom:1px solid var(--line);font-weight:bold}
nav{font-size:14px;font-weight:500}.seal{display:grid;place-items:center;width:35px;height:35px;background:var(--green);color:white;border-radius:9px;font:italic bold 25px Georgia}
a{color:var(--green);text-underline-offset:4px}nav a{text-decoration:none}a:hover{text-decoration:underline}
h1,h2,h3,p{margin:0}h1{font:700 clamp(25px,3.6vw,42px)/1.24 "Songti SC","SimSun",serif;letter-spacing:.02em}
h1 small{font:500 .46em/1.4 "Microsoft YaHei",sans-serif;letter-spacing:0}h2{font-size:22px}h3{font-size:17px}
header,.links,table,.meta,footer,.chip{font-variant-numeric:tabular-nums}
.hero{margin:24px 0 16px;gap:16px}.hero p,.muted,footer{font-size:13px;color:var(--muted)}
.tag{background:#deebe4;color:#16604a;border-radius:5px;padding:3px 9px;white-space:nowrap;font-size:13px;display:inline-block;margin-left:6px}
button{font:inherit;color:var(--ink);cursor:pointer}.buttons{border:1px solid var(--line);border-radius:22px;background:white;gap:2px;padding:3px}
.buttons button{border:none;padding:5px 14px;border-radius:18px;background:transparent;font-size:14px}
button[aria-pressed="true"]{color:white;background:var(--green)}
#stage{position:relative;isolation:isolate;aspect-ratio:16/9;overflow:hidden;border-radius:13px;background:#223330;--edge:50%;user-select:none}
#stage img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none}
#old{clip-path:inset(0 calc(100% - var(--edge)) 0 0)}
#line{position:absolute;left:var(--edge);top:0;bottom:0;width:2px;transform:translateX(-50%);background:#fff;box-shadow:0 0 6px #1127}
#line b{display:grid;place-items:center;position:absolute;top:50%;width:40px;height:40px;transform:translate(-47%,-50%);border-radius:50%;color:var(--ink);background:#fff;box-shadow:0 2px 9px #1123;font:24px Arial}
.chip{position:absolute;top:15px;color:white;background:#123535dc;padding:4px 12px;border-radius:5px;font-size:13px}
#before{left:15px}#after{right:15px;background:#066957ed}
#slide{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize;touch-action:pan-y}
#stage:focus-within{outline:3px solid var(--gold);outline-offset:3px}
.cap{margin-top:12px;gap:5px}.links,.meta small{font-size:13px;font-weight:400}
.tabs{align-items:stretch;overflow-x:auto;padding:14px 0 9px;scroll-snap-type:x proximity;scrollbar-color:#b1c8be transparent;scrollbar-width:thin;gap:10px}
.tabs button{flex:0 0 128px;border:1px solid var(--line);background:white;border-radius:10px;text-align:left;font-size:13px;line-height:1.5;padding:5px;scroll-snap-align:start}
.tabs button[aria-pressed="true"]{background:var(--green);border-color:var(--green)}
.tabs img{width:100%;aspect-ratio:16/9;display:block;border-radius:6px;margin-bottom:5px}.tabs strong,.tabs small{display:block;padding-inline:3px}.tabs small{opacity:.85}
article{background:white;border:1px solid var(--line);border-radius:16px;padding:clamp(14px,3vw,28px);margin-top:24px}
article p{font-size:14px;color:var(--muted);margin-top:10px}
.scroll{overflow-x:auto}table{width:100%;font-size:14px;text-align:right;border-collapse:collapse;white-space:nowrap;margin:14px 0}tr{border-bottom:1px solid #e5ece7}
thead th{font-weight:500;font-size:13px;color:var(--muted);background:#f2f6f3}td,th{padding:11px 14px}th:first-child{text-align:left}
td.new,.plus{font-weight:bold;color:var(--green)}.minus{color:#a34d28}td span{color:#809993;padding-inline:5px}
details{margin-top:16px}summary{color:var(--green);cursor:pointer;font-size:14px;font-weight:bold}
footer{margin-top:23px}.mono{font-family:Consolas,monospace;overflow-wrap:anywhere}button:focus-visible,a:focus-visible{outline:3px solid var(--gold);outline-offset:1px}
select,#swap{border:1px solid var(--line);border-radius:9px;padding:8px 10px;font:inherit;color:var(--ink);background:white;cursor:pointer}
.sources{display:flex;align-items:center;gap:6px}.sources select{max-width:calc(50vw - 41px);font-weight:600;font-size:14px}.sources #tier{color:var(--green)}
.controls{margin:8px 0 14px}.packs{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:16px}.packs div{background:#eff5f0;border-radius:10px;padding:14px;color:var(--muted);font-size:13px}.packs strong,.packs b{display:block;color:var(--green)}.packs b{font-size:22px;color:var(--ink);margin:4px 0}
th:first-child{position:sticky;left:0;background:#f5f8f5}td:last-child{font-weight:600;color:var(--green)}
@media(min-width:960px){.tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr))}.tabs button{min-width:0;display:grid;grid-template-columns:minmax(52px,40%) 1fr;align-items:center;column-gap:4px}.tabs img{grid-row:span 2;margin:0}.tabs strong{font-size:12px;align-self:end}.tabs small{align-self:start;font-size:10px}}
.packs span{display:flex;justify-content:space-between;gap:4px;font-variant-numeric:tabular-nums}
.packs em{font-style:normal}.packs span:last-child{font-weight:bold;border-top:1px solid #ceddd2;padding-top:6px;margin-top:6px}
@media(max-width:600px){.scroll{margin-right:-12px}.scroll th:first-child{min-width:116px;max-width:130px;white-space:normal;line-height:1.5}.scroll td,.scroll th{font-size:12px}}
#focus{font-size:14px;color:var(--green);margin-bottom:3px}.mobileTip{display:none}
@media(max-width:600px){.mobileTip{display:inline}header{font-size:14px;gap:6px}nav{font-size:12px;gap:9px}.seal{width:28px;height:28px}.hero{margin-top:16px;gap:10px}.hero p{font-size:12px}
.chip{padding:2px 7px;top:8px;font-size:11px}#before{left:8px}#after{right:8px}#line b{width:30px;height:30px;font-size:19px}.tabs button{flex-basis:108px}.links{gap:10px}th,td{padding:9px 10px}h2{font-size:19px}}
</style></head><body><main>
<header><div class="meta"><span class="seal" aria-hidden="true">F</span>福大 Online <span class="muted">V3.0 ⇄ V3.3</span></div><nav><a href="#visual">画面对照</a><a href="#fps">帧率实测 ↓</a></nav></header>
<section id="visual"><div class="bar hero">
<div><h1>光落旗山 <small>全校园光照与帧率实测</small></h1><p>${preview?'仅供检查构图与交互 · 非正式测试':'对比材质、植被与光影。两版均开启原有分区烘焙，Ultra+ 另做独立对照。拖动分界线对比同一时刻的两版画面。' }</p></div>
</div>
<div class="bar controls"><div class="sources"><select id="tier" aria-label="两侧共用资源档">${packs.map((k,t)=>'<option value="'+t+'"'+(t===2?' selected':'')+'>'+k+'</option>').join('')}</select><button id="swap" title="交换左右画面" aria-label="交换左右画面">⇄ 交换</button></div>
<div class="buttons" aria-label="对照方式"><button type="button" data-mode="100">左图</button><button type="button" data-mode="50" aria-pressed="true">滑动对比</button><button type="button" data-mode="0">右图</button></div>
</div>
<div id="stage">
<img id="recent" src="${first.files[5]}" alt="${names[5]} 实测画面"><img id="old" src="${first.files[4]}" alt="${names[4]} 实测画面">
<span class="chip" id="before">${names[4]}</span><span class="chip" id="after">${names[5]}</span>
<div id="line"><b>↔</b></div><input id="slide" type="range" min="0" max="100" value="50" aria-label="左图画面占比">
</div>
<div class="bar cap"><div class="meta" aria-live="polite"><h3 id="label">${html(first.label)}</h3><small id="time">${first.desc}</small></div>
<div class="links"><span class="muted">${p.still.join(' × ')} PNG</span><a id="left" href="${first.files[4]}" target="_blank" rel="noopener">左图原图</a><a id="right" href="${first.files[5]}" target="_blank" rel="noopener">右图原图</a></div></div>
<p id="focus"></p><p id="change" class="muted"></p>
<div class="tabs" aria-label="切换实测机位">${data.map((d,i)=>`<button type="button" data-index="${i}" aria-pressed="${i===0}"><img alt="" loading="lazy" src="${d.files[5]}"><strong>${html(d.label)}</strong><small>${d.desc}</small></button>`).join('')}</div>
</section>
<article id="fps">
<div class="bar"><h2>移动镜头实测</h2><div><span class="tag">${m.size.join(' × ')}</span><span class="tag">${device}</span></div></div>
<div class="bar controls"><p>每两列为同一资源包。百分比以同档 V3.0 帧率为基准。<span class="mobileTip">左右滑动表格查看所有资源包。</span></p><select id="metric" aria-label="选择测量指标"><option value="fps">帧率 · FPS</option><option value="delta">相对同档 V3.0 · %</option><option value="median">帧间隔中位数 · ms</option><option value="p95">帧间隔 P95 · ms</option></select></div>
${table(groups.flatMap(s=>presets.map(q=>row(q,s))).join(''))}
<p>原四地标为图书馆、日晷、东门和晋江楼。生活区两处为紫荆园食堂和 64 号宿舍楼。帧率按各段总帧数除以总耗时，越高越好。帧间隔越低越好，P95 表示 95% 的帧间隔不超过这一数值。各版本复用相机轨迹与光照，锁定画布尺寸，关闭动态缩放。每次先预热 ${m.warm} 帧，再记录 ${m.n} 个连续帧间隔。小幅变化可能来自系统负载。</p>
${m.repeat?'<p>原始测速记录见 <a href="trial2.json">复测前的数据</a>。凡任一版本出现超过 1 秒的单帧停顿，均对两个版本成对复测，保留全部复测帧。复测组数为 '+m.repeat.pairs.length+'。</p>':''}
<details><summary>按场景展开实测值</summary>${table(scopes.slice(groups.length).flatMap(s=>presets.map(q=>row(q,s))).join(''))}</details></article>
${plusReport}
<article><h2>渲染资源下载量</h2><div class="packs">${sizes}</div>
<p>较大数字为两版下载量之差，下方为 V3.0 → V3.3，单位 MiB。按测试中实际请求的公共场景、所选资源包和光照文件统计，同档同名文件去重。标准包不加载可选光照。数据不含脚本、界面资源、协议头或显存占用。所有资源在计时前加载。</p></article>
<article><h2>测量环境与边界</h2>
<p>${date} · Chrome ${html(m.chrome)} · WebGL 2 · ${html(m.cpu)}<br><span class="mono">${html(m.gpu.name)}</span></p>
<p>${m.runs.map(r=>html(r.label)+' '+clock(r.hour)).join('、')}。各段镜头横移 3.2 米，逐帧绘制校园、牌匾、附近 NPC、天空天气与画面后处理，过滤 4.5 米内的行人以减少遮挡。各组交替先后顺序。所有静帧从实际画布无损导出，截图和像素比较不计时。生活区等机位还在 V3.3 内单独关闭分区建筑烘焙重绘，宿舍区路面机位只关闭地表光照，对照同机位启用后的像素，排除版本间其他调整。图片下的变化占比只反映画面差异的面积，不代表主观画质。</p>
<p>使用本机无头 Chrome 的 requestAnimationFrame 回调间隔，末帧同步等待 GPU。该数值衡量渲染循环吞吐量，受浏览器调度和刷新节奏影响。未包含联机同步、界面更新和操作延迟，无法直接推算满房或手机帧率。${software?'此次使用软件渲染，无法代表独立显卡表现。':''}</p>
</article>
<footer><span>福州大学旗山校区 · 本地实测</span><div class="links"><a href="../focus33/index.html">Ultra+ 专项对照</a><a href="../rooms30/index.html">9 套室内对照</a><a href="timings.json">原始帧间隔</a><a href="pictures.json">机位与校验值</a></div></footer>
</main><script>
const photos=${JSON.stringify(data).replaceAll('<','\\u003c')},byId=id=>document.getElementById(id)
const slide=byId('slide'),buttons=document.querySelectorAll('[data-mode]')
function setSplit(x){
  byId('stage').style.setProperty('--edge',x+'%')
  slide.value=x
  byId('line').hidden=x===0||x===100
  byId('before').hidden=x<24
  byId('after').hidden=x>76
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.mode===(x===0||x===100?x:50))))
}
slide.oninput=()=>setSplit(+slide.value)
buttons.forEach(b=>b.onclick=()=>setSplit(+b.dataset.mode))
const tabs=document.querySelectorAll('[data-index]'),tier=byId('tier')
const look={
  library:'对照大台阶的踏面和立面，再看横梁下沿与两侧窗台。',
  dial:'看晷面上的立体时标、晷针根部和石座的接缝。',
  gate:'沿题名石的轮廓看石面受光，金色校名仍由游戏独立绘制。',
  tower:'看晋江楼入口雨棚的底面、梁柱交接处和一层外墙。',
  'library-close':'近看两侧阶沿和最上一级台阶与平台的交界。',
  'library-night':'看门廊暗部的层次，夜灯与窗光仍由游戏实时计算。',
  'dial-high':'从上方看刻字和铜色圆环的边缘，以及石座的内外圈。',
  'gate-dusk':'看斜照下的题名石，留意石面与周围花坛的明暗关系。',
  'tower-rain':'雨天对照楼名下方的悬挑结构，雨丝和湿地反射仍在变化。',
  canteen:'看紫荆园入口两侧的廊柱、台阶边沿和上方的檐下暗部。',
  dorm:'看宿舍门廊与立面交界处，以及楼层之间的明暗变化。',
  lecture:'从教学楼门前看台阶、廊柱与窗框周围的光照。',
  sports:'沿运动场的看台和跑道，比较结构接缝与地面的阴影。',
  rose:'看玫瑰园食堂立面的阴影层次和门廊深处的色调。',
  lake:'观察湖面波纹、天空与树影的反射。',
  canopy:'看湖边铺装上的树影和正午水面倒影。',
  ground:'近看宿舍墙脚外的路面与草地。此处单独测试地表烘焙。'
}
let index=0,reverse=false
function display(){
  const d=photos[index],base=+tier.value*2
  for(const [v,img,link,chip] of [[base+Number(reverse),'old','left','before'],[base+Number(!reverse),'recent','right','after']]){
    const src=d.files[v],name=['V3.0 ','V3.3 '][v%2]+tier.selectedOptions[0].textContent
    if(byId(img).getAttribute('src')!==src)byId(img).src=byId(link).href=src
    byId(img).alt=name+' · '+d.label
    byId(chip).textContent=name
  }
  byId('focus').textContent=+tier.value?look[d.id]:'标准包用于对照基础画面。选择 HD 或 Ultra 比较校园烘焙。'
  const delta=d.differences[+tier.value]
  byId('label').textContent=d.label
  byId('time').textContent=d.desc
  const probe=d.probes[+tier.value],rate=item=>(100*item.changed/item.pixels).toFixed(2)+'%'
  const source=d.id==='ground'?'地表':'分区建筑'
  byId('change').textContent='两版画面差异 '+rate(delta)+(probe?'　·　仅开关'+source+'光照 '+rate(probe):'')+'　·　按通道差值超过 2/255 的像素占比统计'
}
tier.onchange=display
byId('swap').onclick=()=>{reverse=!reverse;display()}
tabs.forEach(t=>t.onclick=()=>{
  index=+t.dataset.index
  display()
  tabs.forEach(el=>el.setAttribute('aria-pressed',String(el===t)))
  t.scrollIntoView({block:'nearest',inline:'nearest'})
})
byId('metric').onchange=e=>{
  document.querySelectorAll('[data-fps]').forEach(c=>c.textContent=c.dataset[e.target.value])
}
display()
</script></body></html>`)
  console.log('Report:',path)
}
