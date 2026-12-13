#!/usr/bin/env python3
"""Build Foundry Signal, an original variable waterfront display face.

Run with Python 3 and fonttools[woff]. No source fonts or downloads needed.
The default invocation rebuilds public/brand/foundry.woff2 and checks the
compressed result. Pass --check to verify the existing file without writing.
"""

import argparse
from pathlib import Path
from string import ascii_lowercase, ascii_uppercase, digits

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib.instancer import instantiateVariableFont

OUT = Path(__file__).resolve().parents[1] / "public/brand/foundry.woff2"
# Each row is a five-bit lamp pattern, left to right. Seven rows above
# the baseline, two optional rows below. Deliberately open counters in
# a, e and s, double-storey a, single-storey g, slashed zero, barred I.
CAPS = {
    "A": (14, 17, 17, 31, 17, 17, 17),
    "B": (30, 17, 17, 30, 17, 17, 30),
    "C": (14, 17, 16, 16, 16, 17, 14),
    "D": (30, 17, 17, 17, 17, 17, 30),
    "E": (31, 16, 16, 30, 16, 16, 31),
    "F": (31, 16, 16, 30, 16, 16, 16),
    "G": (14, 17, 16, 23, 17, 17, 15),
    "H": (17, 17, 17, 31, 17, 17, 17),
    "I": (14, 4, 4, 4, 4, 4, 14),
    "J": (7, 2, 2, 2, 2, 18, 12),
    "K": (17, 18, 20, 24, 20, 18, 17),
    "L": (16, 16, 16, 16, 16, 16, 31),
    "M": (17, 27, 21, 21, 17, 17, 17),
    "N": (17, 25, 25, 21, 19, 19, 17),
    "O": (14, 17, 17, 17, 17, 17, 14),
    "P": (30, 17, 17, 30, 16, 16, 16),
    "Q": (14, 17, 17, 17, 21, 18, 13),
    "R": (30, 17, 17, 30, 20, 18, 17),
    "S": (15, 16, 16, 14, 1, 1, 30),
    "T": (31, 4, 4, 4, 4, 4, 4),
    "U": (17, 17, 17, 17, 17, 17, 14),
    "V": (17, 17, 17, 17, 17, 10, 4),
    "W": (17, 17, 17, 17, 21, 21, 10),
    "X": (17, 17, 10, 4, 10, 17, 17),
    "Y": (17, 17, 10, 4, 4, 4, 4),
    "Z": (31, 1, 2, 4, 8, 16, 31),
    "0": (14, 17, 19, 21, 25, 17, 14),
    "1": (4, 12, 20, 4, 4, 4, 31),
    "2": (14, 17, 1, 2, 4, 8, 31),
    "3": (30, 1, 1, 14, 1, 1, 30),
    "4": (2, 6, 10, 18, 31, 2, 2),
    "5": (31, 16, 16, 30, 1, 1, 30),
    "6": (14, 16, 16, 30, 17, 17, 14),
    "7": (31, 1, 2, 4, 8, 8, 8),
    "8": (14, 17, 17, 14, 17, 17, 14),
    "9": (14, 17, 17, 15, 1, 1, 14),
}
SMALL = {
    "a": (0, 0, 14, 1, 15, 17, 15),
    "b": (16, 16, 30, 17, 17, 17, 30),
    "c": (0, 0, 15, 16, 16, 16, 15),
    "d": (1, 1, 15, 17, 17, 17, 15),
    "e": (0, 0, 14, 17, 31, 16, 14),
    "f": (3, 4, 15, 4, 4, 4, 4),
    "g": (0, 0, 15, 17, 17, 17, 15, 1, 14),
    "h": (16, 16, 30, 17, 17, 17, 17),
    "i": (4, 0, 4, 4, 4, 4, 4),
    "j": (2, 0, 2, 2, 2, 2, 2, 2, 12),
    "k": (16, 16, 18, 20, 24, 20, 18),
    "l": (8, 8, 8, 8, 8, 8, 4),
    "m": (0, 0, 26, 21, 21, 21, 21),
    "n": (0, 0, 30, 17, 17, 17, 17),
    "o": (0, 0, 14, 17, 17, 17, 14),
    "p": (0, 0, 30, 17, 17, 17, 30, 16, 16),
    "q": (0, 0, 15, 17, 17, 17, 15, 1, 1),
    "r": (0, 0, 22, 24, 16, 16, 16),
    "s": (0, 0, 15, 16, 14, 1, 30),
    "t": (8, 8, 30, 8, 8, 8, 6),
    "u": (0, 0, 17, 17, 17, 17, 15),
    "v": (0, 0, 17, 17, 17, 10, 4),
    "w": (0, 0, 17, 17, 21, 21, 10),
    "x": (0, 0, 17, 10, 4, 10, 17),
    "y": (0, 0, 17, 17, 17, 17, 15, 1, 14),
    "z": (0, 0, 31, 2, 4, 8, 31),
}
SIGNS = {
    " ": (),
    "!": (4, 4, 4, 4, 4, 0, 4),
    '"': (10, 10, 10),
    "'": (4, 4, 4),
    "#": (10, 10, 31, 10, 31, 10, 10),
    "$": (4, 15, 20, 14, 5, 30, 4),
    "%": (25, 25, 2, 4, 8, 19, 19),
    "&": (12, 18, 18, 12, 21, 18, 13),
    "(": (2, 4, 8, 8, 8, 4, 2),
    ")": (8, 4, 2, 2, 2, 4, 8),
    "*": (0, 21, 14, 31, 14, 21, 0),
    "+": (0, 4, 4, 31, 4, 4, 0),
    ",": (0, 0, 0, 0, 0, 0, 4, 4, 8),
    "-": (0, 0, 0, 15),
    ".": (0, 0, 0, 0, 0, 0, 4),
    "/": (1, 1, 2, 4, 8, 16, 16),
    ":": (0, 0, 4, 0, 0, 4),
    ";": (0, 0, 4, 0, 0, 4, 4, 8),
    "<": (0, 2, 4, 8, 4, 2),
    "=": (0, 0, 31, 0, 31),
    ">": (0, 8, 4, 2, 4, 8),
    "?": (14, 17, 1, 2, 4, 0, 4),
    "@": (14, 17, 23, 21, 23, 16, 14),
    "[": (14, 8, 8, 8, 8, 8, 14),
    "\\": (16, 16, 8, 4, 2, 1, 1),
    "]": (14, 2, 2, 2, 2, 2, 14),
    "^": (4, 10, 17),
    "_": (0, 0, 0, 0, 0, 0, 0, 31),
    chr(96): (8, 4),
    "{": (6, 4, 4, 8, 4, 4, 6),
    "|": (4, 4, 4, 4, 4, 4, 4),
    "}": (12, 4, 4, 2, 4, 4, 12),
    "~": (0, 0, 0, 13, 18),
    "‘": (4, 8, 8),
    "’": (4, 4, 8),
    "“": (9, 18, 18),
    "”": (9, 9, 18),
    "·": (0, 0, 0, 4),
    "•": (0, 0, 4, 14, 4),
    "…": (0, 0, 0, 0, 0, 0, 21),
    "–": (0, 0, 0, 31),
    "—": (0, 0, 0, 255),
    "−": (0, 0, 0, 31),
    "×": (0, 17, 10, 4, 10, 17),
    "°": (14, 10, 14),
    "←": (0, 4, 8, 31, 8, 4),
    "→": (0, 4, 2, 31, 2, 4),
    "↗": (0, 15, 3, 5, 9, 16),
    "↓": (0, 4, 4, 21, 14, 4),
    "↑": (0, 4, 14, 21, 4, 4),
    "©": (14, 17, 23, 25, 23, 17, 14),
    "é": (2, 4, 14, 17, 31, 16, 14),
    "É": (2, 4, *CAPS["E"]),
    "à": (8, 4, 14, 1, 15, 17, 15),
    "á": (2, 4, 14, 1, 15, 17, 15),
    "ö": (10, 0, 14, 17, 17, 17, 14),
    "ü": (10, 0, 17, 17, 17, 17, 15),
    "ï": (10, 0, 4, 4, 4, 4, 4),
    "è": (8, 4, 14, 17, 31, 16, 14),
    "ñ": (13, 18, 30, 17, 17, 17, 17),
    "ç": (0, 0, 15, 16, 16, 16, 15, 2, 4),
}
ART = {**CAPS, **SMALL, **SIGNS}


# One pen stroke per lamp. Both masters use exactly the same points. Two
# quadratic curves per corner keep the full round at 100 optically circular.
def lamp(pen, x, y, pitch, round_dots):
    w, h, r = (47, 47, 46) if round_dots else (pitch // 2, 57, 14)
    k, d = round(0.414214 * r), round(0.707107 * r)
    pen.moveTo((x - w + r, y + h))
    # Four clockwise quarter arcs, starting at the upper right.
    for a, b in [(1, 1), (1, -1), (-1, -1), (-1, 1)]:
        u, v = x + a * (w - r), y + b * (h - r)
        q = (a * r, 0)
        t = (0, b * r)
        if a != b:
            q, t = t, q
        pen.lineTo((u + t[0], v + t[1]))
        pen.qCurveTo(
            (u + t[0] + a * k * (t[0] == 0), v + t[1] + b * k * (t[1] == 0)),
            (u + a * d, v + b * d),
        )
        pen.qCurveTo(
            (u + q[0] + a * k * (q[0] == 0), v + q[1] + b * k * (q[1] == 0)),
            (u + q[0], v + q[1]),
        )
    pen.closePath()


def glyph(char, pattern, round_dots):
    pen = TTGlyphPen(None)
    if not pattern:
        return pen.glyph(), 320
    pitch = 100 if char.islower() else 108
    pixels = [
        (x, y) for y, row in enumerate(pattern) for x in range(8) if row & (128 >> x)
    ]
    left, right = min(x for x, _ in pixels), max(x for x, _ in pixels)
    spacing = 78 if char.islower() else 90
    advance = max(222, pitch * (right - left + 1) + spacing)
    offset = 2 if char == "É" else 0
    for x, y in pixels:
        cx = advance // 2 + pitch * (2 * x - left - right) // 2
        cy = 57 + (6 + offset - y) * 114
        lamp(pen, cx, cy, pitch, round_dots)
    return pen.glyph(), advance


def build():
    fb = FontBuilder(1000, isTTF=True)
    fb.font.recalcTimestamp = False
    # Fixed OpenType epoch seconds keep rebuilds byte-identical.
    fb.font["head"].created = fb.font["head"].modified = 3850070400
    cmap = {ord(c): "uni%04X" % ord(c) for c in ART}
    cmap[160] = cmap[32]
    outlines, widths, variations = {}, {}, {}
    for char, pattern in [("", (31, 17, 17, 21, 17, 17, 31)), *ART.items()]:
        name = cmap[ord(char)] if char else ".notdef"
        base, advance = glyph(char, pattern, True)
        square, _ = glyph(char, pattern, False)
        outlines[name] = base
        coords = base.getCoordinates(None)[0]
        widths[name] = (advance, min((x for x, _ in coords), default=0))
        variations[name] = []
        if coords:
            alt = square.getCoordinates(None)[0]
            assert len(alt) == len(coords)
            # Four unchanged phantom points keep advances stable during morphs.
            delta = list(alt - coords) + [(0, 0)] * 4
            variations[name].append(TupleVariation({"DOTT": (-1, -1, 0)}, delta))
    fb.setupGlyphOrder(list(outlines))
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(outlines)
    fb.setupHorizontalMetrics(widths)
    fb.setupHorizontalHeader(ascent=900, descent=-240, lineGap=0)
    fb.setupNameTable(
        {
            "familyName": "Foundry Signal",
            "styleName": "Regular",
            "uniqueFontIdentifier": "SriUjjwalReddy:FoundrySignal-Regular:1.000",
            "fullName": "Foundry Signal Regular",
            "psName": "FoundrySignal-Regular",
            "version": "Version 1.000",
        }
    )
    fb.setupOS2(
        version=4,
        fsSelection=0xC0,
        usWeightClass=400,
        sTypoAscender=900,
        sTypoDescender=-240,
        sTypoLineGap=0,
        usWinAscent=1030,
        usWinDescent=240,
        sxHeight=560,
        sCapHeight=788,
    )
    fb.setupPost(keepGlyphNames=False)
    fb.setupFvar(
        [("DOTT", 0, 100, 100, "Dot separation")],
        [
            {"location": {"DOTT": 0}, "stylename": "Joined"},
            {"location": {"DOTT": 100}, "stylename": "Round"},
        ],
    )
    fb.setupGvar(variations)
    fb.setupStat(
        [
            dict(
                tag="DOTT",
                name="Dot separation",
                values=[
                    dict(value=0, name="Joined"),
                    dict(value=100, name="Round", flags=2),
                ],
            )
        ]
    )
    fb.font.flavor = "woff2"
    fb.save(OUT)


def check():
    font = TTFont(OUT)
    assert font.flavor == "woff2"
    cmap = font.getBestCmap()
    assert all(ord(c) in cmap for c in ascii_lowercase + ascii_uppercase + digits)
    assert all(cp in cmap for cp in range(32, 127))
    assert all(ord(c) in cmap for c in ART)
    (axis,) = font["fvar"].axes
    assert (axis.axisTag, axis.minValue, axis.defaultValue, axis.maxValue) == (
        "DOTT",
        0,
        100,
        100,
    )
    advances = {n: v[0] for n, v in font["hmtx"].metrics.items()}
    for v in (0, 25, 50, 75, 100):
        instance = instantiateVariableFont(font, {"DOTT": v}, inplace=False)
        assert advances == {n: m[0] for n, m in instance["hmtx"].metrics.items()}
        for c, rows in ART.items():
            if not rows:
                continue
            g = instance["glyf"][cmap[ord(c)]]
            assert g.numberOfContours == sum(bin(row).count("1") for row in rows)
            assert 0 < g.xMin < g.xMax < advances[cmap[ord(c)]], c
            assert -240 < g.yMin < g.yMax < 1030
        cap = instance["glyf"][cmap[ord("H")]]
        assert cap.yMax - cap.yMin == 798 - round(v * 0.2)
        # The left and right edges round independently at half-unit ties.
        assert abs(cap.xMax - cap.xMin - (540 - v * 0.14)) <= 1
        assert abs(cap.xMin + cap.xMax - advances[cmap[ord("H")]]) <= 1
        assert advances[cmap[ord("H")]] == 630
        assert advances[cmap[ord("a")]] == 578
    print(
        f"Verified {len(cmap)} characters at 5 DOTT positions, static advances. "
        f"{OUT.name}: {OUT.stat().st_size:,} bytes"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    if not parser.parse_args().check:
        build()
    check()
