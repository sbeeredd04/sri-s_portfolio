"""Print artwork for Sri's original v4, sampled from the playable audio master."""
from array import array
from pathlib import Path
import math
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

app = Path(__file__).resolve().parents[2]
raw = subprocess.check_output([
    'ffmpeg', '-v', 'error', '-i', str(app/'public/music/v4.mp3'),
    '-ac', '1', '-ar', '8000', '-f', 's16le', '-',
])
pcm = array('h', raw)
if sys.byteorder != 'little':
    pcm.byteswap()
paper = (229, 224, 206)
ink = (24, 30, 41)
blue = (41, 69, 163)
image = Image.new('RGB', (768, 768), paper)
pen = ImageDraw.Draw(image)
fonts = Path('/System/Library/Fonts/Supplemental')
def font(name, size):
    return ImageFont.truetype(str(fonts/name), size)
heading = font('Arial Bold.ttf', 152)
detail = font('Courier New Bold.ttf', 20)
pen.rectangle((30,30,737,140), fill=ink)
pen.text((49,55), 'SRI UJJWAL', fill=paper, font=font('Arial Bold.ttf', 48))
pen.rectangle((30,151,737,572), fill=blue)
bins = 148
for i in range(bins):
    frame = pcm[i*len(pcm)//bins:(i+1)*len(pcm)//bins]
    power = math.sqrt(sum(s*s for s in frame) / len(frame)) / 32768
    height = 7 + min(182, int(335 * math.sqrt(power)))
    x = 47 + i*4.56
    pen.line((x,361-height,x,361+height), fill=paper, width=2)
pen.text((33,569), 'v4', fill=ink, font=heading)
pen.text((443,629), 'ORIGINAL RECORDING', fill=ink, font=detail)
pen.text((443,663), 'AFTER HOURS', fill=ink, font=detail)
pen.line((30,728,737,728), fill=ink, width=3)
image.resize((512,512), Image.Resampling.LANCZOS).save(Path(__file__).with_name('v4-sleeve.jpg'), quality=82, optimize=True)
