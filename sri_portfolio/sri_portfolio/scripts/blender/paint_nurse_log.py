"""Original tiling fibre pigment, much finer than the modeled bark furrows."""

import sys
import math
import numpy as np
from PIL import Image

width, height = 512, 256
x, y = np.meshgrid(np.arange(width) / width, np.arange(height) / height)
rng = np.random.default_rng(219)


def noise(nx, ny):
    # Bicubic value noise with a periodic seam around the circumference.
    grid = rng.random((ny, nx))
    tile = np.vstack((grid, grid, grid))
    im = Image.fromarray(np.asarray(tile * 255, dtype=np.uint8)).resize(
        (width, height * 3), Image.Resampling.BICUBIC
    )
    return np.asarray(im, dtype=float)[height : height * 2] / 255


fiber = noise(14, 126)
weather = noise(11, 14)
burl = noise(6, 48)
warp = (
    0.011 * np.sin(x * 7 + y * 17)
    + 0.009 * np.cos(x * 12 - y * 37)
    + 0.014 * (burl - 0.5)
)
# Individual dark, narrowing cracks drift, branch and peter out gradually.
stain = np.zeros_like(x)
for i in range(28):
    period = rng.uniform(3.6, 10)
    offset = rng.uniform(0, math.tau)
    yy = (
        (i + rng.uniform(-0.38, 0.38)) / 28 + 0.008 * np.sin(x * period + offset) + warp
    )
    dist = np.abs((y - yy + 0.5) % 1 - 0.5)
    taper = np.clip(
        0.38 + 0.69 * np.sin(x * period * 0.65 + offset) + weather * 0.41, 0.06, 1
    )
    seam = np.exp(-np.square(dist / (0.0013 + 0.0027 * taper))) * taper
    stain = np.maximum(stain, seam)
grain = (
    0.78 + 0.16 * weather + 0.13 * (fiber - 0.5) - 0.36 * stain + 0.10 * (burl - 0.5)
)
for xx, yy, a, b in [
    (0.14, 0.09, 0.053, 0.031),
    (0.39, 0.03, 0.058, 0.022),
    (0.67, 0.19, 0.065, 0.025),
    (0.82, 0.88, 0.04, 0.030),
    (0.52, 0.68, 0.057, 0.019),
]:
    delta = (y - yy + 0.5) % 1 - 0.5
    r = np.sqrt(((x - xx) / a) ** 2 + (delta / b) ** 2)
    eye = np.exp(-r * r * 1.6)
    grain += 0.105 * np.sin(r * 14.0 + 0.42 * burl) * np.exp(-r * r * 0.56) - 0.24 * eye
# Leave a neutral upper border for end grain, foliage and untextured details.
grain = np.clip(grain, 0.30, 1.0)
rgb = np.stack((grain * 1.055, grain * 1.018, grain * 0.97), axis=-1).clip(0, 1)
# A separate strip holds rough earth for the torn root ball. Mottled soil,
# short fibres and mineral flecks have their own scale and orientation.
earth = (
    0.75
    + 0.16 * noise(47, 28)
    + 0.09 * (noise(111, 62) - 0.5)
    + 0.045 * (rng.random(x.shape) - 0.5)
)
soil = np.stack((earth * 1.035, earth, earth * 0.943), axis=-1).clip(0, 1)
rgb[7:61, :, :] = soil[7:61, :, :]
im = Image.fromarray(np.uint8(rgb * 255))
im.paste((255, 255, 255), (0, 0, width, 5))
im.save(sys.argv[1])
