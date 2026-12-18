import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash,X509Certificate} from 'node:crypto'
import {mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {tmpdir} from 'node:os'
import https from 'node:https'
import {ensureTls} from '../tools/https26.mjs'
import {inviteChoices} from '../public/invite40.mjs'
import {createLan} from '../server.mjs'

function temp(t){
 const dir=mkdtempSync(join(tmpdir(),'fzu-local-tls-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 return dir
}

test('同网安全邀请使用 HTTPS 地址，普通模式和已连接的地址仍可用',()=>{
 const http='http://192.168.1.7:8094/',tls='https://192.168.1.7:8453/'
 const info={urls:[http],secureUrls:[tls,tls,'http://10.1.2.3/','https://example.org/']}
 assert.deepEqual(inviteChoices(info,'http://localhost:8094'),[tls,http])
 assert.deepEqual(inviteChoices(info,http.slice(0,-1)),[http,tls])
 assert.deepEqual(inviteChoices(info,tls.slice(0,-1)),[tls])
 assert.deepEqual(inviteChoices({urls:[http]},'http://localhost:8094'),[http])
})

test('语音证书覆盖局域网地址，不保留签发密钥，重启复用，地址改变或文件损坏则更新',t=>{
 const dir=temp(t),ip='192.168.1.25'
 assert.throws(()=>ensureTls(dir,['example.org']),/IPv4/)
 const tls=ensureTls(dir,[ip,'10.0.0.4',ip])
 assert.deepEqual(readdirSync(dirname(tls.keyPath)).sort(),['FZU-LAN.cer','host.key','host.pem'])
 const leaf=new X509Certificate(tls.cert),ca=readFileSync(tls.caPath),root=new X509Certificate(ca)
 assert.equal(createHash('sha256').update(ca).digest('hex'),tls.fingerprint.replaceAll(':','').toLowerCase())
 assert.ok(root.ca&&!leaf.ca&&leaf.verify(root.publicKey))
 assert.equal(leaf.checkIP(ip),ip)
 assert.equal(leaf.checkIP('10.0.0.4'),'10.0.0.4')
 assert.equal(leaf.checkIP('10.0.0.5'),undefined)
 assert.equal(leaf.checkHost('localhost'),'localhost')
 assert.equal(leaf.checkHost('example.org'),undefined)
 assert.equal(ensureTls(dir,['10.0.0.4',ip]).fingerprint,tls.fingerprint)
 assert.notEqual(ensureTls(dir,[ip]).fingerprint,tls.fingerprint)
 writeFileSync(tls.keyPath,'broken')
 assert.notEqual(ensureTls(dir,['10.0.0.4',ip]).fingerprint,tls.fingerprint)
})

test('仅向本次客户端提供信任根即可完成 HTTPS 握手，HTTP 不暴露密钥、证书',async t=>{
 const dir=temp(t),tls=ensureTls(dir)
 const app=createLan({tls})
 const port=await app.listen(0,'127.0.0.1')
 t.after(()=>app.close())
 const secure='https://127.0.0.1:'+app.securePort+'/'
 const get=ca=>new Promise((resolve,reject)=>{
   https.get(secure+'api/info',{ca,agent:false},res=>{
     let body=''
     res.on('data',d=>body+=d)
     res.on('end',()=>resolve(JSON.parse(body)))
   }).on('error',reject)
 })
 const pem=file=>new X509Certificate(readFileSync(file)).toString()
 await assert.rejects(get(pem(ensureTls(dir,['10.0.0.1']).caPath)),{code:/CERT|ISSUER|SIGNATURE/})
 assert.deepEqual((await get(pem(tls.caPath))).urls,[secure])
 for(const file of ['FZU-LAN.cer','host.key','host.pem','local-data/tls/host.key']){
   const res=await fetch('http://127.0.0.1:'+port+'/'+file)
   assert.equal(res.status,404)
 }
})
