"""Derive a full bough from individual Higgsfield shoots and a two-sided fern from plate 36."""
from pathlib import Path
import math
import random
import subprocess
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
app=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
subprocess.run([sys.executable,str(app/'scripts/build-redwood-spray-atlas.py'),str(out/'sprays.png')],check=True)
atlas=Image.open(out/'sprays.png').convert('RGBA')
shoots=[atlas.crop((8,340*i+7,1016,340*i+333)) for i in range(3)]
# Sprigs shingle along both sides of a bowed rachis; the photographed attachment is at the left.
r=random.Random(1238)
branch=Image.new('RGBA',(1152,640))
draw=ImageDraw.Draw(branch)
center=lambda t:(85+880*t,320+32*math.sin(1.2*math.pi*t))
for i in range(80):
 t=i/80;draw.line([center(t),center(t+1/80)],fill=(79,61,38,255),width=max(2,round(16*(1-t))))
for i in range(26):
 t=.03+i*.036
 for sign in [-1,1]:
  fullness=(.49+.67*math.sin(math.pi*(.06+t*.82)))*(1-.62*t)
  L=round((270+r.uniform(-35,45))*fullness)
  s=shoots[(i+(sign==1))%3].resize((L,round(L*.31)),Image.Resampling.LANCZOS)
  a=sign*(56-17*t+r.uniform(-7,7))
  turned=s.rotate(a,Image.Resampling.BICUBIC,expand=True)
  x,y=center(t);rad=math.radians(a)
  x+=math.cos(rad)*s.width*.45;y-=math.sin(rad)*s.width*.45
  branch.alpha_composite(turned,(round(x-turned.width/2),round(y-turned.height/2)))
branch.alpha_composite(shoots[2].resize((156,43)),(950,289))
branch=branch.crop(branch.getchannel('A').getbbox()).resize((1024,512),Image.Resampling.LANCZOS)
branch.save(out/'coastal-limb.png')
# Recover the single sheltered sword frond from the labelled lower-centre study.
source=app.parents[1]/'research/field-station-2026-11-24/source-library/originals/out-there/original-out-there-36.png'
im=Image.open(source).convert('RGB'); factor=im.width/780
h,w=384,192
yy,xx=np.mgrid[:h,:w];t=1-yy/(h-1)
px=(350+40*(t**1.7)+(xx/(w-1)-.5)*58)*factor
py=(490-108*t)*factor
sample=np.array(im)[np.clip(py.astype(int),0,im.height-1),np.clip(px.astype(int),0,im.width-1)].astype(float)
R,G,B=sample.transpose(2,0,1)
alpha=np.clip((194-R)*.10,0,1)*np.clip((162-B)*.12,0,1)
alpha*=((px/factor>339) | (py/factor>426)) & ((px/factor>336) | (py/factor<467))
alpha*=np.clip((np.minimum(t,1-t)*200),0,1)
rgba=np.dstack((sample,alpha*255)).astype('uint8')
frond=Image.fromarray(rgba);frond.save(out/'sword-frond.png')
# Hold macro pigment from the coast redwood plate, then recover smaller fissures
# from a separate scale of the same bark. The red channel is restrained under canopy.
from PIL import ImageEnhance, ImageOps
bark=Image.open(app/'public/station-materials/redwood-bark/color.webp').convert('RGB').resize((1024,1024))
grain=ImageOps.grayscale(bark.resize((512,768),Image.Resampling.LANCZOS))
tile=Image.new('L',bark.size)
for x in range(0,1024,512):
 for y in range(-256,1024,768):tile.paste(grain,(x,y))
grain=np.array(tile,dtype=float)/255
grain=(grain-np.array(tile.filter(ImageFilter.GaussianBlur(7)),dtype=float)/255)*.57
bc=np.array(ImageEnhance.Color(bark).enhance(.53),dtype=float)/255
bc=bc*np.array([.79,.80,.78])+grain[:,:,None]
Image.fromarray(np.uint8(np.clip(bc,0,1)*255)).save(out/'old-growth-bark.png')
mossfile=source.parent/'out-there-22.png'
moss=Image.open(mossfile).convert('RGB').resize((768,768),Image.Resampling.LANCZOS)
m=np.array(moss,dtype=float)
yy,xx=np.mgrid[-1:1:768j,-1:1:768j]
edge=1-np.sqrt(xx*xx+yy*yy)
green=(m[:,:,1]-m[:,:,0]*.84)/45
alpha=np.clip(edge*5.+green*.60-.52,0,1)*np.clip(green*1.7+.34,0,1)
Image.fromarray(np.uint8(np.dstack((m,alpha*255)))).save(out/'moss-margins.png')
soil=Image.open(app/'public/station-materials/wild-trail/color.webp').convert('RGB').resize((768,768),Image.Resampling.LANCZOS)
soil=np.array(ImageEnhance.Color(soil).enhance(.69),dtype=float)/255
# Exposed mineral soil follows the original tread topology and stays lighter than arboreal duff.
soil=np.clip(soil**.84*np.array([1.09,1.045,.94])+.05,0,1)
Image.fromarray(np.uint8(soil*255)).save(out/'mineral-tread.png')
