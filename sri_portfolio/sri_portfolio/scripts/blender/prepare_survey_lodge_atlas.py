"""Make the lodge's single UV atlas from the existing approved Higgsfield finishes."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageOps
from survey_fern_edition import ATLAS,SHEET,EDITION,PAPER_ART,DIE_ART

app = Path(__file__).resolve().parents[2]
materials = app / "public/station-materials"
out = app / "asset-src/authored/survey-lodge/cedar-and-stone.jpg"
out.parent.mkdir(parents=True, exist_ok=True)
atlas = Image.new("RGB", (768, 768), (164, 138, 107))
# Each strip samples one weathered cedar board, without photographing a second
# joint into a physical board. Horizontal grain runs along the timber's axis.
cedar = Image.open(materials / "shared-08/color.webp").convert("RGB")
for i, y in enumerate((11, 132, 271, 399, 523, 652)):
    strip = cedar.crop((5, y, 1019, y + 92)).resize((768, 64), Image.Resampling.LANCZOS)
    strip = ImageEnhance.Color(strip).enhance(.66 if i in (1, 4) else .82)
    atlas.paste(strip, (0, i * 64))
stone = Image.open(materials / "out-there-33/color.webp").convert("RGB")
atlas.paste(stone.resize((384, 384), Image.Resampling.LANCZOS), (0, 384))
end = Image.open(materials / "world-finishes/out-there-24.webp").convert("RGB")
cut = end.crop((20, 178, 215, 373)).resize((232, 232), Image.Resampling.LANCZOS)
atlas.paste(ImageEnhance.Color(cut).enhance(.66), (384, 384))
# Sample blocks are reserved for solid iron, linseed paint, brass, and glazing.
draw = ImageDraw.Draw(atlas)
for i, col in enumerate(((65, 68, 61), (176, 134, 68), (123, 113, 87), (228, 209, 165),
                         (84, 105, 91), (219, 157, 76), (85, 64, 52), (145, 101, 58))):
    x, y = 620 + i % 2 * 70, 392 + i // 2 * 78
    draw.rectangle((x, y, x + 64, y + 67), fill=col)
draw.rectangle((690,704,754,765),fill=(246,227,192))
editions = app / "public/station-library/studies/out-there"
for index, number in enumerate((33, 35)):
    sheet = Image.open(editions / f"{number}.webp").convert("RGB")
    # These are ink impressions actually hanging on paper inside the working lodge.
    sheet = ImageOps.fit(sheet, (110, 137), method=Image.Resampling.LANCZOS, centering=(.49, .48))
    atlas.paste(sheet, (386 + index * 116, 623))
lamp = Image.new("RGB", (32, 32))
# Emitter swatches for the field lantern and the opal drafting light.
ImageDraw.Draw(lamp).rectangle((29,22,31,24), fill=(255,177,69))
ImageDraw.Draw(lamp).rectangle((29,29,31,31), fill=(255,224,175))
lamp.save(out.with_name("lantern-emission.png"))
atlas.save(out, quality=84, subsampling=0, optimize=True)
# Preserve the edition's square format on the landscape sheet in the press.
sheet=Image.new("RGB",SHEET,(226,215,188))
edition=Image.open(editions/"33.webp").convert("RGB")
impression=ImageOps.fit(edition,(EDITION,EDITION),method=Image.Resampling.LANCZOS,centering=(.45,.49))
sheet.paste(impression,PAPER_ART)
# Halftone the cyanotype into an inkable relief. Dark areas retain their
# blue-inked surface; carved areas reveal the amber printing polymer.
matrix=Image.new("RGB",impression.size)
pixels=matrix.load()
for y in range(EDITION):
    for x in range(EDITION):
        red=impression.getpixel((x,y))[0]
        threshold=((0,2),(3,1))[y%2][x%2]*11+40
        cut=max(0,min(1,(red-threshold)/70))
        ink=(18+red*.09,55+red*.10,107+red*.13)
        substrate=(175+red*.13,116+red*.12,63+red*.08)
        pixels[x,y]=tuple(round(a+(b-a)*cut) for a,b in zip(ink,substrate))
# The shoulder of the plate separates its ink from the white hardware swatch.
packed=Image.new("RGB",ATLAS,(255,255,255))
packed.paste(sheet,(0,0))
packed.paste(ImageOps.expand(ImageOps.mirror(matrix),border=3,fill=(96,70,47)),
             (DIE_ART[0]-3,DIE_ART[1]-3))
packed.save(out.with_name("fern-contact.jpg"),quality=92,subsampling=0,optimize=True)
print(out.name, out.stat().st_size)
