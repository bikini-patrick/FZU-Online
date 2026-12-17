"""Drop two obsolete relief overlays only. Leave all other triangle and UV indices intact."""
import gzip,hashlib,json
from pathlib import Path

ORIGINAL='aa945b46fba81bf95f9f174fce2c3237248b47442cc54a4d4449e5b1e2f4e7d2'
BLOCKS=((70976,492,'2ab0629fc17b175f797334aa3dbfbece96a1bf8cc4c5ac19c11ff4be07713f70'),
        (88407,50,'a4e6d0e780f1c850b9bd5a52175af6bb5e178667b319218e306f2b7d0fbb811c'))

def apply(root):
    path=root/'public/assets/world.bin'
    if root==Path(__file__).resolve().parents[2] or path.resolve()!=path or path.stat().st_nlink!=1:
        raise ValueError('Expected isolated stage')
    old=path.read_bytes()
    if hashlib.sha256(old).hexdigest()!=ORIGINAL:raise ValueError('Different base model')
    raw=bytearray(gzip.decompress(old[:8865074]))
    # Gate gold relief, then Jinjiang lettering. Keep neutral unrendered slots
    # instead of shifting every downstream batch and its baked UV binding.
    for offset,count,digest in BLOCKS:
        a,b=30*offset,30*(offset+count)
        if hashlib.sha256(raw[a:b]).hexdigest()!=digest:raise ValueError(offset)
        raw[a:b]=bytes(b-a)
    new=gzip.compress(bytes(raw),compresslevel=4,mtime=0)
    crc=int.from_bytes(new[-8:-4],'little')
    updated=new+old[8865074:]
    path.write_bytes(updated)
    sha=hashlib.sha256(updated).hexdigest()
    extra=len(new)-8865074
    for n in ('tools/bake23/bake.py','test/campus30.test.mjs','checks/look33.mjs',
              'test/lighting23.test.mjs','test/lighting29.test.mjs','tools/bake30/pack.py',
              'tools/bake29/pack.py','checks/scenery_bake.py','checks/spots22.py',
              'public/manifest29.mjs','public/manifest30.mjs','public/manifest33.mjs',
              'tools/bake30/coverage.json','public/world.mjs'):
        p=root/n
        s=p.read_text('utf8')
        if n=='public/world.mjs':
            a=s.index('const layout=')+len('const layout=')
            b=s.index('\n',a)
            layout=json.loads(s[a:b])
            if layout[0]!=['world.gz',0,8865074] or layout[-1][-1]!=len(old): raise ValueError('Layout changed')
            for row in layout:
                if row[1]:row[1]+=extra
                row[2]+=extra
            s=s[:a]+json.dumps(layout)+s[b:]
        else:
            s=s.replace('8865074',str(len(new))).replace('9165367',str(9165367+extra))
        s=s.replace(ORIGINAL,sha).replace('635698817',str(crc))
        p.write_text(s,encoding='utf8',newline='\n')
    p=root/'model/src/build_flight.py'
    s=p.read_text('utf8')
    # The exporter still takes a historical mesh as input, so filter before serialization.
    anchor="    payload['world.gz']=compress(bytes(packed))"
    if s.count(anchor)!=1:raise ValueError('Unknown export layout')
    code="""    # Private review export. All unaffected vertices keep their original UV indices.
    import hashlib
    for index,count,digest in %r:
        a,b=index*30,(index+count)*30
        if hashlib.sha256(packed[a:b]).hexdigest()!=digest:
            raise ValueError('Re-evaluate relief slots after changing the source scene')
        packed[a:b]=bytes(b-a)
""" % (BLOCKS,)
    p.write_text(s.replace(anchor,code+anchor),encoding='utf8',newline='\n')
    print('Localized overlay removal',sha,'unchanged parts and lightmap slots')
