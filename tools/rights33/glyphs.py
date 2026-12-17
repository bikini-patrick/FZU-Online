"""Rebuild OFL-only standalone signage, excluding baked meshes. No font download."""
import base64
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
from PIL import ImageFont

SOURCE = Path(__file__).resolve().parents[2]
SETS = ['letters.json.gz','dial.gz','fascia.gz','gate.json.gz','baseline.gz','campus.json.gz','quads.gz']

def read(path):
    return json.loads(gzip.decompress(path.read_bytes()))

def write(path,obj):
    raw = json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode()
    path.write_bytes(gzip.compress(raw,mtime=0))

def transform(pieces, scale_x, scale_y, dx=0):
    for rings,tri in pieces:
        yield [[[[x*scale_x+dx,y*scale_y] for x,y in ring] for ring in rings],tri]

def encode(pieces):
    data = bytearray()
    for rings,faces in pieces:
        size = sum(map(len,rings))
        if not faces or not all(0<=i<size for t in faces for i in t):
            raise ValueError('Invalid face index')
        for ring in rings:
            data.extend(struct.pack('<H',len(ring)))
            for x,y in ring:
                data.extend(struct.pack('<hh',round(x*8192),round(y*8192)))
    return base64.b64encode(data).decode('ascii')

def apply(folder):
    root = Path(folder).resolve(strict=True)
    if root == SOURCE or root.name == 'FZU-Online-V3.3':
        raise ValueError('Please use a new staging directory')
    src,data = root/'model/src',root/'model/data'
    target = root/'public/lettering23.mjs'
    for path in [target, *(data/x for x in SETS)]:
        if path.resolve() != path or path.stat().st_nlink != 1:
            raise ValueError(str(path))
    sys.path.insert(0,str(SOURCE/'model/src'))
    from fonts33 import font33
    from letters import glyph
    env = dict(os.environ,FZU_FONT_HEI=font33('hei'),FZU_FONT_KAI=font33('kai'))
    for name in ('letters','dialtext','fascia'):
        subprocess.run([sys.executable,'-B',str(src/(name+'.py'))],check=True,env=env,cwd=root)
    letters = read(data/SETS[0])
    dial = read(data/SETS[1])
    font = ImageFont.truetype(font33('kai'),512)
    gate = {c:glyph(c,font) for c in '明德至诚博学远志'}
    # Plain type, not a trace of an emblem, autograph, or a carved wall.
    gate['logo'] = [piece for j,c in enumerate('福州大学')
                    for piece in transform(letters[c],1.90,2.16,(j-1.5)*1.94)]
    write(data/SETS[3],gate)
    # Old planning files have a separate inscription in pixel coordinates.
    inscription = [piece for j,c in enumerate('福州大学')
                   for piece in transform(letters[c],274.,274.,(j-1.5)*274.)]
    for name in SETS[4:]:
        d = read(data/name)
        if 'inscription' not in d: raise ValueError(name)
        d['inscription'] = inscription
        write(data/name,d)
    combined = {**letters,**{k:v for k,v in dial.items() if k!='cut'},'gate':gate['logo']}
    original = target.read_text('utf8')
    if set(re.findall(r"^  '([^']+)':",original,re.M)) != set(combined):
        raise ValueError('Unexpected atlas keys')
    fn = original[original.index('export function traceGlyph'):]
    table = '\n'.join("  '%s':'%s'," % (k,encode(v)) for k,v in combined.items())
    header = ('// Qishan Sign Forms · path data only · SIL OFL 1.1\n'
              '// See credits.html for original copyright, terms and modification notes.\n')
    target.write_text(header+'const paths={\n'+table+'\n}\n'+fn,encoding='utf8',newline='\n')
    rows = [(data/name) for name in SETS]+[target]
    return {p.relative_to(root).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in rows}

if __name__=='__main__':
    import tempfile,shutil
    with tempfile.TemporaryDirectory() as d:
        out = Path(d)
        for name in ['model/src','licenses/fonts']:
            shutil.copytree(SOURCE/name,out/name)
        for name in ['public/lettering23.mjs',*('model/data/'+x for x in SETS)]:
            (out/name).parent.mkdir(exist_ok=True,parents=True)
            shutil.copyfile(SOURCE/name,out/name)
        for name,expect in apply(out).items():
            if hashlib.sha256((SOURCE/name).read_bytes()).hexdigest()!=expect:
                raise ValueError('Not the same OFL build: '+name)
        print('PASS 8 rebuilt OFL files')
