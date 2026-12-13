"""The Tideglass east promenade. Run with Blender --background --python scripts/blender/tide_home_quarter.py.
All stations and building contacts are measured from the boardwalk's finished plane.
"""

import json
import subprocess
import sys
import tempfile
from math import pi, sin, cos, atan2, hypot
from pathlib import Path
import bpy

sys.path.insert(0, str(Path(__file__).parent))
import tide_home as studio
from tide_home import (
    APP,
    PALETTE,
    B,
    R,
    Mesh,
    face,
    box,
    bevel,
    tube,
    turn,
    pendant,
    olive,
    plant,
    paint,
    metal,
    bulb,
    oak,
    copper,
    rock,
    pane,
    slate,
    matte,
    fabric,
    bake,
)

# The studio script authors geometry directly into its shared finish batches.
# Start empty, preserving its material recipes, tools and vertex-lighting bake.
for batch, *_ in studio.finishes:
    batch.vertices.clear()
    batch.faces.clear()
    batch.colors.clear()
studio.rand.seed(251)
prints = Mesh()
bounce = Mesh()
studio.finishes.extend(
    [(prints, "Studio prints", 0.54, 0), (bounce, "Window linen", 0.68, 0.05)]
)
survey = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {neighborhood} from './app/lib/tide-neighborhood.mjs';console.log(JSON.stringify(neighborhood))",
        ],
        cwd=APP,
    )
)
stops = {s["id"]: s for s in survey["stops"]}
x0, x1, z0, z1 = survey["bounds"]
PALETTE.update(
    basalt="384249",
    hazel="9F6042",
    chalk="EEE6DA",
    plum="793E33",
    plinth="A19380",
    patina="5A756B",
    tile="BCD5CE",
    charcoal="20272A",
    ghost="969388",
    stem="395034",
    dusk="4B5664",
    amberwall="F8D5AB",
)
# One packed atlas for mounted interpretation, brass fascia signs and a single
# existing student photograph. All other surfaces have physical opaque backs.
atlas = []


def card(c, w, h, key, west=False):
    x, y, z = c

    def p(t, k):
        return (x, y + h * k, z - w * t) if west else (x + w * t, y + h * k, z)

    face(prints, [p(-0.5, 0.5), p(-0.5, -0.5), p(0.5, -0.5), p(0.5, 0.5)], "white")
    atlas.append(key)


def install_prints(obj):
    panels = {
        "experience": (0, 0, 1024, 640),
        "college": (1024, 0, 1024, 640),
        "photo": (0, 640, 1024, 682),
        "coffee": (1024, 640, 1024, 208),
        "study": (1024, 848, 1024, 208),
        "menu": (1024, 1056, 560, 368),
        "photoLabel": (0, 1322, 1024, 102),
    }
    # Imported in close-up as a physically sized print, never as scene scenery.
    svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1424"><rect width="2048" height="1424" fill="#eee5d6"/>'
    ]
    put = svg.append

    def text(x, y, message, size, color="#352a24", face="Helvetica", space=0):
        put(
            f'<text x="{x}" y="{y}" fill="{color}" font-family="{face}" letter-spacing="{space}" font-size="{size}">{message}</text>'
        )

    def rect(x, y, w, h, c):
        put(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>')

    for key, number, title, subtitle, body in [
        (
            "experience",
            "01",
            "Experience",
            "AI ENGINEERING",
            [
                ("Offseason", "Founding Engineer"),
                ("Geometric Media Lab", "Machine learning research"),
                ("ASU Biodesign Institute", "Software Engineering Intern"),
            ],
        ),
        (
            "college",
            "02",
            "Arizona State",
            "TEMPE, ARIZONA",
            [
                ("Computer Science", "4.0 GPA"),
                ("Entrepreneurship", "Certificate"),
                ("Software Developers Association", "Director of Technology"),
            ],
        ),
    ]:
        x, y, w, h = panels[key]
        ink = "#283a41" if key == "experience" else "#683631"
        accent = "#779a98" if key == "experience" else "#f5bb75"
        rect(x, y, w, h, "#f4eee1")
        rect(x + 672, 0, 352, 640, ink)
        text(x + 64, 77, number + "   /   " + subtitle, 21, ink, "Helvetica", 3.2)
        text(x + 57, 182, title, 86, ink, "Georgia")
        for i, (u, v) in enumerate(body):
            ty = 243 + 116 * i
            rect(x + 62, ty, 554, 1, "#b8aa91")
            text(x + 62, ty + 48, u, 31, ink)
            text(x + 62, ty + 87, v, 25, "#715f53")
        # Abstract risograph of a wave field and a Sonoran skyline.
        for i in range(39):
            points = []
            for j in range(36):
                tx = x + 673 + j * 10
                y = (
                    293 + i * 9 - 94 * sin(j * 0.125 + i * 0.096) * cos(i * 0.047)
                    if key == "experience"
                    else 314 + i * 8 - 4 * abs(j - 22) - 38 * sin(j * 0.204) ** 2
                )
                points.append(f"{tx},{y:.2f}")
            put(
                f'<polyline points="{" ".join(points)}" fill="none" stroke="{accent}" stroke-width="2.4"/>'
            )
        put(f'<circle cx="{x + 845}" cy="121" r="56" fill="{accent}"/>')
    for key, t in [("coffee", "TIDEGLASS   COFFEE"), ("study", "THE   STUDY")]:
        x, y, w, h = panels[key]
        rect(x, y, w, h, "#253532")
        put(
            f'<text x="{x + w / 2}" y="{y + 134}" text-anchor="middle" font-family="Helvetica" fill="#ffdeb0" letter-spacing="9" font-size="69">{t}</text>'
        )
    rect(1024, 1056, 560, 368, "#30423e")
    for j, n in enumerate(["Espresso", "Cortado", "Flat white", "Pour over"]):
        text(1080, 1133 + 73 * j, n, 42, "#efd8ad", "Georgia")
        text(1466, 1133 + 73 * j, "0" + str(j + 1), 25, "#fce5bc")
    text(
        41,
        1387,
        "SRI UJJWAL REDDY     /     STUDENT EVENT",
        32,
        "#343a35",
        "Helvetica",
        3,
    )
    put("</svg>")
    with tempfile.TemporaryDirectory() as d:
        path = Path(d) / "Home prints.png"
        subprocess.run(
            [
                "node",
                "-e",
                """
const sharp=require("sharp"), source=require('fs').readFileSync(0);
(async()=>{
const photo=await sharp("public/aboutMe/DSC00409.JPG").resize(1024,682).toBuffer();
await sharp(source).composite([{input:photo,left:0,top:640}]).png().toFile(process.argv[1]);
})().catch(e=>{console.error(e);process.exit(1)});
""",
                str(path),
            ],
            cwd=APP,
            input="".join(svg).encode(),
            check=True,
        )
        tree = obj.data.materials[0].node_tree
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(path))
        tex.image.pack()
        node = tree.nodes.get("Principled BSDF")
        for label in ["Base Color", "Emission Color"]:
            tree.links.new(tex.outputs[0], node.inputs[label])
        node.inputs["Emission Strength"].default_value = 0.395
    uv = obj.data.uv_layers.new(name="Print")
    for f, key in zip(obj.data.polygons, atlas):
        x, y, w, h = panels[key]
        for loop, (u, v) in zip(f.loop_indices, [(0, 0), (0, 1), (1, 1), (1, 0)]):
            uv.data[loop].uv = (
                (x + 3 + u * (w - 6)) / 2048,
                1 - (y + 3 + v * (h - 6)) / 1424,
            )


# Finished slab overlaps the coast's -9 cm subgrade, never the public pavement.
B(rock, ((x0 + x1) / 2, -0.17, 0), (x1 - x0, 0.29, z1 - z0), "plinth")
for xl, xr in [(14, 21), (21, 26.5), (26.5, 31), (31, 37)]:
    for j in range(16):
        B(
            slate if xl in [14, 31] else rock,
            ((xl + xr) / 2, -0.0125, -7.5 + j),
            (xr - xl, 0.025, 1),
            "shell" if xl in [14, 31] else "parchment",
        )
    B(metal, ((xl + xr) / 2, 0.001, 7.94), (xr - xl, 0.002, 0.021), "brass")


def post(x, z, w, h=3.35):
    bevel(oak, (x, h / 2, z), (w, h, w), 0.009, "oak")
    bevel(metal, (x, 0.086, z), (w + 0.018, 0.172, w + 0.018), 0.007, "bronze")
    bevel(metal, (x, h - 0.078, z), (w + 0.038, 0.156, w + 0.038), 0.008, "brass")


def lantern(x, y, z):
    B(metal, (x, y, z), (0.152, 0.464, 0.117), "charcoal")
    bevel(bulb, (x, y, z + 0.069), (0.092, 0.32, 0.089), 0.019, "white")
    for t in (-1, 1):
        B(metal, (x, y + t * 0.166, z + 0.061), (0.134, 0.018, 0.15), "brass")


def rail(x, y, z, w, h=1):
    for dy, r, t in [(h, 0.024, "brass"), (0.16, 0.015, "charcoal")]:
        R(metal, (x - w / 2, y + dy, z), (x + w / 2, y + dy, z), r, t, 7)
    n = round(w / 0.164)
    for j in range(n + 1):
        u = x + w * (j / n - 0.5)
        B(metal, (u, y + h * 0.5, z), (0.021 if j % 4 else 0.036, h, 0.031), "charcoal")


# Street-facing bay windows are folded in plan. Splayed cheeks and timber sills
# project over the recessed ground floor. Individual window reveals house lamps,
# gauze curtains, tinted glass, muntins and a perimeter brass rain channel.
def casement(x, base, z, w, h, depth, shade, style=0):
    points = [
        (x - w / 2, z),
        (x - w * 0.335, z + depth),
        (x + w * 0.335, z + depth),
        (x + w * 0.5, z),
    ]
    if depth < 0.1:
        points = [(x - w / 2, z + depth), (x + w / 2, z + depth)]
    B(bounce, (x, base + h / 2, z - 0.066), (w - 0.018, h - 0.037, 0.028), shade)
    for j in range(18):
        if 4 < j < 13:
            continue
        B(
            matte,
            (x + w * ((j + 0.5) / 18 - 0.5), base + h * 0.48, z + 0.002),
            (w / 19, h * 0.952, 0.023),
            "roomLinen" if j % 2 else "amberwall",
        )
    for i, ((a, b), (c, d)) in enumerate(zip(points, points[1:])):
        width = hypot(c - a, d - b)
        angle = -atan2(d - b, c - a)
        for k in range(3):
            t = k / 2
            box(
                metal,
                (a + (c - a) * t, base + h * 0.5, b + (d - b) * t),
                (0.053 if k != 1 else 0.032, h, 0.058),
                "charcoal",
                angle,
            )
        box(
            pane,
            ((a + c) / 2, base + h * 0.5, (b + d) / 2),
            (width, h, 0.014),
            "glass",
            angle,
        )
        for delta, thick, tone in [
            (0.04, 0.08, "charcoal"),
            (h * 0.783, 0.043, "charcoal"),
            (h - 0.04, 0.08, "charcoal"),
            (-0.04, 0.08, "brass"),
        ]:
            box(
                metal,
                ((a + c) / 2, base + delta, (b + d) / 2),
                (width, thick, 0.093 if delta > 0 else 0.19),
                tone,
                angle,
            )
    if depth > 0.1:
        for y, t in [(base - 0.086, "oak"), (base + h + 0.038, "sand")]:
            pts = [(a, y, b) for a, b in points]
            face(oak, pts, t)
        pendant(x + 0.111, base + h * 0.57, z + depth * 0.48, 0.119, base + h)
        if style:
            B(
                oak,
                (x, base + 0.29, z + depth * 0.42),
                (w * 0.516, 0.48, depth * 0.39),
                "sand",
            )
            for j in range(13):
                B(
                    matte,
                    (x - 0.53 + j * 0.08, base + 0.65, z + depth * 0.417),
                    (0.074, 0.235 + 0.06 * cos(j * 1.33), 0.18),
                    studio.rand.choice(studio.book_colors),
                )


def pitched(x, z, w, d, H, peak, shift, tone):
    p = x + shift
    for a in [x - w * 0.5, x + w * 0.5]:
        for y, m, t in [(0, copper, tone), (-0.157, oak, "oak")]:
            face(
                m,
                [
                    (a, H + y, z - d * 0.5),
                    (a, H + y, z + d * 0.5),
                    (p, peak + y, z + d * 0.5),
                    (p, peak + y, z - d * 0.5),
                ],
                t,
            )
        for row in range(18):
            s = z + d * (row / 17 - 0.5)
            R(metal, (a, H, s), (p, peak, s), 0.021, "gray", 5)
        B(metal, (a, H - 0.09, z), (0.062, 0.185, d), "charcoal")
        for k in [-1, 1]:
            s = z + k * d * 0.5
            face(
                metal,
                [(a, H, s), (p, peak, s), (p, peak - 0.157, s), (a, H - 0.157, s)],
                "cold",
            )
    R(metal, (p, peak, z - d * 0.5), (p, peak, z + d * 0.5), 0.055, "charcoal", 8)


# Distinct narrow lots, with sheltered doors and front gardens flanking each approach.
for number, (x, w, stories, front, col, offset) in enumerate(
    [(23.81, 5.43, 2, 4.25, "chalk", -0.59), (28.765, 4.28, 3, 4.09, "patina", 0.64)]
):
    H = 2.82 * stories + 0.143
    rear = -6.93 + 0.49 * number
    z = (front + rear) / 2
    B(paint, (x, H * 0.5, z), (w, H, front - rear), col)
    for side in [-1, 1]:
        face(
            paint,
            [
                (x - w / 2, H, z + side * (front - z)),
                (x + w / 2, H, z + side * (front - z)),
                (x + offset, H + 1.277, z + side * (front - z)),
            ],
            col,
        )
    for k in range(1, int(H / 0.172)):
        B(
            paint,
            (x, 0.172 * k, front + 0.012),
            (w - 0.018, 0.014, 0.035),
            "pebble" if not number else "teal",
        )
    for side in [-1, 1]:
        B(
            metal,
            (x + side * (w / 2 - 0.055), H * 0.5, front + 0.062),
            (0.087, H, 0.114),
            "brass" if not number else "charcoal",
        )
        for k in range(1, stories + 1):
            casement(
                x + side * w * 0.225,
                2.82 * k - 2.22,
                rear - 0.112,
                w * 0.34,
                1.75,
                0.056,
                "sand",
                0,
            )
    pitched(
        x,
        z,
        w + 0.172,
        front - rear + 1.23,
        H - 0.054,
        H + 1.495,
        offset,
        "pearl" if not number else "patina",
    )
    # Roof window and rain chains.
    casement(x + offset, H + 0.044, front + 0.112, 0.893, 0.586, 0.068, "amberwall")
    for level in range(1, stories):
        y = 2.82 * level
        casement(
            x,
            y + 0.264,
            front + 0.117,
            w * 0.811,
            2.218,
            0.838 if not number else 0.673,
            "amberwall" if level == 1 else "sand",
            level == 2,
        )
        if not number:
            bevel(
                oak,
                (x, y + 0.013, front + 0.625),
                (w - 0.16, 0.183, 1.265),
                0.02,
                "oak",
            )
            rail(x, y + 0.105, front + 1.204, w - 0.34, 0.845)
            for s in (-1, 1):
                for j in range(3):
                    R(
                        metal,
                        (x + s * (w / 2 - 0.17), y + 0.105 + j * 0.423, front + 0.12),
                        (x + s * (w / 2 - 0.17), y + 0.105 + j * 0.423, front + 1.204),
                        0.019,
                        "charcoal",
                    )
        else:
            for j in range(2):
                B(
                    oak,
                    (x, y + 0.06 + j * 2.535, front + 0.444),
                    (w - 0.062, 0.143, 0.89),
                    "oak",
                )
    door = x + 0.231 * w * (-1 if number else 1)
    B(oak, (door, 1.208, front + 0.076), (1.275, 2.416, 0.177), "sand")
    bevel(
        paint,
        (door, 1.136, front + 0.175),
        (1.044, 2.27, 0.09),
        0.018,
        "plum" if not number else "shadow",
    )
    for j in range(6):
        B(
            metal,
            (door - 0.379 + 0.152 * j, 1.479, front + 0.228),
            (0.014, 1.284, 0.018),
            "brass",
        )
    R(
        metal,
        (door + 0.397, 0.822, front + 0.316),
        (door + 0.397, 1.436, front + 0.316),
        0.018,
        "gold",
        10,
    )
    for y in [0.822, 1.436]:
        R(
            metal,
            (door + 0.397, y, front + 0.21),
            (door + 0.397, y, front + 0.316),
            0.016,
            "gold",
            8,
        )
    # Brushed-metal letter slot and the glazed transom's drip moulding.
    bevel(metal, (door, 0.632, front + 0.246), (0.353, 0.084, 0.04), 0.008, "brass")
    B(paint, (door, 0.635, front + 0.268), (0.305, 0.036, 0.006), "charcoal")
    bevel(oak, (door, 2.45, front + 0.259), (1.435, 0.117, 0.615), 0.022, "oak")
    B(bulb, (door, 2.388, front + 0.411), (0.949, 0.011, 0.019), "white")
    lantern(door - 0.796, 1.891, front + 0.096)
    casement(
        x + (0.195 if number else -0.19) * w,
        0.552,
        front + 0.084,
        w * 0.368,
        1.786,
        0.323,
        "salt",
    )
    arbor = x + (0.208 if number else -0.213) * w
    olive(arbor, 5.158, 0.981)
    bevel(rock, (door, 0.006, front + 0.757), (1.559, 0.012, 0.948), 0.004, "plinth")
    B(metal, (x, H + 0.282, z - 2.578), (0.539, 1.284, 0.763), "dusk")
    B(metal, (x, H + 0.928, z - 2.578), (0.637, 0.087, 0.86), "charcoal")


# Coffee window. Sheltered seating straddles the central approach.
def cup(x, y, z, scale=1, t="chalk"):
    r = scale
    turn(
        matte,
        (x, y, z),
        [
            (h * r, w * r)
            for h, w in [
                (0, 0.031),
                (0.007, 0.034),
                (0.049, 0.049),
                (0.081, 0.05),
                (0.089, 0.049),
                (0.089, 0.043),
                (0.065, 0.041),
            ]
        ],
        t,
        16,
    )
    turn(
        paint, (x, y + r * 0.076, z), [(0, 0.042 * r), (0.002, 0.042 * r)], "coffee", 16
    )
    tube(
        matte,
        [
            (
                x + r * (0.044 + 0.031 * cos(j * pi / 10)),
                y + r * (0.047 + 0.024 * sin(j * pi / 10)),
                z,
            )
            for j in range(-5, 6)
        ],
        r * 0.006,
        t,
    )
    for q in (1, 2, 3):
        tube(
            matte,
            [
                (
                    x + r * (i - 5) * 0.003,
                    y + r * 0.0788,
                    z + r * (0.008 * (q - 2) + 0.007 * cos(0.616 * i)),
                )
                for i in range(11)
            ],
            r * 0.0017,
            "pebble",
            4,
        )


def pastry(x, y, z):
    turn(
        matte,
        (x, y, z),
        [(0, 0.066), (0.005, 0.089), (0.014, 0.099), (0.017, 0.094), (0.01, 0.075)],
        "chalk",
        18,
    )
    # Individually rolled pastry layers taper at both ends.
    for j in range(-4, 5):
        a = j * 0.375
        r = 0.013 + 0.018 * cos(a) ** 2
        R(
            matte,
            (
                x + 0.061 * sin(a - 0.212),
                y + 0.012 + r,
                z + 0.06 * cos(a - 0.212) - 0.033,
            ),
            (
                x + 0.061 * sin(a + 0.212),
                y + 0.012 + r,
                z + 0.06 * cos(a + 0.212) - 0.033,
            ),
            r,
            "honey" if j % 2 else "brass",
            9,
        )


def stool(x, z, s):
    for b in [-1, 1]:
        for t in [-1, 1]:
            R(
                oak,
                (x + b * 0.16, 0.009, z + t * 0.136),
                (x + b * 0.124, 0.434, z + t * 0.117),
                0.019,
                "oak",
                8,
            )
            turn(
                metal,
                (x + b * 0.16, 0, z + t * 0.136),
                [(0, 0.017), (0.024, 0.021)],
                "brass",
                8,
            )
    turn(
        oak,
        (x, 0.423, z),
        [(0, 0.174), (0.012, 0.189), (0.039, 0.189), (0.044, 0.171)],
        "oak",
        20,
    )
    turn(
        matte, (x, 0.467, z), [(0, 0.163), (0.024, 0.174), (0.036, 0.161)], "terra", 20
    )
    for t in [-1, 1]:
        R(
            oak,
            (x + s * 0.116, 0.421, z + t * 0.116),
            (x + s * 0.148, 0.771, z + t * 0.122),
            0.016,
            "oak",
        )
    for y in [0.721, 0.764]:
        tube(
            oak,
            [
                (x + s * 0.201 * cos(j * 0.136), y, z + 0.193 * sin(j * 0.136))
                for j in range(-8, 9)
            ],
            0.023,
            "oak",
            8,
        )


for x in [15.095, 20.035]:
    z = 5.947
    turn(
        metal,
        (x, 0, z),
        [
            (0, 0.226),
            (0.019, 0.226),
            (0.036, 0.185),
            (0.071, 0.066),
            (0.097, 0.038),
            (0.652, 0.038),
            (0.719, 0.115),
        ],
        "charcoal",
    )
    turn(
        oak,
        (x, 0.713, z),
        [(0, 0.31), (0.014, 0.343), (0.044, 0.343), (0.051, 0.331)],
        "oak",
        32,
    )
    turn(metal, (x, 0.742, z), [(0, 0.345), (0.006, 0.345)], "brass", 32)
    for s in [-1, 1]:
        stool(x + 0.589 * s, z, s)
        cup(x + s * 0.184, 0.764, z - s * 0.034, 0.93, "chalk" if s == 1 else "patina")
    pastry(x, 0.764, z - 0.161)

# Low cafe atelier nestles under a broad metal canopy. Folded redwood
# deck, warm pendant lamps, and a scalloped standing seam canopy.
B(oak, (17.51, 1.574, -2.447), (6.984, 3.148, 9.978), "oak")
for x in [14.183, 20.815]:
    B(paint, (x, 1.592, 3.287), (0.299, 3.184, 1.577), "patina")
for x in [14.25, 20.757]:
    for y in [0.555, 1.76]:
        bevel(metal, (x, y, 3.482), (0.085, 0.08, 1.448), 0.012, "brass")
# Rail seals the terrace return to the gap between the studio and café.
for z in [4.724, 5.537, 6.342, 7.159, 7.916]:
    post(14.089, z, 0.091, 1.08 if z != 7.159 else 3.32)
for y in [0.309, 0.615, 0.939, 1.084]:
    R(
        metal,
        (14.089, y, 4.707),
        (14.089, y, 7.956),
        0.012 if y < 1 else 0.024,
        "brass",
        8,
    )

B(copper, (17.514, 3.313, -0.138), (7.011, 0.172, 15.246), "patina")
B(oak, (17.514, 3.186, -0.138), (6.972, 0.084, 15.178), "oak")
for j in range(32):
    x = 14.143 + j * 0.218
    B(metal, (x, 3.409, -0.138), (0.021, 0.027, 15.233), "cold")
    B(oak, (x, 3.086, 5.34), (0.093, 0.163, 4.216), "oak")
for s in [-1, 1]:
    x = 17.56 + s * 2.464
    # Cantilevered brackets stay over head clearance.
    for b in [-1, 1]:
        tube(
            metal,
            [
                (x + 0.151 * b, 2.476, 3.917),
                (x + 0.151 * b, 2.809, 5.022),
                (x + 0.151 * b, 3.02, 6.819),
            ],
            0.034,
            "charcoal",
        )
    pendant(x, 2.35, 5.947, 0.147, 3.124)
B(metal, (17.513, 3.208, 7.443), (7.044, 0.388, 0.084), "charcoal")
B(bulb, (17.513, 3.011, 7.429), (6.921, 0.012, 0.043), "white")
# Sign suspended just below the eave.
for x in [16.161, 18.74]:
    R(metal, (x, 2.828, 7.16), (x, 3.225, 7.16), 0.013, "brass")
bevel(metal, (17.45, 2.657, 7.15), (3.051, 0.655, 0.086), 0.017, "brass")
card((17.45, 2.657, 7.196), 2.981, 0.603, "coffee")
# Recessed bar, finger-jointed front and quartz service shelf.
B(oak, (17.488, 0.522, 3.879), (6.235, 1.044, 1.484), "sand")
for j in range(59):
    B(oak, (14.45 + j * 0.105, 0.499, 4.653), (0.071, 0.998, 0.094), "oak")
B(bulb, (17.489, 1.009, 4.698), (6.173, 0.02, 0.033), "white")
bevel(rock, (17.488, 1.075, 4.001), (6.489, 0.085, 1.652), 0.015, "parchment")
B(metal, (17.488, 1.072, 4.827), (6.46, 0.009, 0.008), "brass")
for x in [14.777, 20.191]:
    bevel(oak, (x, 1.657, 4.021), (0.74, 1.39, 0.189), 0.02, "oak")
    lantern(x, 1.893, 4.149)
for x in [15.745, 17.462, 19.15]:
    pendant(x, 2.436, 4.038, 0.114, 3.15)
for x in [15.739, 19.227]:
    for i in range(3):
        y = 1.272 + 0.421 * i
        bevel(oak, (x, y, 2.728), (1.651, 0.069, 0.38), 0.006, "oak")
        B(bulb, (x, y - 0.043, 2.895), (1.551, 0.012, 0.014), "white")
        for j in range(8):
            p = x + j * 0.183 - 0.647
            h = 0.178 + 0.044 * cos(j * 0.729 + i * 0.233)
            turn(
                matte,
                (p, y + 0.035, 2.755),
                [(0, 0.057), (0.022, 0.066), (h, 0.066), (h + 0.009, 0.058)],
                "patina" if j % 3 else "plum",
                10,
            )
            turn(
                metal,
                (p, y + 0.042 + h, 2.755),
                [(0, 0.069), (0.021, 0.069)],
                "brass",
                10,
            )
            R(
                matte,
                (p, y + 0.133, 2.816),
                (p, y + 0.133, 2.823),
                0.026,
                "parchment",
                10,
            )
bevel(metal, (17.44, 1.835, 2.642), (1.646, 1.124, 0.064), 0.011, "brass")
card((17.44, 1.835, 2.676), 1.587, 1.041, "menu")


# Double group espresso machine with cup rail, pressure dials, steam wand,
# slotted drip tray and a glazed burr hopper with beans.
def machine(x, y, z):
    bevel(metal, (x, y + 0.038, z), (0.856, 0.076, 0.481), 0.014, "cold")
    bevel(paint, (x, y + 0.288, z - 0.134), (0.822, 0.451, 0.188), 0.016, "patina")
    bevel(metal, (x, y + 0.448, z), (0.874, 0.152, 0.484), 0.033, "brass")
    bevel(paint, (x, y + 0.454, z + 0.236), (0.782, 0.097, 0.034), 0.009, "charcoal")
    for s in [-1, 1]:
        u = x + s * 0.172
        turn(
            metal,
            (u, y + 0.31, z + 0.113),
            [
                (0, 0.043),
                (0.017, 0.067),
                (0.041, 0.066),
                (0.055, 0.043),
                (0.086, 0.043),
            ],
            "cold",
        )
        R(
            metal,
            (u, y + 0.33, z + 0.131),
            (u + s * 0.018, y + 0.313, z + 0.242),
            0.013,
            "charcoal",
            8,
        )
        R(
            oak,
            (u + s * 0.018, y + 0.313, z + 0.227),
            (u + s * 0.051, y + 0.307, z + 0.359),
            0.023,
            "oak",
            10,
        )
        cup(u, y + 0.083, z + 0.124, 0.92)
        R(
            metal,
            (u, y + 0.456, z + 0.241),
            (u, y + 0.456, z + 0.264),
            0.044,
            "gold",
            16,
        )
        R(
            matte,
            (u, y + 0.456, z + 0.264),
            (u, y + 0.456, z + 0.269),
            0.036,
            "chalk",
            16,
        )
        R(
            paint,
            (u, y + 0.456, z + 0.271),
            (u + s * 0.019, y + 0.479, z + 0.271),
            0.0022,
            "charcoal",
            5,
        )
        for j in range(3):
            R(
                metal,
                (u + s * (0.076 + 0.033 * j), y + 0.455, z + 0.242),
                (u + s * (0.076 + 0.033 * j), y + 0.455, z + 0.269),
                0.011,
                "cold",
                8,
            )
    for j in range(23):
        B(
            paint,
            (x - 0.352 + 0.032 * j, y + 0.079, z + 0.096),
            (0.006, 0.006, 0.221),
            "charcoal",
        )
    for j in range(5):
        cup(x - 0.296 + j * 0.145, y + 0.524, z - 0.015, 0.85, "chalk")
    tube(
        metal,
        [
            (x + 0.32, y + 0.389, z + 0.13),
            (x + 0.368, y + 0.318, z + 0.183),
            (x + 0.449, y + 0.247, z + 0.201),
            (x + 0.461, y + 0.155, z + 0.191),
        ],
        0.011,
        "cold",
        8,
    )
    x -= 0.657
    turn(
        paint,
        (x, y, z),
        [(0, 0.128), (0.042, 0.133), (0.097, 0.089), (0.386, 0.098), (0.448, 0.084)],
        "charcoal",
        14,
    )
    turn(
        pane,
        (x, y + 0.446, z),
        [(0, 0.045), (0.108, 0.135), (0.294, 0.135)],
        "glass",
        16,
    )
    turn(
        matte,
        (x, y + 0.445, z),
        [(0, 0.042), (0.116, 0.13), (0.213, 0.13)],
        "coffee",
        16,
    )
    turn(
        metal,
        (x, y + 0.737, z),
        [(0, 0.146), (0.016, 0.146), (0.026, 0.119)],
        "brass",
        16,
    )


machine(16.321, 1.118, 3.923)
for x in [17.331, 17.483]:
    cup(x, 1.118, 4.479, 1.26, "chalk" if x < 17.4 else "teal")
pastry(17.798, 1.118, 4.464)
# Service platter with glass bell, grinder dosing cup and gooseneck kettle.
turn(
    oak,
    (18.778, 1.118, 4.271),
    [
        (0, 0.113),
        (0.023, 0.116),
        (0.045, 0.063),
        (0.117, 0.042),
        (0.135, 0.232),
        (0.159, 0.251),
        (0.181, 0.251),
    ],
    "oak",
    32,
)
for a in range(3):
    pastry(
        18.778 + 0.132 * cos(a * 2 * pi / 3), 1.299, 4.271 + 0.132 * sin(a * 2 * pi / 3)
    )
turn(
    pane,
    (18.778, 1.299, 4.271),
    [(0, 0.244), (0.117, 0.239), (0.164, 0.206), (0.201, 0.144), (0.22, 0.045)],
    "glass",
    28,
)
turn(
    metal,
    (18.778, 1.519, 4.271),
    [(0, 0.026), (0.024, 0.017), (0.037, 0.031), (0.056, 0.031)],
    "gold",
)
turn(
    metal,
    (17.089, 1.118, 4.041),
    [
        (0, 0.073),
        (0.021, 0.104),
        (0.085, 0.107),
        (0.177, 0.064),
        (0.182, 0.066),
        (0.195, 0.026),
        (0.212, 0.021),
    ],
    "brass",
    24,
)
tube(
    metal,
    [
        (17.17, 1.176, 4.041),
        (17.232, 1.199, 4.041),
        (17.246, 1.264, 4.041),
        (17.283, 1.312, 4.041),
        (17.336, 1.317, 4.041),
    ],
    0.011,
    "brass",
    9,
)
tube(
    oak,
    [
        (17.016, 1.177, 4.041),
        (16.951, 1.175, 4.041),
        (16.926, 1.226, 4.041),
        (16.951, 1.281, 4.041),
        (17.026, 1.275, 4.041),
    ],
    0.013,
    "sand",
    8,
)
for j in range(3):
    turn(
        matte,
        (18.098, 1.118 + j * 0.054, 3.948),
        [(0, 0.037), (0.073, 0.052), (0.077, 0.046), (0.059, 0.041), (0.011, 0.026)],
        ["terra", "patina", "chalk"][j],
        16,
    )
turn(
    matte,
    (18.216, 1.118, 4.512),
    [(0, 0.104), (0.008, 0.117), (0.022, 0.131), (0.029, 0.12)],
    "chalk",
    18,
)
for j in range(3):
    turn(
        oak,
        (18.216 + 0.018 * sin(j * 3), 1.147 + j * 0.026, 4.512),
        [(0, 0.076), (0.011, 0.087), (0.024, 0.081)],
        "honey",
        14,
    )
plant(19.567, 1.118, 4.159, 0.744)
plant(15.32, 1.118, 4.169, 0.631)

# Barrel-vaulted reading gallery. Twin clerestory strips admit daylight.
B(oak, (31.155, 1.761, 1.016), (0.31, 3.522, 9.98), "oak")
B(oak, (34.003, 1.76, -4.117), (5.994, 3.52, 0.302), "oak")
B(rock, (34.003, 0.477, -5.89), (5.986, 0.95, 3.672), "plinth")
for j in range(46):
    B(oak, (31.324, 1.744, -3.835 + j * 0.212), (0.022, 3.488, 0.028), "sand")
for j in range(28):
    B(oak, (31.443 + j * 0.197, 1.744, -3.946), (0.087, 3.488, 0.019), "sand")
for j in range(7):
    z = -3.989 + j * 1.646
    post(36.845, z, 0.131, 3.561)
    if j != 6:
        B(pane, (36.852, 1.755, z + 0.823), (0.014, 3.47, 1.646), "glass")
        for y in [0.038, 0.783, 3.411]:
            B(metal, (36.844, y, z + 0.823), (0.076, 0.071, 1.65), "charcoal")
for s in [-1, 1]:
    x = 34 + s * 2.371
    post(34 + s * 1.928, 5.903, 0.147, 3.469)
    B(pane, (x, 1.734, 5.894), (0.85, 3.471, 0.021), "glass")
    B(metal, (x, 0.021, 5.895), (0.867, 0.042, 0.08), "brass")
    B(oak, (34 + s * 2.834, 3.423, 0.967), (0.161, 0.183, 10.173), "oak")
    B(bulb, (34 + s * 2.687, 3.529, 0.967), (0.036, 0.035, 10.193), "white")
# Front return mirrors the coffee terrace edge and closes the exposed drop
# between the eastern glazing and the boardwalk guardrail.
for z in [6.974, 7.902]:
    post(36.884, z, 0.102, 1.08)
for h in [0.321, 0.672, 1.08]:
    R(metal, (36.884, h, 5.893), (36.884, h, 7.939), 0.021 if h > 1 else 0.012, "brass")
B(metal, (34, 3.471, 5.894), (5.861, 0.171, 0.199), "charcoal")
B(metal, (34, 0.003, 5.899), (5.834, 0.006, 0.051), "brass")


def vault(t, z, inset=0):
    return (34 + (3.067 - inset) * sin(t), 3.425 + (1.871 - inset) * cos(t), z)


for i in range(38):
    a, b = [pi * (j / 38 - 0.5) for j in [i, i + 1]]
    sky = i in (9, 10, 11, 26, 27, 28)
    for m, offset, t in (
        [(pane, 0.04, "glass")] if sky else [(copper, 0, "shell"), (oak, 0.121, "oak")]
    ):
        face(
            m,
            [
                vault(a, -4.443, offset),
                vault(a, 6.924, offset),
                vault(b, 6.924, offset),
                vault(b, -4.443, offset),
            ],
            t,
        )
    if i % 2 == 0:
        R(metal, vault(a, -4.45), vault(a, 6.935), 0.012, "bronze", 6)
    for z in [-4.119, 5.904]:
        face(
            pane if z > 0 else oak,
            [
                vault(a, z, 0.113),
                vault(b, z, 0.113),
                (vault(b, z, 0.113)[0], 3.413, z),
                (vault(a, z, 0.113)[0], 3.413, z),
            ],
            "glass" if z > 0 else "oak",
        )
for j in range(9):
    z = -4.441 + 1.416 * j
    for t, m, offset, r in [("brass", metal, 0.05, 0.096), ("oak", oak, 0.186, 0.112)]:
        tube(m, [vault(pi * (i / 38 - 0.5), z, offset) for i in range(39)], r, t, 8)
    if j in [2, 4, 6]:
        pendant(34, 3.182, z, 0.146, 5.13)
for x in (32.892, 35.108):
    R(metal, (x, 3.555, 6.618), (x, 5.13, 6.618), 0.014, "brass")
bevel(metal, (34, 3.436, 6.611), (3.021, 0.653, 0.089), 0.02, "brass")
card((34, 3.436, 6.661), 2.958, 0.601, "study")
# The two narrative prints and the student photograph have three independent
# camera axes. Brass keylines, matboard, curved picture-light brackets.
for key in ["experience", "college", "photos"]:
    x, y, z = stops[key]["target"]
    west = key != "photos"

    def place(u, v, d):
        return (x + d, y + v, z - u) if west else (x + u, y + v, z + d)

    def part(m, u, v, d, w, h, thick, t):
        B(m, place(u, v, d), (thick, h, w) if west else (w, h, thick), t)

    for d, w, h, t, m in [
        (-0.051, 2.348, 1.612, "charcoal", paint),
        (-0.028, 2.312, 1.576, "brass", metal),
        (-0.016, 2.232, 1.5, "linen", matte),
    ]:
        part(m, 0, 0, d, w, h, 0.022, t)
    card(
        (x, y, z),
        1.887 if not west else 2.019,
        1.258,
        "photo" if not west else key,
        west,
    )
    if not west:
        part(metal, 0, -0.986, -0.052, 1.935, 0.224, 0.052, "brass")
        card(place(0, -0.986, -0.022), 1.89, 0.19, "photoLabel")
    for s in [-1, 1]:
        tube(
            metal,
            [
                place(0.47 * s, 0.956, -0.083),
                place(0.47 * s, 1.015, 0.073),
                place(0.47 * s, 0.972, 0.223),
            ],
            0.013,
            "brass",
            8,
        )
    R(metal, place(-0.71, 0.972, 0.22), place(0.71, 0.972, 0.22), 0.033, "brass", 10)
    part(bulb, 0, 0.942, 0.208, 1.312, 0.022, 0.022, "white")
# Reading bench faces the two mounted exhibits. Splayed feet and fluted
# end caps sit inside the survey even when the book is open.
for z in [-0.214, 1.824]:
    for k in [-1, 1]:
        for j in [-1, 1]:
            R(
                oak,
                (36.137 + j * 0.281, 0, z + k * 0.722),
                (36.148 + j * 0.24, 0.247, z + k * 0.674),
                0.031,
                "oak",
                8,
            )
    bevel(oak, (36.143, 0.238, z), (0.798, 0.14, 1.993), 0.046, "oak")
    bevel(matte, (36.111, 0.374, z), (0.693, 0.163, 1.912), 0.068, "patina")
    bevel(oak, (36.512, 0.591, z), (0.087, 0.659, 1.977), 0.032, "oak")
    bevel(matte, (36.386, 0.673, z), (0.181, 0.513, 1.901), 0.081, "patina")
    for k in [-1, 1]:
        bevel(oak, (36.131, 0.454, z + k * 0.942), (0.707, 0.341, 0.082), 0.021, "oak")
plant(36.132, 0, 3.321, 0.911)
plant(36.13, 0, -1.609, 0.749)
for s in [-1, 1]:
    x = 35.986
    z = 0.33 + s * 0.112
    B(oak, (x, 0.461, z), (0.267, 0.011, 0.222), "sand")
    B(matte, (x, 0.478, z), (0.261, 0.023, 0.213), "parchment")
    for j in range(8):
        B(
            matte,
            (x - 0.096 + j * 0.021, 0.49, z),
            (0.002, 0.001, 0.159 - 0.014 * sin(j * 2)),
            "gray",
        )


def export():
    dest = APP / "public/tide/home-quarter.glb"
    bvh = studio.make_bvh()
    for m, *params in studio.finishes:
        if not m.faces:
            continue
        obj = m.object(params[0], fabric(*params), None)
        obj.data.calc_loop_triangles()
        print(params[0], len(obj.data.loop_triangles), "triangles", flush=True)
        if m is prints:
            install_prints(obj)
        else:
            bake(obj, m, params[6] if len(params) > 6 else None, bvh)
        if m is bounce:
            shader = obj.data.materials[0].node_tree.nodes.get("Principled BSDF")
            shader.inputs["Emission Color"].default_value = (1, 0.445, 0.124, 1)
            shader.inputs["Emission Strength"].default_value = 0.49
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "home-quarter.glb"
        bpy.ops.export_scene.gltf(
            filepath=str(src),
            export_format="GLB",
            export_yup=True,
            export_vertex_color="ACTIVE",
            export_all_vertex_colors=True,
            export_animations=False,
            export_image_format="WEBP",
            export_image_quality=90,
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
await doc.transform(weld(),dedup(),prune({keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:16}));
await io.write(process.argv[2],doc);
""",
                str(src),
                str(dest),
            ],
            cwd=APP,
            check=True,
        )
    print(dest, dest.stat().st_size)


if __name__ == "__main__":
    export()
