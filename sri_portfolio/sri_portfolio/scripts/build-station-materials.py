"""Bake the island's original tiling surface paintings. Run with NumPy and Pillow.

All coordinates wrap on a unit torus. Height is authored in millimetres over a
metre-wide swatch, so the normal, pigment and packed roughness stay registered.
No scans, photographs, stock normals or source images are read.
"""
from pathlib import Path
import math
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "public" / "station-materials"
SIZE = 512
y, x = np.mgrid[:SIZE, :SIZE].astype(np.float32) / SIZE
tau = math.tau


def field(rng, cols, rows):
    grid = rng.uniform(-1, 1, (rows, cols)).astype(np.float32)
    u, v = x * cols, y * rows
    i, j = u.astype(int), v.astype(int)
    a, b = u - i, v - j
    a, b = a*a*(3-2*a), b*b*(3-2*b)
    top = (1-a)*grid[j, i] + a*grid[j, (i+1) % cols]
    bottom = (1-a)*grid[(j+1) % rows, i] + a*grid[(j+1) % rows, (i+1) % cols]
    return top*(1-b) + bottom*b


def pigment(ground, light, amount):
    t = np.clip(amount, 0, 1)[..., None]
    return np.array(ground) * (1-t) + np.array(light) * t


def strokes(rng, count, length, width, angle, spread):
    # Deposit tapered strokes in local patches, wrapping the dab at each edge.
    mask = np.zeros(x.shape, dtype=np.float32)
    for _ in range(count):
        cx, cy = rng.integers(0, SIZE, 2)
        a = angle + rng.uniform(-spread, spread)
        l = length * rng.uniform(.48, 1.45)
        w = width * rng.uniform(.7, 1.4)
        radius = math.ceil(max(l, w)) + 1
        dy, dx = np.mgrid[-radius:radius+1, -radius:radius+1]
        u = (dx*np.cos(a) + dy*np.sin(a))/l
        v = (-dx*np.sin(a) + dy*np.cos(a))/w
        dab = np.clip(1-u*u-v*v, 0, 1) * rng.uniform(.5, 1)
        iy, ix = (cy+dy) % SIZE, (cx+dx) % SIZE
        mask[iy, ix] = np.maximum(mask[iy, ix], dab)
    return mask


# name, low pigment, high pigment, dry roughness
recipes = {
    "asphalt": ((58,62,63),(113,114,107), .9),
    "brick": ((124,72,54),(191,125,87), .83),
    "cobblestone": ((100,106,103),(169,158,137), .79),
    "concrete": ((143,143,133),(196,188,166), .87),
    "court-painted": ((93,122,117),(153,162,137), .74),
    "dirt-trail": ((115,85,61),(183,153,107), .95),
    "fabric-linen": ((162,151,126),(224,215,187), .97),
    "forest-floor": ((70,76,52),(123,126,78), .95),
    "granite": ((117,122,121),(186,180,163), .72),
    "granite-cliff": ((103,111,114),(187,176,147), .87),
    "grass": ((96,111,74),(153,161,100), .95),
    "pavers": ((115,114,112),(182,166,143), .82),
    "plaster": ((172,161,142),(224,216,190), .88),
    "roof-metal": ((79,106,105),(159,166,148), .52),
    "roof-tiles": ((113,66,57),(187,117,84), .82),
    "sand": ((159,147,119),(218,199,159), .95),
    "wood-floor": ((124,93,68),(195,160,111), .62),
    "wood-table": ((87,55,43),(156,110,77), .49),
}


def paint(name, rng):
    low, high, roughness = recipes[name]
    broad = field(rng, 5, 6)
    brush = field(rng, 19, 29)
    grit = field(rng, 157, 149)
    value = .51 + .19*broad + .15*brush + .10*grit
    height = .4*brush + .25*grit
    cavity = np.zeros_like(x)
    metal = np.zeros_like(x)
    tint = None
    if name in ("brick", "cobblestone", "pavers", "roof-tiles"):
        cols, rows = {"brick": (3,7), "cobblestone": (7,11), "pavers": (4,6), "roof-tiles": (6,4)}[name]
        row = (y + .006*brush) * rows
        across = (x + .005*brush) * cols + .5*(np.floor(row) % 2)
        edge = np.minimum(np.abs((across+.5) % 1-.5)/cols, np.abs((row+.5) % 1-.5)/rows)
        face = np.clip((edge-.0025)/.007, 0, 1)
        brick_tones = rng.uniform(-.24,.24,(rows,cols))
        value += brick_tones[np.floor(row).astype(int)%rows,np.floor(across).astype(int)%cols]
        cavity = 1-face
        height += face * (3 if name=="brick" else 5)
        if name=="roof-tiles":
            roll = (.5+.5*np.cos(tau*across))**3
            value += .28*roll
            height += 10*roll*face
        tint = (np.array([132,125,108]), .74*cavity)
    elif name.startswith("wood-"):
        # Interlocked fibers bend around knots. Individual floorboards start
        # with a different cut of timber at their longitudinal end joints.
        lane = np.floor(5*y)
        phase = 29*y + .35*np.sin(tau*x) + .80*field(rng,3,7)
        knot = np.exp(-(((x-.5+.5)%1-.5)/.15)**2 - (((y-.3+.5)%1-.5)/.065)**2)
        stripe = .5 + .5*np.sin(tau*(phase+1.4*knot))
        pores = field(rng, 23, 199)
        value += .2*stripe - .07 + .16*pores - .16*knot
        height += .32*stripe + .18*pores
        if name=="wood-floor":
            gap = np.minimum(np.abs((5*y+.5)%1-.5)/5, np.abs((x+.31*lane+.5)%1-.5))
            cavity = np.clip(1-gap/.004,0,1)
            value -= .50*cavity
            height -= 1.2*cavity
    elif name=="fabric-linen":
        warp, weft = 82*x, 78*y
        ribs = .5+.5*np.cos(tau*warp)
        picks = .5+.5*np.cos(tau*weft)
        over = (np.floor(warp+.5)+np.floor(weft+.5))%2
        weave = np.where(over, .68*ribs+.32*picks, .32*ribs+.68*picks)
        height += .9*weave
        value += .4*(weave-.5)
    elif name=="roof-metal":
        seam = np.clip(1-np.abs((5*y+.5)%1-.5)/.044,0,1)
        value += .23*seam + .22*field(rng,4,87)
        height += 7*seam
        metal = .43 + .2*value
    elif name in ("forest-floor","grass","dirt-trail","sand"):
        if name in ("forest-floor","grass"):
            tufts = strokes(rng, 3800, 5.2, 1.15, -.88, .96)
            flecks = strokes(rng, 630, 3.5, 1.8, .61, 1.2)
            tint = ([147,121,74] if name=="forest-floor" else [173,179,103], np.clip(.75*flecks+.52*tufts,0,1))
            height += .95*tufts + .75*flecks
        else:
            pebbles = strokes(rng, 890, 2.7, 1.6, -.28, 1.6)
            value += .4*pebbles
            height += 2*pebbles
            if name=="sand":
                ripple = np.cos(tau*(8*y+2*x+.23*broad))
                value += .12*ripple
                height += 1.3*ripple
    elif name in ("granite","granite-cliff"):
        crystals = strokes(rng, 1840, 2.2, 1.25, -.35, 1.35)
        value += .38*crystals
        height += .9*crystals
        if name=="granite-cliff":
            bed = (6*y+x + .14*broad + .03*brush)%1
            joint = np.exp(-((bed-.43)/.075)**2)
            height += 4*bed - 2*joint
            value += .19*bed - .31*joint
    else:
        specks = strokes(rng, 1700, 1.9, 1.1, -.4, 1.4)
        value += specks*(.42 if name=="asphalt" else .19)
        height += specks*(1.5 if name=="asphalt" else .4)
        if name=="plaster":
            trowel = field(rng, 17, 7)
            height += 1.4*trowel
            value += .15*trowel
        if name=="court-painted":
            scuff = strokes(rng, 52, 8, .7, .1, .64)
            value += .24*scuff
    color = pigment(low, high, value)
    if tint is not None:
        amount = tint[1][...,None]
        color = color*(1-amount) + np.array(tint[0])*amount
    # Centred wrapped difference keeps normal direction continuous at tile seams.
    gx = (np.roll(height,-1,1) - np.roll(height,1,1))*SIZE/2000
    gy = (np.roll(height,-1,0) - np.roll(height,1,0))*SIZE/2000
    normal = np.stack((-gx, gy, np.ones_like(x)),axis=2)
    normal /= np.linalg.norm(normal,axis=2,keepdims=True)
    arm = np.stack((1-.22*cavity,np.clip(roughness+.06*brush+.03*grit,0,1),metal),axis=2)
    return {"color":color,"normal":127.5*(normal+1),"arm":255*arm}


def save(array, path, compact=False):
    size = SIZE//2 if compact else SIZE
    image = Image.fromarray(np.clip(array,0,255).round().astype(np.uint8))
    if image.width!=size:
        image = image.resize((size,size), Image.Resampling.LANCZOS)
    path.parent.mkdir(parents=True,exist_ok=True)
    image.save(path,quality=91,method=6)


if __name__=="__main__":
    for index, name in enumerate(recipes):
        maps = paint(name,np.random.default_rng(5619+index))
        for channel, array in maps.items():
            save(array, OUT/name/(channel+".webp"))
            save(array, OUT/"mobile"/name/(channel+".webp"), True)
        if name=="wood-table":
            save(maps["color"], OUT/"walnut-albedo.webp")
    print(f"{len(recipes)} original surface sets, full and compact")
