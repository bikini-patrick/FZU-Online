"""Create release files locally. No git, cloud, network or credential access."""
from pathlib import Path
import argparse, hashlib, re, os, json, zipfile, tempfile
ROOT=Path(__file__).resolve().parent.parent
DIST=ROOT/'dist'
RUNTIME=['LICENSE','server.mjs','package.json','package-lock.json','启动福大Online-V3.3.cmd',
 'lib','public','tools/https26.mjs','node_modules/ws','licenses','NOTICE.md','SECURITY.md','开始游戏.md']
SOURCE=['test','checks','model','community','docs','tools','.github','.gitattributes','.gitignore',
 'README.md','验证说明.md','V3.3体验指南.html','玩法图鉴.html','本机构建-V3.3.cmd','CONTRIBUTING.md','CODE_OF_CONDUCT.md']
SKIP={'work','local-data','.git','__pycache__','dist.sample','.idea','.vscode','.cache','.venv','local33'}
SAFE=set('.md .yml .txt .cmd .ps1 .json .mjs .js .ts .py .cpp .css .html .webp .svg .jpg .png .glb .gz .bin .blend .hdr .osm'.split())
SUSPECT=re.compile(rb'(?:-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|github_pat_\w{20,}|gh[opusr]_[a-zA-Z0-9]{30,}|(?-i:(?:AKIA|ASIA)[A-Z0-9]{16})|ssh-(?:ed25519|rsa) AAAA|[?&]token=[a-zA-Z0-9_\-]{24,}|[A-Z]:[\\/]Users[\\/](?!Public\b))',re.I)
def require(ok,desc):
 if not ok:raise ValueError(desc)
def group(name):
 if name.startswith('licenses/') or name in ('NOTICE.md','LICENSE'):return 'records'
 if name.startswith('node_modules/') or name=='public/qr.mjs':return 'dependencies'
 if name=='public/tracks.mjs':return 'campus-data'
 if name.endswith(('.osm','.svg','.gz','world.bin','nav.bin')) and name.startswith(('public/assets','model/')):return 'campus-data'
 if name.startswith('public/assets/') and name.endswith(('.jpg','.png')):return 'art'
 if name.endswith(('.jpg','.webp','.hdr','.png','.blend','.glb','.bin','.gz')):return 'visual-assets'
 if name.startswith('community/'):return 'community'
 if name.endswith(('.md','.html','.txt')):return 'documentation'
 return 'code'
def collect(roots):
 files={}
 def visit(p):
  name=p.relative_to(ROOT).as_posix()
  if p.name in SKIP or p.name.startswith(('failure-','.env')) or p.suffix in ('.log','.pyc','.tmp','.zip'):return
  require(not p.is_symlink() and not (hasattr(p,'is_junction') and p.is_junction()) and p.resolve().is_relative_to(ROOT),'外部链接 '+name)
  if p.is_dir():
   for f in sorted(p.iterdir()):visit(f)
   return
  require(p.is_file() and (p.suffix in SAFE or p.name in {'LICENSE','.gitignore','.gitattributes'}),'未列入白名单 '+name)
  require(not any(c in name for c in ':\r\n\\'),'异常名称')
  if p.suffix in {'.js','.ts','.mjs','.cmd','.ps1','.py','.json','.html','.md','.yml','.cpp','.css','.txt','.svg'}:
   require(not SUSPECT.search(p.read_bytes()),'发现疑似敏感内容，需人工检查 '+name)
  if p.suffix=='.osm':
   require(not re.search(rb'\b(?:uid|user|changeset|timestamp)=|k="(?:contact:[^"]+|phone|email)"',p.read_bytes()),'地图包含未处理的元数据')
  if name in files and files[name]==p:return
  require(name not in files,name)
  files[name]=p
 for entry in roots: visit(ROOT/entry)
 return files
def check_zip(path,label,expected):
 with zipfile.ZipFile(path) as z:
  listing=z.namelist()
  inv=json.loads(z.read('FILELIST.json'))
  require(inv.get('edition')==label and set(expected)==set(listing)-{'FILELIST.json'},'包型或文件不符')
  require(inv['status']=='v3.3.0','状态不符')
  require(sorted(listing)==sorted([x['file'] for x in inv['files']]+['FILELIST.json']),'归档目录不符')
  require(len(listing)==len(set(n.casefold() for n in listing)),'重复名称')
  for row in inv['files']:
   n=row['file']
   require(not n.startswith('/') and not any(s in SKIP|{'','.','..'} for s in n.split('/')) and not set(n)&set('\\:'),'非安全文件名')
   require(row['group']==group(n) and row['bytes']==expected[n].stat().st_size,'分组或大小不符 '+n)
   with expected[n].open('rb') as src:require(row['sha256']==hashlib.file_digest(src,'sha256').hexdigest(),'源文件已改变 '+n)
   with z.open(n) as h:digest=hashlib.file_digest(h,'sha256').hexdigest()
   require(digest==row['sha256'] and z.getinfo(n).file_size==row['bytes'],n)
  print('PASS',path.name,len(inv['files']),'files',path.stat().st_size,'bytes')
def main():
 cli=argparse.ArgumentParser()
 cli.add_argument('--bundle',action='store_true')
 cli.add_argument('--verify',action='store_true')
 cli.add_argument('--public-check',action='store_true')
 args=cli.parse_args()
 if args.public_check or args.bundle or args.verify:
  from rights33.audit import audit
  audit(public=args.public_check)
  if args.public_check:return
 require(not DIST.is_symlink() and DIST.resolve().parent==ROOT,'输出位置非法')
 for label,roots in [('game',RUNTIME),('source',RUNTIME+SOURCE)]:
  dest=DIST/('FZU-Online-v3.3.0-'+label+'.zip')
  files=collect(roots)
  if args.verify:
   expected=dest.with_suffix('.zip.sha256').read_text('utf8').strip()
   with dest.open('rb') as h:require(expected==hashlib.file_digest(h,'sha256').hexdigest()+'  '+dest.name,'归档摘要不符')
   check_zip(dest,label,files)
   if label=='source':
    from rights33.provenance import CATALOG,CANDIDATE
    require(dest.name==CANDIDATE,'archive references')
    with zipfile.ZipFile(dest) as src,zipfile.ZipFile(DIST/'FZU-Online-v3.3.0-game.zip') as game:
     require(src.read(CATALOG)==game.read(CATALOG),'campus catalog version mismatch')
     archive={r['file']:r['sha256'] for r in json.loads(src.read('FILELIST.json'))['files']}
     for row in json.loads(game.read(CATALOG))['files']:
      require(archive.get(row['path'])==row['sha256'],'source file missing '+row['path'])
     print('PASS matching data catalog in both packages')
   continue
  print(label,'approved paths',len(files))
  if not args.bundle:continue
  DIST.mkdir(exist_ok=True)
  if label=='source':
   import subprocess,sys
   subprocess.run([sys.executable,'-B',str(ROOT/'tools/sanitize33.py'),'--check'],cwd=ROOT,check=True)
  with tempfile.TemporaryDirectory(dir=DIST) as tmp:
   part=Path(tmp)/'candidate.zip'
   rows=[]
   with zipfile.ZipFile(part,'w',zipfile.ZIP_DEFLATED,compresslevel=2) as z:
    for n,p in sorted(files.items()):
     b=p.read_bytes()
     method=zipfile.ZIP_STORED if p.suffix in {'.png','.jpg','.webp','.gz','.blend'} else zipfile.ZIP_DEFLATED
     z.writestr(n,b,compress_type=method)
     rows.append(dict(file=n,bytes=len(b),group=group(n),sha256=hashlib.sha256(b).hexdigest()))
    z.writestr('FILELIST.json',json.dumps({'edition':label,'status':'v3.3.0','files':rows},ensure_ascii=False,indent=2).encode())
   check_zip(part,label,files)
   os.replace(part,dest)
   print(dest.name)
  with dest.open('rb') as h:digest=hashlib.file_digest(h,'sha256').hexdigest()
  dest.with_suffix('.zip.sha256').write_text(digest+'  '+dest.name+'\n',encoding='utf8')
if __name__=='__main__':main()
