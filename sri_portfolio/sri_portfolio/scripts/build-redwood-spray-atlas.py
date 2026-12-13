"""Pack each generated sprig into its own padded UV row for curved Blender branch fans."""
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

APP = Path(__file__).resolve().parents[1]
source = APP / "public/station-materials/closework/coast-redwood-sprays.webp"
image = Image.open(source).convert("RGBA")
pixels = np.array(image)
mask = pixels[:, :, 3] > 35
# The generating plate contains three separate cuttings. Use their real silhouettes,
# preserving the antialiased needles near each connected component.
connected = Image.fromarray(mask.astype("uint8") * 255).filter(ImageFilter.MaxFilter(5))
for label, (x, y) in enumerate(((.19,.20),(.65,.52),(.30,.83)),1):
    cy, cx = int(y * image.height), int(x * image.width)
    window = np.array(connected)[cy-45:cy+46,cx-45:cx+46]
    yy, xx = np.where(window == 255)
    nearest = ((xx-45)**2 + (yy-45)**2).argmin()
    ImageDraw.floodfill(connected,(int(cx-45+xx[nearest]),int(cy-45+yy[nearest])),label)
regions = np.array(connected)
components = (1, 2, 3)
atlas = Image.new("RGBA", (1024, 1024))
for row, label in enumerate(components):
    piece = pixels.copy()
    piece[:, :, 3][regions != label] = 0
    sprig = Image.fromarray(piece).crop(Image.fromarray(piece[:, :, 3]).getbbox())
    # The photographed attachment is on the left. Form cards with the same aspect.
    sprig = sprig.resize((1008, 326), Image.Resampling.LANCZOS)
    atlas.paste(sprig, (8, row * 340 + 7))
atlas.save(Path(sys.argv[1]))
