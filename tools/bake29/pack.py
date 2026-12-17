"""Build lightmaps without mixing unrelated chart edges or baking in the sun."""
import argparse
import gzip
import hashlib
import json
import shutil
from tempfile import TemporaryDirectory
import zlib
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parent.parent / 'public'
OUT = PUBLIC / 'bakes29'
cv.setNumThreads(2)


def metadata(data):
    return dict(bytes=len(data), crc=zlib.crc32(data), sha=hashlib.sha256(data).hexdigest())


def extend(src, channels, size, blur, default):
    # Raw Blender pixels start at the bottom. Keep this order throughout;
    # WebGL uploads the first image row at v=0 without a vertical flip.
    data = src[:, :, :channels]
    valid = src[:, :, 3] > .5
    if not valid.any():
        return np.full((size[1], size[0], channels), default, dtype=np.float32)
    if not valid.all():
        _, labels = cv.distanceTransformWithLabels((~valid).astype('uint8'), cv.DIST_L2, 5, labelType=cv.DIST_LABEL_PIXEL)
        data = data[valid][labels-1]
    data = cv.GaussianBlur(data, (0, 0), blur, borderType=cv.BORDER_REPLICATE)
    if data.shape[:2] != size[::-1]:
        data = cv.resize(data, size, interpolation=cv.INTER_LINEAR)
    return data.reshape(size[1], size[0], channels)


def compose(work, ao_name, bounce_name):
    if (work / ao_name).samefile(work / bounce_name):
        raise ValueError('AO and indirect light need different inputs')
    ao = np.load(work / ao_name, mmap_mode='r')
    bounce = np.load(work / bounce_name, mmap_mode='r')
    charts = np.load(work / 'charts.npy')
    assert ao.shape == (4096,4096,4)
    assert bounce.shape in [(2048,2048,4),(4096,4096,4)]
    if np.array_equal(bounce[:, :, 0], bounce[:, :, 2]):
        raise ValueError("Expected a colour bounce pass, got identical red and blue channels")
    scale = bounce.shape[0]//2048
    atlas = np.zeros((4096,4096,4), dtype='uint8')
    atlas[:, :, 3] = 255
    occupancy = np.zeros((2048,2048), dtype=bool)
    totals = np.zeros((int(charts[:,4].max())+1,4), dtype='i8')
    for x,y,w,h,key in charts:
        assert 0<=x<x+w<=2048 and 0<=y<y+h<=2048 and w>=6 and h>=6
        assert not np.any(occupancy[y:y+h,x:x+w]), 'chart overlap'
        occupancy[y:y+h,x:x+w] = True
        src = ao[y*2:(y+h)*2,x*2:(x+w)*2]
        indirect = bounce[y*scale:(y+h)*scale,x*scale:(x+w)*scale]
        count = np.count_nonzero(src[:,:,3]>.5)
        totals[key] += [1, int(count>0), count, int((indirect[:,:,3]>.5).any())]
        size = (2*w,2*h)
        ambient = extend(src, 1, size, .83, .8)
        reflected = extend(indirect, 3, size, .8*scale, 0.)
        region = atlas[y*2:(y+h)*2, x*2:(x+w)*2]
        # Retain fine luminance transitions in WebP's separate alpha plane.
        region[:,:,3] = np.rint(16+239*np.clip(ambient[:,:,0],0,1)).astype('uint8')
        region[:,:,:3] = np.rint(255*np.sqrt(np.clip(reflected,0,1))).astype('uint8')
    assert min(totals[:,1] / totals[:,0]) > .965, totals
    assert min(totals[:,3] / totals[:,0]) > .965, totals
    if scale == 2:
        assert np.array_equal(ao[:,:,3]>.5,bounce[:,:,3]>.5), 'mismatched UV coverage'
    return atlas, totals.tolist()


def read_meta(folder=PUBLIC):
    src = (folder/'manifest29.mjs').read_text(encoding='utf8')
    return json.loads(src.split('=',1)[1])


def verify(folder=PUBLIC):
    out=folder/'bakes29'
    meta = read_meta(folder)
    assert hashlib.sha256((PUBLIC/'assets/world.bin').read_bytes()).hexdigest()==meta['world']
    for name, record in meta['files'].items():
        p = out / name
        assert metadata(p.read_bytes()) == record
        print(name,record['bytes'],'bytes')
        if name.endswith('.webp'):
            with Image.open(p) as im:
                expected=2048 if name=='hd.webp' else 4096
                assert im.size==(expected,expected) and im.mode=='RGBA'
                a=np.asarray(im)
                assert a[:,:,3].min()>=16 and a[:,:,3].max()==255
                assert a[:,:,:3].max()>40 and a[:,:,3].std()>20
    u=np.frombuffer(gzip.decompress((out/'uv.bin').read_bytes()),'<u2').reshape(-1,3,2)
    assert len(u)*3==sum(r[2] for r in meta['parts'])
    valid=(u>0).all(axis=(1,2))
    assert valid.sum()==meta['faces'] and not u[~valid].any()
    a,b,c=u[valid].astype(np.int64).transpose(1,0,2)
    assert np.all((b[:,0]-a[:,0])*(c[:,1]-a[:,1])!=(c[:,0]-a[:,0])*(b[:,1]-a[:,1]))
    print('PASS',meta['faces'],'receivers and',meta['charts'],'charts',meta['coverage'])


def build(args):
    work=args.work
    meta=json.loads((work/'layout.json').read_text(encoding='utf8'))
    world=(PUBLIC/'assets/world.bin').read_bytes()
    assert hashlib.sha256(world).hexdigest()==meta['world']
    atlas,coverage=compose(work,args.ao,args.indirect)
    meta['coverage']=coverage
    meta['meshCRC']=[int.from_bytes(world[end-8:end-4],'little') for end in (8857997,9158290)]
    OUT.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(prefix='.light-', dir=HERE) as tmp:
        stage=Path(tmp)
        out=stage/'bakes29'
        out.mkdir()
        shutil.copyfile(work/'uv.bin',out/'uv.bin')
        for name,data in [('hd',cv.resize(atlas,(2048,2048),interpolation=cv.INTER_AREA)),('ultra',atlas)]:
            Image.fromarray(data).save(out/(name+'.webp'),quality=86,method=3,exact=True)
        meta['files']={n:metadata((out/n).read_bytes()) for n in ['uv.bin','hd.webp','ultra.webp']}
        (stage/'manifest29.mjs').write_text('export const bakes29='+json.dumps(meta,separators=(',',':'))+'\n',encoding='utf8')
        verify(stage)
        for name in meta['files']:
            (out/name).replace(OUT/name)
        (stage/'manifest29.mjs').replace(PUBLIC/'manifest29.mjs')

    verify()


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--verify',action='store_true')
    cli.add_argument('--work',type=Path,default=HERE/'work')
    cli.add_argument('--ao',default='ao4096.npy')
    cli.add_argument('--indirect',default='indirect4096.npy')
    args=cli.parse_args()
    verify() if args.verify else build(args)

