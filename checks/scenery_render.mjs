// No listening port. Serve only the test canvas and the four immutable game resources.
import {createRequire} from 'node:module'
import {homedir,tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {mkdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
let pw
try {pw=require('playwright')} catch {pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const compare=process.argv.includes('--compare')
const out=join(tmpdir(),'fzu-21-scenery-review')
if(compare)mkdirSync('checks/compare',{recursive:true})
mkdirSync(out,{recursive:true})
const b=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const cameras=[
 ['library',269.129,137.814,2.2,-2.8523,.13,1,'sunny',1],
 ['avenue',388,178,2.72,-2.8425,-.088,3,'sunny',1],
 ['gate',647,245,2.6,-2.9044,.02,2,'rain',.84],
 ['tower',566.5,277.45,2.3,1.8734,.39,2,'sunny',0],
 ['lake',343,117,2.26,3.055,-.046,3,'sunny',1],
 ['dusk',343,117,2.26,3.055,-.046,3,'sunny',.29],
 ['avenue-close',361,183,2.2,-2.816,.104,3,'sunny',1],
 ['gate-clear',647,245,2.6,-2.9044,.02,3,'sunny',1],
 ['night',388,178,2.72,-2.8425,-.088,3,'sunny',0],
 ['low',269.129,137.814,2.2,-2.8523,.13,0,'sunny',1]
]
try{
 for(const old of process.argv.includes('--compare')?[true,false]:[false]){
  const root=resolve(old?'../FZU-Online/public':'public')
  const page=await b.newPage({viewport:{width:1440,height:810}})
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID'))console.log(m.type(),m.text())})
  await page.route('**/*',route=>{
    const file=new URL(route.request().url()).pathname.slice(1)
    if(!file)return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas id="scene" width="1440" height="810"></canvas>'})
    if(!['world.mjs','sky.mjs','finish.mjs','options.mjs','landscape.mjs','eco25.mjs','assets/world.bin','assets/nav.bin','assets/landscape.bin',old?'assets/agx.bin':'assets/daylight33.bin','assets/facade.bin'].includes(file))return route.abort()
    const body=readFileSync(join(root,file))
    return route.fulfill({body,contentType:file.endsWith('.mjs')?'text/javascript':'application/octet-stream',headers:{'Content-Length':String(body.length)}})
  })
  await page.goto('http://localhost/')
  const trace=await page.evaluate(async old=>{
    const lib=await import('./world.mjs'),stages=[]
    window.G=lib.g;window.W=await lib.loadCampus(s=>stages.push(s))
    window.skyPass=(await import('./sky.mjs')).createSky(G)
    if(!old){
      window.post=(await import('./finish.mjs')).makeFinish(G)
      window.dateLight=(await import('./options.mjs')).dateLight
    }
    return stages
  },old)
  if(!old)assert(trace.some(s=>s.includes('100%')))
  let maxReflections=0,maxTrees=0
  for(const args of cameras){
    const {errors,stats,jpg}=await page.evaluate(([k,x,y,z,a,p,q,w,d])=>{
      const e=[],g=G,c=document.querySelector('canvas'),hour=k==='dusk'?18.16:d?10:22
      const theta=(hour-6)*Math.PI/12,oldSun=[Math.cos(theta),-.46,Math.max(.26,Math.sin(theta))]
      const opts={...window.dateLight?.(hour),quality:q,time:13,hour,weather:w}
      const sun=opts.sunDir||oldSun.map(n=>n/Math.hypot(...oldSun))
      W.render([x,y,z],a,p,.91,.91*c.height/c.width,sun,false,opts)
      skyPass(hour,w,13,false,opts)
      window.post?.(q,c.width,c.height,opts)
      for(let i=0;i<12;i++){const x=g.getError();if(x===0)break;e.push(x)}
      return {errors:e,stats:W.stats||{},jpg:c.toDataURL('image/jpeg',.94)}
    },args)
    assert.deepEqual(errors,[])
    if(!old){maxTrees=Math.max(stats.trees,maxTrees);maxReflections=Math.max(maxReflections,stats.reflections)}
    const {writeFileSync}=await import('node:fs')
    writeFileSync(join(out,(old?'old-':'')+args[0]+'.jpg'),Buffer.from(jpg.split(',')[1],'base64'))
    if(compare&&['gate-clear','lake','night','avenue'].includes(args[0])){
      writeFileSync(join('checks','compare',args[0]+'-'+(old?'v20':'v21')+'.jpg'),Buffer.from(jpg.split(',')[1],'base64'))
    }
    console.log(args[0],stats)
  }
  if(!old){assert(maxTrees>0);assert(maxReflections>0)}
  await page.close()
 }
 console.log('PASS',out)
}finally{await b.close()}

