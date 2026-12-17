// Only CLI hosts share on-disk saves. Do not modify an existing game's files
// when a second copy starts on another port. Release happens at process exit.
import {createServer} from 'node:net'
import {mkdirSync,realpathSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'

export async function guardSaves(dir) {
  mkdirSync(dir,{recursive:true})
  const windows=process.platform==='win32'
  const real=realpathSync.native(dir)
  const id=createHash('sha256').update(windows?real.toLowerCase():real).digest('hex').slice(0,32)
  const endpoint=windows?'\\\\.\\pipe\\fzu-online-'+id:
    process.platform==='linux'?'\0fzu-online-'+id:join(real,'.running.sock')
  const guard=createServer(client=>client.destroy())
  await new Promise((resolve,reject)=>{
    guard.once('error',e=>reject(e.code==='EADDRINUSE'?
      new Error('此存档目录已被占用，请先关闭原房主窗口，或使用独立的 FZU_SAVE_DIR。',{cause:e}):e))
    guard.listen({path:endpoint,exclusive:true},resolve)
  })
  guard.unref()
  return guard
}
