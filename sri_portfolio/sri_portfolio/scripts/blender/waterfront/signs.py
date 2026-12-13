"""Paint physical shop fascias into one lightweight texture per district."""
from pathlib import Path
import json
from PIL import Image,ImageDraw,ImageFont
app=Path(__file__).resolve().parents[3]
sites=json.loads((app/'app/lib/waterfront/sites.json').read_text())
public=app/'public/station-library/editions'
themes={'home':('#1d3036','#fae2a8','#e87c38'),'after-hours':('#f2cd8b','#163e43','#d95134'),'fieldnotes':('#ede7db','#24385b','#e36d46')}
from subprocess import check_output
def font(family,size):
 paths={'sans':['/System/Library/Fonts/Helvetica.ttc','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'],'serif':['/System/Library/Fonts/Times.ttc','/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf']}
 return ImageFont.truetype(next(p for p in paths[family] if Path(p).exists()),size)
for district,site in sites.items():
 im=Image.new('RGB',(1024,512));dr=ImageDraw.Draw(im);bg,ink,accent=themes[district]
 for i,title in enumerate(site['shops']):
  x=(i%2)*512;y=(i//2)*128;dr.rectangle((x,y,x+511,y+127),fill=bg)
  dr.line((x+15,y+12,x+496,y+12),fill=accent,width=4);dr.line((x+15,y+116,x+496,y+116),fill=ink,width=2)
  dr.text((x+22,y+21),site['name'].upper(),font=font('sans',17),fill=ink)
  f=font('serif' if district=='fieldnotes' else 'sans',45)
  dr.text((x+17,y+50),title.upper() if district!='fieldnotes' else title,font=f,fill=ink)
 im.save(public/(district+'-fascias.webp'),quality=92)
