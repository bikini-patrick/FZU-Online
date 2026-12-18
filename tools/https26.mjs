// Local TLS is opt-in. Node's crypto signs both certificates; the one-time
// issuer is never exported. Only the server key is persisted, outside public/.
import {createHash,generateKeyPairSync,randomBytes,X509Certificate,createPrivateKey,sign} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync,unlinkSync} from 'node:fs'
import {isIPv4} from 'node:net'
import {resolve,join} from 'node:path'

// Fixed RFC 5280 profile. No ASN.1 parser, CSR, arbitrary subjects or signing API.
function der(tag,...fields){
 const body=Buffer.concat(fields),n=body.length
 if(n>65535)throw Error('证书字段过长')
 const length=n<128?[n]:n<256?[0x81,n]:[0x82,n>>8,n&255]
 return Buffer.concat([Buffer.from([tag,...length]),body])
}
const seq=(...fields)=>der(0x30,...fields)
const octets=bytes=>der(4,bytes)
const oid=hex=>der(6,Buffer.from(hex,'hex'))
const name=cn=>seq(der(0x31,seq(oid('550403'),der(12,Buffer.from(cn)))))
const yes=der(1,Buffer.from([255]))
const integer=n=>der(2,Buffer.from([n]))
const signatureAlgorithm=seq(oid('2a8648ce3d040302')) // ecdsa-with-SHA256
const extension=(id,value,critical=false)=>seq(der(6,Buffer.from([85,29,id])),...(critical?[yes]:[]),octets(value))
function date(ms){
 const d=new Date(ms),digits=d.toISOString().replace(/\D/g,'').slice(0,14)
 return d.getUTCFullYear()<2050?der(23,Buffer.from(digits.slice(2)+'Z')):der(24,Buffer.from(digits+'Z'))
}
const day=86400000
function issue(hosts){
 const pair=()=>generateKeyPairSync('ec',{namedCurve:'prime256v1'})
 const ca=pair(),server=pair(),now=Date.now()
 const issuer=name('FZU LAN '+randomBytes(6).toString('hex'))
 const spki=pair=>pair.publicKey.export({format:'der',type:'spki'})
 const keyId=key=>createHash('sha256').update(spki(key)).digest().subarray(0,20)
 function certificate(keys,subject,days,extensions){
   const serial=randomBytes(16)
   serial[0]=(serial[0]&127)|1
   const data=seq(der(0xa0,integer(2)),der(2,serial),signatureAlgorithm,issuer,
     seq(date(now-5*60000),date(now+days*day)),subject,spki(keys),
     der(0xa3,seq(extension(14,octets(keyId(keys))),...extensions)))
   return new X509Certificate(seq(data,signatureAlgorithm,der(3,Buffer.from([0]),sign('sha256',data,ca.privateKey))))
 }
 const root=certificate(ca,issuer,90,[
   extension(19,seq(yes,integer(0)),true), // CA, path length 0
   extension(15,der(3,Buffer.from([2,4])),true) // keyCertSign
 ])
 const leaf=certificate(server,name('localhost'),89,[
   extension(35,seq(der(0x80,keyId(ca)))),
   extension(19,seq(),true),
   extension(15,der(3,Buffer.from([7,128])),true), // digitalSignature
   extension(37,seq(oid('2b06010505070301'))), // serverAuth
   extension(17,seq(der(0x82,Buffer.from('localhost')),...hosts.map(ip=>der(0x87,Buffer.from(ip.split('.').map(Number))))))
 ])
 return {key:server.privateKey.export({type:'pkcs8',format:'pem'}),cert:leaf.toString(),root:root.raw}
}

function save(file,data){
 const temp=file+'.'+randomBytes(12).toString('hex')+'.tmp'
 writeFileSync(temp,data,{mode:0o600,flag:'wx'})
 try{renameSync(temp,file)}catch(error){unlinkSync(temp);throw error}
}

export function ensureTls(directory,ips=[]){
 const hosts=[...new Set(['127.0.0.1',...ips])].sort()
 if(!hosts.every(isIPv4))throw Error('无效的 IPv4 地址')
 const id=createHash('sha256').update(hosts.join(',')).digest('hex').slice(0,12)
 const dir=resolve(directory,id)
 mkdirSync(dir,{recursive:true,mode:0o700})
 const keyPath=join(dir,'host.key'),certPath=join(dir,'host.pem'),caPath=join(dir,'FZU-LAN.cer')
 function check(){
   const key=readFileSync(keyPath),cert=readFileSync(certPath)
   const leaf=new X509Certificate(cert),issuer=new X509Certificate(readFileSync(caPath))
   const now=Date.now()
   if(!issuer.ca||leaf.ca||!issuer.verify(issuer.publicKey)||!leaf.checkIssued(issuer)||
      !leaf.checkPrivateKey(createPrivateKey(key))||!leaf.verify(issuer.publicKey)||
      !leaf.checkHost('localhost')||!hosts.every(ip=>leaf.checkIP(ip))||
      [leaf,issuer].some(c=>Date.parse(c.validFrom)>now||Date.parse(c.validTo)<now+day))throw Error('局域网证书需要更新')
   return {key,cert,keyPath,certPath,caPath,fingerprint:issuer.fingerprint256}
 }
 if([keyPath,certPath,caPath].every(existsSync))try{return check()}catch(error){
   if(error.code==='EACCES'||error.code==='EPERM')throw error
 }
 const {key,cert,root}=issue(hosts)
 save(keyPath,key)
 save(certPath,cert)
 save(caPath,root)
 return check()
}
