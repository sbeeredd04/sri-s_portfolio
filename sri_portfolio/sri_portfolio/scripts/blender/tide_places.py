"""Night Line's three public pavilions. Run from the app root with
blender -b --factory-startup --python-exit-code 1 -P scripts/blender/tide_places.py

Append -- foundry, -- fieldnotes or -- after-hours for one pavilion.
Export uses the app's Node dependencies and python3 with Pillow and macOS
supplemental fonts. The resulting GLBs include their typeset textures.

All coordinates, including exported pivot locations, are in Three's Y-up frame.
Each finish is joined into one batch. Each named appliance has its own local pivot.
"""

import json
import random
import re
import subprocess
import sys
import tempfile
from math import atan2, cos, exp, hypot, pi, sin, tau
from pathlib import Path


# Print the lettering once at export, instead of turning every glyph and
# tick into triangles. The atlas is embedded as a single mipmapped WebP.
def press(slug, destination):
    from PIL import Image, ImageDraw, ImageFont

    atlas = Image.new("RGB", (1536, 1024), "#151B22")
    draw = ImageDraw.Draw(atlas)
    rng = random.Random(41)
    fonts = Path("/System/Library/Fonts/Supplemental")
    mono, book, hand = "Courier New Bold", "Georgia", "Bradley Hand Bold"
    ink, brick, paper, teal = "#2E363C", "#AB482E", "#F7E9C9", "#247268"
    cyan, mint, amber, night = "#5BDFFF", "#B2F8E1", "#FFBE66", "#101E31"

    def type_at(x, y, label, size, col, face="Arial Bold", anchor="lm"):
        font = ImageFont.truetype(str(fonts / (face + ".ttf")), size)
        draw.text((x, y), label, font=font, fill=col, anchor=anchor)

    def spot(x, y, radius, col, outline=None, width=1):
        draw.ellipse(
            (x - radius, y - radius, x + radius, y + radius), col, outline=outline, width=width
        )

    def coast(left, top, width, height, seed):
        # Three runs of ink and a circular reserve, as in a small relief print.
        draw.rectangle((left, top, left + width, top + height), "#AFCFD1")
        spot(
            left + width * (0.26 + 0.17 * (seed % 3)),
            top + height * 0.33,
            height * 0.17,
            "#FFF5D3",
        )
        for k, tone in enumerate(["#7EA39A", "#467774", "#214843"]):
            ridge = []
            for i in range(65):
                t = i / 64
                f = (
                    0.43
                    + 0.169 * k
                    + 0.127 * sin(t * 6 + seed + k)
                    + 0.049 * cos(t * 19 + seed - 2 * k)
                    + rng.uniform(-0.025, 0.025)
                )
                ridge.append((left + t * width, top + f * height))
            draw.polygon(ridge + [(left + width, top + height), (left, top + height)], tone)

    if slug in ("foundry", "fieldnotes"):
        # Each side bends with its own leaf. Subject lines come from the public
        # Fieldnotes index and the earlier portfolio blog, or the project catalog.
        notes = (
            [
                (
                    "Fieldnotes",
                    "Things I make",
                    ["When agents do", "more, what do", "engineers do?"],
                    ["Context", "Coordination", "Review"],
                ),
                ("October 2025", "How I Power Up", ["Stoic", "Notion", "Endel", "SyncTasks"], []),
            ]
            if slug == "fieldnotes"
            else [
                (
                    "Foundry",
                    "Projects",
                    ["Aether", "Agentex", "GitCue"],
                    ["SimSim", "VoxelCV", "CSDNA"],
                ),
                (
                    "Foundry",
                    "Skills",
                    ["React Flow", "TypeScript", "Python"],
                    ["Swift", "Core ML"],
                ),
            ]
        )
        for j, (heading, title, lines, bullets) in enumerate(notes):
            x = j * 512
            draw.rectangle((x, 0, x + 511, 647), paper)
            for i in range(54):
                shade = int(244 - 51 * exp(-0.057 * i))
                xx = x + (i if j else 511 - i)
                draw.line((xx, 0, xx, 648), (shade, shade - 15, shade - 42))
            for i in range(11):
                y = 144 + 41 * i
                draw.line((x + 46, y, x + 468, y), "#CEC9A9", 1)
            type_at(x + 56, 66, heading.upper(), 22, brick, mono)
            type_at(x + 56, 119, title, 42, teal, book)
            if slug == "fieldnotes" and j:
                type_at(x + 56, 160, "My Day", 40, teal, book)
            for k, line in enumerate(lines):
                type_at(x + 65, 205 + k * 42, line, 39, ink, hand)
            if bullets:
                for k, label in enumerate(bullets):
                    y = 409 + 41 * k
                    draw.rectangle((x + 70, y - 12, x + 91, y + 9), outline=brick, width=3)
                    type_at(x + 108, y, label, 35, teal, hand)
            else:
                coast(x + 74, 391, 349, 149, 1)
            draw.line((x + 48, 581, x + 464, 581), ink, 2)
            type_at(x + 450, 607, f"0{j + 1}", 20, brick, mono, "rm")

    if slug == "fieldnotes":
        # A 512 px optical print shares the journal atlas. Oversample the fine
        # enamel letters, the curved aperture and the antireflective coating
        # only at export. No additional textures or geometry batches at runtime.
        ratio = 3
        optic = Image.new("RGB", (512 * ratio, 512 * ratio), "#151B22")
        pen = ImageDraw.Draw(optic)

        def rect(x, y, r, h=None):
            h = r if h is None else h
            return tuple(round(q * ratio) for q in (x - r, y - h, x + r, y + h))

        for radius, color in [
            (255, "#64656A"),
            (251, "#17191E"),
            (246, "#363E46"),
            (241, "#171C21"),
            (184, "#080F19"),
            (181, "#7D8071"),
            (178, "#101824"),
            (172, "#58636A"),
            (168, "#10161E"),
        ]:
            pen.ellipse(rect(256, 256, radius), fill=color)
        for i in range(48):
            a = tau * i / 48
            if abs(cos(a)) < 0.52:
                continue
            r = 207 if i % 4 == 0 else 220
            pen.line(
                [
                    tuple(int((256 + radius * t) * ratio) for t in (cos(a), sin(a)))
                    for radius in (r, 233)
                ],
                "#D6BB84",
                4 * ratio,
            )

        for y, name in [(45, "35 mm"), (468, "1 : 2.8")]:
            font = ImageFont.truetype(str(fonts / "Arial Bold.ttf"), ratio * 39)
            pen.text((256 * ratio, y * ratio), name, font=font, fill="#FFF1D0", anchor="mm")
        pen.ellipse(rect(56, 256, 10), "#E7462F")

        # The image beneath the front element: seven overlapping iris blades,
        # a dark pupil and several differently tinted internal reflections.
        for r in range(164, 0, -1):
            t = (r / 164) ** 2
            pen.ellipse(rect(256, 256, r), (9, int(19 + 44 * t), int(29 + 51 * t)))
        for j in range(7):
            a = tau * j / 7
            pen.polygon(
                [
                    tuple(round((256 + r * t) * ratio) for t in (cos(a + da), sin(a + da)))
                    for r, da in [(63, 0), (134, 0.39), (134, 0.87), (134, 1.32), (63, tau / 7)]
                ],
                ["#18274B", "#173448", "#173E47", "#122F3B", "#192842", "#152142", "#0B202D"][j],
            )
        for r, c in [
            (157, "#50969B"),
            (153, "#214F5F"),
            (138, "#173949"),
            (132, "#242C46"),
            (115, "#243753"),
            (88, "#173440"),
        ]:
            pen.ellipse(rect(256, 256, r), outline=c, width=3 * ratio)
        for r, a, b, width, tone in [
            (146, 210, 292, 6, "#6CB9C9"),
            (143, 27, 92, 7, "#689EC4"),
            (119, 14, 76, 5, "#65549B"),
            (106, 249, 328, 10, "#246C76"),
            (92, 266, 313, 4, "#67AFB4"),
            (76, 133, 197, 6, "#373676"),
        ]:
            pen.arc(rect(256, 256, r), start=a, end=b, fill=tone, width=width * ratio)
        for u, v, w, h, c in [
            (184, 174, 25, 14, "#5FA5B3"),
            (179, 171, 15, 9, "#DAECE3"),
            (206, 191, 6, 4, "#B6C9CE"),
            (303, 289, 9, 7, "#524384"),
            (316, 302, 4, 3, "#8F7AC1"),
        ]:
            pen.ellipse(rect(u, v, w, h), c)
        atlas.paste(optic.resize((512, 512), Image.Resampling.LANCZOS), (1024, 0))
        for k, label in enumerate(["2.8", "4", "5.6", "8", "11", "16"]):
            x = 1060 + k * 82
            type_at(x, 562, label, 38, paper, "Arial Bold", "mm")
            draw.line((x, 592, x, 620), amber, 5)
        draw.rectangle((0, 650, 555, 1023), paper)
        coast(22, 687, 218, 287, 1)
        type_at(266, 722, "FIELDNOTES", 34, ink)
        for k, label in enumerate(["Things I make", "Details I notice", "Away from the desk"]):
            type_at(266, 801 + k * 51, label, 26, teal, book)
        draw.line((266, 757, 515, 757), brick, 2)
        draw.rectangle((558, 651, 1535, 1023), "#24272B")
        # A coastal roll, from the bridge in morning fog to the last ferry.
        # Landmarks use broad silhouettes to read on a foreshortened proof.
        for i, (sky, water, shore) in enumerate(
            [
                ("#FAD296", "#689EA4", "#305566"),
                ("#CDE7CE", "#77ACA3", "#19473E"),
                ("#888AB4", "#48658A", "#252F47"),
                ("#ED9775", "#B56854", "#552F44"),
                ("#92CCDA", "#2D8295", "#123F53"),
                ("#2C3858", "#4D7193", "#1B243B"),
            ]
        ):
            x, y = 573 + 321 * (i % 3), 662 + 181 * (i // 3)
            draw.rectangle((x, y, x + 305, y + 148), sky)
            spot(
                x + [222, 176, 98, 146, 84, 215][i],
                y + [44, 58, 46, 65, 44, 39][i],
                [24, 29, 18, 41, 17, 15][i],
                "#FFF2BE",
            )
            draw.rectangle((x, y + 96, x + 305, y + 148), water)

            def line(points, fill, width=4):
                draw.line([(x + a, y + b) for a, b in points], fill, width)

            def silhouette(points, tone=shore):
                draw.polygon([(x + a, y + b) for a, b in points], tone)

            for k in range(13):
                w = rng.randrange(7, 35)
                a, b = rng.randrange(0, 304 - w), rng.randrange(99, 146)
                line([(a, b), (a + w, b)], sky, 2)
            if i == 0:
                silhouette([(0, 84), (32, 65), (94, 95), (0, 106)])
                for j in (71, 238):
                    line([(j, 17), (j, 114)], "#BC4124", 13)
                line([(0, 78), (305, 78)], "#9F3322", 8)
                line([(0, 60), (71, 23)], "#AF452C")
                line([(238, 23), (305, 60)], "#AF452C")
                line(
                    [(j, int(23 + 42 * sin(pi * (j - 71) / 167))) for j in range(71, 239)],
                    "#AF452C",
                )
            elif i == 1:
                silhouette([(0, 105), (104, 30), (157, 88), (246, 43), (305, 94)], "#518D7F")
                for j, h in [(21, 97), (67, 126), (99, 81), (131, 64), (272, 115), (236, 83)]:
                    silhouette([(j - 21, 137), (j, 137 - h), (j + 21, 137)])
                silhouette([(0, 109), (203, 145), (305, 109), (305, 148), (0, 148)])
            elif i == 2:
                silhouette(
                    [(0, 135), (73, 115), (187, 83), (225, 77), (305, 96), (305, 148), (0, 148)]
                )
                silhouette([(188, 85), (194, 31), (213, 31), (218, 84)], paper)
                silhouette([(184, 37), (204, 18), (221, 37)])
                line([(193, 47), (214, 47)], "#D24425", 8)
                silhouette([(64, 50), (189, 30), (188, 35)], "#FFE1A8")
            elif i == 3:
                silhouette([(0, 40), (65, 57), (150, 105), (0, 127)])
                silhouette([(148, 148), (232, 87), (305, 49), (305, 148)])
                for j in (99, 178):
                    line([(j - 12, 37), (j, 43), (j + 11, 35)], shore)
            elif i == 4:
                for j, k in [(78, 36), (186, 77)]:
                    silhouette([(j - k, 101), (j - 6, 101 - k), (j - 6, 101)], paper)
                    silhouette([(j + 3, 101), (j + 3, 111 - k), (j + k * 0.55, 101)], "#FAAD58")
                    silhouette(
                        [
                            (j - k, 108),
                            (j + k * 0.68, 108),
                            (j + k * 0.42, 119),
                            (j - k * 0.69, 119),
                        ]
                    )
            else:
                for k in range(24):
                    spot(x + rng.randrange(4, 301), y + rng.randrange(5, 65), 2, "#E8DFCF")
                for j in range(12):
                    bx, h = j * 25, rng.randrange(20, 62)
                    silhouette([(bx, 96), (bx, 96 - h), (bx + 22, 96 - h), (bx + 22, 96)])
                    for window in range(2):
                        spot(x + bx + 8 * window + 7, y + 111 - h, 3, "#FFBB5A")
                silhouette([(184, 119), (244, 119), (231, 135), (191, 135)])
                line([(195, 113), (228, 113)], "#FFCB85", 10)
            type_at(x + 4, y + 162, "0" + str(i + 1), 17, amber, mono)
            for j in range(12):
                draw.rectangle((x + 41 + 22 * j, y + 158, x + 52 + 22 * j, y + 165), paper)
    elif slug == "foundry":
        # Compact angled display at the foot of the two upright monitors.
        draw.rectangle((1026, 0, 1535, 476), night)
        type_at(1051, 42, "COMMIT HARNESS", 26, paper, mono)
        type_at(1503, 42, "GITCUE", 22, mint, mono, "rm")
        draw.line((1050, 105, 1506, 105), cyan, 3)
        for i, label in enumerate(("Edit", "Diff", "Draft", "Review", "Commit")):
            x = 1088 + 95 * i
            spot(x, 105, 12, night, mint, 4)
            spot(x, 105, 4, amber)
            type_at(x, 158, label, 19, mint, mono, "mm")
        # Server panels in the same print batch as the bound project catalogue.
        draw.rectangle((1026, 478, 1535, 643), "#202832")
        for y in range(491, 623, 10):
            for x in range(1039, 1386, 10):
                spot(x + y % 4, y, 3, "#090f18")
        for x in [1410, 1451]:
            for y in [510, 547, 584]:
                draw.rectangle((x, y, x + 33, y + 22), "#9AABB4")
                draw.rectangle((x + 3, y + 2, x + 30, y + 20), "#080d12")
                draw.line((x + 9, y + 15, x + 22, y + 15), amber, 2)
        draw.rectangle((1027, 221, 1535, 467), night)
        type_at(1050, 252, "DRAFT COMMIT", 21, amber, mono)
        type_at(1050, 302, "A new edit can cancel", 31, paper, mono)
        type_at(1050, 341, "the pending commit.", 31, paper, mono)
        draw.line((1050, 385, 1514, 385), "#355372", 2)
        type_at(1050, 425, "GITCUE", 23, mint, mono)
        type_at(1511, 425, "VS CODE", 22, mint, mono, "rm")
        # Aether branches on the left. The right maps the same project
        # records to skills and their actual repository names.
        for i in range(2):
            y = 650
            x = i * 768
            draw.rectangle((x, y, x + 767, y + 373), night)
            for j in range(40):
                for k in range(20):
                    spot(x + 9 + j * 19, y + 10 + k * 18, 1, "#284766")
            draw.line((x + 23, y + 75, x + 743, y + 75), "#395571", 2)
            type_at(x + 26, y + 43, ["PROJECTS", "SKILLS"][i], 30, amber, mono)
            type_at(x + 737, y + 43, ["Aether", "REPOSITORIES"][i], 30, mint, mono, "rm")
        for j in range(3):
            y = 779 + j * 79
            pts = [(69, 857), (163, 857), (211, y), (302, y)]
            draw.line(pts, cyan, 3)
            for s in (-1, 1):
                p = y + s * 19
                draw.line(
                    (
                        (302, y),
                        (380, y),
                        (399, p),
                        (491, p),
                        (631, p),
                        (645, p - s * 8),
                        (699, p - s * 8),
                    ),
                    mint if s == 1 else "#508CCC",
                    3,
                )
                for q in (491, 631):
                    spot(q, p, 8, night, cyan, 3)
                spot(702, p - s * 8, 5, amber)
            spot(302, y, 16, night, cyan, 5)
            spot(302, y, 5, mint)
        spot(69, 857, 22, night, amber, 4)
        spot(69, 857, 8, amber)
        for i, (skill, repo) in enumerate(
            [("React Flow", "Aether"), ("VS Code API", "auto-git"), ("Core ML", "SimSim")]
        ):
            y = 778 + i * 84
            draw.rounded_rectangle((800, y - 28, 1016, y + 28), 10, "#1E3849", "#456875", 2)
            type_at(907, y, skill, 26, mint, mono, "mm")
            draw.line(
                ((1016, y), (1090, y), (1111, y - 20), (1161, y - 20), (1181, y), (1237, y)),
                cyan,
                3,
            )
            spot(1132, y - 20, 6, amber)
            draw.rounded_rectangle((1238, y - 29, 1497, y + 29), 10, "#183751", "#45809D", 2)
            type_at(1367, y, repo, 27, "#FFF4CA", mono, "mm")
    else:
        # Two illuminated moving-coil gauges, distinct needles and a dial scale.
        draw.rectangle((0, 0, 1535, 510), "#242831")
        for j in range(2):
            x = 240 + j * 391
            draw.rounded_rectangle((x - 180, 49, x + 180, 291), 21, "#0C0E13", "#717176", 6)
            draw.rounded_rectangle((x - 156, 69, x + 156, 269), 8, "#FFCC80", "#B57E49", 4)
            for i in range(25):
                a = (i / 24 - 0.5) * 1.42
                tone = brick if i >= 20 else "#34251C"

                def mark(r):
                    return (x + r * sin(a), 318 - r * cos(a))

                draw.line(
                    [mark(178), mark(199 if i % 4 == 0 else 186)], tone, 4 if i % 4 == 0 else 2
                )
                if i % 4 == 0:
                    type_at(
                        *mark(213),
                        ["20", "10", "7", "5", "3", "0", "+3"][i // 4],
                        18,
                        tone,
                        mono,
                        "mm",
                    )
            type_at(x, 223, "VU", 32, ink, book, "mm")
            draw.line((x - 3, 267, x + 63 - j * 95, 111), ink, 4)
            type_at(x, 316, ["LEFT", "RIGHT"][j], 20, paper, mono, "mm")
        for i in range(37):
            a = (i / 36 - 0.5) * 4.85
            draw.line(
                [(1144 + r * sin(a), 255 - r * cos(a)) for r in (164, 187 if i % 3 == 0 else 175)],
                paper,
                4,
            )
        type_at(1144, 424, "VOLUME", 24, paper, mono, "mm")
        for i, t in enumerate(["POWER", "PHONO", "BASS", "TREBLE"]):
            type_at(120 + 191 * i, 461, t, 18, paper, mono, "mm")
        for i in range(2):
            type_at(1428, 185 + i * 163, ["33", "45"][i], 27, paper, mono, "mm")
        # The original v4 track, illustrated as a pressed sleeve.
        draw.rectangle((0, 514, 509, 1023), "#462C4B")
        for j in range(32):
            pts = [
                (
                    28 + i * 5,
                    199
                    + 514
                    + j * 7
                    + cos(i * 0.115 + j * 0.16) * 56 * sin(i * 0.046 + j * 0.125),
                )
                for i in range(91)
            ]
            draw.line(pts, ["#F4BB90", "#FFA495", "#FF7171", "#E4A5CB"][j // 8], 3)
        type_at(38, 612, "v4", 109, paper, book)
        type_at(31, 972, "SRI UJJWAL REDDY", 26, paper, mono)
        draw.rectangle((515, 515, 1535, 1023), "#44372A")
        for i in range(86):
            r = 9 + i * 2.67
            spot(776, 769, r, None, ["#482823", "#231B1A", "#A27351"][i % 3])
        spot(776, 769, 185, "#F8BE79")
        type_at(776, 782, "33", 146, ink, book, "mm")

    # Sparse printing grain, distinct from physical scratches on the housing.
    for i in range(38000):
        p = (rng.randrange(atlas.width), rng.randrange(atlas.height))
        delta = rng.randint(-19, 16)
        atlas.putpixel(p, tuple(max(0, min(255, v + delta)) for v in atlas.getpixel(p)))
    atlas.save(destination)


if sys.argv[1:2] == ["--press"]:
    press(*sys.argv[2:])
    sys.exit(0)

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).parent))
from build_home_architecture import APP, PALETTE, B, Mesh, R, palette_material

survey = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {places,footprint,walls,entrance} from './app/lib/tide-places.mjs';"
            "import {matrixText} from './app/lib/matrix-text.mjs';"
            "console.log(JSON.stringify({places,footprint,walls,entrance,foundrySign:matrixText('FOUNDRY')}))",
        ],
        cwd=APP,
    )
)
PALETTE.update(
    midnight="10121F",
    brass="D8A560",
    iron="2D3642",
    steel="A6B2BD",
    ivory="F7EAD3",
    white="FFFFFF",
    orange="F47012",
    safety="FFBC2E",
    sky="65DDFF",
    indigo="29537E",
    charcoal="192635",
    gold="FFD795",
    oil="13171D",
    walnut="955831",
    peach="FFD2B3",
    upholstery="7E2438",
    claret="471C31",
    scarlet="B8404D",
    blush="E0908B",
    plum="71303F",
    violet="623957",
    haze="D2CED4",
    cedar="DFAD6F",
    paper="F2DDBA",
    latte="DDAF7E",
    sandstone="D9CCB4",
    kelp="275543",
    birch="EEE0BC",
    fresh="9FAE3D",
    bracken="59814B",
    olive="60754E",
    glaze="4B9584",
    coffee="451E13",
    blue="437C8C",
    mist="A7C6C8",
    porcelain="FFDDBB",
    moss="819458",
    reef="2F6655",
    lichen="BBC461",
)


def P(m, coords, c):
    m.face([(x, -z, y) for x, y, z in coords], c)


def bevel(m, x, y, z, w, h, d, r, c):
    m.bevel_box((x, -z, y), (w, d, h), r, c)


def box(m, x, y, z, w, h, d, c):
    B(m, (x, y, z), (w, h, d), c)


def slab(m, rect, y, h, c, r=0):
    a, b, u, v = rect
    if r:
        bevel(m, (a + b) / 2, y, (u + v) / 2, b - a, h, v - u, r, c)
    else:
        box(m, (a + b) / 2, y, (u + v) / 2, b - a, h, v - u, c)


def path(m, p, r, c, n=6):
    pts = [Vector(a) for a in p]
    u = (pts[1] - pts[0]).normalized().orthogonal().normalized()
    rings = []
    for i, v in enumerate(pts):
        axis = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        w = axis.cross(u).normalized()
        u = w.cross(axis).normalized()
        rings.append([v + r * (u * cos(tau * j / n) + w * sin(tau * j / n)) for j in range(n)])
    for a, b in zip(rings, rings[1:]):
        for j in range(n):
            P(m, [a[j - 1], a[j], b[j], b[j - 1]], c)
    P(m, rings[0][::-1], c)
    P(m, rings[-1], c)


def lathe(m, x, y, z, profile, c, n=20, axis="y"):
    def point(i, h, r):
        a, b = r * cos(tau * i / n), r * sin(tau * i / n)
        return (x + a, y + h, z + b) if axis == "y" else (x + a, y - b, z + h)

    rings = [[point(i, h, r) for i in range(n)] for h, r in profile]
    for a, b in zip(rings, rings[1:]):
        for j in range(n):
            P(m, [a[j - 1], b[j - 1], b[j], a[j]], c)
    P(m, rings[0], c)
    P(m, rings[-1][::-1], c)


def disk(m, x, y, z, r, h, c, n=16, axis="y"):
    lathe(m, x, y, z, [(0, r), (h, r)], c, n, axis)


def orb(x, y, z, r):
    lathe(
        opal,
        x,
        y,
        z,
        [(r * sin(i * pi / 10), max(0.001, r * cos(i * pi / 10))) for i in range(-5, 6)],
        "ivory",
        14,
    )


def sheet(m, rows, c, flip=False):
    for a, b in zip(rows, rows[1:]):
        for k in range(1, len(a)):
            pts = [a[k - 1], b[k - 1], b[k], a[k]]
            P(m, pts[::-1] if flip else pts, c)


def text(m, msg, x, y, z, w, h, c, up=False):
    curve = bpy.data.curves.new("Letters", "FONT")
    font = Path("/System/Library/Fonts/Supplemental/Arial.ttf")
    if font.exists():
        curve.font = bpy.data.fonts.load(str(font), check_existing=True)
    curve.body = msg
    curve.space_character = 1.27
    curve.resolution_u = 2
    obj = bpy.data.objects.new("Template", curve)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.update()
    mesh = obj.to_mesh()
    mid = Vector(obj.bound_box[0]).lerp(Vector(obj.bound_box[6]), 0.5)
    pts = [
        (
            x + (v.co.x - mid.x) * w / obj.dimensions.x,
            y + (v.co.y - mid.y) * h / obj.dimensions.y,
            z,
        )
        for v in mesh.vertices
    ]
    if up:
        pts = [(px, y, z - (py - y)) for px, py, pz in pts]
    for f in mesh.polygons:
        P(m, [pts[i] for i in f.vertices], c)
    obj.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)


def decal(m, points, uv):
    P(m, points, "white")
    print_uv.setdefault(m, []).extend([(u / 1536, 1 - v / 1024) for u, v in uv])


def label(m, points, rect):
    """Points run from lower left to lower right, upper right, then upper left."""
    x, y, w, h = rect
    decal(m, points, [(x, y + h), (x + w, y + h), (x + w, y), (x, y)])


def front(m, x, y, z, w, h, rect):
    label(
        m,
        [(x + a * w / 2, y + b * h / 2, z) for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]],
        rect,
    )


def make_scales(slug):
    with tempfile.TemporaryDirectory() as temp:
        plate = Path(temp) / (slug + " print.png")
        subprocess.run(
            ["python3", str(Path(__file__).resolve()), "--press", slug, str(plate)], check=True
        )
        image = bpy.data.images.load(str(plate))
        image.pack()
    return image


def start(slug):
    global \
        steel, \
        ink, \
        metal, \
        wood, \
        opal, \
        glass, \
        stone, \
        floor, \
        lamp, \
        blue, \
        linen, \
        leaf, \
        wax, \
        finishes, \
        rand, \
        items, \
        pearl, \
        ceramic, \
        printed, \
        print_uv, \
        dials, \
        hide
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rand = random.Random(379)
    items = survey["places"][slug]["blockers"][len(survey["walls"]) :]
    steel, ink, metal, wood, opal, glass, stone, floor, lamp, blue, linen, leaf, wax = [
        Mesh() for _ in range(13)
    ]
    pearl, ceramic = Mesh(), Mesh()
    printed, dials, print_uv = Mesh(), Mesh(), {}
    hide = Mesh()
    finishes = [
        (hide, "Milled grip", 0.61, 0.034, "blued", 0.074),
        (printed, "Letterpress", 0.693, 0.01),
        (dials, "Instrument scales", 0.302, 0.074),
        (steel, "Etched skin", 0.286, 0.56, "blued", 2.38),
        (pearl, "Nacre", 0.268, 0.316, "nacre", 1.21),
        (ceramic, "Celadon", 0.223, 0.164, "celadon", 0.89),
        (ink, "Black oxide", 0.37, 0.32),
        (metal, "Spun brass", 0.27, 0.65),
        (wood, "Glulam", 0.52, 0.018, "wood-table", 1.37),
        (opal, "Warm opal", 0.27, 0.01, None, None, (1, 0.51, 0.203), 2.45),
        (glass, "Insulated glass", 0.121, 0.18, None, None, None, None, 0.118),
        (stone, "Mineral", 0.65, 0.02, "concrete", 2.8),
        (floor, "Floor", 0.45, 0.025, "concrete" if slug == "foundry" else "wood-floor", 3.13),
        (lamp, "Gilded type", 0.35, 0.25, None, None, (1, 0.49, 0.127), 0.84),
        (blue, "Terminal phosphor", 0.32, 0.12, None, None, (0.092, 0.48, 1), 1.6),
        (linen, "Soft goods", 0.82, 0.015),
        (leaf, "Terra", 0.574, 0.067),
        (wax, "Shellac", 0.28, 0.19),
    ]
    slab(floor, survey["footprint"], -0.119, 0.238, "wharfAsh" if slug == "foundry" else "sand")
    slab(
        stone,
        [-11.97, 11.97, -7.97, 7.97],
        -0.546,
        0.86,
        "graphite" if slug == "foundry" else "sandstone",
        0.069,
    )
    for s in (-1, 1):
        for z in (-6, 0, 6):
            box(stone, s * 9.09, -3.336, z, 1.147, 4.78, 1.062, "wharfBasalt")
            box(metal, s * 9.09, -1.216, z, 1.271, 0.312, 1.175, "iron")


def glaze_sections(a, b, h, front=False):
    x, z = a
    u, v = b
    width = hypot(x - u, z - v)
    n = round(width / 1.77)
    points = [(x + (u - x) * i / n, z + (v - z) * i / n) for i in range(n + 1)]
    for j, ((a, b), (c, d)) in enumerate(zip(points, points[1:])):
        P(glass, [(a, 0.17, b), (c, 0.17, d), (c, h, d), (a, h, b)], "mist")
    for j, (a, b) in enumerate(points):
        w = 0.124 if j and j < n else 0.196
        box(ink, a, h / 2, b, w, h, w, "iron")
        if front:
            box(metal, a, h * 0.5, b + 0.057, 0.036, h, 0.026, "brass")
    for y, height in [(0.115, 0.23), (h - 0.1, 0.2), (h * 0.734, 0.062)]:
        box(
            ink,
            (x + u) / 2,
            y,
            (z + v) / 2,
            abs(x - u) + 0.139,
            height,
            abs(z - v) + 0.139,
            "iron",
        )


def foundry_sign(y):
    # Read the lamp centres from the same SVG path used by the interface.
    # Each lens meets the black oxide plate at its edge, then rises 7 mm.
    # Both materials are already on the facade, so no new draw calls.
    sign = survey["foundrySign"]
    pitch = 3.6 / sign["width"]
    radius = pitch * 0.405
    bevel(ink, 0, y, 7.924, 3.812, 0.806, 0.036, 0.007, "oil")
    bulbs = re.findall(r"M([\d.]+) ([\d.]+)", sign["path"])
    if not bulbs:
        raise ValueError("Foundry sign path has no lamp positions")
    for col, row in bulbs:
        x = (float(col) - sign["width"] * 0.5) * pitch
        cy = y + (3.5 - float(row)) * pitch
        rim = [
            (x + radius * cos(tau * j / 12), cy + radius * sin(tau * j / 12), 7.942)
            for j in range(12)
        ]
        for j, point in enumerate(rim):
            P(lamp, [rim[j - 1], point, (x, cy, 7.949)], "ivory")


def envelope(district, name, skin, material):
    entry = survey["entrance"]
    h = entry["heights"][district]
    for s in [-1, 1]:
        glaze_sections((s * 11.571, -7.665), (s * 11.571, 7.665), h)
        glaze_sections((s * 2.113, 7.665), (s * 11.571, 7.665), h, True)
        box(material, s * 2.206, h / 2, 7.659, 0.367, h, 0.439, skin)
        box(lamp, s * 2.056, 1.956, 7.904, 0.032, 3.872, 0.035, "ivory")
    glaze_sections((-11.575, -7.665), (11.575, -7.665), h)
    box(material, 0, h - 0.82, 7.654, 4.725, 1.64, 0.514, skin)
    box(opal, 0, h - 1.593, 7.96, 4.348, 0.033, 0.03, "ivory")
    if name == "FOUNDRY":
        foundry_sign(h - entry["signDrop"])
    else:
        text(lamp, name, 0, h - entry["signDrop"], entry["signDepth"], 3.296, 0.375, "ivory")
    for x in [-1.97, 1.97]:
        for y in [h - 0.42, h - 1.3]:
            disk(metal, x, y, 7.914, 0.032, 0.037, "brass", 8, "z")


def truss(m, a, b, w, h, c):
    start, end = Vector(a), Vector(b)
    u = (end - start).normalized()
    v = u.cross(Vector((0, 0, 1)) if abs(u.z) < 0.94 else Vector((1, 0, 0))).normalized() * (
        h * 0.5
    )
    q = u.cross(v).normalized() * (w * 0.5)
    rows = [[p + v + q, p - v + q, p - v - q, p + v - q] for p in (start, end)]
    for k in range(4):
        P(m, [rows[0][k - 1], rows[0][k], rows[1][k], rows[1][k - 1]], c)
    P(m, rows[0][::-1], c)
    P(m, rows[-1], c)


def lampshade(x, y, z, r):
    lathe(
        metal,
        x,
        y,
        z,
        [(0, r), (0.026, r * 1.04), (0.8 * r, r * 0.37), (r, r * 0.307)],
        "iron",
        24,
    )
    disk(opal, x, y - 0.008, z, r * 0.926, 0.011, "ivory", 24)
    disk(metal, x, y + 0.95 * r, z, r * 0.202, r * 0.23, "brass")


def notebook(x, y, z, k):
    bevel(ink, x, y + 0.012, z, 0.663 * k, 0.024, 0.413 * k, 0.008, "walnut")
    for s in [-1, 1]:
        lengths = [0.0, 0.032, 0.114, 0.231, 0.302]
        h = [0.034, 0.048, 0.056, 0.051, 0.044]
        for j in range(1, len(h)):
            a, b = lengths[j - 1 : j + 1]
            xa, xb = x + s * a * k, x + s * b * k
            p, q = y + h[j - 1], y + h[j]
            # A separate UV across each bend keeps the handwriting continuous.
            xa, xb, p, q = (xa, xb, p, q) if s > 0 else (xb, xa, q, p)
            margin = 508 / (0.302 * k)
            left = 514 + (xa - x) * margin if s > 0 else 510 + (xa - x) * margin
            label(
                printed,
                [
                    (xa, p, z + 0.191 * k),
                    (xb, q, z + 0.191 * k),
                    (xb, q, z - 0.191 * k),
                    (xa, p, z - 0.191 * k),
                ],
                (left, 3, (xb - xa) * margin, 641),
            )
            for end in [-1, 1]:
                L = z + end * 0.191 * k
                P(linen, [(xa, p, L), (xb, q, L), (xb, y + 0.023, L), (xa, y + 0.023, L)], "birch")
        box(linen, x + s * 0.302 * k, y + 0.032, z, 0.008, 0.023, 0.381 * k, "paper")
        for j in range(3):
            box(
                linen,
                x + s * 0.302 * k,
                y + 0.026 + j * 0.006,
                z,
                0.009,
                0.0019,
                0.379 * k,
                "latte",
            )
    path(
        metal,
        [(x + 0.369 * k, y + 0.017, z - 0.173 * k), (x + 0.426 * k, y + 0.017, z + 0.123 * k)],
        0.013,
        "iron",
    )
    path(
        metal,
        [(x + 0.416 * k, y + 0.017, z + 0.071 * k), (x + 0.421 * k, y + 0.017, z + 0.102 * k)],
        0.014,
        "brass",
    )


def bench(frame, top, h, c, top_grid=None):
    a, b, u, v = items[0]
    start = len(top.faces)
    slab(top, items[0], h - 0.053, 0.106, c, 0.033)
    if top_grid:
        # Replace only the planar face, preserving its clipped corners. The
        # additional vertices receive baked contact shading under the objects.
        idx = next(
            i
            for i in range(start, len(top.faces))
            if all(abs(top.vertices[v][2] - h) < 1e-6 for v in top.faces[i])
        )
        outline = [top.vertices[i] for i in top.faces.pop(idx)]
        top.colors.pop(idx)
        left, inner_left, inner_right, right = sorted({p[0] for p in outline})
        rear, inner_rear, inner_front, frontz = sorted({-p[1] for p in outline})
        xs, zs = top_grid
        rows = []
        for z in [rear, inner_rear, *zs, inner_front, frontz]:
            x0, x1 = (inner_left, inner_right) if z in (rear, frontz) else (left, right)
            rows.append([(x, h, z) for x in [x0, *xs, x1]])
        sheet(top, rows, c)
    # Plinths and inset rails support the drawers without posts through them.
    for x in [a + 0.58, b - 0.58]:
        bevel(ink, x, (h - 0.662) / 2, (u + v) / 2, 0.79, h - 0.662, v - u - 0.39, 0.023, "oil")
        box(metal, x, 0.045, (u + v) / 2, 0.812, 0.026, v - u - 0.37, "brass")
        box(ink, x, h - 0.112, (u + v) / 2, 0.815, 0.016, v - u - 0.37, "iron")
    box(
        frame,
        0,
        h - 0.211,
        u + 0.231,
        b - a - 2.023,
        0.201,
        0.095,
        "iron" if frame == metal else "walnut",
    )
    box(metal, 0, h - 0.106, v - 0.035, b - a - 0.11, 0.014, 0.038, "brass")
    for x in [a + 0.58, b - 0.58]:
        bevel(
            frame,
            x,
            h - 0.39,
            (u + v) / 2,
            0.871,
            0.544,
            v - u - 0.3,
            0.023,
            "iron" if frame == metal else "walnut",
        )
        for i in range(4):
            y = h - 0.192 - i * 0.128
            box(
                frame, x, y, v - 0.147, 0.828, 0.119, 0.051, "steel" if frame == metal else "cedar"
            )
            for sign in (-1, 1):
                box(metal, x + sign * 0.143, y, v - 0.107, 0.027, 0.036, 0.041, "brass")
            bevel(ink, x, y, v - 0.076, 0.336, 0.032, 0.031, 0.008, "iron")
            box(metal, x, y + 0.009, v - 0.059, 0.316, 0.007, 0.004, "brass")


def foundry():
    envelope("foundry", "FOUNDRY", "charcoal", steel)
    # A pair of folded high roofs. The west rake continues past the curtain
    # wall, forming the knife edge of each tooth above the heavy base.
    for x0, x1, y0, y1 in [(-12.39, -3.78, 14.42, 8.11), (-3.72, 12.39, 16.03, 7.14)]:

        def high(x):
            return y0 + (x - x0) * (y1 - y0) / (x1 - x0)

        top = [(x, high(x), z) for x, z in [(x0, -8.52), (x0, 8.52), (x1, 8.52), (x1, -8.52)]]
        P(steel, top, "iron")
        P(steel, [(x, y - 0.29, z) for x, y, z in top[::-1]], "charcoal")
        for k in range(4):
            a, b = top[k - 1], top[k]
            P(steel, [a, b, (b[0], b[1] - 0.29, b[2]), (a[0], a[1] - 0.29, a[2])], "oil")
        for i in range(17):
            z = -8.46 + i * 1.054
            truss(ink, (x0, y0 + 0.039, z), (x1, y1 + 0.039, z), 0.081, 0.081, "steel")
        for s in (-1, 1):
            z = 7.692 * s
            P(
                glass,
                [(x0, 6.4, z), (x1, 6.4, z), (x1, y1 - 0.291, z), (x0, y0 - 0.291, z)],
                "blue",
            )
            truss(ink, (x0, y0 - 0.52, z), (x1, y1 - 0.52, z), 0.49, 0.5, "charcoal")
            truss(
                lamp,
                (x0 + 0.12, y0 - 0.836, z - 0.11 * s),
                (x1 - 0.18, y1 - 0.651, z - 0.11 * s),
                0.071,
                0.042,
                "safety",
            )
            count = round((x1 - x0) / 0.737)
            for i in range(count + 1):
                x = x0 + i * (x1 - x0) / count
                h = high(x) - 6.427
                fin = 0.923 if i < count * 0.34 else 0.231
                box(ink, x, 6.4 + h / 2, z + s * 0.196, 0.121, h, fin, "iron")
            for i in range(1, 5):
                y = 6.4 + 1.692 * i
                if y > y0 - 0.362:
                    break
                x = min(x1, x0 + (x1 - x0) * (y - y0 + 0.307) / (y1 - y0))
                box(ink, (x0 + x) * 0.5, y, z, x - x0, 0.046, 0.182, "iron")
        for x in [x0, x1]:
            box(steel, x, (6.4 + high(x)) * 0.5, 0, 0.2, high(x) - 6.4, 15.72, "charcoal")
        for z in (-6.742, -2.2, 2.2, 6.742):
            truss(ink, (x0, y0 - 0.51, z), (x1, y1 - 0.51, z), 0.197, 0.452, "iron")
            truss(
                opal,
                (x0 + 0.383, high(x0 + 0.383) - 0.808, z),
                (x1 - 0.361, high(x1 - 0.361) - 0.808, z),
                0.102,
                0.071,
                "ivory",
            )
    for s in (-1, 1):
        # Sloped buttresses stay above eye clearance over the open portal.
        truss(steel, (-12.136, 14.1, 8.192 * s), (-7.92, 6.2, 8.192 * s), 0.638, 0.592, "iron")
        truss(
            steel, (-3.591, 15.91, 8.238 * s), (4.216, 6.31, 8.238 * s), 0.807, 0.777, "charcoal"
        )
        truss(steel, (4.2, 6.31, 7.744 * s), (11.71, 0.934, 7.744 * s), 0.475, 0.686, "iron")
        box(steel, 0, 6.314, s * 7.896, 24.137, 0.548, 0.763, "iron")
        box(steel, s * 11.576, 6.327, 0, 0.765, 0.538, 15.812, "iron")
        for i in range(5):
            y = 0.587 + i * 1.175
            box(steel, s * 10.107, y, 7.803, 3.281, 1.164, 0.149, "charcoal")
            for x in (8.647, 11.593):
                for h in [-0.442, 0.442]:
                    disk(metal, x * s, y + h, 7.889, 0.032, 0.029, "steel", 6, "z")
        box(ink, s * 3.486, 0.833, 7.798, 2.298, 0.472, 0.033, "charcoal")
        for i in range(8):
            x = s * (2.52 + i * 0.251)
            truss(lamp, (x, 0.689, 7.826), (x + 0.128, 0.955, 7.826), 0.037, 0.116, "safety")
        for x in [s * 2.396, s * 4.66]:
            box(metal, x, 2.388, 7.811, 0.168, 4.776, 0.15, "steel")
            for j in range(7):
                box(ink, x, 0.489 + j * 0.57, 7.88, 0.232, 0.078, 0.079, "iron")
    # Two-rail travelling crane, access ladder, trolley, reeved hoist block.
    for support in items[-2:]:
        left, right, u, v = support
        x, z = (left + right) / 2, (u + v) / 2
        slab(metal, support, 0.183, 0.366, "iron", 0.035)
        box(steel, x, 2.794, z, 0.467, 5.588, 0.349, "orange")
        for dx in [-0.173, 0.173]:
            box(metal, x + dx, 2.728, z + 0.197, 0.052, 5.456, 0.097, "safety")
        for i in range(16):
            box(ink, x, 0.345 + i * 0.32, z + 0.21, 0.352, 0.031, 0.046, "iron")
        box(steel, x, 5.765, 0, 0.451, 0.498, 14.071, "orange")
        for j in range(-3, 4):
            box(ink, x, 5.463, j * 2, 0.6, 0.163, 0.414, "iron")
    box(ink, 0, 5.037, 4.939, 14.46, 0.644, 0.818, "orange")
    box(lamp, 0, 4.729, 5.428, 14.11, 0.037, 0.041, "safety")
    for dy in [-0.311, 0.316]:
        box(metal, 0, 5.037 + dy, 4.939, 14.52, 0.086, 0.976, "safety")
    for i in range(-9, 10):
        box(metal, i * 0.767, 5.031, 5.37, 0.059, 0.577, 0.082, "orange")
        box(ink, i * 0.767, 5.744, 5.303, 0.031, 0.736, 0.04, "iron")
    for y in [5.733, 6.086]:
        box(metal, 0, y, 5.303, 14.208, 0.039, 0.042, "safety")
    bevel(ink, -3.6, 4.63, 4.936, 1.535, 0.431, 1.151, 0.044, "graphite")
    for x in [-3.906, -3.29]:
        disk(metal, x, 4.716, 5.455, 0.192, 0.142, "iron", 14, "z")
        disk(metal, x, 4.716, 5.599, 0.081, 0.036, "brass", 10, "z")
        R(ink, (x, 4.45, 4.96), (-3.601 + (x + 3.6) * 0.409, 3.472, 4.96), 0.027, "oil")
    bevel(steel, -3.6, 3.361, 4.96, 0.482, 0.365, 0.265, 0.061, "safety")
    path(
        metal,
        [
            (-3.6, 3.214, 4.96),
            (-3.6, 3.012, 4.96),
            (-3.513, 2.914, 4.96),
            (-3.377, 2.949, 4.96),
            (-3.322, 3.087, 4.96),
        ],
        0.05,
        "iron",
    )
    for z in [-5.39, -1.476, 2.471]:
        box(ink, 0, 6.22, z, 23.284, 0.263, 0.286, "iron")
        for x in [-8.64, -3.61, 3.61, 8.64]:
            R(ink, (x, 6.231, z), (x, 4.927, z), 0.027, "iron")
            lampshade(x, 4.671, z, 0.326)
    # The west and east banks are network cabinets, each fitted with a
    # ventilated door, load-bearing side rails, shelves and patch cords.
    for sign, rect, count in [(-1, items[1], 5), (1, items[2], 6)]:
        left, right, back, frontz = rect
        step = (frontz - back - 0.18) / count
        mid = (left + right) / 2
        slab(ink, rect, 0.096, 0.192, "oil", 0.026)
        slab(steel, rect, 2.673, 0.145, "iron", 0.026)
        for j in range(count):
            z = back + 0.09 + (j + 0.5) * step
            bevel(ink, mid, 1.398, z, right - left - 0.39, 2.411, step - 0.018, 0.036, "iron")
            for side in [-1, 1]:
                x = mid + side * ((right - left) * 0.5 - 0.194)
                for dz in (-0.477, 0.477):
                    box(metal, x + side * 0.051, 1.398, z + dz * step, 0.097, 2.41, 0.038, "steel")
                for k in range(7):
                    y = 0.414 + 0.302 * k
                    box(ink, x + side * 0.026, y, z, 0.049, 0.293, step * 0.886, "oil")

                    # Perforations and real connector highlights at the same scale on each face.
                    def vent(u, v):
                        return (x + side * 0.052, y + v * 0.136, z - side * u * step * 0.433)

                    label(
                        printed,
                        [vent(-1, -1), vent(1, -1), vent(1, 1), vent(-1, 1)],
                        (1033, 483, 492, 146),
                    )
                    for q in range(2):
                        box(
                            blue if (q + j + k) % 4 else lamp,
                            x + side * 0.055,
                            y + 0.062 - 0.049 * q,
                            z - side * step * 0.394,
                            0.011,
                            0.016,
                            0.047,
                            "sky",
                        )
                box(metal, x + side * 0.083, 2.472, z, 0.16, 0.136, step * 0.928, "iron")
                box(blue, x + side * 0.166, 2.432, z, 0.008, 0.016, step * 0.846, "sky")
                if side == -sign:
                    for q in range(2 + (j % 2)):
                        y = 2.195 - (q + (j % 3)) * 0.302
                        path(
                            ink if q != 1 else metal,
                            [
                                (
                                    x + side * (0.055 + 0.082 * sin(pi * i / 10)),
                                    y - (0.25 + 0.072 * q) * sin(pi * i / 10),
                                    z - 0.239 + i * 0.061,
                                )
                                for i in range(11)
                            ],
                            0.012,
                            "oil" if q != 1 else "safety",
                        )
        # One closed cable tray carries the return to the overhead support.
        box(ink, mid + sign * 0.719, 4.417, -1.476, 0.724, 3.35, 0.462, "iron")
        for i in range(6):
            box(
                metal,
                mid + sign * 0.719 - 0.28 + i * 0.113,
                4.417,
                -1.227,
                0.044,
                3.35,
                0.041,
                "steel",
            )

    # Workstation with a tactile edit console and a seated angle for the trace.
    bench(metal, steel, 0.921, "steel")
    bevel(ink, 0, 0.933, -2.274, 1.9, 0.024, 0.991, 0.011, "oil")
    for s in [-1, 1]:
        x = s * 0.571
        bevel(ink, x, 0.949, -2.99, 0.388, 0.051, 0.291, 0.021, "iron")
        box(metal, x, 1.241, -3.037, 0.109, 0.55, 0.078, "iron")
        bevel(ink, x, 1.628, -2.936, 1.117, 0.701, 0.102, 0.029, "midnight")
        box(ink, x, 1.633, -2.881, 1.056, 0.623, 0.012, "charcoal")
        front(dials, x, 1.633, -2.874, 1.055, 0.622, (4 if s < 0 else 772, 654, 759, 365))
        disk(blue, x + 0.476, 1.299, -2.883, 0.005, 0.004, "sky", 12, "z")
        for j in range(5):
            box(ink, x + 0.28 + j * 0.023, 1.291, -2.881, 0.014, 0.008, 0.004, "iron")

    # The anodised sloping top follows the CNC-cut cheeks of the housing.
    def deck(x, f, lift=0):
        return (x, 0.994 + f * 0.325 + lift, -2.235 - f * 0.493)

    for s in [-1, 1]:
        x = s * 0.837
        profile = [(x, 0.946, -2.236), deck(x, 0), deck(x, 1), (x, 0.946, -2.728)]
        outer = [(u + s * 0.023, v, w) for u, v, w in profile]
        P(metal, outer, "brass")
        sheet(metal, [profile + [profile[0]], outer + [outer[0]]], "brass")
    sheet(
        ink,
        [
            [(x, 0.945, -2.236), deck(x, 0), deck(x, 1), (x, 0.945, -2.728)]
            for x in [-0.837, 0.837]
        ],
        "iron",
    )
    label(
        dials,
        [
            deck(x, f, 0.004)
            for x, f in [(-0.626, 0.074), (0.626, 0.074), (0.626, 0.918), (-0.626, 0.918)]
        ],
        (1032, 9, 492, 196),
    )
    for s in [-1, 1]:
        for i in range(3):
            f = 0.18 + i * 0.311
            x = s * 0.728

            def axis(r):
                u, v, w = deck(x, f)
                return (u, v + 0.831 * r, w + 0.55 * r)

            R(metal, axis(-0.002), axis(0.047), 0.061, "steel", 24)
            R(ink, axis(0.047), axis(0.052), 0.054, "oil", 24)
            R(lamp if s == 1 else blue, axis(0.052), axis(0.055), 0.012, "sky", 10)
    # Compact keyboard, sculpted caps and individual legends.
    bevel(metal, 0, 0.965, -2.004, 1.182, 0.039, 0.374, 0.017, "steel")
    bevel(ink, 0, 0.985, -2.004, 1.144, 0.018, 0.351, 0.006, "midnight")
    for j, row in enumerate(
        (" QWERTYUIOP[] ", " ASDFGHJKL;   ", " ZXCVBNM,./   ", "              ")
    ):
        for i, char in enumerate(row):
            if j == 3 and 5 <= i <= 9:
                continue
            wide = j == 3 and i == 4
            x = (i - 6.5 + 2.5 * wide) * 0.079
            z = -2.129 + j * 0.083
            color = (
                "orange"
                if (i, j) in [(0, 0), (13, 2)]
                else ("iron" if j == 3 or i in (0, 13) else "ivory")
            )
            bevel(linen, x, 1.005, z, 0.073 + 0.395 * wide, 0.032, 0.076, 0.011, color)
            if char != " ":
                text(
                    ink,
                    char,
                    x,
                    1.022,
                    z,
                    0.009 if char in "I.,;" else 0.019,
                    0.009 if char in ".," else 0.024,
                    "oil",
                    True,
                )
    for s in (-1, 1):
        disk(metal, s * 0.737, 0.946, -2.003, 0.113, 0.023, "steel", 32)
        disk(ink, s * 0.737, 0.969, -2.003, 0.094, 0.053, "oil", 32)
        disk(metal, s * 0.737, 1.022, -2.003, 0.086, 0.008, "brass", 32)
        R(ink, (s * 0.737, 1.03, -2.045), (s * 0.737, 1.03, -2.084), 0.004, "iron")
    # Adjustable light.
    disk(ink, -1.348, 0.922, -2.738, 0.19, 0.045, "oil")
    path(
        metal,
        [(-1.348, 0.965, -2.738), (-1.769, 1.788, -2.738), (-1.124, 2.123, -2.59)],
        0.034,
        "iron",
    )
    lampshade(-1.124, 1.939, -2.59, 0.186)
    notebook(-1.516, 0.922, -1.94, 0.96)
    # A reading stand holds the cancellation rule where it is legible
    # from the standing camera. Keep the drive bays outside that sightline.
    bevel(ink, 1.573, 0.945, -2.527, 1.168, 0.048, 0.882, 0.017, "oil")
    for i in range(3):
        y = 1.0355 + i * 0.133
        x = 1.901
        bevel(ink, x, y, -2.627, 0.378, 0.133, 0.546, 0.011, "iron")
        bevel(metal, x, y, -2.349, 0.299, 0.097, 0.027, 0.011, "steel")
        box(ink, x, y, -2.333, 0.233, 0.062, 0.008, "oil")
        box(blue, x - 0.062, y, -2.327, 0.027, 0.009, 0.006, "sky")

    def pad(x, t, lift=0):
        return (x, 0.991 + t * 0.198 + lift, -2.428 - t * 0.258)

    rim = [(1.021, 0), (1.636, 0), (1.636, 1), (1.021, 1)]
    sheet(metal, [[pad(x, t, h) for x, t in rim + [rim[0]]] for h in (-0.022, 0)], "steel")
    P(ink, [pad(x, t) for x, t in rim], "oil")
    P(ink, [pad(x, t, -0.022) for x, t in reversed(rim)], "oil")
    for x in (1.14, 1.51):
        R(metal, (x, 0.969, -2.675), pad(x, 0.899, -0.019), 0.025, "steel", 10)
    label(
        dials,
        [
            pad(x, f, 0.003)
            for x, f in [(1.044, 0.057), (1.613, 0.057), (1.613, 0.943), (1.044, 0.943)]
        ],
        (1031, 226, 495, 237),
    )


def surface_maps(texture):
    """Local ceramic tesserae, streaked enamel and hammered steel relief.
    Synthesize tileable height and pigment together at the same physical scale."""
    size = 256
    rng = np.random.default_rng(7825)
    y, x = np.mgrid[:size, :size] / size
    grain = rng.normal(size=x.shape)
    if texture == "cotton":
        weft = np.sin(tau * x * 37 + 0.25 * np.sin(4 * tau * y))
        warp = np.cos(tau * y * 41 + 0.22 * np.cos(6 * tau * x))
        ridges = weft * warp
        height = ridges * 0.00036 + 0.00011 * grain
        pigment = 0.8 + 0.082 * ridges + 0.029 * grain
        layer = np.repeat(pigment[:, :, None], 3, axis=2)
    elif texture == "nacre":
        # Overlapping shell scales with cool mother-of-pearl iridescent variation.
        u, v = x * 10, y * 10
        u += (np.floor(v) % 2) * 0.5 + 0.046 * np.sin(6 * pi * y)
        edge = np.minimum(0.5 - np.abs(u % 1 - 0.5), 0.5 - np.abs(v % 1 - 0.5))
        variation = rng.normal(size=(10, 10))[
            np.floor(v).astype(int) % 10, np.floor(u).astype(int) % 10
        ]
        grout = np.exp(-((edge * 19) ** 2))
        height = 0.00009 * grain - 0.00071 * grout + 0.00048 * variation
        bright = 0.827 + 0.037 * grain + 0.049 * variation - 0.225 * grout
        layer = np.stack(
            [bright + 0.07 * variation, bright - 0.069, bright - 0.059 - 0.082 * variation], axis=2
        )
    else:
        # A few long rain marks cross the fine, shorter flecks of the glaze.
        streaks = (
            sum(
                np.sin(tau * (x * rng.integers(5, 104) + y * rng.integers(1, 4)))
                for _ in range(16)
            )
            / 4
        )
        beads = np.zeros_like(x)
        for i in range(140):
            dx = (x - rng.random() + 0.5) % 1 - 0.5
            dy = (y - rng.random() + 0.5) % 1 - 0.5
            beads += np.exp(-((dx / 0.0039) ** 2 + (dy / 0.0054) ** 2))
        height = grain * 0.000133 + streaks * 0.000224 + beads * 0.0013
        luma = 0.621 + streaks * 0.071 + grain * 0.048 + beads * 0.201
        tint = [0.812, 0.913, 1.0] if texture == "blued" else [0.967, 1.0, 0.821]
        layer = luma[:, :, None] * tint
    grad = [(np.roll(height, 1, i) - np.roll(height, -1, i)) * size * 0.5 for i in (1, 0)]
    normals = np.dstack(grad + [np.ones_like(x)])
    normals /= np.linalg.norm(normals, axis=2, keepdims=True)
    maps = {}
    for label, pixels in [("color", layer), ("normal", 0.5 + 0.5 * normals)]:
        image = bpy.data.images.new(texture + " " + label, size, size, alpha=False)
        if label == "normal":
            image.colorspace_settings.name = "Non-Color"
        rgba = np.dstack((np.clip(pixels, 0, 1), np.ones_like(x)))
        image.pixels.foreach_set(rgba.astype(np.float32).ravel())
        image.pack()
        maps[label] = image
    return maps


def material(
    name, rough, metallicity, texture=None, scale=None, emit=None, strength=None, alpha=1
):
    mat = palette_material(name, rough, metallicity, alpha)
    tree = mat.node_tree
    bs = tree.nodes.get("Principled BSDF")
    if emit:
        bs.inputs["Emission Color"].default_value = (*emit, 1)
        bs.inputs["Emission Strength"].default_value = strength
    if texture:
        made = (
            surface_maps(texture) if texture in ["blued", "nacre", "celadon", "cotton"] else None
        )

        def image(suffix):
            src = (
                made[suffix]
                if made
                else bpy.data.images.load(
                    str(APP / "public/station-materials" / texture / (suffix + ".webp")),
                    check_existing=True,
                )
            )
            if suffix != "color":
                src.colorspace_settings.name = "Non-Color"
            tex = tree.nodes.new("ShaderNodeTexImage")
            tex.image = src
            return tex.outputs["Color"]

        tree.links.new(image("color"), bs.inputs["Base Color"])
        normal = tree.nodes.new("ShaderNodeNormalMap")
        normal.inputs["Strength"].default_value = 0.58
        tree.links.new(image("normal"), normal.inputs["Color"])
        tree.links.new(normal.outputs[0], bs.inputs["Normal"])
    if alpha < 1:
        mat.surface_render_method = "BLENDED"
    return mat


def smooth_shell(data):
    # The reflector is continuous across its seams. Keep hard edges at the
    # brass trim but smooth the broad grazing highlights across adjoining tiles.
    adjacent = {}
    for f in data.polygons:
        f.use_smooth = True
        for j in f.vertices:
            key = tuple(round(v, 4) for v in data.vertices[j].co)
            adjacent.setdefault(key, []).append(f.normal.copy())
    normals = []
    for f in data.polygons:
        for j in f.vertices:
            key = tuple(round(v, 4) for v in data.vertices[j].co)
            normals.append(
                sum([n for n in adjacent[key] if n.dot(f.normal) > 0.55], Vector()).normalized()
            )
    data.normals_split_custom_set(normals)


def export(slug):
    contacts = getattr(floor, "contacts", items if slug in survey["places"] else ())
    press_image = make_scales(slug)
    vertices = []
    triangles = []
    for m, *_ in finishes:
        if m in [glass, lamp, opal, blue]:
            continue
        off = len(vertices)
        vertices.extend(m.vertices)
        triangles.extend([[idx + off for idx in f] for f in m.faces])
    bvh = BVHTree.FromPolygons(vertices, triangles)
    directions = [
        Vector((cos(i * 2.4), sin(i * 2.4), 0.41 + (i * 0.293) % 1)).normalized() for i in range(8)
    ]
    desk_rays = [
        Vector((cos(i * 2.4), sin(i * 2.4), 0.31 + (i * 0.293) % 1)).normalized()
        for i in range(64)
    ]
    total = 0
    for m, *params in finishes:
        if not m.faces:
            continue
        name = params[0]
        obj = m.object(name, material(*params), None)
        data = obj.data
        data.calc_loop_triangles()
        total += len(data.loop_triangles)
        if m in [printed, dials]:
            layer = data.uv_layers.new(name="Press")
            assert len(layer.data) == len(print_uv[m])
            for loop, uv in enumerate(print_uv[m]):
                layer.data[loop].uv = uv
            tree = data.materials[0].node_tree
            bs = tree.nodes.get("Principled BSDF")
            tex = tree.nodes.new("ShaderNodeTexImage")
            tex.image = press_image
            tree.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
            if m is dials:
                tree.links.new(tex.outputs["Color"], bs.inputs["Emission Color"])
                bs.inputs["Emission Strength"].default_value = 1.05 if slug == "foundry" else 0.42
            continue
        if slug == "fieldnotes" and m in [glass, hide]:
            smooth_shell(data)
        if m in [glass, lamp, opal, blue]:
            continue
        scale = params[4] if len(params) > 4 else None
        layer = data.uv_layers.new(name="Grain") if scale else None
        attr = data.color_attributes["PaletteColor"]
        cache = {}
        for face, tone in zip(data.polygons, m.colors):
            n = face.normal
            axes = max(range(3), key=lambda j: abs(n[j]))
            a, b = [(1, 2), (0, 2), (0, 1)][axes]
            frame = n.to_track_quat("Z", "Y")
            if (
                slug == "fieldnotes"
                and m is wood
                and n.z > 0.999
                and abs(face.center.z - 0.83) < 1e-5
            ):
                rays = desk_rays
            else:
                rays = [frame @ v for v in directions]
            for loop, idx in zip(face.loop_indices, face.vertices):
                p = data.vertices[idx].co
                if scale:
                    layer.data[loop].uv = (p[a] / scale, p[b] / scale)
                key = (*p, *n)
                if key not in cache:
                    origin = p.lerp(face.center, 0.008) + n * 0.003
                    paths = 0
                    for ray in rays:
                        d = bvh.ray_cast(origin, ray, 0.701)[3]
                        if d is not None:
                            paths += 1 - d / 0.701
                    ao = max(0.17, 1 - 0.783 * paths / len(rays))
                    # Warm spill from the perimeter reveals and the working light.
                    warm = 0.119 + 0.33 * exp(
                        -0.33 * (p.x * p.x + (p.y - 2.95) ** 2 + (p.z - 1.55) ** 2)
                    )
                    if m == floor and contacts and p.z >= -0.001:
                        # Local diffuse bounce, centered on the furnishings.
                        # At each plinth the light tapers over the last 30 cm.
                        gap = min(
                            hypot(max(a - p.x, p.x - b, 0), max(u + p.y, -p.y - v, 0))
                            for a, b, u, v in contacts
                        )
                        ao *= 0.87 - 0.43 * exp(-5 * gap)
                        warm += 0.21 * exp(-2.4 * gap)
                    if slug == "fieldnotes" and 0.19 < p.z < 4.05 and m in (linen, wood, metal):
                        if any(a <= p.x <= b and u <= -p.y <= v for a, b, u, v in items[1:5]):
                            # Each recessed strip spills onto the shoulders of
                            # the jackets without requiring 182 dynamic lights.
                            spill = exp(-4.4 * ((0.667 - p.z) % 0.55))
                            ao += 0.31 * spill
                            warm += 0.15 * spill
                    rise = (1.56 if scale else 1.05) * ao
                    cache[key] = [
                        rise * (1 + warm),
                        rise * (1 + warm * 0.218),
                        rise * (1 - warm * 0.34),
                    ]
                attr.data[loop].color = (*[min(1, cache[key][i] * tone[i]) for i in range(3)], 1)
        if m in [pearl, ceramic, ink, metal, wax]:
            smooth_shell(data)
        if m == wax:
            center = Vector((0.036, 3.531, 0.938))
            for point in data.vertices:
                point.co -= center
            pivot = bpy.data.objects.new("Platter", None)
            bpy.context.collection.objects.link(pivot)
            pivot.location = center
            obj.parent = pivot
    dest = APP / "public/tide" / (slug + ".glb")
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / dest.name
        bpy.ops.export_scene.gltf(
            filepath=str(src),
            export_format="GLB",
            export_yup=True,
            export_vertex_color="ACTIVE",
            export_all_vertex_colors=True,
            export_animations=False,
            export_image_format="WEBP",
            export_image_quality=84,
        )
        subprocess.run(
            [
                "node",
                "--input-type=module",
                "-e",
                """
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(process.argv[1]);
await doc.transform(weld(),dedup(),prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:"high",quantizePosition:16}));
await io.write(process.argv[2],doc);
""",
                str(src),
                str(dest),
            ],
            cwd=APP,
            check=True,
        )
    print(dest, total, "triangles", dest.stat().st_size, "bytes", flush=True)


def run(slug, fn):
    start(slug)
    # A continuous plank/polished concrete surface carries contact shade.
    # Only the horizontal top needs samples. Keep perimeter, datum and batch.
    floor.vertices.clear()
    floor.colors.clear()
    floor.faces.clear()
    tone = "wharfAsh" if slug == "foundry" else "sand"
    a, b, u, v = survey["footprint"]
    floor.box(((a + b) * 0.5, -(u + v) * 0.5, -0.119), (b - a, v - u, 0.238), tone, omit=("top",))
    for i in range(72):
        for j in range(48):
            x, xx = (a + (b - a) * k / 72 for k in (i, i + 1))
            z, zz = (u + (v - u) * k / 48 for k in (j, j + 1))
            P(floor, [(x, 0, z), (x, 0, zz), (xx, 0, zz), (xx, 0, z)], tone)
    # Textiles get a smaller relief scale than the cabinetry.
    for i, finish in enumerate(finishes):
        if finish[0] is linen:
            finishes[i] = (*finish, "cotton", 0.32)
    fn()
    export(slug)


def after_hours():
    envelope("after-hours", "AFTER HOURS", "walnut", wood)

    def roof(x, z):
        return (
            5.398
            + 0.864 * (0.5 + 0.5 * cos(0.289 * (x + 2) + 0.21 * z))
            + 0.497 * (0.5 + 0.5 * cos(z * 0.517))
        )

    # One continuous lobed ceramic reflector with a clear, open aperture.
    # The entrance bell is flared and the bore pinches around a timber throat.
    def oculus(a, f, d):
        inner = (4.062 + 4.135 * cos(a) + 0.673 * sin(a), 11.031 + 3.56 * sin(a) + 0.627 * cos(a))
        outer = (0.363 + 11.947 * cos(a) + 1.02 * sin(a), 9.656 + 5.83 * sin(a) + 1.509 * cos(a))
        x = inner[0] + (outer[0] - inner[0]) * f
        y = inner[1] + (outer[1] - inner[1]) * f
        z = 6.08 + 0.913 * cos(a) - 1.816 * sin(a) + d * (1 - 0.42 * cos(a))
        # The ceramic feet bed into the upper roof course while leaving the
        # concert shell's timber underside clear of the overhead reflector.
        return (x, max(y, roof(x, z) + 0.102), z)

    def rim(f, d):
        return [oculus(tau * i / 96, f, d) for i in range(97)]

    shell = [
        (0, 0),
        (0.028, 0.31),
        (0.088, 0.6),
        (0.19, 0.778),
        (0.45, 0.865),
        (0.67, 0.476),
        (0.84, -0.53),
        (0.95, -2.31),
        (1, -5.85),
        (0.985, -9.22),
        (0.913, -10.91),
        (0.825, -11.71),
        (0.69, -11.95),
        (0.541, -11.62),
        (0.42, -10.96),
        (0.295, -9.4),
        (0.175, -6.723),
        (0.085, -4.012),
        (0.027, -1.37),
        (0, 0),
    ]
    for j, (a, b) in enumerate(zip(shell, shell[1:])):
        m = pearl if j < 14 else wood
        sheet(m, [rim(*a), rim(*b)], "ivory" if j < 14 else "cedar")
    path(metal, rim(0.032, 0.345), 0.091, "brass", 7)
    path(lamp, rim(0.022, -1.228), 0.047, "porcelain", 6)
    for f, d in [(0.11, -4.714), (0.156, -5.923), (0.244, -8.041)]:
        path(lamp, rim(f, d), 0.023, "peach")

    for mat, dy, c in [(pearl, 0.24, "ivory"), (wood, -0.153, "peach")]:
        rows = []
        for i in range(27):
            x = -12.947 + i * 0.996
            rows.append([(x, roof(x, z) + dy, z) for z in [-8.987 + k * 0.749 for k in range(25)]])
        sheet(mat, rows, c, dy > 0)
    # Transom panels beneath the wavy soffit keep the glass enclosure closed.
    for s in [-1, 1]:
        for horizontal in [False, True]:
            width = 11.57 if horizontal else 7.66
            edge = [
                (-width + i * width / 12, 7.665 * s)
                if horizontal
                else (s * 11.571, -width + i * width / 12)
                for i in range(25)
            ]
            sheet(
                glass,
                [[(x, 5.253, z) for x, z in edge], [(x, roof(x, z) - 0.14, z) for x, z in edge]],
                "mist",
            )
            for x, z in edge[::2]:
                R(ink, (x, 5.256, z), (x, roof(x, z) - 0.14, z), 0.04, "iron")
            path(wood, [(x, roof(x, z) - 0.202, z) for x, z in edge], 0.094, "walnut")
    for s in [-1, 1]:
        for lateral in [True, False]:
            coords = [
                (s * 12.947, -8.987 + i * 0.749) if lateral else (-12.947 + i * 0.996, s * 8.987)
                for i in range(25 if lateral else 27)
            ]
            sheet(
                pearl,
                [[(x, roof(x, z) + dy, z) for x, z in coords] for dy in [-0.17, 0.245]],
                "ivory",
            )
            path(metal, [(x, roof(x, z) - 0.15, z) for x, z in coords], 0.039, "brass")
    # Acoustic slats spiral out from the focal point beneath the shell.
    for i in range(14):
        pts = []
        for j in range(26):
            z = -7.698 + 0.609 * j
            x = -10.97 + i * 1.688 + 0.457 * sin(i * 0.283 + 0.284 * z)
            pts.append((x, roof(x, z) - 0.21, z))
        path(wood, pts, 0.12, "walnut")
        path(opal, [(x, y - 0.12, z) for x, y, z in pts], 0.021, "peach")
    for s in [-1, 1]:
        for i in range(12):
            x = s * (6.9 + i * 0.382)
            box(wood, x, 2.621, -7.514, 0.143, 5.241, 0.247, "walnut")
        # Deep crescent banquettes open diagonally toward the stereo.
        cx, cz = s * 6.237, 1.633
        az = atan2(s * 6.23, 5.165)

        def point(t, r, h):
            return (cx + r * sin(az + t), h, cz + r * cos(az + t))

        def curved(profile, c, m):
            rings = [[point(-1.51 + i * 0.094375, r, y) for i in range(33)] for y, r in profile]
            sheet(m, rings + [rings[0]], c)
            for j in [0, -1]:
                P(m, [r[j] for r in rings], c)

        curved([(0.001, 0.596), (0.001, 1.03), (0.19, 1.103), (0.242, 0.623)], "brass", metal)
        curved(
            [
                (0.129, 0.489),
                (0.104, 1.08),
                (0.247, 1.269),
                (0.416, 1.252),
                (0.471, 1.032),
                (0.491, 0.547),
                (0.416, 0.446),
                (0.224, 0.435),
            ],
            "scarlet",
            linen,
        )
        curved(
            [
                (0.205, 1.046),
                (0.16, 1.294),
                (0.34, 1.323),
                (0.832, 1.327),
                (0.979, 1.242),
                (1.014, 1.082),
                (0.882, 0.957),
                (0.566, 0.95),
            ],
            "upholstery",
            linen,
        )
        for j in range(9):
            a = -1.494 + j * 0.371
            path(
                wood,
                [
                    point(a, r, y)
                    for y, r in [
                        (0.487, 0.949),
                        (0.872, 0.946),
                        (1.013, 1.086),
                        (0.999, 1.22),
                        (0.891, 1.315),
                    ]
                ],
                0.008,
                "claret",
                4,
            )
        x, z = cx - 0.713 * sin(az), cz - 0.713 * cos(az)
        lathe(
            metal,
            x,
            0,
            z,
            [(0, 0.318), (0.044, 0.3), (0.1, 0.127), (0.491, 0.05), (0.507, 0.105)],
            "brass",
        )
        disk(wood, x, 0.505, z, 0.417, 0.043, "walnut", 24)
        disk(metal, x, 0.55, z, 0.115, 0.067, "brass")
        orb(x, 0.747, z, 0.143)
    # Paired diffusers open up the centre of the bay window. Alternating
    # fin depth breaks up reflections behind the left and right channels.
    for side in (-1, 1):
        for i in range(25):
            x = side * (1.87 + 0.193 * i)
            h = 0.32 + (3.33 + 0.74 * sin(1.66 * x)) * sin((i + 1) * pi / 26) ** 0.7
            depth = 0.094 + (i * i % 13) * 0.009
            box(wood, x, h / 2, -7.618 + depth / 2, 0.158, h, depth, "walnut")
            box(metal, x, h - 0.031, -7.617 + depth / 2, 0.16, 0.052, depth + 0.003, "brass")
            box(lamp, x, h - 0.069, -7.614 + depth, 0.147, 0.012, 0.01, "gold")
    # Console carcass with visible record spines and an open equipment shelf.
    a, b, u, v = items[0]
    slab(wood, items[0], 0.729, 0.091, "walnut", 0.028)
    slab(wood, items[0], 0.137, 0.104, "walnut", 0.033)
    for x in [-2.614, -1.491, 1.491, 2.614]:
        box(wood, x, 0.421, -3.53, 0.103, 0.537, 1.242, "walnut")
        disk(metal, x, 0, -3.2, 0.095, 0.094, "brass")
        disk(metal, x, 0, -3.794, 0.095, 0.094, "brass")
    box(wood, 0, 0.423, -4.083, 5.235, 0.554, 0.075, "walnut")
    box(lamp, 0, 0.084, -2.909, 5.052, 0.016, 0.027, "gold")
    for s in [-1, 1]:
        for i in range(30):
            box(
                linen,
                s * (1.579 + 0.032 * i),
                0.412,
                -3.219,
                0.028,
                0.445,
                0.459,
                rand.choice(["claret", "haze", "midnight", "peach", "iron", "sandstone"]),
            )
            # Printed catalogue bands on the LP cases.
            x = s * (1.579 + 0.032 * i)
            box(metal, x, 0.23, -2.988, 0.023, 0.019, 0.004, "brass")
            if i % 3:
                box(linen, x, 0.571, -2.988, 0.012, 0.085, 0.004, "ivory")
        x = s * 3.312
        from tide_era import era300
        disk(metal, x, 0, -3.534, 0.205, 0.025, "oil", 28)
        lathe(metal, x, 0.025, -3.534,
              [(0,.121),(.043,.045),(.09,.025),(.892,.025),(.936,.078)],
              "steel",24)
        disk(metal,x,.961,-3.534,.093,.015,"oil",24)
        era300(ink,lamp,(x,.976,-3.534),-.24*s,"ivory","haze","iron","gold")
    # An inset tambour face slides out behind a recessed finger pull.
    for x in [-1.153, -0.578, 0.578, 1.153]:
        bevel(wood, x, 0.431, -3.505, 0.56, 0.454, 1.058, 0.016, "walnut")
        for i in range(14):
            box(wood, x + 0.039 * (i - 6.5), 0.431, -2.966, 0.032, 0.432, 0.026, "cedar")
        bevel(ink, x, 0.53, -2.947, 0.242, 0.073, 0.015, 0.006, "oil")
        bevel(metal, x, 0.559, -2.929, 0.254, 0.022, 0.048, 0.007, "brass")
    # A centre well keeps a small run of LPs at hand. Two brass
    # bookends distinguish the open section from the drawers on either side.
    for side in (-1, 1):
        box(metal, 0.171 * side, 0.318, -3.218, 0.009, 0.257, 0.467, "brass")
    for i in range(10):
        x = 0.032 * (i - 4.5)
        c = ["iron", "indigo", "claret", "ivory", "plum"][i % 5]
        box(linen, x, 0.409, -3.219, 0.028, 0.44, 0.46, c)
        box(metal, x, 0.244, -2.988, 0.027, 0.011, 0.004, "brass")
    # Open-back headphones. Both sprung rails feed through the yokes,
    # with the padding conforming to the stand's saddle.
    cx, cz = -1.801, -3.51
    lathe(
        wood,
        cx,
        0.7745,
        cz,
        [(0, 0.191), (0.032, 0.191), (0.041, 0.18), (0.057, 0.059)],
        "walnut",
        32,
    )
    disk(metal, cx, 0.83, cz, 0.022, 0.348, "brass")
    bevel(wood, cx, 1.178, cz, 0.114, 0.035, 0.143, 0.012, "walnut")
    for sign in (-1, 1):
        path(
            metal,
            [
                (cx + 0.162 * sin(0.1 * i), 1.047 + 0.179 * cos(0.1 * i), cz + sign * 0.037)
                for i in range(-16, 17)
            ],
            0.005,
            "brass",
            8,
        )
        bevel(ink, cx + sign * 0.159, 1.043, cz, 0.019, 0.045, 0.096, 0.008, "iron")

        # An oval modelled welt wraps each fabric pad and grille.
        def cup(material, profile, color):
            rings = [
                [
                    (
                        cx + sign * u,
                        0.993 + 1.13 * r * cos(i * tau / 24),
                        cz + r * sin(i * tau / 24),
                    )
                    for i in range(25)
                ]
                for u, r in profile
            ]
            sheet(material, rings, color, sign > 0)

        cup(
            linen,
            [
                (0.124, 0.08),
                (0.116, 0.091),
                (0.078, 0.092),
                (0.068, 0.078),
                (0.068, 0.059),
                (0.08, 0.053),
                (0.119, 0.053),
            ],
            "claret",
        )
        cup(
            ink,
            [(0.119, 0.001), (0.119, 0.093), (0.147, 0.093), (0.154, 0.085), (0.154, 0.001)],
            "oil",
        )
        cup(metal, [(0.125, 0.095), (0.132, 0.095), (0.149, 0.091), (0.154, 0.081)], "brass")
        for i in range(-6, 7):
            dy = 0.012 * i
            dz = 0.88 * (0.081**2 - dy**2) ** 0.5
            box(metal, cx + sign * 0.155, 0.993 + dy, cz, 0.002, 0.003, 2 * dz, "steel")
    for r in [0.144, 0.164]:
        sheet(
            linen,
            [
                [
                    (cx + r * sin(i / 10), 1.047 + (r + 0.007) * cos(i / 10), cz + t)
                    for i in range(-10, 11)
                ]
                for t in [-0.053, 0.053]
            ],
            "oil",
            r > 0.15,
        )
    for t in [-0.053, 0.053]:
        sheet(
            linen,
            [
                [
                    (cx + r * sin(i / 10), 1.047 + (r + 0.007) * cos(i / 10), cz + t)
                    for i in range(-10, 11)
                ]
                for r in [0.144, 0.164]
            ],
            "oil",
            t < 0,
        )
    # Playback platter pivot, runout grooves, center label and polished spindle.
    for x in [-0.367, 0.438]:
        for z in [-3.795, -3.259]:
            disk(metal, x, 0.775, z, 0.062, 0.057, "brass")
    bevel(wood, 0.036, 0.872, -3.531, 1.029, 0.114, 0.742, 0.031, "walnut")
    disk(metal, 0.036, 0.928, -3.531, 0.316, 0.079, "steel", 48)
    disk(wax, 0.036, 1.008, -3.531, 0.304, 0.013, "oil", 64)
    for r in [0.164, 0.192, 0.23, 0.271, 0.287]:
        path(
            wax,
            [
                (0.036 + r * cos(tau * j / 48), 1.022, -3.531 + r * sin(tau * j / 48))
                for j in range(49)
            ],
            0.0017,
            "graphite",
            4,
        )
    disk(wax, 0.036, 1.023, -3.531, 0.105, 0.002, "scarlet", 32)
    disk(wax, 0.036, 1.026, -3.531, 0.082, 0.002, "peach", 32)
    disk(wax, 0.036, 1.029, -3.531, 0.017, 0.018, "brass")
    text(wax, "v4", 0.036, 1.029, -3.584, 0.047, 0.034, "midnight", True)
    text(wax, "SIDE A", 0.036, 1.029, -3.482, 0.065, 0.012, "plum", True)
    for r in [0.098, 0.115, 0.127, 0.157, 0.214, 0.251, 0.29, 0.299]:
        path(
            wax,
            [
                (0.036 + r * cos(j * tau / 64), 1.0215, -3.531 + r * sin(j * tau / 64))
                for j in range(65)
            ],
            0.00085,
            "iron",
            4,
        )
    for j in range(96):
        a = j * tau / 96
        disk(
            metal, 0.036 + 0.311 * cos(a), 0.966, -3.531 + 0.311 * sin(a), 0.007, 0.019, "iron", 5
        )
    lathe(metal, 0.036, 0.934, -3.531, [(0, 0.318), (0.007, 0.318), (0.011, 0.314)], "iron", 64)
    lathe(metal, 0.036, 0.991, -3.531, [(0, 0.316), (0.006, 0.318), (0.009, 0.316)], "brass", 64)
    # Counterweight, control collar and a fine stylus resting in the outer groove.
    path(ink, [(0.466, 1.114, -3.84), (0.451, 1.108, -3.781)], 0.035, "iron", 24)
    disk(metal, 0.442, 1.09, -3.739, 0.042, 0.024, "steel", 24)
    disk(ink, 0.442, 1.114, -3.739, 0.024, 0.008, "iron", 24)
    disk(metal, 0.258, 1.022, -3.414, 0.003, 0.005, "brass", 8)
    bevel(ink, 0.258, 1.034, -3.396, 0.063, 0.018, 0.011, 0.004, "scarlet")
    for x in [-0.405, 0.472]:
        for z in [-3.838, -3.222]:
            disk(metal, x, 0.929, z, 0.011, 0.004, "steel", 10)
            box(ink, x, 0.933, z, 0.013, 0.001, 0.002, "iron")
    for x in [-0.402, -0.358]:
        disk(metal, x, 0.929, -3.301, 0.016, 0.007, "steel", 18)
        disk(ink, x, 0.936, -3.301, 0.012, 0.007, "oil", 18)
    text(linen, "33    45", -0.38, 0.931, -3.256, 0.083, 0.017, "ivory", True)
    disk(lamp, -0.402, 0.944, -3.301, 0.005, 0.002, "gold", 12)
    disk(metal, -0.393, 0.928, -3.743, 0.047, 0.01, "steel", 24)
    disk(ink, -0.393, 0.938, -3.743, 0.039, 0.017, "oil", 24)
    label(
        printed,
        [
            (x, 0.956, z)
            for x, z in [(-0.417, -3.719), (-0.369, -3.719), (-0.369, -3.767), (-0.417, -3.767)]
        ],
        (640, 636, 270, 267),
    )
    lathe(
        metal,
        0.442,
        0.924,
        -3.739,
        [(0, 0.061), (0.073, 0.06), (0.088, 0.031), (0.173, 0.034)],
        "brass",
    )
    path(
        metal,
        [
            (0.466, 1.114, -3.84),
            (0.433, 1.102, -3.73),
            (0.315, 1.062, -3.44),
            (0.258, 1.058, -3.416),
        ],
        0.012,
        "steel",
        8,
    )
    bevel(ink, 0.258, 1.045, -3.414, 0.069, 0.038, 0.037, 0.005, "iron")
    for i, z in enumerate([-3.267, -3.352]):
        disk(metal, 0.463, 0.929, z, 0.032, 0.013, "steel", 24)
        disk(ink, 0.463, 0.942, z, 0.028, 0.011, "iron", 24)
        disk(lamp if i == 0 else metal, 0.463, 0.953, z, 0.008, 0.002, "gold", 12)
    text(linen, "CUE", 0.463, 0.93, -3.418, 0.061, 0.016, "ivory", True)
    # A small two-channel amplifier. The scales are inked beneath recessed
    # glass and framed by a separate cast alloy lip. Raised knobs follow them.
    bevel(ink, -0.978, 0.919, -3.514, 0.815, 0.286, 0.593, 0.017, "iron")
    bevel(metal, -0.978, 0.919, -3.218, 0.806, 0.279, 0.036, 0.009, "steel")
    front(dials, -0.978, 0.919, -3.198, 0.786, 0.26, (3, 4, 1529, 502))
    for j in range(2):
        x = -0.978 + (240 + 391 * j - 768) * 0.786 / 1529
        for a in [-1, 1]:
            box(metal, x + 0.093 * a, 0.965, -3.195, 0.005, 0.124, 0.009, "iron")
            box(metal, x, 0.965 + 0.063 * a, -3.195, 0.19, 0.005, 0.009, "iron")
        box(glass, x, 0.965, -3.195, 0.18, 0.119, 0.004, "peach")
    for i in range(4):
        x = -0.978 + (120 + 191 * i - 768) * 0.786 / 1529
        disk(ink, x, 0.847, -3.199, 0.029, 0.012, "midnight", 24, "z")
        disk(metal, x, 0.847, -3.187, 0.023, 0.027, "steel", 24, "z")
        if i:
            box(ink, x, 0.859, -3.159, 0.002, 0.013, 0.002, "iron")
        else:
            disk(lamp, x, 0.847, -3.159, 0.007, 0.002, "ivory", 12, "z")
    x = -0.785
    for r, z, d, m, c in [
        (0.078, -3.199, 0.012, ink, "oil"),
        (0.071, -3.187, 0.035, metal, "brass"),
        (0.068, -3.152, 0.006, metal, "steel"),
        (0.058, -3.146, 0.002, metal, "brass"),
    ]:
        disk(m, x, 0.919, z, r, d, c, 48, "z")
    for j in range(48):
        t = j * tau / 48
        disk(
            metal, x + 0.071 * cos(t), 0.919 + 0.071 * sin(t), -3.179, 0.002, 0.021, "iron", 4, "z"
        )
    R(ink, (x - 0.023, 0.947, -3.143), (x - 0.038, 0.966, -3.143), 0.002, "oil", 6)
    for j in [-1, 1]:
        y = 0.921 + j * 0.042
        disk(metal, -0.666, y, -3.198, 0.009, 0.005, "iron", 18, "z")
        disk(
            lamp if j > 0 else ink,
            -0.666,
            y,
            -3.193,
            0.006,
            0.003,
            "gold" if j > 0 else "oil",
            12,
            "z",
        )
        for z in [-3.272, -3.755]:
            cx = -0.978 + j * 0.362
            disk(metal, cx, 1.062, z, 0.011, 0.002, "steel", 14)
            box(ink, cx, 1.064, z, 0.015, 0.002, 0.002, "iron")
    for i in range(22):
        for j in (-1, 1):
            x = -1.302 + 0.025 * i
            z = -3.532 + 0.09 * j
            box(metal, x, 1.061, z, 0.015, 0.004, 0.153, "steel")
            box(ink, x, 1.063, z, 0.012, 0.003, 0.149, "oil")
    # Fine flecks at the front corner where the finish has worn through.
    for i in range(34):
        x = -0.643 + rand.uniform(-0.105, 0.044)
        box(metal, x, 1.059, -3.217, 0.003 + rand.random() * 0.008, 0.001, 0.005, "steel")
    for i in range(3):
        x = 1.226 + 0.01 * i
        bevel(
            linen,
            x,
            1.093,
            -3.524 + 0.041 * i,
            0.621,
            0.637,
            0.038,
            0.013,
            ["claret", "blush", "violet"][i],
        )
    front(printed, 1.246, 1.093, -3.421, 0.608, 0.625, (4, 518, 501, 501))
    for x in [0.856, 1.58]:
        lathe(
            metal,
            x,
            0.775,
            -3.467,
            [(0, 0.066), (0.044, 0.065), (0.054, 0.024), (0.186, 0.021)],
            "brass",
        )
    box(metal, 1.218, 0.818, -3.389, 0.858, 0.06, 0.08, "brass")


def fieldnotes():
    envelope("fieldnotes", "FIELDNOTES", "cedar", wood)
    # The overhanging reading gallery and sunken clerestory are carried
    # on paired glulam knees rising from the full-height column capitals.
    box(wood, 0, 5.641, 0, 24.947, 0.383, 17.409, "cedar")
    box(ink, 0, 5.833, 0, 24.83, 0.071, 17.311, "charcoal")
    # Archive cabinets on the upper gallery are visible through the curtain wall.
    for s in [-1, 1]:
        for i in range(4):
            x = s * (1.237 + i * 2.346)
            box(wood, x, 7.371, -3.94, 2.276, 3.013, 0.839, "walnut")
            for shelf in range(4):
                y = 6.02 + 0.71 * shelf
                for j in range(9):
                    h = 0.325 + 0.298 * (0.5 + 0.5 * sin(17 * i + 13 * j + 2 * shelf))
                    box(
                        linen,
                        x - 0.967 + j * 0.242,
                        y + h / 2,
                        -3.42,
                        0.224,
                        h,
                        0.244,
                        ["olive", "cedar", "latte", "indigo", "sandstone"][
                            (shelf * 2 + i + j) % 5
                        ],
                    )
                box(lamp, x, y + 0.622, -3.4, 2.139, 0.021, 0.072, "gold")
            R(ink, (x, 10.893, 2.418), (x, 8.892, 2.418), 0.019, "iron")
            lampshade(x, 8.542, 2.418, 0.346)
    for s in [-1, 1]:
        for j in range(6):
            z = -7.52 + j * 3.008
            box(wood, s * 11.447, 2.923, z, 0.228, 5.846, 0.317, "cedar")
            for sign in [-1, 1]:
                truss(
                    wood,
                    (s * 11.447, 3.585, z),
                    (s * 11.447, 5.508, z + sign * 1.346),
                    0.201,
                    0.233,
                    "cedar",
                )
        for j in range(7):
            x = 2.471 + j * 1.519
            box(wood, s * x, 8.21, 7.332, 0.173, 4.832, 0.199, "cedar")
            box(metal, s * x, 6.19, 7.414, 0.105, 0.521, 0.096, "brass")
        for j in range(3):
            x = s * (2.416 + j * 4.11)
            box(wood, x, 2.7, 7.569, 0.305, 5.4, 0.311, "cedar")
            truss(wood, (x, 3.456, 7.562), (x + s * 1.551, 5.409, 7.562), 0.218, 0.315, "cedar")
        # Emerald ceramic sun baffles with open edges and pinned joints.
        for j in range(8):
            for level in range(2):
                x = s * ((2.789 if level == 0 else 7.109) + 0.529 * j)
                y0 = 0.1 + level * 5.271
                h = 5.762 if not level else 4.963 + 0.044 * j
                for k in range(5):
                    colors = ["glaze", "reef", "kelp", "glaze", "reef", "moss"]
                    tint = colors[(3 * k + j + level) % len(colors)]
                    lathe(
                        ceramic,
                        x,
                        y0 + k * h / 5,
                        7.793,
                        [
                            (0, 0.163),
                            (0.057, 0.192),
                            (h / 5 - 0.047, 0.183),
                            (h / 5 - 0.017, 0.149),
                        ],
                        tint,
                        10,
                    )
                    disk(metal, x, y0 + k * h / 5 - 0.024, 7.793, 0.171, 0.039, "brass", 10)
        for i in range(6):
            x = s * (0.877 + i * 1.83)
            box(wood, x, 5.197, 0, 0.144, 0.267, 15.091, "cedar")
            box(lamp, x, 5.043, 0, 0.048, 0.038, 13.81, "ivory")
            for z in [-5.99, 4.902]:
                R(ink, (x, 5.126, z), (x, 3.42, z), 0.015, "iron")
                lampshade(x, 3.138, z, 0.283)

    # The roof folds down to a central valley. Photovoltaic stripes and a
    # planted parapet run around its edge and follow the same contour.
    def canopy(x, z):
        return 10.82 + 0.0113 * x * x + 0.415 * sin(z * 0.332 + x * 0.198)

    for xsign in [-1, 1]:
        for horizontal in [False, True]:
            w = 11.633 if horizontal else 7.266
            for j in range(15):
                a, b = -w + j * 2 * w / 15, -w + (j + 1) * 2 * w / 15
                x, z = (a, xsign * 7.265) if horizontal else (xsign * 11.632, a)
                u, v = (b, xsign * 7.265) if horizontal else (xsign * 11.632, b)
                P(
                    glass,
                    [(x, 5.853, z), (u, 5.853, v), (u, canopy(u, v), v), (x, canopy(x, z), z)],
                    "mist",
                )
                box(
                    ink,
                    x,
                    (5.822 + canopy(x, z)) / 2,
                    z,
                    0.101,
                    canopy(x, z) - 5.822,
                    0.101,
                    "iron",
                )
            pts = [
                (-12.43 + 24.86 * i / 36, xsign * 8.525)
                if horizontal
                else (xsign * 12.43, -8.525 + 17.05 * i / 36)
                for i in range(37)
            ]
            sheet(
                wood,
                [[(x, canopy(x, z) + h, z) for x, z in pts] for h in [-0.333, 0.217]],
                "cedar",
            )
            path(metal, [(x, canopy(x, z) + 0.228, z) for x, z in pts], 0.057, "brass")
            # Upright and trailing clusters around the edge of the planted roof.
            for j in range(48):
                x, z = pts[rand.randrange(len(pts))]
                x += rand.uniform(-0.082, 0.082)
                y = canopy(x, z) + 0.192
                for k in range(6):
                    angle = k * 2.399
                    h = rand.uniform(0.29, 0.767)
                    d = Vector((cos(angle), 0, sin(angle)))
                    p = Vector((x, y, z))
                    e = Vector((-sin(angle), 0, cos(angle))) * 0.087
                    mid = p + d * h * 0.38 + Vector((0, h * 0.424, 0))
                    tip = p + d * h + Vector((0, h * rand.uniform(-0.448, 0.791), 0))
                    c = rand.choice(["bracken", "moss", "fresh", "kelp", "lichen"])
                    P(leaf, [p, mid - e, mid, tip], c)
                    P(leaf, [p, mid + e, tip, mid + Vector((0, 0.047, 0))], c)
    for h, m, c in [(-0.342, wood, "cedar"), (0.142, leaf, "moss")]:
        sheet(
            m,
            [
                [(x, canopy(x, z) + h, z) for x in [-12.44 + i * 1.244 for i in range(21)]]
                for z in [-8.525 + j * 0.8525 for j in range(21)]
            ],
            c,
        )
    for s in [-1, 1]:
        for j in range(7):
            x = s * (1.674 + j * 1.379)
            for k in range(7):
                z = -5.779 + k * 1.922
                coords = [
                    (a, canopy(a, b) + 0.23, b)
                    for a, b in [
                        (x - 0.664, z - 0.898),
                        (x - 0.664, z + 0.898),
                        (x + 0.664, z + 0.898),
                        (x + 0.664, z - 0.898),
                    ]
                ]
                P(ink, coords, "indigo")
                path(metal, coords + [coords[0]], 0.018, "steel", 4)
    # Wall-attached library stacks, more compact copies on the upper gallery.
    colors = [
        "claret",
        "sandstone",
        "indigo",
        "peach",
        "blue",
        "cedar",
        "latte",
        "plum",
        "kelp",
        "midnight",
    ]
    for index, rect in enumerate(items[1:5]):
        a, b, u, v = rect
        side = index < 2
        sign = 1 if a > 0 else -1
        length = (v - u) if side else (b - a)

        # Local shelf coordinates. Only the outside of an inlaid foil is
        # ever visible. Mounted volumes conceal the back and bottom faces.
        exposed = ("west" if sign > 0 else "east") if side else "south"
        hidden = ("east" if sign > 0 else "west") if side else "north"
        face_only = [
            name for name in ("west", "east", "north", "south", "top", "bottom") if name != exposed
        ]

        def book(w, h, d, offset, y, depth, m, c, omit=()):
            if side:
                B(m, ((a + b) / 2 + sign * depth, y, u + offset), (d, h, w), c, omit)
            else:
                B(m, (a + offset, y, (u + v) / 2 - depth), (w, h, d), c, omit)

        bays = round(length / 1.5)
        width = (length - 0.068) / bays
        for j in range(8):
            y = 0.163 + j * 0.55
            shelf_depth = b - a if side else v - u
            book(length, 0.073, shelf_depth - 0.012, length / 2, y, 0, wood, "walnut")
            book(
                length,
                0.016,
                0.009,
                length / 2,
                y,
                -shelf_depth / 2 + 0.005,
                metal,
                "brass",
                face_only,
            )
            if j == 7:
                continue
            for group in range(bays):
                start = 0.034 + width * group + 0.042
                end = start + width - 0.084
                # Recessed strip, recessed carcass, then the book faces.
                book(
                    end - start,
                    0.018,
                    0.043,
                    (end + start) / 2,
                    y + 0.504,
                    -0.339,
                    lamp,
                    "gold",
                    ("top", hidden),
                )
                book(
                    end - start,
                    0.477,
                    0.022,
                    (end + start) / 2,
                    y + 0.275,
                    0.173,
                    wood,
                    "walnut",
                    ("top", "bottom"),
                )
                if (group + j * 3 + index) % 4 == 0:
                    for n in range(4):
                        w = 0.338 - n * 0.016
                        mid = start + 0.18 + 0.009 * n
                        mid_y = y + 0.074 + n * 0.077
                        book(w, 0.074, 0.362, mid, mid_y, -0.104, linen, colors[n + index])
                        book(
                            w - 0.038, 0.051, 0.004, mid, mid_y, -0.286, linen, "paper", face_only
                        )
                    start += 0.405
                # Related volumes share a dust-jacket, foil and height.
                while end - start > 0.076:
                    c = rand.choice(colors)
                    h = rand.uniform(0.249, 0.415)
                    w = rand.uniform(0.056, 0.128)
                    depth = 0.103 + rand.uniform(-0.036, 0.028)
                    for n in range(rand.choice([1, 1, 1, 2, 3, 4])):
                        if start + w > end:
                            start = end
                            break
                        mid = start + w / 2
                        book(
                            w,
                            h,
                            0.342,
                            mid,
                            y + 0.037 + h / 2,
                            -depth,
                            linen,
                            c,
                            ("bottom", hidden),
                        )
                        if c in ["kelp", "claret", "midnight", "indigo", "plum"]:
                            book(
                                w * 0.72,
                                0.034,
                                0.004,
                                mid,
                                y + h * 0.83,
                                -depth - 0.172,
                                metal,
                                "brass",
                                face_only,
                            )
                        start += w + 0.007
        for j in range(bays + 1):
            edge = 0.034 + width * j
            book(0.068, 4.176, 0.622, edge, 2.088, 0, wood, "cedar")
            book(0.016, 4.176, 0.011, edge, 2.088, -0.316, metal, "brass")

    # A clipped branch brings the reading grove inside. Each flexible
    # midrib carries two tapered, folded leaf surfaces.
    def sprig(x, y, z, k, segments=16):
        lathe(
            ceramic,
            x,
            y,
            z,
            [
                (a * k, b * k)
                for a, b in [
                    (0, 0.081),
                    (0.006, 0.084),
                    (0.026, 0.101),
                    (0.054, 0.111),
                    (0.121, 0.119),
                    (0.155, 0.118),
                    (0.175, 0.111),
                    (0.193, 0.102),
                    (0.229, 0.066),
                    (0.243, 0.055),
                    (0.254, 0.051),
                    (0.271, 0.051),
                    (0.278, 0.056),
                    (0.282, 0.056),
                    (0.285, 0.053),
                    (0.285, 0.047),
                    (0.282, 0.044),
                    (0.262, 0.042),
                ]
            ],
            "mist",
            segments,
        )
        disk(ink, x, y + 0.265 * k, z, 0.042 * k, 0.003, "oil", 20)
        for n in range(5):
            angle = n * 2.4 + x
            u, v = cos(angle), sin(angle)
            h = 0.266 + 0.051 * n

            def stem(t):
                return (
                    x + u * k * (0.016 + 0.183 * t * t),
                    y + k * (0.264 + h * t),
                    z + v * k * (0.016 + 0.183 * t * t),
                )

            path(leaf, [stem(j / 7) for j in range(8)], 0.004 * k, "kelp", 4)
            for j in range(6):
                base = stem(0.29 + j * 0.134)
                a = angle + (-1) ** j * 0.95

                def point(t, s):
                    length = 0.154 * k * t
                    width = sin(pi * t) * 0.04 * k
                    return (
                        base[0] + length * cos(a) + s * width * sin(a),
                        base[1] + k * (0.064 * t + 0.037 * sin(t * pi)) - abs(s) * 0.39 * width,
                        base[2] + length * sin(a) - s * width * cos(a),
                    )

                for sign in [-1, 1]:
                    sheet(
                        leaf,
                        [[point(0.005 + 0.247 * i, d) for i in range(5)] for d in [0, sign]],
                        ("reef" if j < 4 else "moss")
                        if sign < 0
                        else ("kelp" if j < 4 else "olive"),
                        sign < 0,
                    )

    def writing_pad(x, y, z, k):
        bevel(hide, x + 0.036 * k, y + 0.003, z, 0.824 * k, 0.006, 0.541 * k, 0.002, "reef")
        for sign in [-1, 1]:
            box(
                metal,
                x + 0.036 * k,
                y + 0.0065,
                z + sign * 0.254 * k,
                0.794 * k,
                0.001,
                0.003,
                "brass",
            )
            box(
                metal,
                x + (0.036 + sign * 0.397) * k,
                y + 0.0065,
                z,
                0.003,
                0.001,
                0.508 * k,
                "brass",
            )
        notebook(x, y + 0.006, z, k)

    for rect in items[5:]:
        a, b, u, v = rect
        x = (a + b) / 2
        for direction in [-1, 1]:
            for z in (u + 0.315, v - 0.345):
                R(
                    wood,
                    (x + direction * 1.294, 0, z),
                    (x + direction * 1.166, 0.689, z),
                    0.075,
                    "walnut",
                    8,
                )
        slab(wood, rect, 0.764, 0.15, "cedar", 0.044)
        writing_pad(x, 0.839, (u + v) * 0.5, 1.329)
        sprig(x + 1.01, 0.839, u + 0.568, 1.22 if x > 0 else 0.895)
        disk(metal, x - 0.983, 0.839, v - 0.58, 0.131, 0.049, "brass")
        orb(x - 0.983, 1.066, v - 0.58, 0.186)
    # Sample where the vase, strap, lens and paper meet the wood. The same
    # material and UVs run unbroken across the full desk, including its edges.
    bench(
        wood,
        wood,
        0.83,
        "cedar",
        (
            [
                -1.9,
                -1.74,
                -1.68,
                -1.58,
                -1.47,
                -1.39,
                -1.26,
                -1.16,
                -1.09,
                -1.01,
                -0.91,
                -0.779,
                -0.67,
                -0.56,
                -0.49,
                -0.36,
                0,
                0.33,
                0.55,
                0.73,
                0.9,
                1.35,
                1.68,
                1.92,
            ],
            [
                -3.61,
                -3.49,
                -3.36,
                -3.25,
                -3.16,
                -3.06,
                -2.99,
                -2.94,
                -2.89,
                -2.84,
                -2.775,
                -2.719,
                -2.688,
                -2.59,
                -2.494,
            ],
        ),
    )
    writing_pad(0.008, 0.83, -2.918, 1.302)
    sprig(-1.579, 0.83, -3.361, 1.289, segments=48)

    # Continuous folded edges with a short chamfer across the top and bottom
    # of each plate. Unlike a box bevel, the plan radius is independent of
    # sheet thickness so the aluminium wraps around the leather.
    def casting(m, x, y, z, width, height, depth, corner, edge, tone):
        rows = []
        for dy, inset in [
            (-height / 2, edge),
            (-height / 2 + edge, 0),
            (height / 2 - edge, 0),
            (height / 2, edge),
        ]:
            ring = []
            for j, (sx, sz) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
                for i in range(6):
                    a = pi * (j + i / 5) / 2
                    ring.append(
                        (
                            x + sx * (width / 2 - corner) + (corner - inset) * cos(a),
                            y + dy,
                            z + sz * (depth / 2 - corner) + (corner - inset) * sin(a),
                        )
                    )
            rows.append(ring)
        sheet(m, [row + [row[0]] for row in rows], tone)
        P(m, rows[0], tone)
        P(m, rows[-1][::-1], tone)

    casting(hide, -0.827, 0.981, -3.127, 0.553, 0.241, 0.249, 0.043, 0.004, "graphite")
    casting(hide, -1.019, 0.979, -3.023, 0.151, 0.282, 0.156, 0.051, 0.012, "iron")
    casting(ink, -0.664, 1.166, -3.14, 0.168, 0.064, 0.176, 0.023, 0.006, "oil")
    for y, h in [(1.117, 0.039), (0.846, 0.032)]:
        casting(metal, -0.827, y, -3.127, 0.555, h, 0.253, 0.044, 0.005, "steel")
        casting(
            ink,
            -0.827,
            y + (-1 if y > 1 else 1) * h / 2,
            -3.127,
            0.554,
            0.004,
            0.251,
            0.044,
            0.001,
            "oil",
        )
    bevel(metal, -0.664, 1.169, -3.052, 0.145, 0.062, 0.023, 0.009, "steel")
    bevel(ink, -0.664, 1.169, -3.039, 0.126, 0.051, 0.008, 0.003, "midnight")
    # Two separate windows for the viewfinder and the distance patch.
    for x, y, z, w, h in [
        (-0.664, 1.169, -3.033, 0.113, 0.044),
        (-0.769, 1.116, -2.997, 0.04, 0.024),
    ]:
        bevel(ink, x, y, z - 0.005, w + 0.009, h + 0.009, 0.01, 0.004, "oil")
        P(
            ink,
            [
                (x - w / 2, y - h / 2, z + 0.001),
                (x + w / 2, y + h / 2, z + 0.001),
                (x - w / 2, y + h / 2, z + 0.001),
            ],
            "blue",
        )
        box(glass, x, y, z + 0.003, w, h, 0.004, "sky")
    # Shoulder controls, strap eyelets and a ribbed shutter release.
    for x in [-1.004, -0.864]:
        # Flutes share one continuous wall instead of many capped pins.
        sides = []
        for y in (1.135, 1.165):
            sides.append(
                [
                    (x + r * cos(a), y, -3.142 + r * sin(a))
                    for j in range(49)
                    for r, a in [(0.058 if j % 2 else 0.061, j * tau / 48)]
                ]
            )
        sheet(metal, sides, "steel")
        P(metal, sides[-1][:-1][::-1], "steel")
        disk(ink, x, 1.165, -3.142, 0.055, 0.012, "iron", 24)
        for j in range(8):
            a = j * tau / 8
            P(
                linen,
                [
                    (x + r * sin(a) + s * cos(a), 1.178, -3.142 + r * cos(a) - s * sin(a))
                    for r, s in [(0.034, -0.002), (0.048, -0.002), (0.048, 0.002), (0.034, 0.002)]
                ],
                "ivory",
            )
        disk(metal, x, 1.177, -3.142, 0.021, 0.004, "steel", 18)
    disk(metal, -1.016, 1.111, -3.004, 0.042, 0.035, "steel", 24)
    disk(ink, -1.016, 1.146, -3.004, 0.03, 0.012, "scarlet", 24)
    for x, s in [(-1.104, -1), (-0.551, 1)]:
        R(metal, (x - 0.01 * s, 1.058, -3.102), (x + 0.015 * s, 1.058, -3.102), 0.017, "steel", 16)
        path(
            metal,
            [
                (
                    x + s * 0.026 + 0.021 * cos(j * tau / 20),
                    1.043 + 0.021 * sin(j * tau / 20),
                    -3.102,
                )
                for j in range(21)
            ],
            0.004,
            "steel",
            6,
        )
    text(linen, "35", -0.604, 1.056, -2.999, 0.051, 0.028, "ivory")
    disk(metal, -0.61, 0.982, -3.008, 0.02, 0.013, "steel", 24, "z")
    disk(ink, -0.61, 0.982, -2.995, 0.014, 0.005, "scarlet", 24, "z")
    x, y = -0.779, 0.992

    def ring(z, r, n=48, flutes=0):
        return [
            (
                x + cos(i * tau / n) * (r - (flutes if i % 2 else 0)),
                y - sin(i * tau / n) * (r - (flutes if i % 2 else 0)),
                z,
            )
            for i in range(n + 1)
        ]

    # Hollow barrel. The ridged rings share vertices around their circumference,
    # replacing stacks of independently capped cylinders and floating pins.
    profiles = [
        (metal, "steel", [(-3.008, 0.136), (-2.975, 0.136), (-2.967, 0.132)]),
        (ink, "oil", [(-2.967, 0.132), (-2.962, 0.129), (-2.954, 0.129), (-2.951, 0.119)]),
        (metal, "steel", [(-2.951, 0.119), (-2.949, 0.124), (-2.941, 0.124), (-2.938, 0.12)]),
        (ink, "iron", [(-2.938, 0.12), (-2.855, 0.12), (-2.85, 0.123), (-2.841, 0.123)]),
        (metal, "brass", [(-2.841, 0.123), (-2.838, 0.126), (-2.831, 0.126), (-2.828, 0.122)]),
        (ink, "oil", [(-2.828, 0.122), (-2.778, 0.122)]),
        (metal, "steel", [(-2.778, 0.122), (-2.773, 0.129), (-2.767, 0.129)]),
        (ink, "graphite", [(-2.767, 0.129), (-2.757, 0.141), (-2.715, 0.141)]),
        (metal, "iron", [(-2.715, 0.141), (-2.708, 0.141), (-2.704, 0.137), (-2.704, 0.133)]),
        (ink, "oil", [(-2.704, 0.133), (-2.71, 0.132), (-2.71, 0.092), (-2.722, 0.088)]),
    ]
    for mesh, tone, profile in profiles:
        sheet(mesh, [ring(z, r) for z, r in profile], tone)
    for z0, z1, r in [(-2.935, -2.86, 0.12), (-2.751, -2.715, 0.141)]:
        sheet(
            ink,
            [
                ring(z, r + dr, 112, dr)
                for z, dr in [(z0, 0), (z0 + 0.004, 0.003), (z1 - 0.004, 0.003), (z1, 0)]
            ],
            "graphite",
        )

    def barrel(a, z):
        return (x + 0.1235 * sin(a), y + 0.1235 * cos(a), z)

    for j in range(24):
        a, b = (j - 12) * 0.081, (j - 11) * 0.081
        label(
            printed,
            [barrel(a, -2.778), barrel(b, -2.778), barrel(b, -2.828), barrel(a, -2.828)],
            (1028 + 21 * j, 529, 21, 102),
        )
    P(
        metal,
        [(x - 0.008, y + 0.127, -2.840), (x, y + 0.127, -2.830), (x + 0.008, y + 0.127, -2.840)],
        "ivory",
    )

    # The iris sits behind the retaining thread. Split the iris from the
    # enamel so its edge moves against the bezel when orbiting the desk.
    def polar(r, a):
        return (r * cos(a), r * sin(a))

    for j in range(48):
        a, b = j * tau / 48, (j + 1) * tau / 48
        for z, coords in [
            (-2.708, [polar(0.092, a), polar(0.133, a), polar(0.133, b), polar(0.092, b)]),
            (-2.723, [(0, 0), polar(0.09, a), polar(0.09, b)]),
        ]:
            decal(
                printed,
                [(x + u, y + v, z) for u, v in coords],
                [(1280 + 1890 * u, 256 - 1890 * v) for u, v in coords],
            )
    sheet(
        glass,
        [
            ring(z, r, 48)
            for z, r in [
                (-2.719, 0.088),
                (-2.712, 0.073),
                (-2.705, 0.05),
                (-2.702, 0.028),
                (-2.701, 0.008),
            ]
        ],
        "sky",
    )
    P(glass, ring(-2.701, 0.008, 48)[-2::-1], "sky")

    # A folded leather wrist loop with rolled edges rests flat on the wood.
    # Cross sections follow the centerline but rotate about the desk normal
    # so the broad face never dives into the tabletop along the bend.
    def curve(a, b, c, d):
        def point(t):
            return sum(
                (
                    Vector(p) * k
                    for p, k in zip(
                        (a, b, c, d),
                        ((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t**3),
                    )
                ),
                Vector(),
            )

        return [point(j / 12) for j in range(12)]

    eye = (-1.140, 1.026, -3.102)
    rest = (-1.334, 0.834, -2.925)
    tail = (-1.726, 0.834, -2.769)
    fold = (-1.34, 0.834, -2.894)
    center = curve(eye, (-1.236, 1.021, -3.065), (-1.224, 0.834, -2.985), rest)
    center += curve(rest, (-1.489, 0.834, -2.841), (-1.731, 0.834, -2.893), tail)
    center += curve(tail, (-1.72, 0.834, -2.634), (-1.484, 0.834, -2.732), fold)
    center += curve(fold, (-1.229, 0.834, -2.94), (-1.246, 1.020, -3.044), eye) + [Vector(eye)]

    def strip(half, dy):
        row = []
        for j, p in enumerate(center):
            v = center[min(len(center) - 1, j + 1)] - center[max(0, j - 1)]
            side = Vector((v.z, 0, -v.x)).normalized()
            row.append(p + half * side + Vector((0, dy, 0)))
        return row

    profile = [
        (-0.013, -0.004),
        (-0.015, 0),
        (-0.013, 0.004),
        (-0.01, 0.004),
        (0.01, 0.004),
        (0.013, 0.004),
        (0.015, 0),
        (0.013, -0.004),
        (-0.013, -0.004),
    ]
    for j, (a, b) in enumerate(zip(profile, profile[1:])):
        sheet(ink, [strip(*a), strip(*b)], "cedar" if j in (2, 4) else "walnut", True)
    # Six coastal illustrations are printed on one uncoated card.
    box(linen, -0.772, 0.833, -2.593, 0.49, 0.006, 0.21, "ivory")
    label(
        printed,
        [
            (x, 0.837, z)
            for x, z in [(-1.012, -2.493), (-0.532, -2.493), (-0.532, -2.693), (-1.012, -2.693)]
        ],
        (561, 654, 970, 366),
    )

    # Tilted page reader and desk lamp.
    def reader(x, y, depth):
        return (x, 0.969 + 0.962 * y, -3.365 - 0.273 * y + depth)

    slab(wood, [0.537, 1.537, -3.71, -3.23], 0.853, 0.046, "walnut", 0.012)
    bevel(wood, 1.028, 0.925, -3.43, 0.825, 0.098, 0.177, 0.024, "cedar")
    # Hinged reading stand: two cheeks bear against the backplate.
    for x in (0.708, 1.348):
        R(metal, (x, 0.872, -3.661), reader(x, 0.364, -0.047), 0.016, "brass", 10)
        bevel(metal, x, 0.994, -3.384, 0.054, 0.04, 0.109, 0.006, "brass")
    bezel = [
        (x, h) for x, h in ((0.5895, 0.022), (1.4665, 0.022), (1.4665, 0.608), (0.5895, 0.608))
    ]
    sheet(ink, [[reader(x, h, d) for x, h in bezel + [bezel[0]]] for d in (-0.047, 0)], "iron")
    P(wood, [reader(x, h, -0.047) for x, h in reversed(bezel)], "walnut")
    for w, h, d, m, c in [(0.877, 0.586, 0, ink, "oil"), (0.818, 0.527, 0.012, linen, "ivory")]:
        P(
            m,
            [
                reader(1.028 + x, 0.315 + y, d)
                for x, y in [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
            ],
            c,
        )
    label(
        printed,
        [
            reader(1.028 + x, 0.315 + y, 0.013)
            for x, y in [(-0.408, -0.262), (0.408, -0.262), (0.408, 0.262), (-0.408, 0.262)]
        ],
        (3, 654, 549, 365),
    )
    # Thrown stoneware with a rolled lip, foot ring and a continuous C handle.
    lathe(
        ink,
        0.694,
        0.83,
        -2.908,
        [
            (0, 0.076),
            (0.009, 0.078),
            (0.014, 0.089),
            (0.022, 0.097),
            (0.043, 0.102),
            (0.171, 0.107),
            (0.19, 0.109),
            (0.197, 0.107),
            (0.201, 0.103),
            (0.201, 0.099),
            (0.196, 0.095),
            (0.16, 0.094),
        ],
        "glaze",
        48,
    )
    for height, r in [(0.025, 0.099), (0.036, 0.102), (0.186, 0.1087)]:
        path(
            ink,
            [
                (0.694 + r * cos(j * tau / 48), 0.832 + height, -2.908 + r * sin(j * tau / 48))
                for j in range(49)
            ],
            0.002,
            "reef",
            4,
        )
    disk(ink, 0.694, 1.004, -2.908, 0.096, 0.004, "walnut", 48)
    disk(ink, 0.694, 1.007, -2.908, 0.089, 0.003, "coffee", 48)
    path(
        linen,
        [
            (0.694 + 0.086 * cos(0.23 + i * 0.059), 1.011, -2.908 + 0.086 * sin(0.23 + i * 0.059))
            for i in range(17)
        ],
        0.002,
        "latte",
        6,
    )
    for i in range(7):
        t = 1.32 + 0.064 * i
        disk(
            linen,
            0.694 + 0.083 * cos(t),
            1.010,
            -2.908 + 0.083 * sin(t),
            0.0014 + 0.0005 * (i % 4),
            0.001,
            "latte",
            8,
        )
    curve = [(0.789, 0.99), (0.926, 1.052), (0.921, 0.892), (0.789, 0.873)]
    handle = []
    for i in range(27):
        t = i / 26
        v = sum(
            (
                Vector(pt) * w
                for pt, w in zip(
                    curve, [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t**3]
                )
            ),
            Vector((0, 0)),
        )
        handle.append((v.x, v.y, -2.908))
    path(ink, handle, 0.016, "glaze", 12)
    disk(metal, 1.85, 0.832, -3.44, 0.185, 0.032, "brass")
    path(
        metal,
        [(1.85, 0.867, -3.44), (1.85, 1.921, -3.44), (1.028, 1.921, -3.44), (1.028, 1.862, -3.44)],
        0.017,
        "brass",
        8,
    )
    lampshade(1.028, 1.682, -3.44, 0.179)
    for i in range(4):
        y = 0.83 + 0.076 * i
        x = 1.571 + 0.014 * sin(1.7 * i)
        w = 0.54 - i * 0.028
        for offset in [0.004, 0.072]:
            bevel(linen, x, y + offset, -2.9, w, 0.008, 0.352, 0.003, colors[i])
        box(linen, x, y + 0.038, -2.9, w - 0.012, 0.06, 0.342, "birch")
        bevel(linen, x, y + 0.038, -2.729, w, 0.068, 0.022, 0.009, colors[i])
        for sign in (-1, 1):
            box(metal, x + sign * (w / 2 - 0.054), y + 0.038, -2.717, 0.017, 0.066, 0.003, "brass")


if __name__ == "__main__":
    wanted = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    for slug, fn in [
        ("foundry", foundry),
        ("after-hours", after_hours),
        ("fieldnotes", fieldnotes),
    ]:
        if not wanted or slug in wanted:
            run(slug, fn)
