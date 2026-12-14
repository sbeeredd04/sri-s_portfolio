"""Open bays of the three coastal districts. From the app root run
blender -b --factory-startup --python-exit-code 1 -P scripts/blender/tide_quarters.py
Uses the same Blender materials, letterpress, metric scale and compression as
tide_places. Optional -- foundry, -- after-hours or -- fieldnotes for one wing.
"""

import json
import random
import subprocess
import sys
import tempfile
from math import cos, sin, tau, pi
from pathlib import Path


def cinema_plate(destination):
    """Original printed programme, populated by the real entertainment index."""
    from PIL import Image, ImageDraw, ImageFont

    names = json.loads(
        subprocess.check_output(
            [
                "node",
                "--input-type=module",
                "-e",
                "import {shows} from './app/json/personal.js';console.log(JSON.stringify(shows))",
            ]
        )
    )
    art = Image.new("RGB", (1536, 1024), "#251826")
    d = ImageDraw.Draw(art)
    cream, coral, gold = "#FEE9BB", "#D96055", "#FFBA62"

    def line(x, y, msg, font, h, color, anchor="lm"):
        d.text(
            (x, y),
            msg,
            font=ImageFont.truetype("/System/Library/Fonts/Supplemental/" + font + ".ttf", h),
            fill=color,
            anchor=anchor,
        )

    # Lobed Art Deco sunburst, camera reels and a fine gilt rule.
    for x in (-68, 1604):
        for r in range(133, 510, 24):
            d.ellipse((x - r, 427 - r, x + r, 427 + r), outline="#713847", width=4)
    for r, tone in [(238, "#472239"), (231, "#FFBE79"), (228, "#8E3847"), (217, "#241E2C")]:
        d.ellipse((354 - r, 428 - r, 354 + r, 428 + r), fill=tone)
    for i in range(48):
        a = i * tau / 48
        d.line([(354 + r * cos(a), 428 + r * sin(a)) for r in (180, 205)], fill=gold, width=3)
    for i in range(5):
        a = i * tau / 5 - pi / 2
        x, y = 354 + 112 * cos(a), 428 + 112 * sin(a)
        d.ellipse((x - 53, y - 53, x + 53, y + 53), fill=coral, outline=gold, width=4)
    d.ellipse((329, 403, 379, 453), fill=cream)
    for x in (34, 47):
        d.rounded_rectangle((x, x, 1536 - x, 864 - x), 16, outline=gold, width=3)
    line(655, 147, "A F T E R   H O U R S", "Courier New Bold", 30, gold)
    line(650, 234, "Comfort shows", "Georgia", 90, cream)
    for j, name in enumerate(names):
        y = 366 + j * 79
        d.line((656, y - 39, 1377, y - 39), "#8D5150", 2)
        line(659, y, "0" + str(j + 1), "Courier New Bold", 31, coral)
        line(742, y, name, "Georgia", 43, cream)
    art.save(destination)


def harness_plate(file, labels):
    """The top of the Foundry atlas holds the console's unpowered overview.
    Keep the lower 374 rows as the two original Systems lab screens."""
    from PIL import Image, ImageDraw, ImageFont

    image = Image.open(file).convert("RGB")
    d = ImageDraw.Draw(image)
    ink, ice, amber, white = "#081924", "#76E4ED", "#F6AF64", "#D6F2E9"
    fonts = Path("/System/Library/Fonts/Supplemental")

    def caption(x, y, value, size, color=white, font="Courier New Bold"):
        d.text(
            (x, y),
            value,
            anchor="mm",
            font=ImageFont.truetype(str(fonts / (font + ".ttf")), size),
            fill=color,
        )

    d.rectangle((0, 0, 1535, 649), ink)
    for x in range(23, 1530, 28):
        for y in range(15, 645, 28):
            d.ellipse((x, y, x + 3, y + 3), "#1C3D50")
    caption(768, 89, "AI REVIEW    /    ILLUSTRATIVE TRACE", 37, amber)
    caption(768, 216, "Agent harness", 109, white, "Arial Bold")
    d.line((201, 366, 1335, 366), "#4D808C", 7)
    for j, label in enumerate(labels):
        x = 201 + 283 * j
        color = amber if j == 4 else ice
        d.ellipse((x - 46, 320, x + 46, 412), ink, color, 6)
        caption(x, 368, "0" + str(j + 1), 41, color)
        caption(x, 476, label, 37, white, "Arial Bold")
    d.line((135, 550, 1401, 550), "#375866", 2)
    caption(768, 590, "Propose a commit message from a staged diff", 38, ice)
    image.save(file)


if sys.argv[1:2] == ["--harness"]:
    harness_plate(sys.argv[2], sys.argv[3:])
    sys.exit(0)


if sys.argv[1:2] == ["--cinema"]:
    cinema_plate(sys.argv[2])
    sys.exit(0)

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
import tide_places as t
import tide_joinery as detail
from tide_places import P, box, bevel, slab, path, lathe, disk, text, front, R, sheet
from build_home_architecture import APP

quarters, screens, modules, lights = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {quarters,quarterScreens,harnessModules,quarterLights} from './app/lib/tide-quarters.mjs';console.log(JSON.stringify([quarters,quarterScreens,harnessModules,quarterLights]))",
        ],
        cwd=APP,
    )
)
initial_press = t.make_scales


def plates(name):
    key = name.removesuffix("-quarter")
    if key == "fieldnotes":
        return initial_press(key)
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp) / "programme.png"
        if key == "after-hours":
            process = ["--cinema", str(file)]
        else:
            subprocess.run(
                ["python3", str(t.__file__), "--press", key, str(file)], cwd=APP, check=True
            )
            process = ["--harness", str(file), *[stage["label"] for stage in modules]]
        subprocess.run(["python3", str(Path(__file__).resolve()), *process], cwd=APP, check=True)
        img = bpy.data.images.load(str(file))
        img.pack()
    return img


def center(rect):
    a, b, c, d = rect
    return (a + b) * 0.5, (c + d) * 0.5


def rail(x, z, u, v):
    n = round((abs(u - x) + abs(v - z)) / 1.54)
    for i in range(n + 1):
        a, b = x + (u - x) * i / n, z + (v - z) * i / n
        box(t.metal, a, 0.554, b, 0.07, 1.108, 0.07, "iron")
        box(t.metal, a, 0.055, b, 0.144, 0.11, 0.144, "brass")
    for y, r in [(0.212, 0.016), (0.455, 0.016), (0.704, 0.016), (0.914, 0.016), (1.114, 0.052)]:
        R(t.metal, (x, y, z), (u, y, v), r, "brass" if y > 1 else "iron", 8)


def garden(rect, scale):
    l, r, b, f = rect
    slab(t.stone, rect, 0.238, 0.476, "sandstone", 0.054)
    slab(t.wood, [l + 0.025, r - 0.025, b + 0.025, f - 0.025], 0.5, 0.062, "walnut", 0.018)
    slab(t.ink, [l + 0.115, r - 0.115, b + 0.106, f - 0.106], 0.541, 0.023, "coffee")
    for j in range(round((r - l) * 8.2)):
        x = rng.uniform(l + 0.54, r - 0.54)
        z = rng.uniform(b + 0.523, f - 0.523)
        size = scale * rng.uniform(0.51, 1.12)
        for k in range(9):
            a = k * 2.4 + j
            h = (0.41 + 0.726 * k / 9) * size
            w = rng.uniform(0.049, 0.09)
            spread = (0.38 - 0.23 * k / 9) * size
            c = rng.choice(["reef", "bracken", "olive", "kelp", "fresh"])
            rows = []
            for u in [0, 0.35, 0.72, 1]:
                height = h * (1.15 * u - 0.3 * u * u)
                rows.append(
                    [
                        (
                            x + spread * u * u * cos(a) + i * sin(a) * w * sin(pi * u),
                            0.547 + height + (0.024 if i == 0 else 0) * sin(pi * u),
                            z + spread * u * u * sin(a) - i * cos(a) * w * sin(pi * u),
                        )
                        for i in (-1, 0, 1)
                    ]
                )
            sheet(t.leaf, rows, c)
    for x in [l + 0.236, r - 0.236]:
        disk(t.metal, x, 0.55, f - 0.25, 0.05, 0.424, "iron")
        disk(t.lamp, x, 0.974, f - 0.25, 0.079, 0.125, "ivory")
        disk(t.metal, x, 1.099, f - 0.25, 0.091, 0.045, "brass")


def ground():
    # Flooring and edge protection are authored to the collision footprint.
    slab(t.stone, plan["bounds"], -0.793, 1.122, "wharfBasalt", 0.064)
    for rect in blocks[8:11]:
        garden(rect, 0.94 if foundry else 1.11)
    a, b, u, v = plan["bounds"]
    for x in (a + 0.24, b - 0.24):
        rail(x, u + 0.27 if not foundry and not music and x > b - 1 else 3.58, x, v - 0.073)
    if not music and not foundry:
        rail(a + 11.54, u + 0.27, b - 0.24, u + 0.27)
    frame = t.steel if foundry else t.wood
    skin = "iron" if foundry else "walnut"
    for i, rect in enumerate(blocks[4:8]):
        x, z = center(rect)
        slab(t.stone, rect, 0.168, 0.336, "sandstone", 0.032)
        if foundry:
            for side in (-1, 1):
                box(frame, x, 0.336 + 2.88, z + 0.317 * side, 0.563, 5.76, 0.084, skin)
            box(frame, x, 3.22, z, 0.129, 5.77, 0.619, skin)
        else:
            for j in (-1, 1):
                lathe(
                    frame,
                    x + j * 0.126,
                    0.336,
                    z,
                    [(0, 0.186), (0.29, 0.157), (3.45, 0.107), (4.342, 0.196)],
                    skin,
                )
        ring_y = 4.51 if not foundry else 5.74
        for y in (0.436, ring_y):
            bevel(t.metal, x, y, z, 0.682, 0.154, 0.841, 0.024, "brass")
        box(t.ink, x, 1.91, z + 0.391, 0.14, 2.094, 0.133, "iron")
        box(t.lamp, x, 1.91, z + 0.462, 0.075, 2.01, 0.021, "gold")
    xmid = (a + b) * 0.5
    middle = center(blocks[3])[0]
    wall = [middle - 0.36, middle + 0.36, *blocks[3][2:]] if music else blocks[3]
    slab(frame, wall, 2.321, 4.642, skin, 0.069)
    for k in range(10):
        box(t.metal, xmid - 0.513 + 0.114 * k, 2.311, 2.141, 0.037, 4.49, 0.014, "brass")
    for j, stop in enumerate(plan["stops"]):
        x = stop["stand"][0]
        # Two wide approach lanes, each with its own framed threshold.
        for s in [-1, 1]:
            box(t.metal, x + s * 2.005, 0.001, 5.61, 0.027, 0.002, 4.774, "brass")
        box(t.metal, x, 0.001, 3.243, 4.04, 0.002, 0.054, "brass")
        y = 4.43 if not foundry else 5.067
        extension = 0.657 if foundry else 0
        bevel(t.ink, x, y, 3.48 + extension, 8.534, 0.78, 0.443, 0.064, "charcoal")
        box(t.metal, x, y - 0.341, 3.711 + extension, 8.319, 0.033, 0.024, "brass")
        title = stop["title"].upper()
        text(t.lamp, title, x, y, 3.718 + extension, len(title) * 0.344, 0.331, "gold")
        for s in (-1, 1):
            for k in range(3):
                disk(
                    t.metal,
                    x + s * (3.52 + k * 0.154),
                    y,
                    3.706 + extension,
                    0.036,
                    0.029,
                    "brass",
                    10,
                    "z",
                )


def industrial_roof():
    a, b, _, _ = plan["bounds"]
    # Clerestory folds rise toward the sea. Glazed vertical returns throw
    # narrow pools of light onto both work bays.
    t.glaze_sections((a + 0.22, -7.708), (b - 0.22, -7.708), 5.79)
    for x in [a + 0.22, b - 0.22]:
        t.glaze_sections((x, -7.708), (x, 3.443), 5.79)
    for j in range(3):
        z = -7.91 + j * 3.947
        d = z + 3.947
        for s in range(15):
            l = a + 23 * s / 15
            r = l + 23 / 15
            P(t.steel, [(l, 7.35, z), (l, 5.84, d), (r, 5.84, d), (r, 7.35, z)], "charcoal")
            P(t.glass, [(l, 7.35, z), (r, 7.35, z), (r, 5.8, z), (l, 5.8, z)], "mist")
            R(t.metal, (l, 7.39, z), (l, 5.87, d), 0.047, "steel", 6)
            R(t.ink, (l, 7.35, z), (l, 5.79, z), 0.064, "iron", 6)
        for x in (a + 0.04, b - 0.04):
            P(t.steel, [(x, 7.35, z), (x, 5.79, z), (x, 5.79, d)], "iron")
        box(t.steel, (a + b) / 2, 7.366, z, 22.99, 0.135, 0.153, "iron")
        box(t.steel, (a + b) / 2, 5.775, d, 22.99, 0.26, 0.218, "iron")
        box(t.lamp, (a + b) / 2, 5.753, d + 0.116, 22.72, 0.031, 0.021, "gold")
        for mid in (19.75, 31.25):
            for k in range(9):
                x = mid - 5.56 + k * 1.235
                R(t.metal, (x, 5.661, d), (x + 0.619, 5.138, d), 0.044, "steel", 6)
                R(t.metal, (x + 0.619, 5.138, d), (x + 1.235, 5.661, d), 0.044, "steel", 6)
            box(t.steel, mid, 5.095, d, 11.32, 0.141, 0.16, "iron")
    # Slotted copper heat vents with weather hoods.
    for x in [16.26, 17.45, 18.64]:
        lathe(
            t.metal,
            x,
            6,
            -5.989,
            [(0, 0.439), (0.98, 0.412), (1.22, 0.344), (2.29, 0.341), (2.35, 0.39)],
            "iron",
        )
        for k in range(5):
            disk(t.metal, x, 8.351 + k * 0.105, -5.989, 0.421, 0.044, "brass", 20)
        disk(t.ink, x, 8.35, -5.989, 0.27, 0.499, "oil")
        lathe(t.steel, x, 8.848, -5.989, [(0, 0.522), (0.054, 0.522), (0.172, 0.109)], "iron")
    detail.foundry(plan, lights["foundry"])


def vault(mid, right):
    # Deep elliptical bays of laminated rays. The lookout has a light half
    # canopy so the telescope sightline stays open across the water.
    outside = not music and right
    z0 = -0.68 if outside else -7.812
    z1 = 4.459
    mat = t.pearl if music else t.ceramic

    def arc(u, z, h=0):
        span = 5.552
        return (
            mid + span * (2 * u - 1),
            4.686 + (2.26 if music else 1.69) * sin(pi * u) + h + 0.202 * cos((z - 2) * 0.48),
            z,
        )

    for j in range(11):
        z = z0 + (z1 - z0) * j / 10
        if j < 10:
            sheet(
                mat,
                [[arc(k / 30, z + t0, 0.112) for k in range(31)] for t0 in [0, (z1 - z0) / 10]],
                "ivory" if music else "glaze",
            )
        if j % 2 == 0:
            path(t.wood, [arc(k / 28, z) for k in range(29)], 0.112, "walnut", 9)
        if j in (0, 10):
            path(t.metal, [arc(k / 32, z, 0.083) for k in range(33)], 0.158, "brass", 9)
            path(t.lamp, [arc(k / 32, z + 0.123) for k in range(33)], 0.041, "gold", 8)
    for k in range(13):
        path(
            t.wood,
            [arc(k / 12, z0 + (z1 - z0) * j / 10, -0.09) for j in range(11)],
            0.057,
            "cedar",
            6,
        )
    for side in (-1, 1):
        x = mid + side * 5.49
        box(t.wood, x, 4.559, (z0 + z1) / 2, 0.248, 0.248, z1 - z0, "walnut")
        if outside and side == 1:
            box(t.wood, x, 2.26, z0 + 0.134, 0.236, 4.52, 0.259, "walnut")
    box(t.wood, mid, 4.518, 3.33, 11.387, 0.296, 0.287, "walnut")
    if outside:
        return
    t.glaze_sections((mid - 5.493, -7.702), (mid + 5.493, -7.702), 4.55)
    side = 1 if right else -1
    t.glaze_sections((mid + side * 5.49, -7.702), (mid + side * 5.49, 3.346), 4.55)
    for x in (mid - 3.64, mid + 3.64):
        for z in [-4.862, 0.918]:
            ceiling = arc(0.5 + (x - mid) / 11.104, z)[1]
            R(t.metal, (x, 3.719, z), (x, ceiling + 0.113, z), 0.016, "brass", 6)
            t.orb(x, 3.581, z, 0.226)
            disk(t.metal, x, 3.79, z, 0.104, 0.078, "brass")


def table(rect, h, iron=False):
    l, r, b, f = rect
    material = t.steel if iron else t.wood
    tone = "steel" if iron else "cedar"
    slab(material, [l, r, b, f - 0.021] if iron else rect, h - 0.076, 0.152, tone, 0.041)
    for end in [l + 0.201, r - 0.201]:
        for z in (b + 0.217, f - 0.217):
            bevel(material, end, (h - 0.145) / 2, z, 0.146, h - 0.145, 0.145, 0.02, tone)
            disk(t.metal, end, 0, z, 0.121, 0.067, "iron")
        box(material, end, 0.252, (b + f) / 2, 0.093, 0.103, f - b - 0.362, tone)
    box(material, (l + r) / 2, 0.263, b + 0.215, r - l - 0.328, 0.202, 0.13, tone)
    for x in [l + 0.579, r - 0.579]:
        bevel(material, x, h - 0.391, (b + f) / 2, 0.724, 0.485, f - b - 0.228, 0.037, tone)
        for k in range(3):
            y = h - 0.234 - 0.154 * k
            box(t.metal, x, y, f - 0.103, 0.657, 0.137, 0.031, "iron")
            box(t.metal, x, y, f - 0.072, 0.218, 0.026, 0.05, "brass")


def foundry_bays():
    industrial_roof()
    a, b = plan["stops"]
    # Equipment banks with vents, selectors and a continuous copper conduit.
    for rect in fixtures[2:]:
        l, r, u, v = rect
        s = 1 if l < 22 else -1
        x = (l + r) * 0.5
        for j in range(6):
            z = u + 0.628 + 1.112 * j
            bevel(t.steel, x, 1.253, z, 0.897, 2.506, 1.021, 0.042, "iron")
            for k in range(9):
                y = 0.28 + 0.236 * k
                box(t.ink, x + 0.455 * s, y, z, 0.054, 0.206, 0.956, "oil")
                for m in range(6):
                    box(
                        t.metal,
                        x + 0.486 * s,
                        y,
                        z - 0.191 + 0.108 * m,
                        0.011,
                        0.139,
                        0.078,
                        "iron",
                    )
                for m in range(2):
                    box(
                        t.lamp if (j + k + m) % 4 else t.blue,
                        x + 0.486 * s,
                        y,
                        z - 0.381 + m * 0.054,
                        0.009,
                        0.041,
                        0.026,
                        "gold",
                    )
        for k in range(3):
            R(
                t.metal,
                (x - 0.305 + 0.294 * k, 2.693, u),
                (x - 0.305 + 0.294 * k, 2.693, v),
                0.065,
                "brass",
                10,
            )
    x = a["stand"][0]
    table(fixtures[0], 0.916, True)
    bevel(t.ink, x, 0.938, -2.584, 3.195, 0.044, 1.125, 0.021, "oil")
    for i in [-1, 1]:
        cx = x + i * 0.804
        bevel(t.ink, cx, 0.952, -3.221, 0.575, 0.07, 0.549, 0.034, "iron")
        box(t.metal, cx, 1.263, -3.411, 0.119, 0.596, 0.086, "steel")
        bevel(t.ink, cx, 1.638, -3.282, 1.578, 0.901, 0.169, 0.044, "midnight")
        screen = screens["systems"][0 if i < 0 else 1]
        front(
            t.dials,
            *screen["center"],
            screen["width"],
            screen["height"],
            (4 if i < 0 else 772, 654, 759, 365),
        )
        for j in range(4):
            box(t.metal, cx + 0.532 + 0.046 * j, 1.209, -3.19, 0.021, 0.011, 0.021, "brass")
    # Cutaway board: copper traces fan out beneath a clear inspection plate.
    bevel(t.leaf, x, 0.978, -2.542, 1.324, 0.036, 0.723, 0.013, "reef")
    for cx in [x - 0.57, x + 0.57]:
        for z in [-2.823, -2.249]:
            disk(t.metal, cx, 0.996, z, 0.024, 0.153, "brass")
            disk(t.ink, cx, 1.147, z, 0.028, 0.016, "iron")
    for j in range(2):
        s = 1 if j else -1
        for k in range(15):
            z = -2.542 + 0.028 * (k - 7)
            path(
                t.metal,
                [
                    (x + s * 0.165, 0.999, z),
                    (x + s * 0.212, 1, z),
                    (x + s * 0.343, 1, z + 0.011 * (k - 7)),
                    (x + s * 0.422, 1, z + 0.011 * (k - 7)),
                ],
                0.005,
                "brass",
                4,
            )
            box(t.ink, x + s * 0.435, 1.019, z + 0.011 * (k - 7), 0.046, 0.043, 0.028, "charcoal")
    bevel(t.metal, x, 1.014, -2.542, 0.346, 0.04, 0.42, 0.013, "steel")
    bevel(t.ink, x, 1.042, -2.542, 0.293, 0.028, 0.374, 0.012, "midnight")
    for i in range(6):
        for j in range(4):
            box(
                t.blue if i == 2 and j == 2 else t.metal,
                x - 0.094 + j * 0.063,
                1.06,
                -2.684 + i * 0.057,
                0.051,
                0.008,
                0.045,
                "indigo",
            )
    box(t.glass, x, 1.139, -2.542, 1.259, 0.013, 0.68, "mist")
    for cx in (x - 1.197, x + 1.197):
        bevel(t.steel, cx, 1.012, -2.52, 0.674, 0.113, 0.538, 0.036, "iron")
        for k in range(6):
            for j in range(4):
                bevel(
                    t.lamp if (k, j) == (3, 2) else t.ink,
                    cx - 0.247 + j * 0.122 + 0.061 * k * 0.34,
                    1.087,
                    -2.693 + k * 0.067,
                    0.106,
                    0.041,
                    0.052,
                    0.007,
                    "ivory" if k % 2 else "oil",
                )
        disk(t.metal, cx + 0.232, 1.071, -2.667, 0.051, 0.081, "brass", 22)
        disk(t.ink, cx + 0.232, 1.153, -2.667, 0.043, 0.005, "iron", 20)

    harness(b)


def harness(stop):
    """A five-channel trace console with a central readout, cast brackets,
    shielded cable runs, and individually engraved modules. The driver projects
    the selected trace onto the screen and illuminates its physical channel."""
    x = stop["stand"][0]
    table(fixtures[1], 0.804, True)
    screen = screens["workshop"]
    ux, uy, uz = screen["center"]
    for direction in [-1, 1]:
        # Two rack frames; cables emerge through grommets into the spine.
        col = x + 2.136 * direction
        bevel(t.ink, col, 0.881, -3.481, 0.764, 0.154, 1.205, 0.034, "iron")
        bevel(t.steel, col, 1.984, -3.559, 0.677, 2.094, 0.933, 0.038, "iron")
        for side in (-1, 1):
            box(t.metal, col + side * 0.315, 1.973, -3.081, 0.047, 1.973, 0.078, "brass")
        for j in range(5):
            cy = 1.187 + j * 0.378
            bevel(t.ink, col, cy, -3.103, 0.552, 0.339, 0.151, 0.018, "midnight")
            for k in range(6):
                px = col - 0.197 + 0.079 * k
                box(t.metal, px, cy + 0.034, -3.022, 0.044, 0.147, 0.025, "iron")
                box(
                    t.blue if k == j else t.metal,
                    px,
                    cy - 0.066,
                    -3.009,
                    0.031,
                    0.009,
                    0.014,
                    "sky" if k == j else "steel",
                )
            for a in (-1, 1):
                bevel(
                    t.metal,
                    col + a * 0.232,
                    cy - 0.117,
                    -3.005,
                    0.032,
                    0.046,
                    0.042,
                    0.008,
                    "steel",
                )
        # Faceplate surrounds a hand-operated patch bank for inputs and review.
        bevel(t.ink, col, 1.09, -2.633, 0.714, 0.572, 0.464, 0.042, "iron")
        bevel(t.metal, col, 1.09, -2.397, 0.653, 0.52, 0.048, 0.014, "steel")
        for j, title in enumerate(("TASK", "DIFF") if direction < 0 else ("CHECK", "REVIEW")):
            cy = 1.207 - j * 0.243
            bevel(t.ink, col, cy, -2.364, 0.59, 0.195, 0.031, 0.013, "charcoal")
            text(t.linen, title, col + 0.076, cy, -2.346, len(title) * 0.044, 0.061, "ivory")
            disk(t.metal, col - 0.182, cy, -2.364, 0.078, 0.047, "brass", 24, "z")
            disk(t.ink, col - 0.182, cy, -2.319, 0.059, 0.068, "iron", 24, "z")
            disk(
                t.lamp if j == 0 else t.blue,
                col - 0.182,
                cy,
                -2.25,
                0.024,
                0.012,
                "ivory",
                18,
                "z",
            )
        # Insulated patch leads terminate in a cast bus alongside the glass.
        port = x + direction * 1.746
        bevel(t.ink, port, 1.582, -3.149, 0.116, 0.526, 0.157, 0.025, "iron")
        for j in range(3):
            cx = col + direction * (j - 1) * 0.164
            py = 1.457 + 0.122 * j
            points = [(cx, 1.368, -2.683), (cx, 1.433, -2.683)]
            for k in range(1, 13):
                u = k / 12
                points.append(
                    (
                        port + (cx - port) * (1 - u) ** 2,
                        1.433 + (py - 1.433) * u + (0.108 + 0.021 * j) * sin(pi * u),
                        -2.683 - 0.331 * u * u,
                    )
                )
            points.append((port, py, -3.115))
            path(t.ink if j != 1 else t.metal, points, 0.019, "oil" if j != 1 else "safety", 8)
            disk(t.metal, cx, 1.369, -2.683, 0.036, 0.049, "brass", 10)
            disk(t.metal, port, py, -3.101, 0.033, 0.082, "steel", 10, "z")
        # Cast feet and rail fastening the screen to the bench.
        post = x + direction * 1.072
        bevel(t.ink, post, 0.854, -3.477, 0.574, 0.1, 0.776, 0.025, "oil")
        box(t.metal, post, 1.196, -3.391, 0.217, 0.586, 0.298, "steel")
        for s in (-1, 1):
            disk(t.metal, post + s * 0.18, 0.905, -3.236, 0.032, 0.023, "brass", 6)
        box(t.metal, col, 3.075, -3.513, 0.764, 0.095, 1.064, "safety")
    # The brass reveal and gasket sit slightly behind the UV-mapped glass.
    bevel(t.ink, ux, uy, uz - 0.222, 3.527, 1.798, 0.407, 0.081, "oil")
    bevel(t.metal, ux, uy, uz - 0.027, 3.43, 1.711, 0.048, 0.016, "brass")
    bevel(t.ink, ux, uy, uz - 0.012, 3.383, 1.66, 0.021, 0.009, "charcoal")
    front(t.dials, ux, uy, uz, screen["width"], screen["height"], (7, 6, 1522, 637))
    for s in [-1, 1]:
        for j in range(4):
            x0 = x + s * 1.651
            y0 = uy - 0.694 + j * 0.462
            disk(t.metal, x0, y0, uz - 0.006, 0.017, 0.012, "steel", 8, "z")
            box(t.ink, x0, y0, uz + 0.005, 0.014, 0.004, 0.004, "iron")
    # Brushed key bank. Recessed dark lenses remain visible outside desk mode.
    bevel(t.steel, x, 0.843, -2.717, 3.286, 0.078, 1.059, 0.027, "iron")
    for j, stage in enumerate(modules):
        cx, cy, cz = stage["center"]
        bevel(t.ink, cx, 0.999, -2.822, 0.608, 0.274, 0.517, 0.028, "iron")
        bevel(t.metal, cx, 1.004, -2.567, 0.583, 0.238, 0.041, 0.018, "charcoal")
        box(t.ink, cx, cy, cz - 0.002, stage["width"], stage["height"], 0.006, "midnight")
        title = stage["label"].upper()
        text(t.lamp, title, cx, 0.991, cz, min(0.503, len(title) * 0.047), 0.062, "ivory")
        # Channel selectors, machined collars, detent marks and orange keycaps.
        disk(t.metal, cx, 0.882, -2.359, 0.127, 0.029, "iron", 24)
        disk(t.metal, cx, 0.911, -2.359, 0.107, 0.023, "brass", 24)
        disk(t.ink, cx, 0.934, -2.359, 0.087, 0.027, "scarlet" if j == 4 else "oil", 24)
        text(t.linen, "0" + str(j + 1), cx, 0.963, -2.359, 0.101, 0.059, "ivory", True)
        for i in range(8):
            a = i * pi / 4
            disk(
                t.ink,
                cx + 0.142 * sin(a),
                0.882,
                -2.359 + 0.142 * cos(a),
                0.006,
                0.002,
                "iron",
                6,
            )
    for s in (-1, 1):
        bevel(t.metal, x + s * 1.471, 1.129, -3.092, 0.176, 0.052, 0.474, 0.015, "iron")


def lounge(rect):
    x, z = center(rect)
    for s in [-1, 1]:
        a = x + s * 0.706
        for side in (-1, 1):
            for frontz in [-0.44, 0.464]:
                disk(t.metal, a + 0.483 * side, 0, z + frontz, 0.059, 0.173, "brass", 12)
        bevel(t.wood, a, 0.217, z, 1.29, 0.156, 1.264, 0.069, "walnut")
        bevel(t.linen, a, 0.401, z - 0.093, 1.134, 0.307, 1.102, 0.149, "scarlet")
        bevel(t.linen, a, 0.842, z + 0.457, 1.218, 1.349, 0.418, 0.173, "claret")
        bevel(t.linen, a, 0.978, z + 0.234, 1.048, 1.04, 0.247, 0.113, "upholstery")
        for i in range(5):
            u = a - 0.352 + i * 0.176
            bevel(t.linen, u, 0.961, z + 0.125, 0.172, 0.83, 0.083, 0.04, "claret")
            disk(t.linen, u, 1.092, z + 0.08, 0.018, 0.01, "upholstery", 10, "z")
        # Welt on the back of the shell and the end of each armrest.
        path(
            t.wood,
            [
                (a + u, h, z + 0.66)
                for u, h in [
                    (-0.444, 0.32),
                    (-0.444, 1.276),
                    (-0.418, 1.32),
                    (-0.38, 1.345),
                    (0.38, 1.345),
                    (0.418, 1.32),
                    (0.444, 1.276),
                    (0.444, 0.32),
                ]
            ],
            0.013,
            "walnut",
            8,
        )
        box(t.metal, a, 0.406, z + 0.666, 0.38, 0.022, 0.014, "brass")
        box(t.lamp, a, 0.385, z + 0.666, 0.301, 0.009, 0.015, "gold")
        for side in (-1, 1):
            bevel(t.linen, a + side * 0.583, 0.501, z - 0.049, 0.163, 0.466, 1.071, 0.068, "claret")
            bevel(t.wood, a + side * 0.583, 0.726, z - 0.049, 0.162, 0.066, 1.069, 0.031, "walnut")
        disk(t.metal, a + 0.583, 0.758, z - 0.412, 0.065, 0.012, "brass")
        disk(t.ink, a + 0.583, 0.77, z - 0.412, 0.053, 0.003, "oil")


def music_bays():
    detail.theatre(plan, lights["after-hours"])
    x, z = center(fixtures[0])
    for dx in (-3.51, 3.51):
        box(t.ink, x + dx, 0.17, z, 0.28, 0.34, 0.367, "iron")
    bevel(t.ink, x, 2.758, z, 8.22, 4.89, 0.414, 0.126, "midnight")
    screen = screens["cinema"]
    front(t.dials, *screen["center"], screen["width"], screen["height"], (2, 2, 1531, 859))
    for s in (-1, 1):
        box(t.metal, x, 2.76 + s * 2.308, z + 0.218, 8.095, 0.06, 0.104, "brass")
    for rect in fixtures[1:5]:
        lounge(rect)
    # Deep folds open around each proscenium.
    for j, stop in enumerate(plan["stops"]):
        mid = stop["stand"][0]
        for s in (-1, 1):
            rows = []
            for y in [0.08, 0.53, 1.43, 1.96, 2.65, 3.72, 4.61]:
                width = 1.212 + 0.462 * cos(y * 1.308)
                rows.append(
                    [
                        (
                            mid + s * (5.301 - width * k / 36),
                            y,
                            -7.081 + 0.135 * cos(k * 1.165) + 0.133 * sin(y),
                        )
                        for k in range(37)
                    ]
                )
            sheet(t.linen, rows, "upholstery")
            path(t.metal, rows[2], 0.037, "brass", 6)
            path(t.metal, rows[0], 0.027, "brass", 6)
        R(t.metal, (mid - 5.286, 4.597, -7.12), (mid + 5.286, 4.597, -7.12), 0.063, "brass", 12)
    # Polished concert grand, curved bent rim, soundboard and lid.
    mid = plan["stops"][1]["stand"][0]

    # The original profile is in drafting units. Transform all the components
    # about one pivot to give the keys a height of 776 mm, the bench 426 mm.
    first = [(mesh, len(mesh.vertices)) for mesh, *_ in t.finishes]

    def footprint(y, tilt=0):
        side = [(1.153, -3.061), (1.153, -3.508)]
        for k in range(1, 17):
            t0 = k / 16
            side.append((1.153 - 1.17 * (1 - cos(pi * t0)) / 2, -3.508 - 1.24 * t0))
        for k in range(17):
            a = k * pi / 16
            side.append((-0.585 + 0.568 * cos(a), -4.748 - 0.693 * sin(a)))
        side += [(-1.153, -3.061)]
        return [(mid + u, y + (1.153 - u) * tilt, z) for u, z in side]

    def body(y, h, tilt, m, c):
        top = footprint(y + h, tilt)
        bottom = footprint(y, tilt)
        sheet(m, [bottom + [bottom[0]], top + [top[0]]], c)
        P(m, top, c)
        P(m, bottom[::-1], c)

    body(0.824, 0.239, 0, t.ink, "midnight")
    body(1.063, 0.025, 0, t.metal, "brass")
    body(1.088, 0.217, 0, t.ink, "oil")
    body(1.306, 0.009, 0.521, t.wood, "walnut")
    body(1.315, 0.062, 0.521, t.ink, "midnight")
    path(t.metal, footprint(1.344, 0.521), 0.016, "brass", 7)
    R(t.metal, (mid - 0.812, 1.313, -3.97), (mid - 0.622, 2.236, -4.02), 0.032, "brass", 10)
    for i in range(66):
        x0 = mid - 1.038 + i * 0.03
        R(t.metal, (x0, 1.314, -3.509), (x0, 1.314, -4.818 + i * 0.023), 0.005, "brass", 4)
    # 52 naturals and 36 accidentals, from A0 through C8.
    for k in range(52):
        u = mid - 1.02 + (k + 0.5) * 2.04 / 52
        box(t.linen, u, 1.089, -2.862, 0.038, 0.059, 0.381, "ivory")
        if k < 51 and (k + 5) % 7 not in [2, 6]:
            bevel(t.ink, u + 0.0196, 1.137, -2.944, 0.026, 0.049, 0.227, 0.009, "oil")
    bevel(t.ink, mid, 1.024, -2.874, 2.32, 0.105, 0.482, 0.04, "midnight")
    box(t.metal, mid, 1.038, -2.632, 2.193, 0.012, 0.012, "brass")
    # Cut the keyboard into a distinct front shelf.
    for s in [-1, 1]:
        bevel(t.ink, mid + s * 1.102, 1.133, -2.844, 0.171, 0.218, 0.421, 0.047, "oil")
    for x0, z in [(mid - 1.015, -3.247), (mid + 1.015, -3.247), (mid - 0.587, -5.174)]:
        lathe(
            t.ink,
            x0,
            0.114,
            z,
            [(0, 0.048), (0.581, 0.095), (0.679, 0.139), (0.747, 0.162)],
            "midnight",
            16,
        )
        disk(t.metal, x0, 0, z, 0.077, 0.117, "brass", 18)
    for s in (-1, 1):
        box(t.ink, mid + s * 0.126, 0.453, -3.317, 0.039, 0.789, 0.061, "oil")
    box(t.ink, mid, 0.119, -3.317, 0.371, 0.141, 0.125, "oil")
    for k in (-1, 0, 1):
        R(
            t.metal,
            (mid + 0.091 * k, 0.113, -3.29),
            (mid + 0.093 * k, 0.098, -3.073),
            0.026,
            "brass",
            12,
        )
    for s in (-1, 1):
        for f in (-1, 1):
            disk(t.ink, mid + s * 0.427, 0, -2.054 + f * 0.18, 0.032, 0.523, "oil")
    bevel(t.ink, mid, 0.523, -2.054, 1.065, 0.183, 0.516, 0.079, "claret")
    detail.recital(mid)
    for mesh, index in first:
        mesh.vertices[index:] = [
            (mid + (a - mid) * 0.70, 3.22 + (b - 3.22) * 0.81, h * 0.694)
            for a, b, h in mesh.vertices[index:]
        ]
    for rect in fixtures[6:8]:
        first = [(mesh, len(mesh.vertices)) for mesh, *_ in t.finishes]
        x, z = center(rect)
        disk(t.metal, x, 0, z, 0.391, 0.074, "brass", 24)
        disk(t.ink, x, 0.074, z, 0.081, 0.567, "iron")
        bevel(t.wood, x, 1.349, z, 1.093, 1.446, 0.938, 0.088, "walnut")
        bevel(t.ink, x, 1.349, z + 0.461, 1, 1.347, 0.084, 0.031, "iron")
        for r, y in [(0.354, 1.126), (0.193, 1.765)]:
            lathe(
                t.ink,
                x,
                y,
                z + 0.502,
                [(0, r), (0.066, r), (0.099, r * 0.83), (0.048, r * 0.395), (0.115, r * 0.21)],
                "oil",
                28,
                "z",
            )
            disk(t.metal, x, y, z + 0.615, 0.22 * r, 0.014, "brass", 20, "z")
            path(
                t.metal,
                [
                    (x + r * cos(k * pi / 16), y + r * sin(k * pi / 16), z + 0.562)
                    for k in range(33)
                ],
                0.011,
                "brass",
                6,
            )
            for dx in (-0.4, 0.4):
                disk(t.metal, x + dx, y, z + 0.498, 0.012, 0.014, "brass", 8, "z")
        for mesh, index in first:
            mesh.vertices[index:] = [
                (x + (a - x) * 0.67, -z + (b + z) * 0.67, h * 0.71)
                for a, b, h in mesh.vertices[index:]
            ]


def field_bays():
    import tide_bindery as bindery

    bindery.luminaires(lights["fieldnotes"])
    # Cabinets face the central aisle along their respective walls.
    for j, rect in enumerate(fixtures[2:4]):
        l, r, u, v = rect
        height = 3.787
        length = v - u if j == 0 else r - l

        def shelf(mat, a, y, w, h, d, c, forward=0):
            if j == 0:
                box(mat, (l + r) / 2 + forward, y, u + a, d, h, w, c)
            else:
                box(mat, l + a, y, (u + v) / 2 + forward, w, h, d, c)

        for k in range(7):
            y = 0.076 + k * 0.612
            shelf(t.wood, length * 0.5, y, length, 0.071, 0.751, "walnut")
            if k == 6:
                break
            for bay in range(5):
                bindery.folios(shelf, length, k, bay, rng)
        for k in range(6):
            shelf(
                t.wood,
                0.038 + k * (length - 0.076) / 5,
                height / 2,
                0.076,
                height,
                0.741,
                "cedar",
            )
    # Hand-screw book press, registration stops, wheel and folding table.
    x, z = center(fixtures[0])
    table(fixtures[0], 0.816)
    bevel(t.wood, x, 0.86, z, 1.433, 0.088, 1.018, 0.031, "walnut")
    for side in (-1, 1):
        u = x + 0.526 * side
        lathe(
            t.ink,
            u,
            0.902,
            z - 0.09,
            [
                (0, 0.127),
                (0.067, 0.128),
                (0.126, 0.092),
                (0.626, 0.073),
                (0.688, 0.097),
                (0.77, 0.098),
            ],
            "reef",
            24,
        )
        for y in (0.924, 1.541, 1.627):
            disk(t.metal, u, y, z - 0.09, 0.103, 0.033, "brass", 20)
    bevel(t.ink, x, 1.633, z - 0.09, 1.319, 0.171, 0.229, 0.046, "reef")
    for side in (-1, 1):
        disk(t.metal, x + side * 0.526, 1.715, z - 0.09, 0.078, 0.044, "brass", 6)
    bevel(t.metal, x, 1.301, z - 0.09, 0.837, 0.097, 0.697, 0.023, "brass")
    bevel(t.wood, x, 1.248, z - 0.09, 0.853, 0.044, 0.714, 0.017, "cedar")
    disk(t.ink, x, 1.347, z - 0.09, 0.058, 0.621, "iron", 24)
    path(
        t.metal,
        [
            (x + 0.059 * cos(j * pi / 6), 1.356 + 0.0032 * j, z - 0.09 + 0.059 * sin(j * pi / 6))
            for j in range(181)
        ],
        0.009,
        "steel",
        5,
    )
    disk(t.metal, x, 1.92, z - 0.09, 0.089, 0.081, "brass", 20)
    R(t.wood, (x - 0.446, 1.974, z - 0.09), (x + 0.446, 1.974, z - 0.09), 0.033, "walnut", 16)
    for side in (-1, 1):
        lathe(
            t.metal,
            x + 0.446 * side,
            1.976,
            z - 0.09,
            [(-0.065, 0.019), (-0.037, 0.055), (0.018, 0.066), (0.056, 0.036), (0.066, 0.012)],
            "brass",
            20,
        )
    # A small relief print cradled on the press bed.
    bevel(t.wood, x, 0.936, z, 0.778, 0.066, 0.597, 0.015, "cedar")
    box(t.linen, x, 0.976, z, 0.72, 0.014, 0.546, "paper")
    t.label(
        t.printed,
        [
            (x + a, 0.984, z + b)
            for a, b in [(-0.334, 0.242), (0.334, 0.242), (0.334, -0.242), (-0.334, -0.242)]
        ],
        (3, 653, 549, 366),
    )
    t.notebook(x + 1.327, 0.816, z + 0.152, 1.344)
    bindery.platen(x, z)
    for u in [x - 0.922, x + 0.922]:
        disk(t.wood, u, 0.816, z - 0.413, 0.092, 0.103, "cedar", 16)
        disk(t.linen, u, 0.919, z - 0.413, 0.088, 0.136, "kelp" if u < x else "claret", 20)
        disk(t.wood, u, 1.055, z - 0.413, 0.092, 0.021, "cedar", 16)
    # Sea-facing lookout, opposite seats and three-point oak tripod.
    for j, rect in enumerate(fixtures[4:]):
        l, r, u, v = rect
        cx, cz = center(rect)
        side = 1 if j == 0 else -1
        for s in [-1, 1]:
            for f in [-1, 1]:
                box(t.metal, cx + s * 0.34, 0.231, cz + f * 1.469, 0.093, 0.462, 0.105, "iron")
        for k in range(7):
            bevel(t.wood, cx - 0.496 + k * 0.166, 0.479, cz, 0.149, 0.092, 3.507, 0.016, "cedar")
        for f in [-1, 1]:
            box(t.metal, cx - 0.476 * side, 0.677, cz + f * 1.478, 0.074, 0.732, 0.09, "iron")
        for k in range(3):
            bevel(
                t.wood,
                cx - 0.478 * side,
                0.693 + k * 0.142,
                cz,
                0.113,
                0.127,
                3.519,
                0.021,
                "walnut",
            )
    cx, cz = center(fixtures[1])
    for j in range(3):
        a = pi / 6 + j * tau / 3
        base = Vector((cx + 1.018 * cos(a), 0.05, cz + 1.018 * sin(a)))
        top = Vector((cx + 0.219 * cos(a), 1.222, cz + 0.219 * sin(a)))
        disk(t.metal, base.x, 0, base.z, 0.112, 0.103, "iron", 14)
        R(t.wood, base, top, 0.082, "cedar", 10)
        for f in [0.091, 0.52, 0.861]:
            R(t.metal, base.lerp(top, f), base.lerp(top, f + 0.053), 0.091, "brass", 12)
        R(t.metal, (cx, 0.566, cz), base.lerp(top, 0.44), 0.027, "brass", 10)
    lathe(
        t.metal,
        cx,
        1.18,
        cz,
        [(0, 0.294), (0.099, 0.316), (0.156, 0.281), (0.19, 0.13), (0.254, 0.129)],
        "brass",
        36,
    )
    disk(t.ink, cx, 1.24, cz, 0.32, 0.038, "iron", 36)
    for k in range(36):
        a = tau * k / 36
        R(
            t.ink,
            (cx + 0.278 * cos(a), 1.337, cz + 0.278 * sin(a)),
            (cx + 0.231 * cos(a), 1.337, cz + 0.231 * sin(a)),
            0.004,
            "iron",
            4,
        )
    for s in (-1, 1):
        bevel(t.metal, cx + 0.226 * s, 1.512, cz, 0.071, 0.432, 0.139, 0.021, "brass")
    R(t.ink, (cx - 0.324, 1.689, cz), (cx + 0.324, 1.689, cz), 0.088, "iron", 24)

    # The optical axis points through the open rail. The eye piece faces the path.
    def point(t0):
        return Vector((cx + 0.215 * t0, 1.695 + 0.06 * t0, cz - t0))

    for a, b, r, m, c in [
        (-0.918, -0.839, 0.088, t.ink, "oil"),
        (-0.84, -0.616, 0.074, t.metal, "steel"),
        (-0.722, -0.647, 0.093, t.metal, "brass"),
        (-0.627, -0.412, 0.109, t.ink, "oil"),
        (-0.411, 0.77, 0.174, t.metal, "brass"),
        (-0.279, 0.223, 0.182, t.ink, "reef"),
        (0.57, 1.014, 0.204, t.metal, "brass"),
        (0.722, 0.957, 0.212, t.ink, "oil"),
        (0.977, 1.135, 0.228, t.metal, "brass"),
    ]:
        R(m, point(a), point(b), r, c, 36)
    bindery.optics(cx, cz, point)
    for k in range(9):
        s = -0.608 + k * 0.018
        R(t.metal, point(s), point(s + 0.009), 0.112, "brass", 24)
    R(t.metal, (cx - 0.325, 1.689, cz), (cx - 0.472, 1.447, cz + 0.404), 0.027, "brass", 12)
    R(t.ink, (cx - 0.472, 1.447, cz + 0.404), (cx - 0.527, 1.377, cz + 0.593), 0.046, "oil", 12)


def build(key):
    global plan, foundry, music, rng, blocks, fixtures
    rng = random.Random(2496)
    plan = quarters[key]
    blocks = plan["blockers"]
    fixtures = blocks[11:]
    foundry = key == "foundry"
    music = key == "after-hours"
    t.start(key)
    for i, finish in enumerate(t.finishes):
        if finish[0] is t.linen and not foundry:
            t.finishes[i] = (*finish, "cotton", 0.32)
        if finish[0] is t.ink and music:
            t.finishes[i] = (*finish[:2], 0.23, finish[3])
    # Keep the finish registry, discard the primary hall's foundation.
    for mesh, *rest in t.finishes:
        mesh.vertices.clear()
        mesh.colors.clear()
        mesh.faces.clear()
    t.make_scales = plates
    ground()
    if foundry:
        foundry_bays()
    else:
        for j, stop in enumerate(plan["stops"]):
            vault(stop["stand"][0], j > 0)
        if music:
            music_bays()
        else:
            field_bays()
    detail.finish_floor(plan["bounds"], fixtures, "wharfAsh" if foundry else "sand")
    t.export(key + "-quarter")


if __name__ == "__main__":
    keys = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else list(quarters)
    for key in keys:
        build(key)
