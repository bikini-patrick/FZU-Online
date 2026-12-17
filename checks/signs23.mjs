// Local camera checks. Playwright serves only game modules and assets from disk.
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
let pw
try {pw=require('playwright')} catch {pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const root=fileURLToPath(new URL('../public/',import.meta.url))
const out=fileURLToPath(new URL('signs23/',import.meta.url))
mkdirSync(out,{recursive:true})
const cameras=[
 ['library',258.051,136.764,2.4,-2.8501,.2794],
 ['gate',639.941,244.02,2.1,-2.8523,.025],
 ['tower',516.823,282.171,2.4,1.85877,.358],
 ['hall',555.472,313.55,2.05,1.85877,.1391],
 ['dial',291.3562,140.2565,5.2,-2.8523,-.42285],
 ['dial-low',290.9,140.12,2.65,-2.8523,-.118],
 ['gate-side',631.21,248.83,2.1,-2.061,.06],
 ['library-night',252.19,134.96,2.4,-2.8501,.398,21],
 ['gate-night',639.941,244.02,2.1,-2.8523,.025,21],
 ['tower-rain',519.64,291.72,2.3,2.214,.532,10,'rain'],
 ['canteen',-384.3,-611.52,2.1,1.49,.28]
]
const touch=process.argv.includes('--touch')
const b=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await b.newPage({viewport:{width:1080,height:606},isMobile:touch,hasTouch:touch})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID'))errors.push(m.text())})
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
   const file=new URL(route.request().url()).pathname.slice(1)
   if(!file)return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas id="scene" width="1080" height="606"></canvas>'})
   if(!/^(?:[\w-]+\.mjs|assets\/[\w-]+\.bin)$/.test(file))return route.abort()
   const body=readFileSync(join(root,file))
   return route.fulfill({body,contentType:file.endsWith('.mjs')?'text/javascript':'application/octet-stream',headers:{'Content-Length':String(body.length)}})
 })
 await page.goto('http://localhost/')
 await page.evaluate(async ()=>{
   const lib=await import('./world.mjs')
   const g=lib.g,W=await lib.loadCampus(()=>{})
   const signs=(await import('./signs.mjs')).createSigns(g)
   const dateLight=(await import('./options.mjs')).dateLight
   window.view=([name,x,y,z,a,p,hour=10,weather='sunny'],q)=>{
     const c=g.canvas,opts={...dateLight(hour),quality:q,time:13,hour,weather}
     const eye=[x,y,z],vp=W.render(eye,a,p,.91,.91*c.height/c.width,opts.sunDir,false,opts)
     signs(vp,eye,opts)
     if(g.isEnabled(g.BLEND)||!g.isEnabled(g.DEPTH_TEST)||!g.getParameter(g.DEPTH_WRITEMASK)||
       g.getParameter(g.VERTEX_ARRAY_BINDING)!==null||g.getParameter(g.ACTIVE_TEXTURE)!==g.TEXTURE0)
       throw Error('WebGL state leak: '+name)
     return [g.getError(),c.toDataURL('image/jpeg',.93)]
   }
 })
 for(const camera of cameras){
   for(const q of process.argv.includes('--quick')?[2]:[0,2]){
     const [error,jpg]=await page.evaluate(([cam,q])=>window.view(cam,q),[camera,q])
     assert.equal(error,0)
     if(q===2&&!touch)writeFileSync(join(out,camera[0]+'.jpg'),Buffer.from(jpg.split(',')[1],'base64'))
   }
   console.log('PASS',camera[0])
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}


