"""Integrate a short-range cosine-weighted horizon over the game's metre-scale height field."""
from pathlib import Path
import gzip,struct
import cv2 as cv
import numpy as np
from PIL import Image
from hashlib import sha256

PUBLIC=Path(__file__).resolve().parents[2]/'public'
cv.setNumThreads(2)

def source():
    packed=(PUBLIC/'assets/landscape.bin').read_bytes()
    raw=gzip.decompress(packed)
    pos=8+sum(struct.unpack_from('<II',raw))
    return np.frombuffer(raw,dtype=np.uint8,offset=pos).reshape(2048,2048,3),sha256(packed).hexdigest()

def build(path):
    atlas,sha=source()
    height=atlas[:,:,2].astype('f4')*.5
    # Only evaluate terrain around structures. Do not turn roof silhouettes
    # into dense, sun-aligned shadows, or write over the original lamp channel.
    near=cv.dilate(height,np.ones((49,49),'uint8'))>1
    y,x=np.nonzero(near & (height<1.6))
    z=height[y,x]+.22
    padded=np.pad(height,25)
    total=np.zeros(len(x),'f4')
    n=32
    for phi in np.arange(n)*(2*np.pi/n):
        blocked=np.zeros_like(total)
        for step in (1,2,3,4,5,6,8,10,12,15,18,21,24):
            dx,dy=round(np.cos(phi)*step),round(np.sin(phi)*step)
            dz=np.maximum(padded[25+y+dy,25+x+dx]-z,0)
            square=dz*dz
            hit=(square/(square+dx*dx+dy*dy))*(1.-step/26.)**2
            np.maximum(blocked,hit,out=blocked)
        total+=blocked
    field=np.zeros_like(height)
    field[y,x]=total/n
    field=cv.GaussianBlur(field,(5,5),.82)
    result=atlas.copy()
    ambient=atlas[:,:,0].astype('f4')/255
    # Reduce the contribution where the original map already has contact shade.
    result[:,:,0]=np.rint(255*np.clip(ambient+(1-ambient)*field*.60,0,1))
    Image.fromarray(result).save(path,lossless=True,method=4)
    changed=int(np.count_nonzero(result[:,:,0]!=atlas[:,:,0]))
    print('Ground',n,'azimuths',changed,'changed cells',flush=True)
    return dict(landscape=sha,changed=changed,azimuths=n,radius=24)

if __name__=='__main__':
    out=Path(__file__).parent/'work'
    out.mkdir(parents=True,exist_ok=True)
    build(out/'ground.webp')
