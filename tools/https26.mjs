// One local issuer per address set. Remove the ephemeral signing key after issuing a single leaf.
import {createHash,generateKeyPairSync,randomBytes,X509Certificate,createPrivateKey} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,existsSync,unlinkSync} from 'node:fs'
import {isIPv4} from 'node:net'
import {resolve,join} from 'node:path'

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
   if(!leaf.checkPrivateKey(createPrivateKey(key))||!leaf.verify(issuer.publicKey)||
      !hosts.every(ip=>leaf.checkIP(ip))||Date.parse(leaf.validTo)<Date.now()+86400000)throw Error('局域网证书需要更新')
   return {key,cert,keyPath,certPath,caPath,fingerprint:issuer.fingerprint256}
 }
 if([keyPath,certPath,caPath].every(existsSync))try{return check()}catch{}
 const temporary=join(dir,'issue-'+randomBytes(12).toString('hex')+'.key')
 const run=(args,input)=>{
   writeFileSync(temporary,input,{mode:0o600,flag:'wx'})
   try{
   const proc=spawnSync('openssl',args.map(k=>k==='-'?temporary:k),{cwd:dir,windowsHide:true})
   if(proc.error||proc.status!==0)throw Error(proc.error?.message||proc.stderr.toString().slice(-320))
   return proc.stdout
   }finally{unlinkSync(temporary)}
 }
 writeFileSync(join(dir,'local.cnf'),'[req]\ndistinguished_name=dn\n[dn]\n[host]\nsubjectAltName=DNS:localhost,'+hosts.map(v=>'IP:'+v).join(',')+'\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n')
 const signing=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'})
 const req=['req','-config','local.cnf','-sha256','-new']
 run([...req,'-x509','-days','90','-key','-','-subj','/CN=FZU LAN '+id,'-addext','basicConstraints=critical,CA:TRUE,pathlen:0','-addext','keyUsage=critical,keyCertSign','-out','issuer.pem'],signing)
 const key=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'})
 run([...req,'-key','-','-subj','/CN=localhost','-out','host.csr'],key)
 const cert=run(['x509','-req','-in','host.csr','-CA','issuer.pem','-CAkey','-','-set_serial','0x'+randomBytes(16).toString('hex'),'-extfile','local.cnf','-extensions','host','-days','89','-sha256'],signing)
 writeFileSync(keyPath,key,{mode:0o600})
 writeFileSync(certPath,cert)
 writeFileSync(caPath,new X509Certificate(readFileSync(join(dir,'issuer.pem'))).raw)
 return check()
}
