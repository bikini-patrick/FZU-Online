import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {guardSaves} from '../lib/save-lock.mjs'

test('CLI 存档按目录独占，关服后可重新打开',async()=>{
  const root=mkdtempSync(join(tmpdir(),'fzu-lock-'))
  const other=join(root,'other')
  let a,b
  const close=server=>new Promise(resolve=>server.close(resolve))
  try{
    a=await guardSaves(root)
    await assert.rejects(guardSaves(root+'/.'),/此存档目录已被占用/)
    b=await guardSaves(other)
    await close(a)
    a=await guardSaves(root)
  }finally{
    if(a?.listening)await close(a)
    if(b?.listening)await close(b)
    rmdirSync(other)
    rmdirSync(root)
  }
})
