"""Offline evidence and distribution checks. No upload or legal approval."""
from pathlib import Path
import hashlib,json,sys,re
from html import escape
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
from release33 import RUNTIME,SOURCE,collect,require
from rights33.tone import table
from rights33.provenance import inspect as inspect_campus, ORIGINAL

INDEX='docs/rights-index.json'
GROUPS={'original-assets','dependencies','environment','outlines','colour','code','bpy','campus-data','map-review','identity','visual-assets','art','documentation','community','records'}
def load(p):return json.loads((ROOT/p).read_text('utf8'))
def digest(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def scopes(n,bpy,materials):
    if n=='public/qr.mjs' or n.startswith('node_modules/'):return ['dependencies']
    if n in ORIGINAL:return ['original-assets']
    if n in ('docs/演示图索引.json','docs/演示图复核.md'):return ['documentation','records']
    if n=='docs/校园资料来源.md':return ['identity','campus-data','documentation']
    if n.startswith('licenses/campus/'):return ['records','campus-data'] if n not in ('licenses/campus/art.md','licenses/campus/postcards.json') else ['records','art']
    if n in materials:return ['environment']
    if n.startswith('licenses/') or n in ('NOTICE.md','LICENSE'):return ['records']
    if n=='public/assets/campus.png':return ['art','visual-assets']
    if n=='public/lettering23.mjs':return ['outlines','code']
    if n in ('public/community33.mjs','public/fields26.mjs'):return ['code','campus-data']
    if n in ('public/assets/agx.bin','public/assets/daylight33.bin'):return ['colour']
    if n.startswith('model/data/') and n.split('/')[-1] in ('dial.gz','fascia.gz','gate.json.gz','letters.json.gz'):
        return ['outlines']
    if n in bpy:return ['bpy','campus-data'] if n.startswith('model/src/') else ['bpy']
    if n in ('public/sky.mjs','public/landscape.mjs','public/indoors.mjs'):return ['colour','code']
    if n.startswith('community/') or n.startswith('.github/'):
        return ['community','campus-data'] if n.endswith('.json') or n=='community/data.js' else ['community']
    if n.startswith('model/data/') or n.startswith('model/output/') or n.endswith('.blend') or n in ('public/tracks.mjs','public/assets/nav.bin','public/assets/map.svg','public/assets/world.bin','public/assets/landscape.bin'):
        g=['campus-data','map-review']
        if n.endswith(('.blend','world.gz','world.bin')):g+=['identity','visual-assets']
        if n.endswith(('quads.gz','baseline.gz','campus.json.gz')):g+=['outlines']
        if n=='public/tracks.mjs':g+=['code']
        return g
    if n.endswith(('.jpg','.png','.svg','.webp','.bin','.glb','.hdr','.gz')):
        if n.startswith('public/assets/') and n.endswith('.jpg'):return ['identity','visual-assets','art']
        if n.startswith(('checks/','tools/')):return ['documentation','identity','visual-assets']
        if n.startswith('public/bakes'):return ['campus-data','visual-assets']
        return ['visual-assets']
    if n.endswith(('.html','.md','.txt')):return ['documentation']
    if n.startswith('model/src/'):return ['code','campus-data']
    return ['code']

def snapshot():
    runtime=collect(RUNTIME)
    files=collect(RUNTIME+SOURCE)
    sw=load('licenses/software/evidence.json')
    expected={'node_modules/ws/'+k:v for k,v in sw['npm']['ws']['filesSha256'].items()}
    expected['public/qr.mjs']=sw['public/qr.mjs']['sha256']
    require({n for n in files if n.startswith('node_modules/')}==set(expected)-{'public/qr.mjs'},'unexpected dependency')
    lock=load('package-lock.json')['packages']
    require(set(lock)=={'','node_modules/ws','node_modules/qrcode-generator'},'Review new dependencies')
    for name,d in sw['npm'].items():
        row=lock['node_modules/'+name]
        require(row['version']==d['version'] and row['integrity']==d['integrity'],'lock '+name)
    for name,info in sw['notices'].items():expected['licenses/software/'+name]=info['sha256']
    materials={row['file']:row['sha256'] for row in load('licenses/polyhaven.json')['assets']}
    require(len(materials)==9,'incomplete Poly Haven register')
    expected.update(materials)
    for info in load('licenses/fonts/sources.json').values():
        expected['licenses/fonts/'+info['notice']]=info['notice_sha256']
    bpy=set(sw['directBlenderAPIImports'])
    require(len(bpy)==12 and bpy.issubset(files),'missing Blender import')
    import ast
    actual=set()
    for name,path in files.items():
        if not name.endswith('.py'):continue
        for node in ast.walk(ast.parse(path.read_text('utf-8-sig'),filename=name)):
            mods=[v.name for v in node.names] if isinstance(node,ast.Import) else [node.module or ''] if isinstance(node,ast.ImportFrom) else []
            if any(m.split('.')[0] in ('bpy','mathutils') for m in mods):actual.add(name)
    require(actual==bpy,'Blender imports changed '+str(actual^bpy))
    for name in bpy:
        require('SPDX-License-Identifier: GPL-3.0-or-later' in files[name].read_text('utf8')[:160]
                and name in files['licenses/decisions/bpy.md'].read_text('utf8'),'Blender license '+name)
    expected['licenses/project/GPL-3.0.txt']='fb981668c18a279e285fc4d83fba1e836cc84dd4daa73c9697d3cfd2d8aca6e0'
    expected['licenses/project/CC-BY-4.0.txt']='9ba9550ad48438d0836ddab3da480b3b69ffa0aac7b7878b5a0039e7ab429411'
    require(len([n for n in files if n.endswith('.blend')])==8, 'incomplete Blender scenes')
    require(all(p.stat().st_size>1024 for n,p in files.items() if n.endswith('.blend')), 'restore Git LFS content')
    require(all(len([n for n in runtime if n.startswith('public/'+k+'/')])==count
                for k,count in [('bakes29',3),('bakes30',7),('bakes33',8),('rooms30',9)]),'baked assets incomplete')
    require(all(n in runtime for n in ('public/assets/world.bin','public/assets/nav.bin','public/assets/map.svg','public/tracks.mjs')), 'missing campus')
    require('model/data/fzu.osm' in files and 'model/rebuild.py' in files, 'missing campus source')

    ready='licenses/review.json' in files
    if ready:
        review=load('licenses/review.json')
        require(set(review)=={'public/'+n+'.mjs' for n in ('lettering23','sky','landscape','indoors','world','client')}|
            {'model/data/'+n for n in ('letters.json.gz','dial.gz','gate.json.gz','fascia.gz','baseline.gz','quads.gz','campus.json.gz')}|
            {'public/assets/daylight33.bin','public/assets/world.bin'},'incomplete replacement inventory')
        require('public/assets/agx.bin' not in files and 'tools/agx23.py' not in files,'old LUT')
        require(files['public/assets/daylight33.bin'].read_bytes()==table(),'daylight table')
        expected.update(review)
    else:
        require('public/assets/daylight33.bin' not in files and 'public/assets/agx.bin' in files,'invalid build type')
    for n,d in expected.items():
        require(n in files and digest(files[n])==d,'unverified input '+n)
    credit=files['public/credits.html'].read_text('utf8')
    require('credits.html' in files['public/index.html'].read_text('utf8') and 'OpenStreetMap contributors' in credit
            and 'opendatacommons.org/licenses/odbl/1-0/' in credit,'map credit')
    for n in expected:
        if (n.endswith('-MIT.txt') and 'hash-without' not in n) or (ready and n.endswith('-OFL.txt')):
            require(escape(files[n].read_text('utf8')) in credit,'missing browser notice '+n)
    require('bikini-Patrick' in credit and 'creativecommons.org/licenses/by/4.0/' in credit
            and escape(files['LICENSE'].read_text('utf8')) in credit, 'missing project credit')
    require('licenses/project/TERMS.md' in files and 'MIT License' in files['LICENSE'].read_text('utf8'), 'missing terms')
    inspect_campus(files)
    records=[]
    for n,p in sorted(files.items()):
        if n==INDEX:continue
        groups=scopes(n,bpy,materials)
        require(groups and set(groups)<=GROUPS,'category '+n)
        records.append(dict(path=n,player=n in runtime,scope=groups,sha256=digest(p)))
    return with_scope_digests(records,'review' if ready else 'original')

def with_scope_digests(records,edition):
    # Decisions and their registry refer to these digests. Exclude their own
    # metadata to avoid a self-reference. The records decision covers all groups.
    scope={}
    for group in sorted(GROUPS):
        rows=[(i['path'],i['player'],i['scope'],i['sha256']) for i in records
              if (group=='records' or group in i['scope'] or i['path']=='licenses/project/TERMS.md')
              and i['path']!='docs/rights.json' and not i['path'].startswith('licenses/decisions/')]
        scope[group]=hashlib.sha256(json.dumps([edition,group,rows],separators=(',',':')).encode()).hexdigest()
    return {'edition':edition,'scope_sha256':scope,'files':records}

def approved(g,key,data):
    name='licenses/decisions/'+key+'.md'
    p=ROOT/name
    return (g['status']=='cleared' and name in g['evidence'] and p.is_file()
            and g.get('approval_sha256')==digest(p)
            and g.get('approval_scope_sha256')==data['scope_sha256'][key])

def audit(update=False,public=False):
    data=snapshot()
    groups=load('docs/rights.json')
    require(set(groups)==GROUPS,'missing scope')
    for key,g in groups.items():
        require(g.get('status') in ('verified','review-only','pending','cleared') and g.get('evidence'),'missing evidence '+key)
        for n in g['evidence']:
            p=ROOT/n
            require(n in {i['path'] for i in data['files']} and p.is_file(),'unlisted evidence '+n)
    if update:
        (ROOT/INDEX).write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n',encoding='utf8',newline='\n')
    else:require(load(INDEX)==data,'Inventory changed. Review sources before refreshing docs/rights-index.json')
    print('PASS offline audit',data['edition'],len(data['files']),'indexed + inventory itself,',
          sum(i['player'] for i in data['files']),'player files')
    if not public:return
    pending=[]
    if data['edition']!='review':pending.append('原版旧字形、色表与着色器')
    for k,g in groups.items():
        if k in ('environment','dependencies') and g['status']=='verified':continue
        if k in ('colour','outlines') and data['edition']=='review' and g['status']=='review-only':continue
        if not approved(g,k,data):pending.append(k)
    if not (ROOT/'licenses/project/TERMS.md').is_file():pending.append('缺权利人确认的最终条款')
    if pending:raise SystemExit('未放行 — '+'、'.join(pending))
    print('记录完整。仍需人工核对外部证据、数据提供方式、最终许可与实际包。此工具不会发布。')

if __name__=='__main__':
    if sys.argv[1:] not in ([],['--refresh']):raise SystemExit('Use --refresh only after review')
    audit('--refresh' in sys.argv)
