"""After Hours. A listening room, piano shell and screening room.

Longitudinal slats follow the amplitude of Sri's v4. Bake this at export with
ffmpeg, using the same recording as the listening control. No runtime FFT.
"""

from math import atan2, cos, pi, sin
from functools import lru_cache
import subprocess

import numpy as np
import tide_places as t
from tide_folio import island

t.PALETTE.update(
    cordovan="642432",
    mulberry="341A2C",
    garnet="8B3546",
    pomegranate="A84748",
    vermouth="843245",
    oxblood="451E29",
    eggplant="221527",
    merlot="672438",
    saddle="B56842",
    camel="C89871",
    listeningOak="AA7353",
    satin="DFA978",
    champagneAlloy="F3CA8E",
    graphiteAlloy="302D3A",
)


@lru_cache(maxsize=1)
def recording():
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(t.APP / "public/music/v4.mp3"),
            "-ac",
            "1",
            "-ar",
            "8000",
            "-f",
            "s16le",
            "-",
        ]
    )
    samples = np.frombuffer(raw, dtype="<i2").astype(np.float32)
    rms = np.array([np.sqrt(np.mean(part**2)) for part in np.array_split(samples, 72)])
    return rms / rms.max()


def deck_surface(mesh, rim, tone):
    # Keep the rounded profile while sampling occlusion under the actual
    # turntable isolators, amplifier, headphones and sleeve support.
    xs, ys, zs = zip(*rim)
    y = ys[0]
    edge = {round(z, 7): abs(x) for x, _, z in rim}
    for z in [-3.92, -3.81, -3.75, -3.64, -3.5, -3.4, -3.31, -3.22, -3.15, -3.04]:
        edge[z] = max(xs)
    samples = [
        -2.26,
        -2.05,
        -1.98,
        -1.8,
        -1.62,
        -1.55,
        -1.4,
        -1.29,
        -1,
        -0.702,
        -0.577,
        -0.47,
        -0.367,
        -0.269,
        0,
        0.341,
        0.438,
        0.535,
        0.69,
        0.8,
        0.86,
        1.175,
        1.43,
        1.555,
        1.64,
        2.1,
    ]
    t.sheet(
        mesh,
        [[(x, y, z) for x in [-extent, *samples, extent]] for z, extent in sorted(edge.items())],
        tone,
    )


def soundstage():
    # One continuous dark-outlined rail, with the waveform split left and
    # right around open glass so the bay is still visible from the platter.
    levels = recording()
    for side in (-1, 1):
        x = side * 3.97
        t.bevel(t.ink, x, 0.222, -7.494, 5.42, 0.444, 0.192, 0.032, "eggplant")
        t.box(t.metal, x, 0.444, -7.494, 5.394, 0.018, 0.18, "champagneAlloy")
    for i, power in enumerate(levels):
        side = -1 if i < 36 else 1
        n = i % 36
        x = side * 3.97 + (n - 17.5) * 0.148
        # The skyline is mirrored around an acoustic centreline. Brass tips
        # indicate the RMS of successive portions of the master.
        envelope = sin(pi * (n + 0.75) / 36.5) ** 0.64
        h = 0.48 + (0.99 + 1.8 * power) * envelope
        z = -7.565
        depth = 0.116 + 0.043 * power
        tone = ("listeningOak", "saddle", "walnut")[int(2.999 * power)]
        t.box(t.wood, x, 0.453 + h / 2, z + depth / 2, 0.12, h, depth, tone)
        t.box(t.metal, x, 0.453 + h + 0.018, z + depth / 2, 0.12, 0.036, depth, "satin")

        # Flush inlaid strips on the front. One face per strip avoids filling
        # the wood with hidden triangles, particularly in the rear elevation.
        def inlay(m, y, height, col):
            t.P(
                m,
                [
                    (x + u, y + v, z + depth + 0.001)
                    for u, v in [(-0.06, 0), (0.06, 0), (0.06, height), (-0.06, height)]
                ],
                col,
            )

        inlay(t.lamp, 0.402 + h, 0.024, "gold")
        # Lower wrap over a common substrate, at the same height as a
        # record spinning on the player in front.
        inlay(t.ink, 0.828, 0.231, "mulberry")
        inlay(t.metal, 1.059, 0.009, "satin")
    left, right, back, front = t.items[0]
    z = (back + front) * 0.5
    w, d = right - left, front - back
    island(t.wood, 0, 0.085, z, w, 0.104, d, 0.129, "walnut", 0.013)
    island(t.wood, 0, 0.6835, z, w, 0.053, d, 0.129, "walnut", 0.008)
    island(t.metal, 0, 0.7365, z, w - 0.008, 0.009, d - 0.008, 0.128, "champagneAlloy")
    island(t.ink, 0, 0.7455, z, w, 0.029, d, 0.129, "graphiteAlloy", 0.007, deck_surface)


def studio():
    # A ribbed sleeve well: record envelopes slide between a padded stop at
    # the rear and a rising lip at the front. The jackets remain removable.
    t.bevel(t.ink, 1.219, 0.858, -3.552, 0.646, 0.166, 0.015, 0.005, "mulberry")
    for side in (-1, 1):
        x = 1.218 + side * 0.363
        t.R(t.metal, (x, 0.911, -3.455), (x, 0.85, -3.38), 0.012, "champagneAlloy", 10)
    # Brushed inlay on the plinth and a clamped edge below the disc. Leave
    # the original shellac and its local spindle pivot free to rotate.
    t.bevel(t.metal, 0.036, 0.855, -3.157, 0.999, 0.021, 0.008, 0.003, "champagneAlloy")
    t.bevel(t.ink, 0.036, 0.892, -3.157, 0.994, 0.045, 0.009, 0.003, "mulberry")
    t.box(t.lamp, -0.356, 0.893, -3.151, 0.113, 0.004, 0.003, "peach")
    # Acoustic wings around each listening booth. The glass gap above the
    # table keeps the view open. The reflector sits above head clearance.
    for side in (-1, 1):
        cx = side * 6.237
        cz = 1.633
        az = atan2(side * 6.23, 5.165)
        for k in (-1, 1):
            angle = az + k * 1.27
            x = cx + 1.172 * sin(angle)
            z = cz + 1.172 * cos(angle)
            t.R(t.metal, (x, 0.978, z), (x, 2.66, z), 0.017, "satin", 10)

        def arc(r, y):
            return [
                (cx + r * sin(az + i * 0.105833333), y, cz + r * cos(az + i * 0.105833333))
                for i in range(-12, 13)
            ]

        t.sheet(
            t.wood,
            [
                arc(1.2, 2.625),
                arc(1.2, 2.838),
                arc(0.915, 2.838),
                arc(0.915, 2.625),
                arc(1.2, 2.625),
            ],
            "walnut",
            True,
        )
        for k in (0, -1):
            t.P(
                t.wood,
                [
                    arc(r, y)[k]
                    for r, y in [(1.2, 2.625), (1.2, 2.838), (0.915, 2.838), (0.915, 2.625)]
                ],
                "walnut",
            )
        t.sheet(t.lamp, [arc(0.944, 2.623), arc(0.988, 2.623)], "peach", True)
        t.sheet(t.metal, [arc(1.203, 2.676), arc(1.203, 2.704)], "satin", True)


def screening_chair(cx, cz, heading):
    """Fan each cinema seat along the sightline to the screen centre."""
    c, s = cos(heading), sin(heading)

    def local(x, y, z):
        return cx + c * x - s * z, y, cz + s * x + c * z

    t.lathe(
        t.ink,
        cx,
        0,
        cz,
        [(0, 0.347), (0.036, 0.364), (0.064, 0.33), (0.129, 0.104), (0.196, 0.104), (0.233, 0.306)],
        "graphiteAlloy",
        20,
    )
    t.disk(t.metal, cx, 0.16, cz, 0.112, 0.036, "champagneAlloy", 16)

    # Compound upholstered shell. The back curls around to form the arms
    # and drops away toward the screen, keeping adjacent seats in view.
    def rim(angle, d, y):
        return local(d * sin(angle), y, d * cos(angle))

    def ring(d, u):
        pts = []
        for j in range(-11, 12):
            angle = j * 2.002 / 11
            high = 1.446 - 0.706 * (
                0.5 - 0.5 * cos(pi * min(max((abs(angle) - 0.54) / 0.862, 0), 1))
            )
            y = 0.239 + u * (high - 0.239)
            pts.append(rim(angle, d + 0.047 * u, y))
        return pts

    layers = [
        (0.555, 0, t.wood, "walnut"),
        (0.58, 0.062, t.wood, "walnut"),
        (0.58, 0.19, t.wood, "listeningOak"),
        (0.583, 0.215, t.metal, "champagneAlloy"),
        (0.58, 0.91, t.linen, "cordovan"),
        (0.568, 0.978, t.linen, "cordovan"),
        (0.538, 1, t.linen, "garnet"),
        (0.483, 0.992, t.linen, "garnet"),
        (0.434, 0.95, t.linen, "garnet"),
        (0.41, 0.81, t.linen, "garnet"),
        (0.39, 0.55, t.linen, "vermouth"),
        (0.406, 0.19, t.linen, "merlot"),
        (0.384, 0, t.wood, "walnut"),
    ]
    rows = [ring(d, u) for d, u, _, _ in layers]
    for j, (_, _, m, col) in enumerate(layers):
        t.sheet(m, [rows[j - 1], rows[j]], col, True)
    for k in [0, -1]:
        edge = [row[k] for row in rows]
        t.P(t.linen, edge if k == 0 else edge[::-1], "cordovan")

    # Rolled edge to the front of the seat and a narrow welt at the seam.
    def cushion(r, h):
        points = []
        for i in range(21):
            a = i * pi / 10
            forward = (1 - cos(a)) / 2
            # Extra depth is reserved for the front roll, clear of the arms.
            width = min(0.398, r)
            points.append(
                local(width * sin(a), h, -0.009 + width * cos(a) - (r - width + 0.114) * forward**3)
            )
        return points

    skirt = [
        cushion(r, h) for r, h in [(0.521, 0.23), (0.544, 0.28), (0.487, 0.343), (0.459, 0.35)]
    ]
    t.sheet(t.wood, skirt, "walnut", True)
    t.P(t.wood, skirt[0][:-1][::-1], "walnut")
    t.P(t.wood, skirt[-1][:-1], "walnut")
    pillow = [
        cushion(r, h)
        for r, h in [
            (0.436, 0.35),
            (0.483, 0.376),
            (0.483, 0.459),
            (0.468, 0.495),
            (0.433, 0.529),
            (0.341, 0.537),
            (0.25, 0.518),
        ]
    ]
    t.sheet(t.linen, pillow, "garnet", True)
    t.P(t.linen, pillow[-1][:-1], "vermouth")

    # Sconce on the aisle side is low enough for the person behind the
    # chair to see the screen over it. Small tray is set into the arm.
    aisle = 1 if heading > 0 else -1
    a = aisle * 1.819
    x, _, z = rim(a, 0.548, 0.74)
    t.disk(t.metal, x, 0.737, z, 0.065, 0.009, "champagneAlloy", 20)
    t.disk(t.ink, x, 0.746, z, 0.054, 0.004, "mulberry", 16)
    t.disk(t.lamp, x, 0.745, z, 0.027, 0.006, "gold", 12)


def shell(mid):
    """A layered cherry and felt sound shell behind the concert grand.

    The top profile is concentric with the vaulted bays. Alternating slat
    depths echo the two channels in the listening room, around a clear
    central oculus that looks out at the water.
    """

    def curve(w, z):
        return (
            [(mid + w, 0, z)]
            + [
                (mid + w * cos(i * pi / 48), 0.88 + w * 0.95 * sin(i * pi / 48), z)
                for i in range(49)
            ]
            + [(mid - w, 0, z)]
        )

    # Diffuse reflector in laminated courses. Opposing faces alternate
    # acoustic felt and wood. Keep off the glazing mullions and curtains.
    w, z = 1.53, -7.565
    a = curve(w, z)
    for i, tone in enumerate(["pomegranate", "garnet", "oxblood", "mulberry", "eggplant"]):
        for delta, projection, m, color in [
            (0.0, 0.026, t.wood, "listeningOak"),
            (0.034, 0, t.metal, "satin"),
            (0.034, 0, t.lamp if i in [0, 4] else t.wood, "gold" if i in [0, 4] else "walnut"),
            (0.0, -0.056, t.wood, "walnut"),
            (0.339, 0, t.linen, tone),
            (0.0, 0.03, t.wood, "listeningOak"),
        ]:
            w += delta
            z += projection
            b = curve(w, z)
            t.sheet(m, [a, b], color)
            a = b
    t.sheet(t.wood, [a, curve(w, -7.61), curve(1.53, -7.61), curve(1.53, -7.565)], "walnut")
    # An inset carpet under the bench fits the piano footprint. The same
    # brass stripe used on the cinema handrests traces the outer hem.
    t.disk(t.wood, mid, 0, -3.34, 1.481, 0.002, "camel", 52)
    t.disk(t.linen, mid, 0.002, -3.34, 1.446, 0.002, "oxblood", 52)


def quarter(plan):
    items = plan["blockers"][11:]
    target = plan["stops"][0]["target"]
    # Screen and row extents come from the walker's blocking plan.
    for left, right, back, front in items[1:5]:
        z = (back + front) / 2
        for seat in [0.25, 0.75]:
            x = left + (right - left) * seat
            screening_chair(x, z, atan2(target[0] - x, z - target[2]))
    shell(plan["stops"][1]["stand"][0])
    # Recessed, rounded lip at all four edges of the screen. Bright lines
    # are kept below the projection, clear of the real YouTube surface.
    left, right, back, front = items[0]
    x, z = (left + right) / 2, (back + front) / 2
    for side in (-1, 1):
        t.box(t.metal, x + side * 4.04, 2.76, z + 0.224, 0.052, 4.551, 0.098, "champagneAlloy")
    t.box(t.lamp, x, 0.416, z + 0.217, 7.972, 0.013, 0.028, "gold")
