"""Generate the three illustrated e-paper surfaces for the Blender material.
Run from the app root via tide_quarters.py. Requires Pillow and fontTools[woff].
"""

import io
import json
from math import sin
from pathlib import Path
import subprocess
import sys

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont, ImageOps

W, H = 1200, 660
INK = "#19285D"
RUST = "#C74520"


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


def proof_sheet(stage):
    # A page from the notebook. The same two test runs are drawn beside
    # each draft, with a hand-marked correction in the proof's outer margin.
    page = Image.new("RGB", (W, H), "#FFF6E4")
    d = ImageDraw.Draw(page)
    for y in range(66, H, 28):
        for x in range(672, W, 28):
            d.ellipse((x, y, x + 2, y + 2), fill="#B4B0BE")
    x = 708
    label = font("JetBrainsMono", 24, 600)
    word = font("Manrope", 59, 740)
    mark = font("Caveat", 52, 610)
    d.rounded_rectangle((x, 90, 1130, 501), 26, fill="#1B2953")
    d.text((x+34, 119), "search.test.js", font=label, fill="#A4C8FF")
    for i, (key, value) in enumerate([("ORIGINAL", "“ bay ”"), ("PATCH", "“bay”")]):
        y = 183 + 146*i
        d.line((x+36, y, 1092, y), fill="#6276AC", width=2)
        d.text((x+36, y+16), key, font=label, fill="#BDCFFF")
        d.text((x+36, y+48), value, font=word, fill="#FFF6E4")
        if stage > 0:
            col = "#FFA176" if not i else "#ABDDFF"
            d.text((1088, y+93), "FAIL" if not i else "PASS", anchor="rm", font=label, fill=col)
    d.text((x+14, 519), ["Ranking?","Same test, both runs.", "Just the spaces."][stage], font=mark, fill=RUST)
    return page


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
        font("Newsreader", 66, 500),
        font("CourierPrime-Bold", 28, 700),
    )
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
        frame = proof_sheet(i)
        d = ImageDraw.Draw(frame)
        d.text((61, 144), "Fieldnotes", font=types[0], fill=INK, anchor="ls")
        d.line((66, 186, 638, 186), fill="#8393B7", width=2)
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
        proof.paste(ImageOps.expand(frame, border=10, fill="#1B2953"), (0, i * (H + 20)))
    proof.save(dest)


if __name__ == "__main__":
    main(sys.argv[1])
