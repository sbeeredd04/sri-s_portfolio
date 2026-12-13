"""Lay the original Foundry 29 glaze into 600 × 300 mm street courses at both resolutions."""
from pathlib import Path
import importlib.util
from PIL import Image, ImageEnhance, ImageOps, ImageDraw

app = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("district_art",app/"asset-src/authored/district-library/build_browser_art.py")
art = importlib.util.module_from_spec(spec)
spec.loader.exec_module(art)
source = Image.open(app/"public/station-materials/foundry-paving/color.webp").convert("RGB")
width = source.width
# Take clean glaze from four quadrants between the engraved drains and metal inlay.
crops = [(0.28,.28,.46,.46), (.55,.27,.72,.44),(.27,.56,.46,.73),(.55,.55,.72,.72)]
tiles=[source.crop(tuple(round(v*width) for v in crop)) for crop in crops]
size = 1024
image = Image.new('RGB',(size,size),'#7e827f')
draw=ImageDraw.Draw(image)
for row in range(8):
    shift=(row%2)*128
    for col in range(-1,5):
        x,y=col*256+shift,row*128
        grain=tiles[(row+col*3)%4]
        if (col+row)%2:grain=ImageOps.mirror(grain)
        grain=ImageOps.fit(grain,(254,126),method=Image.Resampling.LANCZOS)
        grain=ImageEnhance.Brightness(grain).enhance(0.978+0.035*((row+col)%4)/3)
        image.paste(grain,(x+1,y+1))
        draw.line((x+1,y+1,x+254,y+1), fill='#dddaca')
        draw.line((x+1,y+126,x+254,y+126),fill='#a4a59a')
# A 9 mm cobalt sacrificial expansion joint repeats every 2.4 m.
draw.line((1,0,1,size),fill='#4c626a',width=4)
for folder,resolution in [(app/'public/station-materials/foundry-street-course',1024),(app/'public/station-materials/mobile/foundry-street-course',512)]:
    art.build_surface(image,folder,resolution)
