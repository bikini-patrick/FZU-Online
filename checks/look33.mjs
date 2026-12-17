// Local WebGL probe. --shots writes to a unique temp folder, --compare also requires
// the sibling V3.0 project and swaps only its shading module on a fresh page.
import {createLan} from '../server.mjs'
import {createRequire} from 'node:module'
import {homedir,tmpdir} from 'node:os'
import {join} from 'node:path'
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {stampPanes33} from '../public/landscape.mjs'

// Match the world.bin layout in loadCampus. Only material ID 5 may change,
// and the upload copy must round-trip without modifying its AO sidecar.
{
  const source=readFileSync(new URL('../public/assets/world.bin',import.meta.url))
  const mesh=gunzipSync(source.subarray(0,8857997))
  const {parts}=JSON.parse(gunzipSync(source.subarray(8857997,9158290)))
  const ao=gunzipSync(readFileSync(new URL('../public/assets/facade.bin',import.meta.url)))
  const before=Buffer.from(mesh),neutral=Buffer.from(ao)
  const count=stampPanes33(mesh,ao,parts)
  assert.ok(count>0)
  let restored=0
  for(let i=9;i<mesh.length;i+=10)if(mesh[i]>=16){
    assert.ok(mesh[i]<=239&&before[i]===5)
    mesh[i]=5
    restored++
  }
  assert.equal(restored,count*3)
  assert.ok(mesh.equals(before)&&ao.equals(neutral))
  console.log('PASS mesh round-trip and AO',count,'triangles')
}
const require=createRequire(import.meta.url)
let pw
try{pw=require('playwright')}
catch{pw=require(join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}

const compare=process.argv.includes('--compare')
const output=process.argv.includes('--shots')&&mkdtempSync(join(tmpdir(),'look33-'))
if(output)console.log(output)
const app=createLan(),errors=[]
let browser
async function capture(port,legacy){
  const page=await browser.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/INVALID_|OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE|WebGL: CONTEXT_LOST/.test(m.text())||m.type()==='error')errors.push(m.text())})
  if(legacy){
    const baseline=readFileSync(new URL('../../FZU-Online-V3.0/public/landscape.mjs',import.meta.url),'utf8')
    await page.route('**/landscape.mjs',r=>r.fulfill({contentType:'text/javascript',body:baseline+
      "\nexport const stampPanes33=()=>0,paneVertex33='paneUV33=vec2(-1.);';export const spriteLook33='p.rgb*=mix(vec3(.32,.418,.537),vec3(1.02-.15*mood.y),mood.x);'\n"}))
  }
  await page.route('**/__look33',r=>r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,"><canvas id="scene"></canvas>'}))
  await page.goto('http://127.0.0.1:'+port+'/__look33')
  const rows=await page.evaluate(async shots=>{
    const {g,loadCampus}=await import('./world.mjs')
    const {dateLight}=await import('./options.mjs')
    const {createPack28}=await import('./packs28.mjs')
    const world=await loadCampus(()=>{})
    const {createSigns}=await import('./signs.mjs')
    const signs=createSigns(g),packs=createPack28(g)
    const width=shots?1152:640,height=width*9/16
    g.canvas.width=width;g.canvas.height=height
    const cameras=[
      ['lecture',[29,196,3,2.583,.328],10.5],
      ['library',[253.04,134.42,2.5,-2.82,.292],8.5],
      ['dorm',[-472,-683,7,-2.83,.4],9],
      ['canteen',[-393,-618,3.7,1.18,.246],9.5],
      ['wood',[-470,-683,12,-2.84,-.64],11.5],
      ['lake',[350,86.5,1.82,2.368,-.26],17],
      ['pond',[-499,-525,1.73,.158,-.38],12],
      ['rain',[521.41,292.23,2.14,2.299,.275],13,'rain'],
      ['night',[252.19,134.96,2.4,-2.85,.398],21],
      ['low',[253.04,134.42,2.5,-2.82,.292],8.5,'sunny',0]
    ]
    await packs.select(1)
    function render([name,[x,y,z,yaw,pitch],hour,weather='sunny',quality=2],time=13){
      const opts={...dateLight(hour),hour,weather,quality,time,pack28:packs.active}
      g.viewport(0,0,width,height)
      const vp=world.render([x,y,z],yaw,pitch,.56*width/height,.56,opts.sunDir,false,opts)
      signs(vp,[x,y,z],opts)
      if(world.stats.terrainTier!==1||world.stats.bakeTier29!==1||g.getError()||g.isContextLost())throw Error('GL fallback in '+name)
      const rgba=new Uint8Array(width*height*4)
      g.readPixels(0,0,width,height,g.RGBA,g.UNSIGNED_BYTE,rgba)
      let hash=0,signal=0
      for(let i=0;i<rgba.length;i+=4){
        const value=rgba[i]+2*rgba[i+1]+rgba[i+2]
        hash=Math.imul(31,hash)+value|0
        signal+=value
      }
      return {name,hash,luma:(signal/width/height/4).toFixed(2),trees:world.stats.trees,sprites:world.stats.billboards,
        image:shots?g.canvas.toDataURL('image/jpeg',.95).split(',')[1]:null}
    }
    const frames=cameras.map(view=>render(view))
    if(render(cameras[5],14).hash===frames[5].hash)throw Error('Water animation stalled')
    if(!frames.some(f=>f.trees>0&&f.sprites>0))throw Error('No 3D trees')
    packs.dispose()
    return frames
  },!!output)
  await page.close()
  for(const frame of rows){
    if(output)writeFileSync(join(output,frame.name+(legacy?'-old':'')+'.jpg'),Buffer.from(frame.image,'base64'))
    delete frame.image
    assert.ok(frame.luma>4&&frame.luma<252,frame.name+' luminance')
  }
  return rows
}
try{
  const port=await app.listen(0,'127.0.0.1')
  browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const current=await capture(port,false)
  if(compare){
    const old=await capture(port,true)
    for(const [i,f] of current.entries()){
      console.log(f.name,old[i].luma,'->',f.luma,'hash changed',f.hash!==old[i].hash)
      if(f.name==='low')assert.equal(f.hash,old[i].hash)
      else assert.notEqual(f.hash,old[i].hash,f.name)
    }
  }
  assert.deepEqual(errors,[])
  console.log('PASS HD windows, masonry, trees, water, rain, night and low preset')
}finally{await browser?.close();await app.close()}
