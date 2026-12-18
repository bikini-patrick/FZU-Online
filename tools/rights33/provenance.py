"""Local provenance checks for the campus package. Never contact a remote host."""
import hashlib, json, sys
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
CATALOG = 'licenses/campus/files.json'
ODBL = '77d2692c3d64efdd4db18dce2407699baf62930e2b50d6e5ed90b48acf16b7c1'
CREDIT = '© OpenStreetMap contributors'
LICENSE = 'https://opendatacommons.org/licenses/odbl/1-0/'
sys.path.insert(0,str(ROOT/'tools'))
from release33 import ARCHIVES, SOURCE_URL
CANDIDATE = ARCHIVES['source']
SCREENSHOTS = 'docs/演示图索引-v4.0.0.json'
ORIGINAL = {'public/assets/students25.glb'}
for tier in ('standard', 'hd', 'ultra'):
    ORIGINAL.update('public/packs28/'+tier+'/'+f for f in ('actor.webp','students.glb'))
ORIGINAL.update('public/packs28/'+tier+'/terrain.webp' for tier in ('hd','ultra'))
ORIGINAL.update('public/rooms30/'+k+'.bin' for k in
                ('class','dorm','food','foyer','gallery','mart','stacks','study','tea'))

def check(value, message):
    if not value:
        raise ValueError(message)

def file_sha(p):
    with p.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

def census(path):
    doc = ET.parse(path).getroot()
    check(doc.get('license','').replace('http://','https://') == LICENSE,'OSM license')
    check(doc.get('attribution','').endswith('openstreetmap.org/copyright'),'OSM attribution')
    rows = [e for e in doc if e.tag in {'node','way','relation'}]
    counts = Counter(e.tag for e in rows)
    keys = Counter()
    paired = Counter()
    for e in rows:
        check(not set(e.attrib).intersection({'uid','user','changeset','timestamp'}),'OSM metadata')
        tags = {t.get('k','').lower():t.get('v','') for t in e.findall('tag')}
        check(not any(k.startswith('contact:') or k in {'phone','email','mobile','wechat','qq',
                  'fax','addr:housenumber','contact'} for k in tags),'OSM contact or house number')
        keys.update(tags.keys())
        if 'surface' in tags and 'highway' in tags:
            paired[tags['highway']] += 1
    return {'counts':dict(counts),'tags':{k:keys[k] for k in
            ('highway','surface','lanes','maxspeed','building:levels','website')},
            'surface_by_highway':dict(sorted(paired.items()))}

def category(n, cc0):
    if n in ORIGINAL:
        return 'CC-BY-4.0-original'
    if n == 'model/data/fzu.osm':
        return 'ODbL-1.0-extract'
    if n.startswith('model/'):
        if n in cc0:
            return 'CC0-environment'
        if n.startswith('model/src/') or n.endswith(('.py','.txt','.md')):
            return 'rebuild-source'
        return 'campus-intermediate'
    if n.startswith('public/assets/') or n.startswith('public/bakes') or n.endswith('.blend'):
        return 'game-assets'
    if n.startswith('community/places/') or n in ('public/tracks.mjs','public/community33.mjs',
                'public/fields26.mjs','public/manifest29.mjs','public/manifest30.mjs',
                'public/manifest33.mjs','public/packs28/manifest.mjs'):
        return 'routes-and-manifests'
    return None

def catalog(files):
    results = []
    register = json.loads(files['licenses/polyhaven.json'].read_text('utf8'))
    cc0 = {row['file']: row['sha256'] for row in register['assets']}
    check(register['license']=='CC0-1.0' and len(cc0)==9 and set(cc0)<=set(files),
          'review environment register')
    check(file_sha(files['licenses/polyhaven.json'])=='a6cb2247740021f52ba93168e099a22b3d4c7b3986e85b3e498680afb88f64dd',
          'review environment provenance before changing CC0 designations')
    for n,p in sorted(files.items()):
        group = category(n, cc0)
        if group:
            sha=file_sha(p)
            if n in cc0:
                check(sha==cc0[n], 'unverified CC0 asset '+n)
            results.append(dict(path=n,group=group,bytes=p.stat().st_size,sha256=sha))
    check(ORIGINAL.issubset(files),'missing original game assets')
    check(len([r for r in results if r['path'].endswith('.blend')])==8,'eight edit scenes required')
    check(all(n in files for n in ('model/rebuild.py','model/src/build_map.py',
          'model/data/quads.gz','model/data/campus.json.gz','model/data/walk.bin.gz',
          'model/output/world.gz','public/tracks.mjs','public/assets/map.svg',
          'public/assets/world.bin','public/assets/nav.bin')),'incomplete data offer')
    return {'edition':'FZU-Online 4.0 LAN','source_archive':CANDIDATE,'source_url':SOURCE_URL,
            'description':'同版配对目录。内含混合来源，分类仅用于定位，请查分项条款。',
            'attribution':CREDIT,'license_for_osm':LICENSE,
            'osm':census(files['model/data/fzu.osm']),
            'counts':dict(Counter(r['group'] for r in results)),'files':results}

def lan_screenshots(files, refresh=False):
    # Keep the original screenshot record intact, including its historic method.
    result=json.loads(files[SCREENSHOTS].read_text('utf8'))
    names={'docs/v40/refined/'+n for n in ('desk.jpg','female.png','gate.jpg','landscape.jpg',
           'male.png','mobile.jpg','mobileGame.jpg','motion.png','passport.jpg','wardrobe.jpg')}
    pictures={n for n in files if n.startswith('docs/') and n.lower().endswith(('.jpg','.jpeg','.png','.webp'))}
    check(result['edition']=='v4.0.0-lan' and len(result['files'])==len(names)
          and {r['path'] for r in result['files']}==pictures==names,'LAN screenshot coverage')
    for row in result['files']:
        n=row['path']
        sha=file_sha(files[n])
        if refresh:
            from PIL import Image
            with Image.open(files[n]) as im:
                im.load()
                check(not im.getexif() and not im.info.get('xmp'),'review screenshot metadata '+n)
                row.update(sha256=sha,width=im.width,height=im.height)
        check(row['sha256']==sha,'review LAN screenshot '+n)
    return result

def inspect(files):
    def load(n):return json.loads(files[n].read_text('utf8'))
    check(file_sha(files['licenses/campus/ODbL-1.0.txt'])==ODBL,'ODbL source text changed')
    check(load(CATALOG)==catalog(files),'campus provenance differs, review before refreshing')
    docs=load('docs/演示图索引.json')['files']
    images={n for n in files if n.startswith('checks/') and n.lower().endswith(('.jpg','.jpeg','.png','.webp'))}
    check(len(docs)==len(images)==338 and {r['path'] for r in docs}==images,'historical screenshot coverage')
    for row in docs:
        check(row['sha256']==file_sha(files[row['path']]),'review screenshot '+row['path'])
    lan_screenshots(files)
    cards=load('licenses/campus/postcards.json')
    check(set(cards)=={'public/assets/'+k+'.jpg' for k in ('gate','jinjiang','avenue','library')},'postcards')
    for n,r in cards.items():
        check(file_sha(files[n])==r['sha256'] and len(r['source_sha256'])==64,'postcard '+n)
    landing=files['public/assets/campus.png'].read_bytes()
    check(b'c2pa.created' in landing and b'gpt-image' in landing,'missing image origin markers')
    credit=files['public/credits.html'].read_text('utf8')
    for n in ('NOTICE.md','licenses/campus/README.md','public/credits.html'):
        text=files[n].read_text('utf8')
        check(SOURCE_URL in text and '/download/v3.3.0/' not in text,'archive URL '+n)
    check('V4.0' in credit and 'licenses/campus/files.json' in credit and '生成' in credit,'archive reference')
    check('openstreetmap.org/copyright' in files['public/client.mjs'].read_text('utf8')
          and 'OpenStreetMap' in files['public/index.html'].read_text('utf8'),'map attribution')
    page=files['licenses/campus/map.html'].read_text('utf8')
    check(CREDIT in page and LICENSE in page and '../../public/assets/map.svg' in page,'standalone map attribution')

if __name__=='__main__':
    from release33 import collect, SOURCE, RUNTIME
    files=collect(RUNTIME+SOURCE)
    if sys.argv[1:]==['--refresh-screenshots']:
        data=lan_screenshots(files,refresh=True)
        files[SCREENSHOTS].write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',
                                       encoding='utf8', newline='\n')
        print('Updated LAN screenshot hashes only. Run --refresh-catalog and audit.py --refresh after review.')
        sys.exit(0)
    if sys.argv[1:]==['--refresh-catalog']:
        (ROOT/CATALOG).write_text(json.dumps(catalog(files),ensure_ascii=False,indent=2)+'\n',
                                  encoding='utf8', newline='\n')
        files[CATALOG]=ROOT/CATALOG
    elif sys.argv[1:]:
        raise SystemExit('Use --refresh-catalog or --refresh-screenshots only for a reviewed source update.')
    inspect(files)
    print('PASS campus files, 18 original assets, 338 historical + 10 LAN screenshots, 4 postcards and notices')
