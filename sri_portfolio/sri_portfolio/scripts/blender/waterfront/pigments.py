"""Prepare a shared little material atlas for each street from the district's generated swatches."""
from pathlib import Path
import json,sys
from PIL import Image,ImageOps,ImageColor

APP=Path(__file__).resolve().parents[3]
PUBLIC=APP/'public'
CATALOG=json.loads((APP/'asset-src/authored/district-library/jobs.json').read_text())
PALETTE=['floor','wall','frame','wood','trim','iron','accent','pale','glass','paper','cloth','green','stone','rim','light','ground']
# Source plate number, pigment, and fraction of the original albedo. Neutral swatches retain their real surface detail.
STOCK={
 'home':[(30,'#8b7060',.65),(31,'#303f4d',.65),(32,'#24485a',.27),(33,'#ac754c',.57),(32,'#ad7952',.60),(32,'#28323c',.16),(32,'#258aa5',.24),(34,'#d2ccc1',.45),(32,'#437385',.19),(34,'#efdebc',.14),(31,'#b79b75',.20),(31,'#64816a',.19),(34,'#817a73',.65),(32,'#bdab8a',.31),(34,'#ffe2a1',.05),(29,'#333b47',.85)],
 'after-hours':[(29,'#c59166',.75),(30,'#397a79',.37),(33,'#164d53',.62),(32,'#bd9161',.68),(31,'#e36b38',.34),(33,'#243e43',.26),(31,'#ed7742',.44),(32,'#e9dbb1',.38),(30,'#427b87',.23),(32,'#f2deac',.12),(31,'#d6905b',.38),(30,'#637f6f',.18),(30,'#868572',.40),(33,'#81a6a4',.20),(32,'#ffe295',.05),(34,'#867461',.68)],
 'fieldnotes':[(29,'#c4b9a6',.94),(31,'#c5b398',.63),(31,'#836e5f',.39),(31,'#cdb087',.85),(33,'#465477',.39),(32,'#414957',.21),(33,'#343e7c',.36),(34,'#e7dfcf',.49),(32,'#a0b3b7',.62),(33,'#f4ead2',.17),(34,'#c8ba9e',.8),(30,'#6b815d',.22),(29,'#aaa698',.8),(32,'#8c979b',.32),(34,'#ffe9bc',.09),(30,'#b7a383',.80)]}
def build(directory):
 directory=Path(directory);directory.mkdir(parents=True,exist_ok=True)
 for district,entries in STOCK.items():
  out=Image.new('RGB',(1024,1024))
  for i,(number,tone,original) in enumerate(entries):
   row=next(r for r in CATALOG if r['district']==district and r['number']==number)
   source=Image.open(PUBLIC/'station-materials'/row['surface']/'color.webp').convert('RGB').resize((256,256),Image.Resampling.LANCZOS)
   color=ImageColor.getrgb(tone)
   lo=tuple(round(v*.55) for v in color);hi=tuple(round(v+(255-v)*.31) for v in color)
   grain=ImageOps.colorize(ImageOps.grayscale(source),lo,hi)
   fine=Image.new("RGB",(256,256))
   small=source.resize((96,96),Image.Resampling.LANCZOS)
   for sy in range(3):
    for sx in range(3): fine.paste(small,(sx*96,sy*96))
   # Metallic and painted fixtures need fine-scale variation, rather than enlarged masonry grain.
   amount=original*(.49 if i in (0,1,3,12,15) else .15)
   tile=Image.blend(grain,fine,amount)
   out.paste(tile,((i%4)*256,(i//4)*256))
  out.save(directory/(district+'.jpg'),quality=90,subsampling=0)
  if district=='fieldnotes':
   # The removable cartridges are identified by the two inks used in the edition.
   inks=out.copy()
   for stock,shade in [('trim','#e36d4e'),('accent','#2862ad')]:
    index=PALETTE.index(stock);left=index%4*256;top=index//4*256
    grain=ImageOps.grayscale(out.crop((left,top,left+256,top+256)))
    rgb=ImageColor.getrgb(shade)
    inks.paste(ImageOps.colorize(grain,tuple(round(v*.77) for v in rgb),tuple(min(255,round(v*1.18+8)) for v in rgb)),(left,top))
   inks.save(directory/'riso-inks.jpg',quality=89)
  editions=Image.new('RGB',(1024,1024))
  for i in range(4):
   art=Image.open(PUBLIC/'station-library'/'studies'/district/f'{i+33}.webp').convert('RGB')
   editions.paste(ImageOps.fit(art,(512,512),method=Image.Resampling.LANCZOS),((i%2)*512,(i//2)*512))
  editions.save(directory/(district+'-editions.jpg'),quality=92,subsampling=0)
 # Sand, zinc, rubber and cedar from the shared harbour studies register at the scale of bird and shore.
 tidal=['#89755e','#6a5b49','#293d3b','#755038','#ad8d50','#252d32','#ab5834','#d9c9a3','#788b83','#d1c19e','#a2734d','#57794a','#77756c','#848a7e','#ffd98f','#79694e']
 out=Image.new('RGB',(1024,1024))
 for i,color in enumerate(tidal):
  number=[1,8,3,8,4,3,8,7,4,5,5,1,2,4,7,1][i]
  row=next(r for r in CATALOG if r['district']=='shared' and r['number']==number)
  img=Image.open(PUBLIC/'station-materials'/row['surface']/'color.webp').convert('L').resize((256,256))
  rgb=ImageColor.getrgb(color);hi=tuple(min(255,round(v*1.35+12)) for v in rgb);low=tuple(round(v*.69) for v in rgb)
  out.paste(ImageOps.colorize(img,low,hi),((i%4)*256,(i//4)*256))
 out.save(directory/'tidal.jpg',quality=86)
if __name__=='__main__':build(sys.argv[1])
