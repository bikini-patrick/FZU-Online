"""Tileable micro-normal/occlusion/roughness atlas. CPU only, no imported photographs."""
from pathlib import Path
import numpy as np, cv2
from PIL import Image
from math import pi
root=Path(__file__).resolve().parents[2] / 'public/packs28'
def make(n,kind):
    rng=np.random.default_rng(568+kind)
    x=np.arange(n,dtype='float32')[None,:]/n
    y=x.T
    def noise(w,h=0):
        a=rng.normal(0,1,(h or w,w)).astype('float32')
        return cv2.remap(a,(x*w+0*y).astype('float32'),(y*(h or w)+0*x).astype('float32'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
    C=lambda u:np.cos(2*pi*u)
    S=lambda u:np.sin(2*pi*u)
    if kind==0:
        pores=np.maximum(0,noise(213)-.64)
        h=noise(30)*.11+noise(96)*.09-pores*.36
        value=.51+noise(11)*.047+noise(32)*.036-.073*pores
        gloss=.60+.10*noise(12)
    elif kind==1:
        flow=x+.006*S(3*y+x)+.004*C(5*y+3*x)
        h=.43*S(89*flow)+.18*S(176*flow)+.28*noise(157,3)+.44*noise(23,4)
        value=.5+h*.155+.028*noise(280,6)
        gloss=.29+.095*noise(23,4)
    elif kind==2:
        u=x+.007*S(y*3+x*2)
        v=y+.004*S(x*4-y)
        warp=C(128*u)*(.48+.34*S(64*v))
        weft=C(128*v)*(.48-.34*S(64*u))
        h=warp+weft+.32*noise(160,26)+.32*C((u+v)*13)
        value=.512+h*.119+noise(17)*.042
        gloss=.77+.063*noise(92,55)
    else:
        h=.45*noise(66)+.18*noise(157)
        h-=np.maximum(0,C(5*x)-.89)*5
        value=.50+.18*h
        gloss=.51+.09*noise(51)
    dx,dy=[np.roll(h,1,k)-np.roll(h,-1,k) for k in (1,0)]
    raw=np.stack([.5+dx*n/2400,.5+dy*n/2400,value,gloss],2)
    return np.clip(raw*255+.5,0,255).astype('uint8')
for k,size in enumerate((1024,2048,4096)):
    name=['standard','hd','ultra'][k]
    out=root/name/'actor.webp'
    atlas=Image.new('RGBA',(size,size))
    for j in range(4):
        atlas.paste(Image.fromarray(make(size//2,j)),(j%2*(size//2),j//2*(size//2)))
    atlas.save(out,format='WEBP',quality=89,method=4,exact=True)
    print(name,out.stat().st_size,flush=True)

