"""Bake a seamless marine cloud volume, pier finish and sky transfer textures."""
from pathlib import Path
import sys
import shutil
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image

source=Path(sys.argv[1])
out=Path('public/tide/study/light')
out.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(921)
def save(name, field, **kwargs):
    img=Image.fromarray(np.rint(np.clip(field,0,1)*255).astype(np.uint8))
    img.save(out/(name+'.webp'),method=6,**kwargs)

def grid(shape):
    return rng.standard_normal(shape).astype('f')

def noise(n,ny,nx):
    y,x=np.mgrid[:n,:n].astype('f')/n
    return map_coordinates(grid((ny,nx)),[y*ny,x*nx],mode='grid-wrap')

def blur(a,sigma):
    return gaussian_filter(a,sigma,mode='wrap')

# One extra sample for the whole walking surface. Preserve low-amplitude
# directional moments across neighbouring pixels with lossless encoding.
exposure=np.load(source/'exposure.npy')
field = gaussian_filter(exposure,(.67,.67,0))
save('exposure',np.rint(field*127)/127,lossless=True)
# Blur in three dimensions *before* packing, to avoid leaking illumination
# from the next room. Use a companding curve for small lamp contributions.
volume=np.load(source/'rooms.npy')
volume=gaussian_filter(volume,(0,.59,.82,.82,0),mode='nearest')
volume[:,:,:,:,2]=np.sqrt(volume[:,:,:,:,2])
rooms,levels,side,_,_=volume.shape
atlas=volume.transpose(0,2,1,3,4).reshape(rooms*side,levels*side,3)
save('rooms',atlas,quality=91)
shutil.copyfile(source/'rig.json','app/lib/bay-rig.json')

# The scan has one continuous grain. The mesh splits it into individual
# boards. Keep join and fastener detail out of the repeating texture.
n=896
grain=np.asarray(Image.open('public/station-materials/boardwalk-fir.webp').convert('L').resize((n,n),Image.Resampling.LANCZOS)).astype('f')/255
veins=noise(n,240,12)*.58+noise(n,511,48)*.32+grid((n,n))*.10
height=(grain-blur(grain,22))*1.2+veins*.028
g=blur(height,.63)
slope=lambda i:(np.roll(g,-1,i)-np.roll(g,1,i))
save('cedar',np.stack([.5-slope(1)*1.2,.5+slope(0)*1.2,.5+height*.95+(grain-.7)*.72],axis=-1),quality=89)

# Bake optical depth through 32 slices of an eroded cloud. Red is column
# density for changing cloud cover, green is the integrated scattering
# response and blue is the finer, wind-stretched upper layer.
n=640
y,x=np.mgrid[:n,:n].astype('f')/n
warp=noise(n,6,6)*.016+noise(n,21,21)*.004
a=y+warp
b=x+noise(n,7,7)*.013
base=0
for i in range(7):
    f=4*2**i
    base+=map_coordinates(grid((f,f)),[a*f,b*f],mode='grid-wrap')*.56**i
fine=sum(noise(n,35*2**i,33*2**i)*.68**i for i in range(5))
volumes=[grid((3+i*2,15*2**i,15*2**i)) for i in range(4)]
depth=0
direct=0
for level in range(32):
    z=(level+.5)/32
    plume=base-.06
    for i,v in enumerate(volumes):
        f=v.shape[1]
        plume=plume+.48*.56**i*map_coordinates(v,[np.full_like(a,z*(v.shape[0]-1)),(a+.024*z)*f,(b-.021*z)*f],mode='grid-wrap',order=1)
    density=np.clip(plume-abs(2*z-1)**1.8*1.76-.13*fine,0,1)
    depth=depth+density*.136
    direct=direct+density*.136*np.exp(-depth*1.8)
sheet=np.clip(.49+.19*base+.04*fine,0,1)
feathers=sum(noise(n,38*2**i,7*2**i)*.7**i for i in range(5))
cirrus=map_coordinates(feathers,[(a+np.sin(x*6.283)*.04)*n,b*n],mode='grid-wrap')
save('marine',np.stack([sheet,.66*(1-np.exp(-depth*.63))+direct*.6,.48+.16*cirrus],axis=2),quality=93)

# Compact plates preserve the same physical dimensions and shading range.
for name,width,quality in [('marine',384,88),('cedar',640,89)]:
    src=Image.open(out/(name+'.webp')).convert('RGB')
    src.resize((width,width),Image.Resampling.LANCZOS).save(out/(name+'-small.webp'),quality=quality,method=6)
