"""Fieldnotes. A folded metal roof, like signatures opened on a binding."""
from math import cos, sin, pi, sqrt
import tide_places as t


def finishes():
    # Both rooms share the same brushed silver edges and diffused task lights.
    t.PALETTE.update(
        sheet="E4EBF6", margin="869AB5", graphite="272D3E", wharfAsh="808997",
        fold="A2BCED", paper="E8EBF3", cedar="7B8DA9", silver="C2D2E8",
        walnut="354055", oil="101627", champagne="BBC6DA", bronze="8096B4",
        timberLight="B5C5D9", timber="45516B", birch="B1C0D2", brass="ACBBD4",
        kelp="253257", reef="324A72", moss="6F79A3", olive="495992",
        ivory="EBF5FF", mist="9FAFDC", glaze="3F569C", opal="EEF5FF", sandstone="989FB4",
        bottle="151D32", tea="415473", chalk="BDC9DD", gold="B1D4FF",
        workshopPaint="212C47", sand="9DA8B8", blue="538ACA",
    )
    surfaces = {
        t.floor: (0.39, 0.14, "concrete", 3.13),
        t.wood: (0.42, 0.23, "concrete", 1.72),
        t.opal: (0.31, 0.04, None, None, (0.59, 0.76, 1), 1.75),
        t.lamp: (0.32, 0.19, None, None, (0.65, 0.8, 1), 0.91),
        t.glass: (0.12, 0.32, None, None, None, None, 0.18),
    }
    for i, spec in enumerate(t.finishes):
        if spec[0] in surfaces:
            t.finishes[i] = (*spec[:2], *surfaces[spec[0]])


def canopy():
    # One continuous underside with a soft crease over the spine. Three
    # offset folds wrap from the soffit onto the roof.
    def edge(offset, depth, trim=0):
        result = []
        for i in range(-40, 41):
            u = i / 40
            rise = (sqrt(u*u + 0.025) - sqrt(0.025)) * (3.55 - 1.56*u*u)
            z = -8.32 + (17.18 + 1.28 * u*u) * depth
            result.append(((12.63 - trim) * u, 5.394 + rise + offset, z))
        return result

    # Clerestory closes the crescent between glazing and folded eaves.
    for s in [-1, 1]:
        pts = edge(0, 0)
        outline = [(x, y, 7.665*s) for x, y, _ in pts if abs(x) < 11.6]
        t.sheet(t.glass, [outline, [(x, 5.394, z) for x, y, z in outline]], "margin", s < 0)
        for x, y, z in outline[::4]:
            if y > 5.42:
                t.box(t.ink, x, (y + 5.394)/2, z, 0.055, y-5.394, 0.079, "graphite")
        t.box(t.ink, 0, 5.361, 7.665*s, 23.18, 0.078, 0.175, "graphite")
        x, y, _ = outline[-1]
        t.box(t.metal, s * 11.56, (y+5.394)/2, 0, 0.097, y-5.394, 15.42, "margin")
    for height, lip, inset in [(0, 1, 0), (0.176, 0.992, 0.114), (0.352, 0.981, 0.276)]:
        prev = edge(height, 0, inset)
        for m, color, dy, depth in [
            (t.ink, "graphite", 0, lip - 0.02),
            (t.metal, "silver", 0.047, lip - 0.002),
            (t.opal if height == 0 else t.steel, "sheet", 0.082, lip),
            (t.steel, "margin", 0.155, lip - 0.002),
            (t.ink, "oil", 0.176, lip - 0.011),
            (t.ink, "graphite", 0.176, 0),
            (t.steel, "margin", 0, 0),
        ]:
            nxt = edge(height + dy, depth, inset)
            t.sheet(m, [prev, nxt], color)
            prev = nxt
        for s in [-1, 1]:
            t.box(t.steel, s*(12.6-inset), 7.183 + height, (18.46*lip-16.64)/2, 0.065, 0.18, 18.46*lip, "silver")

    # Inset lines of type follow the interior folds, receding towards the reader.
    for j in range(12):
        depth = 0.05 + j * 0.073
        t.sheet(t.lamp if j % 4 == 2 else t.steel,
                [edge(-0.009, depth), edge(-0.009, depth + 0.004)],
                "sheet" if j % 4 == 2 else "margin")


def pavilion():
    t.envelope("fieldnotes", "FIELDNOTES", "oil", t.ink)
    canopy()
    # Deep jambs with rounded inner returns. Folded vanes swing outward
    # from the first page, leaving the surveyed 4 m threshold clear.
    for side in [-1, 1]:
        for i in range(12):
            u = i/11
            a = 0.24 + u*0.88
            x = 2.26 + 9.21*u
            at_top = (x + 0.97*(1-u))/12.63
            h = 5.394 + (sqrt(at_top**2+0.025)-sqrt(0.025))*(3.55-1.56*at_top**2)
            w = 0.19 + (1-u)**3*0.25
            def point(y, along, across):
                return (
                    side * (x + along * cos(a) + across * sin(a) + (y/h)**2 * (1-u)*0.97),
                    y, 7.825 + across * cos(a) - along * sin(a)
                )
            # Keep the folded face on the street side of the glazing.
            sections = []
            for j in range(13):
                y = j*h/12
                sections.append([point(y, along, across) for along, across in
                                 [(0,0), (0,0.127), (0.026,0.143), (w,0.109), (w,0.049), (0,0)]])
            for k, (m, tone) in enumerate([(t.steel,"margin"), (t.opal if i in (0,11) else t.metal,"sheet"),
                                            (t.steel,"silver"), (t.metal,"margin"), (t.ink,"graphite")]):
                t.sheet(m, [line[k:k+2] for line in sections], tone, side < 0)
            for j in [0,-1]:
                t.P(t.steel, sections[j][:-1], "margin")
        t.bevel(t.ink, side*6.95, 0.177, 7.789, 8.92, 0.345, 0.108, 0.031, "graphite")
        t.box(t.lamp, side*6.95, 0.326, 7.847, 8.918, 0.014, 0.013, "fold")
        # Three long, folded bookmark lights flank the entrance.
        for i in range(3):
            x = side * (2.78 + 0.108*i)
            h = 2.72 - i*0.31
            t.bevel(t.ink, x, h/2+0.38, 7.874, 0.086, h, 0.11, 0.023, "graphite")
            t.box(t.opal, x, h/2+0.38, 7.932, 0.023, h-0.063, 0.008, "ivory")
    t.text(t.lamp, "ESSAYS   /   NOTES", 0, 4.087, 7.928, 1.61, 0.108, "fold")
