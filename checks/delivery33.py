"""Verify both bundles before opening either; serve only extracted candidates."""
import json, os, ssl, subprocess, sys, tempfile, re, zipfile
from pathlib import Path
from urllib.request import build_opener, ProxyHandler, HTTPSHandler
from urllib.error import HTTPError
from threading import Thread
from queue import Queue

ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT/'tools'))
import release33 as release
def verify_player(directory):
 with tempfile.TemporaryDirectory(prefix='fzu-save-') as save:
  env=dict(os.environ,FZU_SAVE_DIR=save,FZU_PORT='0',FZU_TLS_PORT='0')
  for k in ('FZU_TLS_KEY','FZU_TLS_CERT','NODE_PATH'):env.pop(k,None)
  child=subprocess.Popen(['node','server.mjs','--lan-voice'],cwd=directory,env=env,
           stdout=subprocess.PIPE,stderr=subprocess.STDOUT,encoding='utf8',errors='replace')
  try:
   lines=Queue()
   def drain():
    for line in child.stdout:lines.put(line)
    lines.put(None)
   Thread(target=drain,daemon=True).start()
   urls={}
   while True:
    line=lines.get(timeout=22)
    if not line or 'Ctrl+C' in line:break
    m=re.search(r'(https?)://127\.0\.0\.1:\d+/',line)
    if m:urls[m[1]]=m[0]
   assert len(urls)==2, 'HTTP/HTTPS endpoints missing, check local OpenSSL'
   ca=next(Path(save).rglob('FZU-LAN.cer')).read_bytes()
   # Trust only this isolated test issuer, never install it on the system.
   context=ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
   context.load_verify_locations(cadata=ca)
   client=build_opener(ProxyHandler({}),HTTPSHandler(context=context))
   for scheme,url in urls.items():
    def get(path):
     with client.open(url+path,timeout=10) as r:return r.read()
    assert b'V3.3' in get('')
    assert json.loads(get('api/info'))['limit']==8
    for f in ('credits.html','community33.mjs','manifest33.mjs','bakes33/dorm/light.webp','assets/world.bin'):
     assert get(f)==(directory/'public'/f).read_bytes(),f
    for f in ('local-data/campus.json','model/data/fzu.osm','tools/https26.mjs','server.mjs','FILELIST.json'):
     try:get(f)
     except HTTPError as err:assert err.code==404,f
     else:raise AssertionError('non-public file served '+f)
    print('PASS',scheme,'startup, world and nearby map bytes, isolated files')
  finally:
   child.terminate()
   try:child.wait(timeout=5)
   except subprocess.TimeoutExpired:
    child.kill();child.wait()
   child.stdout.close()

if __name__=='__main__':
 if not __debug__:raise SystemExit('Run without -O')
 subprocess.run([sys.executable,'-B','tools/release33.py','--verify'],cwd=ROOT,check=True)
 for path in sorted(release.DIST.glob('FZU-Online-v3.3.0-*.zip')):
  if path.name not in ('FZU-Online-v3.3.0-game.zip','FZU-Online-v3.3.0-source.zip'):continue
  with tempfile.TemporaryDirectory(prefix='fzu-33-') as d:
   work=Path(d)/'福大 测试'
   with zipfile.ZipFile(path) as z:z.extractall(work)
   print(path.name,flush=True)
   verify_player(work)
   assert not (work/'local-data').exists()
   if (work/'model').is_dir():
    assert len(list(work.rglob('*.blend')))==8
    for cmd in [['node','tools/build33.mjs','--check'],[sys.executable,'-B','model/rebuild.py'],[sys.executable,'-B','tools/sanitize33.py','--check']]:
     subprocess.run(cmd,cwd=work,check=True)
 print('PASS isolated extraction and runtime checks')
