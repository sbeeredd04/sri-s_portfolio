"""Typeset the stop legend around the approved fictional Higgsfield transfer drawing."""
from pathlib import Path
import sys
from PIL import Image,ImageDraw,ImageFont

app=Path(__file__).resolve().parents[2]
raw=Image.open(app/"asset-src/authored/world-improvements/shared/shared-17.webp").convert("RGB")
out=Image.new("RGB",(1200,940),"#e9e6d0")
d=ImageDraw.Draw(out)
def font(size,bold=False):
    for face in ("/System/Library/Fonts/Supplemental/Arial"+(" Bold" if bold else "")+".ttf",
                 "/usr/share/fonts/truetype/dejavu/DejaVuSans"+("-Bold" if bold else "")+".ttf"):
        if Path(face).exists(): return ImageFont.truetype(face,size)
    return ImageFont.load_default()
d.rectangle((0,0,1200,105),fill="#163c41")
d.text((34,21),"BAY TRANSFERS",font=font(54,True),fill="#f4eed4")
d.text((832,42),"SRI’S FIELD STATION",font=font(26),fill="#d1d7b8")
# The public illustration is an imagined route diagram. The accompanying legend
# maps the actual five districts onto its five landforms and six colored loops.
art=raw.resize((756,756),Image.Resampling.LANCZOS)
out.paste(art,(30,142))
d.text((818,158),"ISLAND STOPS",font=font(36,True),fill="#1b4141")
colors=["#d65a3e","#ecb334","#db7294","#4284ab","#51864a"]
names=["The Foundry","Home","After Hours","Out There","Fieldnotes"]
for i,(name,color) in enumerate(zip(names,colors)):
    y=245+i*115
    d.line((825,y+17,890,y+17),fill=color,width=14)
    d.ellipse((842,y+4,868,y+30),fill="#f3edd7",outline=color,width=5)
    d.text((818,y+36),name,font=font(36,True),fill="#1d3738")
d.line((818,829,1147,829),fill="#65766c",width=2)
d.text((819,850),"Ferry connection",font=font(27),fill="#395454")
out.save(sys.argv[1])
