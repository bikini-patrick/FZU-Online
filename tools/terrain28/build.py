"""Generate deterministic periodic physical surface fields. No photos or downloads.
Usage: python -B tools/terrain28/build.py [--verify]
Requires numpy, opencv-python and pillow with WebP support.
"""
import sys
from pathlib import Path
import numpy as np
import cv2 as cv
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / 'public' / 'packs28'
N = 1920                     # 2048 with a 64px wrap gutter on all sides
rng = np.random.default_rng(681731)
cv.setNumThreads(2)


def noise(cells, rows=None):
    """Periodic interpolated Gaussian noise, independent along both axes."""
    step = N // cells
    sy = N // (rows or cells)
    assert step*cells == sy*(rows or cells) == N
    sample = np.pad(rng.standard_normal((rows or cells,cells),dtype=np.float32),2,'wrap')
    if step == 1 and sy == 1:
        return sample[2:-2,2:-2]
    return cv.resize(sample,None,fx=step,fy=sy,interpolation=cv.INTER_CUBIC)[2*sy:-2*sy,2*step:-2*step]


def blur(a,sigma):
    pad = int(sigma*4+1)
    return cv.GaussianBlur(np.pad(a,pad,'wrap'),(0,0),sigma)[pad:-pad,pad:-pad]


def clip(a):
    return np.clip(a,0,1)


def mix(p,q,a):
    return p+(q-p)*a


def material(height, pigment, roughness, power):
    """RG = tangent-space normal XY; B = pigment times cavity; A = roughness.
    Only local changes in relief affect occlusion. No baked-in sun direction.
    """
    h = blur(height,.76)
    dx = np.roll(h,1,axis=1)-np.roll(h,-1,axis=1)
    dy = np.roll(h,1,axis=0)-np.roll(h,-1,axis=0)
    scale = power/np.sqrt(1+power**2*(dx*dx+dy*dy))
    cavity = clip(.52*(blur(h,3.3)-h)+.31*(blur(h,9.7)-h))
    pack = np.empty((N,N,4),dtype=np.uint8)
    pack[:,:,0] = 127.5+127*dx*scale
    pack[:,:,1] = 127.5+127*dy*scale
    pack[:,:,2] = 255*clip(pigment*(1.-.48*cavity))
    # Quantization lets WebP's lossless alpha channel compress broad material changes.
    pack[:,:,3] = 8*np.rint(31*np.clip(roughness+.14*cavity,.29,1))
    return np.pad(pack,((64,64),(64,64),(0,0)),'wrap')


def stone():
    """Bands of cut sandstone, inclusions and narrow silica streaks."""
    v = np.arange(N,dtype=np.float32)[:,None]
    fine = noise(N)
    bands = noise(24,192)+.52*noise(120,480)
    aggregate = noise(640)
    crystals = clip((aggregate-1.18)*1.6)-clip((-aggregate-1.1)*1.6)
    vein = clip(1-np.abs(np.sin(v*(np.pi/192)+noise(6,16)*1.09+.21*noise(24,80)+.055*noise(80,160)))*9)
    line = noise(6,48)
    pores = clip((noise(320)-1.31)*1.9)
    return material(.29*crystals+.088*bands+.091*fine-.56*pores+.07*line,
                    .515+.15*crystals+.032*bands+.018*line+.044*fine-.142*pores+.068*vein,
                    .69+.035*line+.03*bands+.042*pores,1.95)


def pavement():
    """Aggregate in a slightly worn asphalt binder with fine cracks."""
    chips = noise(320)*.79+noise(640)*.44+noise(960)*.33
    gravel = clip((chips-.23)*2.1)
    weak = noise(8)
    fissure = clip(1.-np.abs(noise(12,6)+.19*noise(30)+.079*noise(80)+.022*noise(240))*34)
    fissure *= clip(.5+weak)*clip(.63+noise(24))
    pits = clip((-chips-1.1)*1.25)
    mean = noise(15)+.41*noise(48)
    return material(.35*gravel+.13*chips-.43*pits+.105*noise(N)-.87*fissure,
                    .457+.135*gravel+.026*chips+.052*noise(N)-.29*fissure+.031*mean,
                    .805-.08*gravel+.047*mean+.052*weak,1.38)


def slabs():
    """Ground granite. Staggered 90 × 45 cm pieces with chipped bevels."""
    y,x = np.ogrid[:N,:N]
    footprint = 480
    variation = noise(120)*.8+noise(640)*.32
    xx = (x+((y//240)%2)*240)%N
    yy = (y//240)
    grain = noise(960)
    value = rng.uniform(-1,1,(8,4)).astype(np.float32)[yy,xx//480]
    seam = np.minimum(np.minimum(xx%480,479-xx%480),np.minimum(y%240,239-y%240)).astype(np.float32)
    seam += variation*.61
    solid = clip((seam-.87)*.52)
    bevel = clip((seam-1.2)/3.5)
    pores = clip((-noise(480)-1.22)*1.4)
    mottles = noise(16)+.75*noise(48)+.39*noise(160)
    stone = .523+.043*value+.066*grain+.047*noise(N)+.021*mottles-.19*pores
    return material(.41*solid+.71*bevel-.39*pores+.11*grain+.076*noise(N)+.09*value,
                    mix(.19+.025*grain,stone,solid),
                    .535+.097*value+.028*mottles+.32*(1-bevel),1.22)


def lawn():
    """Baked relief from blades of differing heights with occasional dry tufts."""
    field=np.zeros((N,N),np.float32)
    angle=noise(8)*.62
    # Rasterize continuous tapered blade profiles, wrapping both coordinates.
    for size in (37,26,17):
        x,y=rng.integers(0,N,(2,46500))
        a=angle[y,x]+rng.normal(0,1.05,len(x))
        length=rng.uniform(.58,1.37,len(x))*size
        height=rng.uniform(.18,.98,len(x)).astype(np.float32)
        bend=rng.normal(0,.54,len(x))
        for j in range(0,size):
            t=j/size
            r=length*t
            c,s=np.cos(a+bend*t),np.sin(a+bend*t)
            for m in (-1,0,1):
                i=(x+c*r-m*s*(1.-t*t)).astype(np.int32)%N
                k=(y+s*r+m*c*(1.-t*t)).astype(np.int32)%N
                np.maximum.at(field,(k,i),height*(.37+.63*t)*(1-.21*abs(m)))
    overall=noise(8,16)+.53*noise(24)
    crown=blur(field,.64)
    return material(1.8*crown+.29*noise(160)+.065*noise(N),
                    .326+.54*crown+.039*overall+.05*noise(640)+.037*noise(N),
                    .83-.128*crown+.033*overall,1.48)


def atlas():
    image=np.empty((4096,4096,4),dtype=np.uint8)
    for j,gen in enumerate([stone,pavement,slabs,lawn]):
        top,left=(j//2)*2048,(j%2)*2048
        print(gen.__name__,flush=True)
        image[top:top+2048,left:left+2048]=gen()
    return image


def verify():
    for tier,side in [('hd',2048),('ultra',4096)]:
        path=OUT/tier/'terrain.webp'
        with Image.open(path) as img:
            assert img.size==(side,side) and img.mode=='RGBA'
            data=np.asarray(img)
        n=side//2
        for j in range(4):
            y,x=(j//2)*n,(j%2)*n
            tile=data[y:y+n,x:x+n]
            assert tile[::4,::4].std((0,1)).min()>4
            # Check periodic border alignment with a tolerance for WebP's quantization.
            pad=n//32
            for a in [tile,tile.transpose(1,0,2)]:
                err=np.abs(a[:pad].astype(float)-a[-2*pad:-pad].astype(float))
                assert err.mean()<5,(path,err.mean())
        print(tier,img.size,path.stat().st_size,'bytes, 4 wrapped RGBA fields')


if __name__=='__main__':
    if '--verify' not in sys.argv:
        full=atlas()
        for tier,data,q in [('hd',cv.resize(full,(2048,2048),interpolation=cv.INTER_AREA),87),
                            ('ultra',full,86)]:
            dest=OUT/tier/'terrain.webp'
            dest.parent.mkdir(exist_ok=True,parents=True)
            Image.fromarray(data).save(dest,quality=q,method=4)
    verify()
