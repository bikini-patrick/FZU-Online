import assert from 'node:assert/strict'
import {test} from 'node:test'
import {inviteUrls} from '../public/invite40.mjs'
test('邀请只显示房主广播的内网根地址，同网入口优先显示且去重',()=>{
 const lan='http://192.168.1.7:8094/',second='https://172.16.3.18:8453/'
 assert.deepEqual(inviteUrls([second,lan,second,'http://localhost:8094/','http://127.0.0.1/','http://172.32.1.1/','http://10.0.0.2.evil.invalid/',lan+'?key=a',lan+'#session',lan+'foo','ftp://10.1.1.1/','http://foo@10.1.1.1/','x'],lan.slice(0,-1)),[lan,second])
 assert.deepEqual(inviteUrls(undefined,'http://localhost:8094'),[])
})
