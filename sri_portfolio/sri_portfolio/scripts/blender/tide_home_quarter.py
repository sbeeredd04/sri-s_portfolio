"""The Tideglass east promenade. Run with Blender --background --python scripts/blender/tide_home_quarter.py.
All stations and building contacts are measured from the boardwalk's finished plane.
"""

import json
import subprocess
import sys
import tempfile
from math import pi, sin, cos
from pathlib import Path
import bpy

sys.path.insert(0, str(Path(__file__).parent))
import tide_home as studio
from tide_residences import residences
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
    [(prints, "Studio prints", 0.77, 0), (bounce, "Window linen", 0.68, 0.05)]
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
        "west": (1600, 1080, 204, 238),
        "east": (1824, 1080, 204, 238),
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
                ("Computer Science", "Entrepreneurship certificate · 4.0 GPA"),
                ("Software Developers Association", "Director of Technology"),
                ("Mesa Historical Museum", "Software Engineer · EPICS"),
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

        # One two-colour print for each chapter. The water and cable profile
        # face the sandstone ridges and saguaro silhouettes in the ASU plate.
        def curve(data, color, width):
            put(
                f'<path transform="translate({x + 672} 0)" d="{data}" stroke="{color}" stroke-width="{width}" fill="none" />'
            )

        def field(data, color):
            put(f'<path transform="translate({x + 672} 0)" d="{data}" fill="{color}"/>')

        if key == "experience":
            put(f'<circle cx="{x + 907}" cy="152" r="73" fill="#f1ac76"/>')
            field("M0 355 Q130 236 230 318 T352 298 V640 H0 Z", "#567b7e")
            field("M0 338 L87 315 L161 358 L244 351 L352 315 V640 H0 Z", "#37575a")
            for i in range(26):
                dy = 427 + i * 8
                curve(f"M0 {dy}q34 -8 88 0t88 0t88 0t88 0", accent, 2)
            for u in [96, 287]:
                rect(x + u + 672, 146, 16, 272, "#f3bd87")
                for i in range(4):
                    rect(x + u + 676, 161 + i * 48, 8, 41, "#964d36")
            curve(
                "M0 316 Q65 266 104 151 Q207 408 295 151 Q320 225 352 240", "#f3bd87", 4
            )
            curve("M0 363 H352", "#f7ddb4", 7)
        else:
            put(f'<circle cx="{x + 834}" cy="208" r="108" fill="#ffcb89"/>')
            field(
                "M0 264L58 298L81 264L138 289L209 233L236 245L266 241L352 181 V640H0Z",
                "#d4744d",
            )
            field(
                "M0 333 L65 328 L97 251 L183 249 L216 322 L352 367 V640 H0 Z", "#a34d3a"
            )
            field("M0 465Q152 371 352 460 V640H0Z", "#662f2e")
            for u, h in [(228, 146), (84, 298), (262, 340)]:
                curve(
                    f"M{u} {h + 282}V{h}m-39 65v34q0 18 39 18m34 -78v38q0 22 -34 22",
                    "#412f2c",
                    14,
                )
            field("M0 512Q183 415 352 381 V640H0Z", "#412f2c")
    for key, lettering in [
        ("coffee", "Tideglass"),
        ("study", "The Study"),
        ("west", "18"),
        ("east", "20"),
    ]:
        x, y, w, h = panels[key]
        rect(x, y, w, h, "#10231F" if key in ["west", "coffee"] else "#192129")
        if key == "coffee":
            for dy in [0, 23, 46]:
                put(
                    f'<path d="M {x + 58} {y + 82 + dy} q 29 -27 58 0 t 58 0" fill="none" stroke="#ecbc75" stroke-width="9"/>'
                )
            text(x + 213, y + 144, lettering, 129, "#fff7dc", "Georgia", -3)
            text(x + 768, y + 127, "COFFEE", 48, "#f5d29e", "Helvetica", 2)
        else:
            put(
                f'<text x="{x + w / 2}" y="{y + (161 if h == 238 else 146)}" text-anchor="middle" font-family="Georgia" fill="#fff0ce" letter-spacing="2" font-size="134">{lettering}</text>'
            )
    rect(1024, 1056, 560, 368, "#183732")
    text(1060, 1117, "TIDEGLASS    /    COFFEE", 20, "#e7bf85", "Helvetica", 2)
    rect(1060, 1141, 488, 1, "#c49767")
    for j, n in enumerate(["Espresso", "Cortado", "Flat white", "Pour over"]):
        y = 1199 + 61 * j
        text(1060, y, n, 42, "#f2ebd6", "Georgia")
        # Each cross-section shows the proportions of milk and espresso.
        if j < 3:
            x = 1440
            h = 26 + j * 7
            put(
                f'<path d="M{x} {y - h}h58l-6 {h}h-46z M{x + 57} {y - h + 4} q25 0 12 13l-14 4" stroke="#f2ebd6" fill="none" stroke-width="3"/>'
            )
            rect(x + 10, y - 15, 38, 10, "#e7a869")
            if j:
                rect(x + 10, y - h + 6, 38, h - 23, "#f4dfb4")
        else:
            put(
                f'<path d="M1440 {y - 40}h58l-23 25h-12z M1449 {y - 11}h40v11h-40z" stroke="#f2ebd6" fill="none" stroke-width="3"/>'
            )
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
# Real 6 mm joints keep the paving from fighting a second overlaid surface.
# Set them back from the approach with a thin brass edge against the deck.
for xl, xr in [(14, 21), (21, 31), (31, 37)]:
    if xl == 21:
        B(rock, (26, -0.0125, -2), (10, 0.025, 12), "parchment")
        B(rock, (26, -0.0145, 6), (10, 0.021, 4), "warmgrey")
        for i in range(10):
            for j in range(4):
                tone = ["lime", "chalk", "textile", "lime", "chalk"][(i * 3 + j) % 5]
                B(rock, (21.5 + i, -0.0025, 4.5 + j), (0.994, 0.005, 0.994), tone)
    else:
        for j in range(16):
            B(slate, ((xl + xr) / 2, -0.0125, -7.5 + j), (xr - xl, 0.025, 1), "shell")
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


residences(card, bounce, lantern)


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
    # A single continuous crescent. The outer edge of each rolled layer
    # rises, then drops sharply into a darker seam. The crust flattens on
    # the porcelain, keeping both tips in contact with the plate.
    previous = None
    phase = 0.32 * sin(x * 21)
    for j in range(25):
        a = (j - 12) * 0.119
        r = (0.007 + 0.025 * cos(a) ** 1.27) * (1, 0.85, 0.956)[j % 3]
        center_x = 0.068 * sin(a)
        center_z = 0.059 * cos(a) - 0.025
        ring = []
        for k in range(10):
            theta = 2 * pi * k / 10
            lateral = r * cos(theta)
            u = center_x + lateral * sin(a)
            v = center_z + lateral * cos(a)
            h = max(0.0101, 0.009 + r * (1.07 + 1.19 * sin(theta)))
            ring.append(
                (
                    x + u * cos(phase) - v * sin(phase),
                    y + h,
                    z + v * cos(phase) + u * sin(phase),
                )
            )
        if previous:
            for k in range(10):
                tone = ("honey", "bronze", "brass")[j % 3] if 1 < k < 6 else "ocher"
                face(matte, [previous[k - 1], ring[k - 1], ring[k], previous[k]], tone)
        if j in (0, 24):
            face(matte, ring[::-1] if j else ring, "brass")
        previous = ring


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
    # Laminated back sweeps around the sitter. The fork joins the seat
    # through two turned tenons and carries a scarfed head rail.
    for t in [-1, 1]:
        tube(
            oak,
            [
                (x + s * 0.126, 0.438, z + t * 0.12),
                (x + s * 0.167, 0.564, z + t * 0.116),
                (x + s * 0.172, 0.673, z + t * 0.093),
                (x + s * 0.159, 0.763, z + t * 0.129),
            ],
            0.016,
            "oak",
            7,
        )
        R(
            oak,
            (x + 0.145 * t, 0.203, z - 0.127),
            (x + 0.145 * t, 0.203, z + 0.127),
            0.012,
            "timberLight",
            6,
        )
    R(oak, (x - 0.145, 0.207, z), (x + 0.145, 0.207, z), 0.013, "timberLight", 6)

    def rail_point(j, flip, scale):
        a = j * 0.122
        return (
            x + s * (0.196 + flip * 0.016) * cos(a) + 0.012 * s * scale,
            0.735 + 0.049 * scale - 0.026 * sin(a) ** 2,
            z + (0.225 + flip * 0.015) * sin(a),
        )

    profile = [(-1, -1), (-1, 1), (1, 1), (1, -1)]
    for j in range(-11, 11):
        for i, p in enumerate(profile):
            q = profile[i - 1]
            face(
                oak,
                [
                    rail_point(j, *q),
                    rail_point(j + 1, *q),
                    rail_point(j + 1, *p),
                    rail_point(j, *p),
                ],
                "oak",
            )
    for j in [-11, 11]:
        face(oak, [rail_point(j, *p) for p in profile], "timberLight")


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

# The cantilever changes section along both axes. Fold the metal skin
# back at the drip edge, with a continuous shadow reveal over cedar fins.
B(oak, (17.565, 1.574, -2.447), (6.874, 3.148, 9.978), "oak")
# Vertical-grain shutters and three illuminated clerestories face the sea.
B(rock, (14.081, 0.126, -2.447), (0.119, 0.252, 9.946), "step")
for j in range(3):
    window_z = -5.731 + 3.286 * j
    B(bounce, (14.114, 1.947, window_z), (0.033, 1.791, 2.938), "linen")
    B(pane, (14.092, 1.947, window_z), (0.011, 1.791, 2.938), "glass")
    for k in range(13):
        B(
            oak,
            (14.055, 1.947, window_z + 1.459 * (k / 6 - 1)),
            (0.081, 1.789, 0.041 if k % 4 else 0.079),
            "oak",
        )
    for y in [1.053, 2.355, 2.841]:
        B(oak, (14.054, y, window_z), (0.091, 0.062, 2.998), "oak")
    B(metal, (14.06, 0.996, window_z), (0.111, 0.057, 3.119), "charcoal")
B(copper, (17.51, 3.222, -2.6), (7.008, 0.148, 10.28), "charcoal")
for x in [14.183, 20.815]:
    B(paint, (x, 1.572, 3.17), (0.299, 3.144, 1.313), "patina")
for z in [4.724, 5.537, 6.342, 7.159, 7.916]:
    post(14.089, z, 0.091, 1.08)
for y in [0.309, 0.615, 0.939, 1.084]:
    R(
        metal,
        (14.089, y, 4.707),
        (14.089, y, 7.956),
        0.012 if y < 1 else 0.024,
        "brass",
        8,
    )
R(metal, (14.089, 0.04, 3.819), (14.089, 1.084, 3.819), 0.041, "bronze", 8)
for y in [0.309, 0.615, 0.939, 1.084]:
    R(
        metal,
        (14.089, y, 3.819),
        (14.089, y, 4.71),
        0.012 if y < 1 else 0.024,
        "brass",
        8,
    )


def awning(x, t, offset=0):
    u = (x - 17.51) / 3.5
    rise = 0.095 + 0.81 * (u - 0.18) ** 2
    return (x, 3.148 + rise * t**2 + offset, 2.54 + (4.97 - 0.401 * u**2) * t)


def fold(fn, count, m, tone):
    for i in range(count):
        a, b = i / count, (i + 1) / count
        face(m, [fn(a, 0), fn(a, 1), fn(b, 1), fn(b, 0)], tone)


for j in range(24):
    xa = 14.01 + 7 * j / 24
    xb = 14.01 + 7 * (j + 1) / 24
    mid = (xa + xb) / 2
    for m, offset, tone in [(copper, 0.148, "charcoal"), (oak, 0, "sand")]:
        fold(lambda t, k: awning(xa if k else xb, t, offset), 6, m, tone)
    # A low standing seam sheds water onto the concealed rear gutter.
    for k in range(6):
        face(
            metal,
            [
                awning(xa, t / 6, h)
                for t, h in [(k, 0.148), (k, 0.171), (k + 1, 0.171), (k + 1, 0.148)]
            ],
            "cold",
        )
    for m, d, h, t in [
        (metal, 1, 0.152, "charcoal"),
        (metal, 1.001, 0.022, "brass"),
        (bulb, 0.986, -0.012, "white"),
    ]:
        face(m, [awning(xa, d), awning(xb, d), awning(xb, d, h), awning(xa, d, h)], t)
    for sign in [-1, 1]:
        x = mid + sign * 0.048
        fold(lambda t, k: awning(x, t * 0.961, k * (-0.26 + 0.208 * t)), 6, oak, "oak")
    fold(
        lambda t, k: awning(mid + (k - 0.5) * 0.096, t * 0.961, -0.26 + 0.208 * t),
        6,
        oak,
        "oak",
    )
    face(
        oak,
        [
            awning(mid + dx, 0.961, h)
            for dx, h in [(-0.048, 0), (0.048, 0), (0.048, -0.052), (-0.048, -0.052)]
        ],
        "salt",
    )
for x in [14.01, 21.01]:
    fold(lambda t, k: awning(x, t, k * 0.148), 6, metal, "charcoal")
    fold(
        lambda t, k: awning(x + (0.002 if x > 20 else -0.002), t, 0.018 * k),
        6,
        metal,
        "gold",
    )


def cloud_lamp(x, y, z, size):
    t = (z - 2.54) / (4.97 - 0.401 * ((x - 17.51) / 3.5) ** 2)
    top = awning(x, t)[1]
    R(metal, (x, y + 0.065, z), (x, top, z), 0.008, "bronze", 6)
    turn(
        metal, (x, y, z), [(0.038, 0.089), (0.129, 0.036), (0.179, 0.036)], "brass", 12
    )
    profile = [
        (-0.063, 0.18),
        (-0.048, 0.28),
        (-0.028, 0.315),
        (0.013, 0.28),
        (0.048, 0.177),
        (0.075, 0.064),
    ]
    turn(bulb, (x, y, z), [(h * size, r * size) for h, r in profile], "white", 20)
    turn(
        oak,
        (x, y, z),
        [(-0.025 * size, 0.316 * size), (-0.006 * size, 0.309 * size)],
        "oak",
        20,
    )


for x in [15.095, 20.035]:
    cloud_lamp(x, 2.35, 5.947, 1.14)
for x in [15.916, 18.986]:
    cloud_lamp(x, 2.563, 3.901, 0.801)
# Bronze rod hangers emerge independently from the changing soffit.
for x in [16.161, 18.74]:
    R(metal, (x, 2.828, 7.16), (x, awning(x, 0.968)[1], 7.16), 0.012, "brass")
bevel(metal, (17.45, 2.657, 7.15), (3.051, 0.655, 0.086), 0.017, "brass")
card((17.45, 2.657, 7.196), 2.981, 0.603, "coffee")


# Bullnose countertop and recessed pick-up shelf.
# Leave 940 mm behind the inside edge for the barista.
def counter(m, x0, x1, z0, z1, y, height, radius, tone):
    rows = []
    for offset, h in [(0, 0), (0, height - 0.012), (0.012, height)]:
        row = []
        for xc, zc, a in [
            (x1 - radius, z1 - radius, 0),
            (x0 + radius, z1 - radius, 1),
            (x0 + radius, z0 + radius, 2),
            (x1 - radius, z0 + radius, 3),
        ]:
            for j in range(7):
                angle = pi * (a + j / 6) / 2
                row.append(
                    (
                        xc + (radius - offset) * cos(angle),
                        y + h,
                        zc + (radius - offset) * sin(angle),
                    )
                )
        rows.append(row)
    for bottom, top in zip(rows, rows[1:]):
        for j in range(len(bottom)):
            face(m, [bottom[j - 1], top[j - 1], top[j], bottom[j]], tone)
    face(m, rows[0], tone)
    face(m, rows[-1][::-1], tone)


counter(paint, 14.41, 20.62, 3.908, 4.637, 0, 1.055, 0.218, "charcoal")
counter(rock, 14.236, 20.782, 3.818, 4.835, 1.048, 0.07, 0.323, "linen")
counter(metal, 14.299, 20.715, 3.864, 4.787, 1.021, 0.027, 0.289, "brass")
counter(bulb, 14.338, 20.68, 3.887, 4.736, 1.005, 0.016, 0.231, "white")
for sign in [-1, 1]:
    # Rounded staves wrap both returns into the side cheeks.
    center = 17.515 + sign * 2.887
    for j in range(7):
        a = j * pi / 12
        box(
            oak,
            (center + sign * 0.26 * sin(a), 0.557, 4.419 + 0.26 * cos(a)),
            (0.052, 0.878, 0.054),
            "oak",
            sign * a,
        )
    for j in range(1, 8):
        B(
            oak,
            (center + sign * 0.26, 0.557, 4.419 - 0.071 * j),
            (0.054, 0.878, 0.052),
            "oak",
        )
for j in range(1, 80):
    x = 17.515 + (j - 40) * 2.887 / 40
    B(oak, (x, 0.557, 4.679), (0.052, 0.878, 0.054), "oak")
# Flank lanterns sit in depth, framed by a timber screen with lit washi.
for x in [14.663, 20.337]:
    bevel(oak, (x, 2.086, 3.869), (0.65, 1.936, 0.135), 0.024, "oak")
    B(bounce, (x, 2.018, 3.947), (0.539, 1.675, 0.015), "chalk")
    for j in range(7):
        B(
            oak,
            (x + 0.076 * (j - 3), 2.018, 3.967),
            (0.017, 1.685, 0.023),
            "timberLight",
        )
    for j in range(4):
        B(oak, (x, 1.268 + j * 0.501, 3.971), (0.561, 0.026, 0.034), "oak")
    for i in [-1, 1]:
        top = awning(x + i * 0.29, 0.29)[1]
        R(
            metal,
            (x + i * 0.29, 2.934, 3.889),
            (x + i * 0.29, top, 3.889),
            0.021,
            "brass",
            6,
        )

# Glazed tile behind the bar. Each glazed face catches the grazing light.
B(paint, (17.49, 1.642, 2.554), (5.65, 2.497, 0.031), "shadow")
for row in range(10):
    for col in range(27):
        x = 14.868 + col * 0.202
        if abs(x - 17.44) < 0.689 and 2 < row < 7:
            continue
        wave = 6.1 + 1.52 * sin(col * 0.34) + 0.41 * sin(col * 0.93)
        tone = "lacquer" if row < wave else "reef" if row < wave + 1 else "patina"
        face(
            paint,
            [
                (x + u, 0.915 + row * 0.198 + v, 2.574)
                for u, v in [(-0.099, 0), (0.099, 0), (0.099, 0.194), (-0.099, 0.194)]
            ],
            tone,
        )


def roaster_seal(x, y, z, tone):
    # Die-cut roundel. The sun sits just above a pair of coastal ridges.
    # All inks are on the face, avoiding light and depth through the pouch.
    outer = [
        (x + 0.038 * cos(t * pi / 8), y + 0.038 * sin(t * pi / 8), z) for t in range(16)
    ]
    face(matte, outer, tone)
    face(
        matte,
        [
            (
                x + 0.008 + 0.011 * cos(t * pi / 6),
                y + 0.01 + 0.011 * sin(t * pi / 6),
                z + 0.001,
            )
            for t in range(12)
        ],
        "gilt",
    )
    for j in range(2):
        off = y - 0.012 * j
        edge = [
            (x + u, off + v, z + 0.002)
            for u, v in [
                (-0.029, -0.003),
                (-0.016, 0.005),
                (-0.007, 0.004),
                (0.005, -0.004),
                (0.018, -0.005),
                (0.028, 0.0),
            ]
        ]
        for a, b in zip(edge, edge[1:]):
            face(
                matte,
                [(a[0], a[1] - 0.004, a[2]), (b[0], b[1] - 0.004, b[2]), b, a],
                "ivory",
            )


def roast_pouch(x, y, z, tone, seal):
    rows = []
    # Gusseted seams, flat front for the ink, and a pinched folded top.
    for lift, w, d in [
        (0, 0.068, 0.043),
        (0.021, 0.081, 0.05),
        (0.158, 0.076, 0.05),
        (0.231, 0.084, 0.006),
    ]:
        rows.append(
            [
                (x + w * a, y + lift, z + d * b)
                for a, b in [
                    (-0.79, 1),
                    (0.79, 1),
                    (1, 0.68),
                    (0.9, 0),
                    (1, -0.68),
                    (0.79, -1),
                    (-0.79, -1),
                    (-1, -0.68),
                    (-0.9, 0),
                    (-1, 0.68),
                ]
            ]
        )
    for a, b in zip(rows, rows[1:]):
        for k in range(len(a)):
            face(matte, [a[k - 1], a[k], b[k], b[k - 1]], tone)
    B(matte, (x, y + 0.231, z), (0.17, 0.019, 0.019), seal)
    roaster_seal(x, y + 0.102, z + 0.051, seal)
    for dy, w in [(0.048, 0.05), (0.036, 0.028)]:
        B(matte, (x, y + dy, z + 0.051), (w, 0.004, 0.003), seal)


def canister(x, y, z, h, tone):
    turn(
        matte,
        (x, y, z),
        [
            (0, 0.063),
            (0.018, 0.082),
            (0.042, 0.087),
            (h - 0.029, 0.087),
            (h - 0.009, 0.077),
            (h, 0.068),
        ],
        tone,
        12,
    )
    turn(
        metal,
        (x, y + h, z),
        [(0, 0.077), (0.016, 0.077), (0.019, 0.062), (0.019, 0.018), (0.034, 0.015)],
        "brass",
        10,
    )
    turn(metal, (x, y + 0.03, z), [(0, 0.086), (0.009, 0.089)], "bronze", 12)
    roaster_seal(x, y + h * 0.54, z + 0.089, "reef" if tone == "plum" else "plum")


def porcelain(x, y, z, count, tone):
    for k in range(count):
        turn(
            matte,
            (x, y + 0.043 * k, z),
            [
                (0, 0.039),
                (0.011, 0.049),
                (0.048, 0.074),
                (0.064, 0.077),
                (0.066, 0.071),
                (0.039, 0.053),
                (0.027, 0.032),
            ],
            tone,
            9,
        )


# A working side for dishes and coffee tins, with roast bags displayed in
# small batches on the retail side. Leave space to lift the lids and cups.
for x in [15.739, 19.227]:
    # Satin bronze profiles around each recessed coffee bar.
    reveal = [(x - 0.842, 1.148, 2.595)]
    for sign in [-1, 1]:
        for j in range(12):
            a = pi / 2 * j / 11
            if sign == 1:
                a = pi / 2 - a
            reveal.append(
                (x + sign * (0.471 + 0.371 * cos(a)), 2.281 + 0.371 * sin(a), 2.595)
            )
    reveal.append((x + 0.842, 1.148, 2.595))
    tube(metal, reveal, 0.022, "champagne", 7)
    tube(bounce, [(u, v, d + 0.019) for u, v, d in reveal], 0.008, "ivory", 5)
    for i in range(3):
        y = 1.264 + 0.435 * i
        bevel(oak, (x, y, 2.721), (1.651, 0.064, 0.311), 0.008, "oak")
        B(bulb, (x, y - 0.037, 2.827), (1.545, 0.011, 0.018), "white")
        for side in (-1, 1):
            B(
                metal,
                (x + side * 0.609, y - 0.068, 2.667),
                (0.021, 0.082, 0.201),
                "brass",
            )
for j, h in enumerate([0.212, 0.25, 0.221]):
    canister(15.106 + j * 0.213, 2.166, 2.718, h, "plum")
for j, h in enumerate([0.174, 0.251]):
    canister(16.123 + j * 0.218, 2.166, 2.749, h, "charcoal")
for x, n in [(15.11, 4), (15.31, 5), (15.51, 3), (16.18, 4), (16.37, 3)]:
    porcelain(x, 1.731, 2.743, n, "linen" if x < 16 else "patina")
for x in (15.17, 15.407, 15.644):
    canister(x, 1.296, 2.718, 0.187, "charcoal")
for x, count in [(16.146, 3), (16.352, 4), (18.619, 3), (18.84, 5)]:
    porcelain(x, 1.296, 2.723, count, "chalk")
for j, x in enumerate((18.604, 18.793, 18.982, 19.386, 19.575, 19.764)):
    roast_pouch(
        x,
        2.166,
        2.687 + 0.015 * sin(j),
        "linen" if j < 3 else "sand",
        "reef" if j < 3 else "plum",
    )
for j, x in enumerate((18.642, 18.862, 19.094)):
    canister(x, 1.731, 2.702, 0.195 + 0.028 * j, "plum")
for x in (19.573, 19.774):
    roast_pouch(x, 1.731, 2.752, "charcoal", "reef")
# Three pour-over drippers, with flared ceramic cones and turned oak collars.
for j in range(3):
    x = 19.234 + j * 0.269
    turn(
        matte,
        (x, 1.296, 2.732),
        [(0, 0.049), (0.019, 0.067), (0.101, 0.049), (0.117, 0.046)],
        "patina" if j == 1 else "plum",
        12,
    )
    turn(oak, (x, 1.413, 2.732), [(0, 0.081), (0.014, 0.081)], "oak", 12)
    turn(
        matte,
        (x, 1.427, 2.732),
        [(0, 0.035), (0.109, 0.092), (0.112, 0.086), (0.013, 0.028)],
        "linen",
        14,
    )
bevel(oak, (17.44, 1.835, 2.624), (1.698, 1.176, 0.097), 0.018, "oak")
bevel(metal, (17.44, 1.835, 2.677), (1.624, 1.085, 0.018), 0.006, "brass")
card((17.44, 1.835, 2.69), 1.587, 1.041, "menu")


# Double group espresso machine with cup rail, pressure dials, steam wand,
# slotted drip tray and a glazed burr hopper with beans.
def machine(x, y, z):
    bevel(metal, (x, y + 0.038, z), (0.856, 0.076, 0.481), 0.014, "cold")
    bevel(paint, (x, y + 0.288, z - 0.134), (0.822, 0.451, 0.188), 0.016, "patina")
    bevel(metal, (x, y + 0.448, z), (0.874, 0.152, 0.484), 0.033, "brass")
    bevel(paint, (x, y + 0.454, z + 0.236), (0.782, 0.097, 0.034), 0.009, "charcoal")
    # Wrapped steel side cheeks tie the boiler and cup warmer to the
    # drip tray. Ribbed internal lining catches the under-counter light.
    bevel(metal, (x, y + 0.219, z - 0.037), (0.697, 0.306, 0.025), 0.009, "cold")
    for j in range(17):
        B(
            paint,
            (x - 0.3 + 0.0375 * j, y + 0.215, z - 0.021),
            (0.009, 0.255, 0.01),
            "rim",
        )
    B(bulb, (x, y + 0.368, z + 0.022), (0.644, 0.01, 0.021), "white")
    for s in [-1, 1]:
        bevel(
            paint,
            (x + s * 0.377, y + 0.219, z - 0.036),
            (0.074, 0.324, 0.34),
            0.022,
            "enamel",
        )
        bevel(
            metal,
            (x + s * 0.377, y + 0.225, z + 0.136),
            (0.058, 0.312, 0.017),
            0.008,
            "brass",
        )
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
        # Recessed bezel, pressure graduations and the needle pivot.
        R(
            metal,
            (u, y + 0.456, z + 0.249),
            (u, y + 0.456, z + 0.258),
            0.051,
            "bronze",
            18,
        )
        for k in range(9):
            angle = -0.52 + k * 0.52
            a, b = cos(angle), sin(angle)
            R(
                paint,
                (u + 0.026 * a, y + 0.456 + 0.026 * b, z + 0.269),
                (u + 0.033 * a, y + 0.456 + 0.033 * b, z + 0.269),
                0.0017,
                "charcoal",
                4,
            )
        R(
            paint,
            (u, y + 0.456, z + 0.267),
            (u, y + 0.456, z + 0.274),
            0.005,
            "charcoal",
            7,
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
    for s in (-1, 1):
        R(
            metal,
            (x + s * 0.382, y + 0.521, z - 0.134),
            (x + s * 0.382, y + 0.581, z - 0.134),
            0.009,
            "gold",
            6,
        )
    R(
        metal,
        (x - 0.391, y + 0.581, z - 0.134),
        (x + 0.391, y + 0.581, z - 0.134),
        0.009,
        "gold",
        6,
    )
    # Warm clean cups rim-down, clear of the rail.
    for j in (0, 1, 3, 4):
        turn(
            matte,
            (x - 0.299 + j * 0.145, y + 0.524, z - 0.014),
            [(0, 0.049), (0.033, 0.047), (0.075, 0.032), (0.075, 0.02), (0.069, 0.018)],
            "chalk",
            12,
        )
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
    bevel(paint, (x, y + 0.314, z + 0.124), (0.121, 0.087, 0.129), 0.018, "enamel")
    turn(metal, (x, y + 0.226, z + 0.168), [(0, 0.03), (0.063, 0.041)], "brass", 10)
    turn(metal, (x, y + 0.041, z + 0.126), [(0, 0.074), (0.012, 0.083)], "cold", 12)
    turn(
        matte,
        (x, y + 0.053, z + 0.174),
        [(0, 0.037), (0.113, 0.048), (0.113, 0.043), (0.09, 0.038)],
        "patina",
        12,
    )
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


machine(16.321, 1.118, 4.178)
counter(oak, 17.172, 17.972, 4.281, 4.663, 1.118, 0.029, 0.061, "oak")
for x in [17.205, 17.94]:
    tube(
        metal,
        [(x, 1.142, 4.352), (x, 1.178, 4.375), (x, 1.178, 4.57), (x, 1.142, 4.593)],
        0.007,
        "brass",
        6,
    )
for x in [17.304, 17.49]:
    cup(x, 1.147, 4.48, 1.26, "chalk" if x < 17.4 else "teal")
pastry(17.798, 1.147, 4.464)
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
        (18.216 + 0.018 * sin(j * 3), 1.147 + j * 0.024, 4.512),
        [(0, 0.076), (0.011, 0.087), (0.024, 0.081)],
        "honey",
        14,
    )
plant(19.567, 1.118, 4.159, 0.744)
plant(15.32, 1.118, 4.169, 0.631)

# Barrel-vaulted reading gallery. Two narrow banks of books wrap the
# photographic print. The cases recess into the thickness of the rear wall
# so the floor stays clear right up to the viewing position.
B(oak, (31.175, 1.761, 1.016), (0.27, 3.522, 9.98), "oak")
# The west return is visible while passing the houses. Wrap the sill and
# bronze frame around a ribbed panel on the exposed end of the book wall.
B(rock, (31.023, 0.17, 5.19), (0.044, 0.34, 1.617), "shell")
for j in range(14):
    B(copper, (31.023, 1.831, 4.509 + j * 0.096), (0.043, 2.98, 0.038), "patina")
for y in [0.348, 3.308]:
    B(metal, (31.024, y, 5.184), (0.046, 0.018, 1.582), "brass")
B(oak, (34, 1.738, -4.289), (5.994, 3.476, 0.162), "oak")
B(rock, (34.003, 0.477, -5.89), (5.986, 0.95, 3.672), "plinth")
B(oak, (34, 1.738, -4.086), (2.692, 3.476, 0.244), "oak")
# High lime-plaster datum over the low oak wainscot.
B(rock, (31.322, 2.018, 1.01), (0.024, 2.94, 9.848), "linen")
B(metal, (31.338, 0.546, 1.01), (0.043, 0.018, 9.848), "brass")
for j in range(78):
    B(oak, (31.334, 0.407, -3.835 + j * 0.125), (0.042, 0.272, 0.098), "sand")
for j in range(14):
    B(oak, (32.7195 + j * 0.197, 1.738, -3.946), (0.087, 3.476, 0.034), "sand")
for side in [-1, 1]:
    cx = 34 + side * 2.009
    B(rock, (cx, 0.152, -4.029), (1.317, 0.304, 0.428), "shell")
    studio.shelf(cx, 0.304, -4.022, 1.185, 6, -pi / 2)
    B(paint, (cx, 3.153, -4.042), (1.308, 0.57, 0.344), "reef")
    B(metal, (cx, 2.899, -3.849), (1.308, 0.064, 0.109), "brass")
    B(bulb, (cx, 2.865, -3.811), (1.162, 0.008, 0.024), "white")
    B(oak, (cx + side * 0.73, 1.717, -4.037), (0.155, 3.434, 0.348), "oak")
B(rock, (34, 0.118, -3.919), (2.694, 0.236, 0.128), "shell")
B(rock, (31.376, 0.118, 1.01), (0.15, 0.236, 9.827), "shell")
B(metal, (31.368, 0.249, 1.01), (0.146, 0.026, 9.829), "brass")

# Six glazed bays share their load lines with the laminated roof arches.
# A raised sill runs below the seats. Deep horizontal caps reflect the daylight.
gallery_bays = [-3.989 + j * 1.646 for j in range(7)]
for j, z in enumerate(gallery_bays):
    post(36.845, z, 0.151, 3.469)
    if j != 6:
        v = z + 0.823
        B(rock, (36.847, 0.116, v), (0.234, 0.232, 1.507), "shell")
        B(pane, (36.852, 1.828, v), (0.014, 3.19, 1.514), "glass")
        for y, height, depth in [
            (0.241, 0.045, 0.254),
            (0.81, 0.038, 0.092),
            (2.655, 0.056, 0.117),
            (3.389, 0.084, 0.126),
        ]:
            B(metal, (36.844, y, v), (depth, height, 1.508), "charcoal")
        B(metal, (36.844, 0.268, v), (0.234, 0.013, 1.522), "brass")
        B(metal, (36.844, 3.016, v), (0.071, 0.723, 0.034), "charcoal")

# Recessed glazed doors stack into side pockets. All ironmongery, including
# the pulls, stays inside the surveyed returns on the 3.6 m clear opening.
for s in [-1, 1]:
    jamb = 34 + s * 1.901
    cheek = 34 + s * 2.436
    outer = 34 + s * 2.769
    B(oak, (34 + s * 2.804, 3.391, 1.228), (0.234, 0.202, 11.397), "oak")
    B(bulb, (34 + s * 2.688, 3.302, 1.228), (0.032, 0.029, 11.245), "white")
    bevel(rock, (outer, 0.218, 5.906), (0.418, 0.436, 0.253), 0.013, "shell")
    B(paint, (outer, 1.897, 5.903), (0.365, 2.922, 0.23), "reef")
    for k in [-2, -1, 1, 2]:
        B(copper, (outer + k * 0.067, 1.897, 6.011), (0.042, 2.854, 0.044), "patina")
    for y in [0.451, 2.671, 3.298]:
        B(metal, (outer, y, 5.907), (0.41, 0.046, 0.25), "brass")
    # Vertical inset opal sconce.
    B(metal, (outer, 1.745, 6.02), (0.094, 0.719, 0.018), "charcoal")
    B(bulb, (outer, 1.745, 6.032), (0.055, 0.586, 0.009), "white")
    B(metal, (jamb, 1.331, 5.903), (0.125, 2.662, 0.14), "charcoal")
    B(pane, (cheek - s * 0.164, 1.331, 5.908), (0.652, 2.502, 0.021), "glass")
    B(metal, (jamb - s * 0.047, 1.331, 5.974), (0.018, 2.659, 0.014), "brass")
    B(metal, (cheek + s * 0.147, 1.331, 5.917), (0.048, 2.66, 0.097), "charcoal")
    for y in [0.051, 2.594]:
        B(metal, (cheek - s * 0.164, y, 5.911), (0.665, 0.102, 0.075), "charcoal")
    for face_z in [5.801, 6.034]:
        tube(
            metal,
            [
                (jamb, 0.722, 5.91),
                (jamb, 0.722, face_z),
                (jamb, 1.498, face_z),
                (jamb, 1.498, 5.91),
            ],
            0.018,
            "gold",
            8,
        )
    # A curved haunch ties the main beam into each slender side post.
    for a in range(12):
        t = a * pi / 24
        u = t + pi / 24

        def haunch(angle, v):
            return (34 + s * (1.34 + 0.504 * cos(angle)), 2.371 + 0.24 * sin(angle), v)

        face(
            oak,
            [haunch(t, 5.829), haunch(t, 5.99), haunch(u, 5.99), haunch(u, 5.829)],
            "oak",
        )
        for v in (5.829, 5.99):
            face(oak, [haunch(t, v), haunch(u, v), (jamb, 2.621, v)], "oak")
# A level stone apron and a bronze-edged inset grate continue the boardwalk.
for j in range(6):
    B(rock, (31.469 + 0.939 * j, 0.004, 7.017), (0.934, 0.008, 1.829), "shell")
B(metal, (34, 0.007, 6.377), (3.637, 0.014, 0.876), "brass")
B(matte, (34, 0.012, 6.377), (3.583, 0.006, 0.832), "charcoal")
for j in range(16):
    B(oak, (34, 0.016, 6.002 + j * 0.05), (3.566, 0.003, 0.034), "sand")
B(metal, (34, 0.003, 5.899), (5.834, 0.006, 0.051), "brass")
for z in [6.974, 7.902]:
    post(36.884, z, 0.102, 1.08)
for h in [0.321, 0.672, 1.08]:
    R(metal, (36.884, h, 5.893), (36.884, h, 7.939), 0.021 if h > 1 else 0.012, "brass")

# A fanlight above the sliding track fills the recessed porch with light.
# The door lintel sits comfortably above the public sightline.
B(oak, (34, 2.684, 5.913), (5.349, 0.154, 0.215), "oak")
B(metal, (34, 2.612, 6.018), (5.348, 0.049, 0.062), "brass")
B(bulb, (34, 2.593, 5.971), (3.655, 0.024, 0.016), "white")
B(pane, (34, 3.047, 5.91), (5.224, 0.628, 0.021), "glass")
B(metal, (34, 3.38, 5.894), (5.897, 0.132, 0.223), "charcoal")
for j in range(-4, 5):
    B(metal, (34 + j * 0.634, 3.043, 5.927), (0.04, 0.607, 0.075), "charcoal")


def vault(t, z, inset=0):
    return (34 + (2.995 - inset) * sin(t), 3.425 + (1.871 - inset) * cos(t), z)


# Extruded profiles with radial fascias instead of intersecting round tubes.
# The inside of the lantern is faced with oak, its exterior in verdigris.
angles = [pi * (i / 36 - 0.5) for i in range(37)]


def arch(mesh, tone, z, depth, outer, inner):
    profile = [
        (z - depth / 2, outer),
        (z + depth / 2, outer),
        (z + depth / 2, inner),
        (z - depth / 2, inner),
    ]
    for a, b in zip(angles, angles[1:]):
        for k, (v, h) in enumerate(profile):
            face(
                mesh,
                [
                    vault(a, v, h),
                    vault(b, v, h),
                    vault(b, *profile[k - 1]),
                    vault(a, *profile[k - 1]),
                ],
                tone,
            )
    for a in [angles[0], angles[-1]]:
        face(mesh, [vault(a, *p) for p in profile], tone)


for i, (a, b) in enumerate(zip(angles, angles[1:])):
    sky = i in (8, 9, 10, 25, 26, 27)
    skins = (
        [(pane, 0.04, "glass")] if sky else [(copper, 0, "patina"), (oak, 0.121, "oak")]
    )
    for m, offset, tone in skins:
        sheet = [
            vault(a, -4.443, offset),
            vault(a, 6.924, offset),
            vault(b, 6.924, offset),
            vault(b, -4.443, offset),
        ]
        face(m, sheet[::-1] if m is oak else sheet, tone)
    if i in (8, 11, 25, 28):
        face(
            metal,
            [
                vault(a, -4.443),
                vault(a, 6.924),
                vault(a, 6.924, 0.121),
                vault(a, -4.443, 0.121),
            ],
            "charcoal",
        )
    if (i and i % 2 == 0 and not sky) or i in (8, 11, 25, 28):
        R(metal, vault(a, -4.45), vault(a, 6.935), 0.017, "reef", 5)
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
    if i % 4 == 2:
        R(
            metal,
            (34 + 1.028 * sin(a), 3.403, 5.94),
            vault(a, 5.94, 0.21),
            0.028,
            "charcoal",
            6,
        )
for j, z in enumerate(gallery_bays):
    arch(oak, "oak", z, 0.158, 0.109, 0.297)
    if j in (1, 3, 5):
        pendant(34, 3.149, z, 0.161, 5.01)
for z in [-4.445, 6.926]:
    arch(copper, "reef", z, 0.198, 0, 0.186)
arch(metal, "brass", 7.025, 0.032, 0.131, 0.169)
arch(oak, "oak", 6.758, 0.156, 0.115, 0.31)
arch(bulb, "white", 6.752, 0.019, 0.306, 0.317)
arch(metal, "brass", 5.979, 0.036, 0.24, 0.286)
for x in (32.892, 35.108):
    R(metal, (x, 3.555, 6.737), (x, 4.932, 6.737), 0.014, "brass")
bevel(metal, (34, 3.436, 6.737), (3.021, 0.653, 0.089), 0.02, "brass")
card((34, 3.436, 6.786), 2.958, 0.601, "study")


def lightbox(place):
    # Recessed luminous rim, die-cast frame, and mat share a continuous
    # radius. No converging mitres or overlapping slabs in the close view.
    def edge(w, h, r, d):
        pts = []
        for i, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
            for j in range(8):
                a = (i + j / 7) * pi / 2
                pts.append(
                    place(
                        (w / 2 - r) * sx + r * cos(a), (h / 2 - r) * sy + r * sin(a), d
                    )
                )
        return pts

    # Each wall profile terminates inside the solid substrate.
    ring = edge(2.356, 1.668, 0.18, -0.095)
    face(paint, ring[::-1], "charcoal")
    for w, h, r, d, m, tone in [
        (2.356, 1.668, 0.18, -0.043, paint, "charcoal"),
        (2.38, 1.692, 0.192, -0.039, bulb, "white"),
        (2.358, 1.67, 0.181, -0.032, bulb, "white"),
        (2.344, 1.656, 0.174, -0.027, paint, "charcoal"),
        (2.344, 1.656, 0.174, 0.009, paint, "lacquer"),
        (2.326, 1.638, 0.165, 0.018, metal, "champagne"),
        (2.288, 1.6, 0.146, 0.018, paint, "lacquer"),
        (2.278, 1.59, 0.141, 0.015, metal, "champagne"),
        (2.278, 1.59, 0.141, -0.005, paint, "lacquer"),
    ]:
        next_ring = edge(w, h, r, d)
        for i in range(len(ring)):
            face(m, [ring[i - 1], ring[i], next_ring[i], next_ring[i - 1]], tone)
        ring = next_ring
    face(matte, ring, "linen")


# The two narrative prints and the student photograph have three independent
# camera axes. Brass keylines, matboard, curved picture-light brackets.
for key in ["experience", "college", "photos"]:
    x, y, z = stops[key]["target"]
    west = key != "photos"

    def place(u, v, d):
        return (x + d, y + v, z - u) if west else (x + u, y + v, z + d)

    def part(m, u, v, d, w, h, thick, t):
        B(m, place(u, v, d), (thick, h, w) if west else (w, h, thick), t)

    lightbox(place)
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
    # Concealed wash at the head of each print.
    part(oak, 0, 0.94, -0.042, 1.641, 0.059, 0.133, "oak")
    part(bulb, 0, 0.906, 0.008, 1.578, 0.009, 0.017, "white")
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
