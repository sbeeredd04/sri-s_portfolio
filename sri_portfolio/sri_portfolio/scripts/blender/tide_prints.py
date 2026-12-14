"""Generate the three illustrated e-paper surfaces for the Blender material.
Run from the app root via tide_quarters.py. Requires Pillow and fontTools[woff].
"""

import io
import json
from math import sin, exp
from pathlib import Path
from random import Random
import subprocess
import sys

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont, ImageOps

W, H = 1200, 660
INK = "#143b34"
RUST = "#ae4d29"


def font(name, size, weight):
    face = TTFont(Path("app/fonts") / (name + ".woff2"))
    face.flavor = None
    data = io.BytesIO()
    face.save(data)
    data.seek(0)
    result = ImageFont.truetype(data, size)
    if "fvar" in face:
        result.set_variation_by_axes(
            [weight if a.axisTag == "wght" else a.defaultValue for a in face["fvar"].axes]
        )
    return result


def woodcut():
    # Original print of the Marin headlands. Each receding ridge has a
    # different spatial frequency, haze and engraved line spacing.
    art = Image.new("RGB", (W, H), "#f7f4de")
    d = ImageDraw.Draw(art)
    rng = Random(244)
    d.ellipse((818, 81, 1012, 275), fill="#ed844c")
    for y in range(175, 265, 9):
        dx = int((97**2 - (y - 178) ** 2) ** 0.5)
        d.line((915 - dx, y, 915 + dx, y), fill="#ffc989", width=2)
    for cx, cy, r in [(771, 153, 13), (806, 131, 9), (743, 128, 6)]:
        for s in (-1, 1):
            d.line(
                [(cx, cy), (cx + s * r * 0.35, cy - r * 0.47), (cx + s * r, cy - r * 0.58)],
                fill=INK,
                width=3,
            )
    for i, (high, low) in enumerate(
        [
            ("#ccd5b5", "#edf0d4"),
            ("#93af9a", "#b6c5a6"),
            ("#547f70", "#7a9a83"),
            ("#235c52", "#588174"),
            ("#103d37", "#326155"),
        ]
    ):
        ridge = []
        for x in range(W):
            t = x / W
            slope = 1 / (1 + exp(12 * (t - 0.59)))
            y = 183 + 66 * i + (390 - i * 43) * slope
            y += 36 * sin(11 * t + 2 * i) + 17 * sin(23 * t + 2.4 * i) + 8 * sin(55 * t + 1.3 * i)
            y += 3 * sin(127 * t) + 1.5 * sin(222 * t) + rng.uniform(-1.6, 1.6)
            ridge.append((x, round(y)))
        d.polygon(ridge + [(W, H), (0, H)], fill=high)
        for k in range(7):
            dy = 8 + k * 10
            d.line(
                [(x, y + dy + 4 * sin(x * 0.03 + k * 0.2)) for x, y in ridge[::4]],
                fill=low,
                width=1,
            )
        for j in range(24 * i):
            x, y = rng.choice(ridge)
            if x < 720 and y < 500:
                continue
            r = rng.randint(3, 6 + i * 4)
            d.polygon([(x, y - 2 * r), (x + 0.4 * r, y + 3), (x - 0.4 * r, y + 3)], fill=high)
    # A windswept cypress arches in from the margin of the spread.
    for x, y, k in [(1150, 457, 1), (1085, 502, 0.55), (1198, 512, 0.65)]:

        def stem(a, b, w):
            d.line(
                [(x + px * k, y + py * k) for px, py in [a, b]],
                fill="#103c35",
                width=max(1, int(k * w)),
            )

        stem((0, 0), (-32, -139), 19)
        for a, b in [
            ((-32, -134), (-72, -213)),
            ((-19, -91), (31, -203)),
            ((-25, -117), (-126, -174)),
            ((-66, -199), (-157, -227)),
        ]:
            stem(a, b, 8)
            for j in range(54):
                h = rng.uniform(-1, 1)
                cx = x + k * (b[0] + h * 62)
                cy = y + k * (b[1] + h * h * 8 + rng.uniform(-12, 11))
                r = k * rng.uniform(7, 21)
                d.ellipse((cx - r, cy - r * 0.43, cx + r, cy + r * 0.43), fill="#103c35")
    return art


def main(dest):
    data = json.loads(
        subprocess.check_output(
            [
                "node",
                "--input-type=module",
                "-e",
                "import {draft,revision} from './app/lib/tide-review.mjs';"
                "console.log(JSON.stringify([draft,revision]))",
            ]
        )
    )
    draft, revision = data
    types = (
        font("Caveat", 116, 570),
        font("Newsreader", 76, 500),
        font("CourierPrime-Bold", 28, 700),
    )
    bg = woodcut()
    proof = Image.new("RGB", (W + 20, (H + 20) * 3))

    def wrap(text):
        head, middle, end = text.rsplit(" ", 2)
        return head, middle + " " + end

    entries = [
        ("DRAFT", *wrap(draft)),
        ("EVIDENCE", "“  Bay  ”", "becomes “bay”"),
        ("REVISION", *wrap(revision)),
    ]
    for i, (caption, a, b) in enumerate(entries):
        frame = bg.copy()
        d = ImageDraw.Draw(frame)
        d.text((61, 144), "Fieldnotes", font=types[0], fill=INK, anchor="ls")
        d.line((66, 186, 638, 186), fill="#8eaa95", width=2)
        d.text((66, 245), f"0{i + 1}   /   {caption}", fill=RUST, font=types[2], anchor="ls")
        for j, line in enumerate([a, b]):
            d.text((61, 350 + j * 82), line, fill=INK, font=types[1], anchor="ls")
        if not i:
            # A hand correction singles out the unsupported claim.
            d.line(
                [(66 + x, 450 + 3 * sin(0.02 * x) - 0.015 * x) for x in range(386)],
                fill=RUST,
                width=5,
            )
        d.line((68, 501, 91, 501), fill=INK, width=3)
        d.line([(81, 491), (92, 501), (81, 511)], fill=INK, width=3)
        d.text((109, 502), "Proof of a fix", fill=INK, font=types[2], anchor="lm")
        # Bleed on all sides prevents a neighbouring page from entering mips.
        proof.paste(ImageOps.expand(frame, border=10, fill="#264f41"), (0, i * (H + 20)))
    proof.save(dest)


if __name__ == "__main__":
    main(sys.argv[1])
