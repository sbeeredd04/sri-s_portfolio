"""Build needle-bearing boughs from the three original coast-redwood sprays."""
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageOps


def prepare(source, output, rows=2):
    sheet = Image.open(source).convert("RGBA")
    w, h = sheet.size
    sprigs = []
    for j in range(3):
        row = sheet.crop((0, round(j*h/3), w, round((j+1)*h/3)))
        sprigs.append(row.crop(row.getchannel("A").getbbox()))
    width, height = 1024, 512
    result = Image.new("RGBA", (width, height*rows))
    for row in range(rows):
        rng = random.Random(367+row)
        branch = Image.new("RGBA", (width, height))
        cy = height/2
        def spine(t):
            return (18+970*t, cy+17*math.sin(2.4*math.pi*t+row)*math.sin(math.pi*t))
        line = ImageDraw.Draw(branch)
        for i in range(36):
            line.line([spine(i/36),spine((i+1)/36)],fill=(110,92,63),width=round(7-5*i/36))
        # Anchor the cut end of each actual twig on the central shoot. A padded
        # tile rotates about that attachment point, even on the return face.
        def attach(point, length, angle, flip, light):
            sprig = rng.choice(sprigs)
            if flip:
                sprig = ImageOps.flip(sprig)
            twig = sprig.resize((round(length),round(length*sprig.height/sprig.width)), Image.Resampling.LANCZOS)
            alpha = twig.getchannel("A")
            twig = ImageEnhance.Brightness(twig.convert("RGB")).enhance(light).convert("RGBA")
            twig.putalpha(alpha)
            r = twig.width+4
            pin = Image.new("RGBA",(2*r,2*r))
            pin.alpha_composite(twig,(r,r-twig.height//2))
            pin = pin.rotate(angle,Image.Resampling.BICUBIC)
            branch.alpha_composite(pin,(round(point[0])-r,round(point[1])-r))
        for i in range(16):
            t=.035+.054*i
            for side in [-1,1]:
                progress=t+rng.uniform(-.018,.016)
                length=(108+142*math.sin(math.pi*(progress+.06))**.8)*(1-.27*progress)
                length*=rng.uniform(.90,1.10) * (1 if row==0 else .91)
                heading=side*(55-20*progress+rng.uniform(-8,8))
                attach(spine(progress),length,heading,side<0,rng.uniform(.90,1.18) if rows==3 else rng.uniform(.73,1.02))
        attach(spine(.83),150,4,False,1.04)
        result.paste(branch,(0,row*height))
    result.resize((width,1024),Image.Resampling.LANCZOS).save(output)


if __name__=="__main__":
    app=Path(__file__).resolve().parents[2]
    prepare(app/"public/station-materials/closework/coast-redwood-sprays.webp",sys.argv[1],int(sys.argv[2]) if len(sys.argv)>2 else 2)
