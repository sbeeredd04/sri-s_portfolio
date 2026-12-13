"""Bake weathered stone/lichen, worked redwood, iron and duff surface swatches for the overlook."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image

app = Path(__file__).resolve().parents[3]
target = Path(sys.argv[1])
target.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(28029)
size = 512
yy, xx = np.mgrid[:size,:size] / size

def noise(k):
    # Wrap the sampling grid on both edges so the swatches can repeat across metres.
    grid = rng.uniform(-1, 1, (k, k))
    y, x = np.mgrid[:size, :size] * k / size
    ix, iy = x.astype(int), y.astype(int)
    x, y = x % 1, y % 1
    x, y = x*x*(3-2*x), y*y*(3-2*y)
    return ((grid[iy, ix]*(1-x) + grid[iy, (ix+1)%k]*x)*(1-y) +
            (grid[(iy+1)%k, ix]*(1-x) + grid[(iy+1)%k, (ix+1)%k]*x)*y)
def generated(name):
    p = app/'public/station-materials'/name/'color.webp'
    return np.array(Image.open(p).convert('RGB').resize((size,size)), dtype=float)
def save(name, rgb):
    Image.fromarray(np.uint8(np.clip(rgb, 0, 255))).save(target/(name+'.jpg'), quality=88, subsampling=0)
def mix(a, b, t):
    return a*(1-t[:,:,None]) + b*t[:,:,None]

grit = noise(128)*12 + noise(58)*11 + rng.normal(0,4,(size,size))
veins = np.clip(1-np.abs(noise(5) + noise(16)*.17)*33,0,1)
granite = generated('granite')*.56 + np.array([42,43,40]) + (grit + 15*noise(8) + veins*14)[:,:,None]
quartz = np.maximum(0,noise(96)-.56)*70
granite += quartz[:,:,None]
moss = np.array([69,74,41]) + (16*noise(5)+17*noise(24)+grit*.8)[:,:,None]*[.7,1.03,.32]
crust = np.clip((noise(4)*.55 + noise(22)*.28 + noise(64)*.19+.02)*3,0,1)
save('wet-cleft-granite', mix(granite,granite*1.12+[0,3,-8],crust*.44))
save('lichen-cap',mix(granite,moss,crust*.63))
save('cushion-moss',moss)
save('slate-paving',granite*np.array([.95,.91,.87])+[5,1,0])
timber = generated('wood-table')
grain = np.sin((yy*60 + np.sin(xx*6.28)*.16+noise(12)*.11)*np.pi*2)
timber = timber*.47 + np.array([52,44,36]) + (grain*6 + noise(30)*9 + grit*.28)[:,:,None]
save('salt-worn-timber',timber)
save('oxide',np.array([45,47,44])+(noise(20)*9+grit*.44)[:,:,None]+np.maximum(noise(9)-.12,0)[:,:,None]*[37,12,0])
save('needle-bed',generated('forest-duff')*.76 + [8,4,1])

# Fine-grained colour variation drawn from the original field study. Use just a crop of the
# face of the rock (no rail, joint, silhouette or illumination gradient), as mineral pigment.
original=app.parents[1]/'research/field-station-2026-11-24/source-library/originals/out-there/out-there-29.png'
face=Image.open(original).convert('RGB').crop((500,670,626,756)).resize((256,256),Image.Resampling.LANCZOS)
tile=Image.new('RGB',(512,512))
for (x,y,op) in [(0,0,None),(256,0,Image.Transpose.FLIP_LEFT_RIGHT),(0,256,Image.Transpose.FLIP_TOP_BOTTOM),(256,256,Image.Transpose.ROTATE_180)]:
    tile.paste(face if op is None else face.transpose(op),(x,y))
study=np.asarray(tile,dtype=float);study-=study.mean(axis=(0,1))
lithic=granite*.80+[21,17,13]+study*.43
crust=np.clip((noise(5)*.51+noise(17)*.21+noise(51)*.20+noise(124)*.11-.04)*3.25,0,1)
algae=np.array([79,83,42])+(noise(19)*14+noise(55)*19+grit*.75)[:,:,None]*[.95,1.05,.56]
pale=np.clip((noise(12)+noise(45)*.32-.56)*4.1,0,1)
mineral=mix(lithic,algae,crust*.74)
save('wet-cleft-granite',mix(mineral,mineral*.77+[49,46,41],pale*.59))
save('lichen-cap',mix(mix(lithic,algae,crust),moss+[31,34,4],np.clip((noise(9)+noise(73)*.63+.08)*2.5,0,1)*.65))
save('cushion-moss',algae+[15,19,0])
save('sword-fern',np.array([110,143,61])+(noise(12)*8+grit*.3)[:,:,None])
save('slate-paving',mix(lithic*[1.02,.94,.91]+[13,4,3],lithic*.72+[33,27,17],np.clip(noise(7)+.26,0,1)))
fine=1-np.minimum(1,np.abs(np.sin((yy*135+noise(9)*.34+np.sin(4*np.pi*xx+noise(6)*.4)*.52)*np.pi*2))*2)
save('salt-worn-timber',timber+[13,6,-1]-np.clip(fine,0,1)[:,:,None]*[37,31,23]+np.clip((noise(8)+.1)*.6,0,.37)[:,:,None]*26)
# A narrow strip of unobstructed grain from the generated cross-section supplies the timber pores.
lumber=Image.open(original).convert('RGB').crop((850,630,995,646)).resize((512,48),Image.Resampling.LANCZOS)
pores=np.asarray(lumber,dtype=float);pores-=pores.mean(axis=(0,1))
rows=np.abs((np.arange(size)%94)-47)
finegrit=pores[rows]*.65
timber_grain=timber+[16,7,1]+finegrit-np.clip(fine,0,1)[:,:,None]*[36,27,22]
save('salt-worn-timber',timber_grain)
