// Keep runtime builds offline. Verify the actual resources used by the game.
import {spawnSync} from 'node:child_process'
import {readFileSync, readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
function run(...args){
 const r=spawnSync(process.execPath,args,{stdio:'inherit',windowsHide:true})
 if(r.status!==0)throw r.error??Error('检查失败 '+args.join(' '))
}
if(!process.argv.includes('--check'))run('tools/community33.mjs','--build')
run('tools/community33.mjs','--check')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const {focus33}=await import('../public/manifest33.mjs')
assert.equal(focus33.world,sha(readFileSync('public/assets/world.bin')))
const ids=Object.keys(focus33.zones)
assert.deepEqual(ids.sort(),['canteen','dial','dorm','library'])
const batches=new Set()
for(const [id,z] of Object.entries(focus33.zones)){
 assert.equal(z.size,2048)
 for(const [part] of z.parts){
   assert(!batches.has(part),'重叠接收面 '+part)
   batches.add(part)
 }
 for(const file of ['uv.bin','light.webp']){
   const meta=z.files[file],buf=readFileSync(join('public/bakes33',id,file))
   assert.equal(buf.length,meta.bytes)
   assert.equal(sha(buf),meta.sha)
 }
}
console.log('Ultra+ 近景资源通过校验，独立批次',batches.size)
run('tools/rooms30/build.mjs','--verify')
const tests=readdirSync('test').filter(f=>f.endsWith('.test.mjs')).sort().map(f=>'test/'+f)
assert(tests.length)
run('--test',...tests)
run('checks/launch.mjs')
console.log('V3.3 本机构建通过。启动游戏可运行 npm start。')
