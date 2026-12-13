"""Five-metre bay pilot boat. Coaming, seat, helm and compass use real metre coordinates."""

from math import sin, cos, pi, tau
from mathutils import Vector

# Station, half beam to sheer, rise at stem/transom and reduction in draft.
STATIONS = [
    (-2.488, 0.60, 0.075, 0.115),
    (-2.34, 0.78, 0.033, 0.061),
    (-1.91, 0.93, 0.009, 0.018),
    (-1.25, 1.00, 0.002, 0),
    (-0.53, 1.03, 0, 0),
    (0.12, 1.01, 0.012, 0),
    (0.72, 0.932, 0.048, 0.014),
    (1.22, 0.809, 0.092, 0.042),
    (1.65, 0.631, 0.143, 0.075),
    (2.03, 0.423, 0.206, 0.13),
    (2.36, 0.209, 0.274, 0.178),
    (2.608, 0.012, 0.32, 0.224),
]
ANCHORS = {
    "Launch_PassengerSeat": [-0.45, 0.53, -1.80],
    "Launch_PassengerEye": [-0.45, 1.29, -1.80],
    "Launch_HelmLook": [0.02, 1.12, 0.55],
    "Launch_HarborLook": [2.72, 1.19, -1.35],
    "Launch_BoardingStep": [-0.75, 0.47, -1.20],
    "Launch_PilotSeat": [0.30, 0.485, -0.075],
    "Launch_WheelHub": [0.21, 0.935, 0.56],
    "Launch_CompassPivot": [-0.32, 1.0, -0.83],
}
PIGMENTS = dict(
    hullCarvel="345759",
    hullShade="213E43",
    lead="363F44",
    bilge="596154",
    boot="AE6253",
    creamLine="EBD7AA",
    whiteOak="D9B680",
    teak="9D6E4D",
    endgrain="7E5039",
    creosote="4E463D",
    ivoryEnamel="DFDDC7",
    deckcloth="D6C7A4",
    rimGreen="405953",
    oilGreen="59716D",
    brass="AE8D51",
    polished="E6C681",
    wick="E8B55F",
    portLens="AC453D",
    starLens="507D62",
    compassFace="243539",
    needle="F26B52",
    chalk="F0E4C2",
    tarred="373F40",
    jacket="526671",
    jacketShade="3D515C",
    jacketEdge="718388",
    stormCollar="465951",
    pants="425968",
    deckBoot="3D494A",
    face="A5684E",
    cheek="BB7B58",
    hair="453932",
    lockLight="615047",
    lockShadow="342F2C",
    pilotCap="354D55",
    capTop="4E6671",
    hand="B47A5C",
    offWhite="DBD0AF",
)


def g(pt):
    return (pt[0], -pt[2], pt[1])


def face(mesh, points, tone):
    mesh.face([g(v) for v in points], tone)


def box(mesh, x, y, z, w, h, d, tone):
    mesh.box(g((x, y, z)), (w, d, h), tone)


def rod(mesh, a, b, r, tone, n=8):
    mesh.rod(g(a), g(b), r, tone, n)


def closed_tube(mesh, centers, normal, radius, sides, tone):
    # One continuous circular section per station. Shared rings remove hidden
    # end caps and leave an unbroken rope or wheel rim in the passenger's view.
    points = [Vector(v) for v in centers]
    normal = Vector(normal).normalized()
    rings = []
    for i, point in enumerate(points):
        tangent = (points[(i + 1) % len(points)] - points[i - 1]).normalized()
        side = tangent.cross(normal).normalized()
        rings.append(
            [
                point
                + radius * (cos(tau * j / sides) * normal + sin(tau * j / sides) * side)
                for j in range(sides)
            ]
        )
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for j in range(sides):
            k = (j + 1) % sides
            face(mesh, [a[j], b[j], b[k], a[k]], tone)


def beam(mesh, a, b, w, h, tone):
    a, b = Vector(a), Vector(b)
    direction = (b - a).normalized()
    lateral = (
        direction.cross(
            Vector((0, 1, 0)) if abs(direction.y) < 0.94 else Vector((0, 0, 1))
        ).normalized()
        * w
        * 0.5
    )
    normal = direction.cross(lateral).normalized() * h * 0.5
    ends = [
        [
            q + sx * lateral + sy * normal
            for sx, sy in [(-1, -1), (-1, 1), (1, 1), (1, -1)]
        ]
        for q in [a, b]
    ]
    face(mesh, ends[0], tone)
    face(mesh, ends[1][::-1], tone)
    for j in range(4):
        k = (j + 1) % 4
        face(mesh, [ends[0][j], ends[1][j], ends[1][k], ends[0][k]], tone)


def oval(mesh, rings, tone, n=12):
    slices = [
        [(x + rx * cos(j * tau / n), y, z + rz * sin(j * tau / n)) for j in range(n)]
        for x, y, z, rx, rz in rings
    ]
    face(mesh, slices[0][::-1], tone)
    face(mesh, slices[-1], tone)
    for a, b in zip(slices, slices[1:]):
        for i in range(n):
            j = (i + 1) % n
            face(mesh, [a[i], a[j], b[j], b[i]], tone)


def cylinder(mesh, center, radius, height, tone, n=20):
    x, y, z = center
    oval(
        mesh,
        [
            (x, y - height / 2, z, radius, radius),
            (x, y + height / 2, z, radius, radius),
        ],
        tone,
        n,
    )


def chine(station, t, side):
    z, width, rise, draft = station
    flare = 0.066 + 0.934 * (sin(t * 1.48) ** 0.85)
    return (
        side * width * flare,
        -0.338 + draft + (rise * 0.35) + (0.855 + rise * 0.65 - draft) * t,
        z,
    )


def inner_breadth(station, height):
    # Inside of the clinker skin at an actual waterline, including plank thickness.
    z, beam, rise, draft = station
    keel = -0.338 + draft + rise * 0.35
    t = min(1, max(0, (height - keel) / (0.855 + rise * 0.65 - draft)))
    return max(0, chine(station, t, 1)[0] - 0.036)


def cockpit_sole(mesh, detail):
    # Scribe the boards to the curved bilges, with fore-and-aft seams.
    # Their underside sits inside the hull, below the open cockpit floor.
    count = 9 if detail else 1
    for station, next_station in zip(STATIONS[1:7], STATIONS[2:8]):
        za, zb = station[0], next_station[0]
        wa, wb = inner_breadth(station, 0.065), inner_breadth(next_station, 0.065)
        for i in range(count):
            l = -0.82 + 1.64 * i / count + 0.002
            r = -0.82 + 1.64 * (i + 1) / count - 0.002
            shape = [(-wa, za), (wa, za), (wb, zb), (-wb, zb)]
            # Clip the real station trapezoid to the two saw edges of the board.
            for edge, sign in [(l, 1), (r, -1)]:
                clipped = []
                for a, b in zip(shape[-1:] + shape[:-1], shape):
                    ina = (a[0] - edge) * sign >= 0
                    inb = (b[0] - edge) * sign >= 0
                    if ina != inb:
                        f = (edge - a[0]) / (b[0] - a[0])
                        clipped.append((edge, a[1] + f * (b[1] - a[1])))
                    if inb:
                        clipped.append(b)
                shape = clipped
            if len(shape) >= 3:
                face(
                    mesh,
                    [(x, 0.111, z) for x, z in shape],
                    "teak" if i % 4 in (0, 3) else "deck",
                )


def bevel_locker_to_bilge(gear):
    # The wide top of the chart locker overhangs its foot. Its lower stiles
    # and plinth must match the inward turn of the hull on the starboard side.
    for i, (x, blender_y, height) in enumerate(gear.vertices):
        z = -blender_y
        if height > 0.49 or x > -0.49 or not -1.42 < z < -0.56:
            continue
        for a, b in zip(STATIONS, STATIONS[1:]):
            if a[0] <= z <= b[0]:
                f = (z - a[0]) / (b[0] - a[0])
                limit = (
                    inner_breadth(a, height) * (1 - f) + inner_breadth(b, height) * f
                )
                gear.vertices[i] = (max(x, -limit), blender_y, height)
                break


def hull(mesh, detail):
    courses = 7 if detail else 4
    for side in (-1, 1):
        for row in range(courses):
            t = row / courses
            u = (row + 1) / courses
            lower = [chine(s, t, side) for s in STATIONS]
            upper = [chine(s, u, side) for s in STATIONS]
            for i in range(len(lower) - 1):
                a, b = lower[i : i + 2]
                c, d = upper[i : i + 2]
                if detail and row > 0:
                    a = (a[0] + side * 0.009, a[1] - 0.008, a[2])
                    b = (b[0] + side * 0.009, b[1] - 0.008, b[2])
                    face(mesh, [lower[i], lower[i + 1], b, a], "hullShade")
                color = (
                    "lead"
                    if u < 0.28
                    else "boot"
                    if t < 0.40
                    else "hullCarvel"
                    if row % 2
                    else "hullShade"
                )
                face(mesh, [a, b, d, c], color)
        outer = [chine(s, 1, side) for s in STATIONS]
        for i, (a, b) in enumerate(zip(outer, outer[1:])):
            c = (a[0] * 0.88, a[1], a[2])
            d = (b[0] * 0.88, b[1], b[2])
            face(mesh, [a, b, d, c], "whiteOak")
            if detail:
                if 1 <= i < 7:
                    face(
                        mesh,
                        [
                            c,
                            d,
                            (side * inner_breadth(STATIONS[i + 1], 0.072), 0.072, b[2]),
                            (side * inner_breadth(STATIONS[i], 0.072), 0.072, a[2]),
                        ],
                        "teak",
                    )
                for h, tone in [(-0.023, "creosote"), (-0.072, "creamLine")]:
                    beam(
                        mesh,
                        (a[0] * 0.996, a[1] + h, a[2]),
                        (b[0] * 0.996, b[1] + h, b[2]),
                        0.023,
                        0.035,
                        tone,
                    )
            elif i > 0:
                face(
                    mesh,
                    [(a[0], a[1] - 0.05, a[2]), (b[0], b[1] - 0.05, b[2]), b, a],
                    "creamLine",
                )
    for i, (s, r) in enumerate(zip(STATIONS, STATIONS[1:])):
        face(
            mesh,
            [chine(s, 0, -1), chine(r, 0, -1), chine(r, 0, 1), chine(s, 0, 1)],
            "lead",
        )
        if s[0] >= 1.22 or s[0] < -2.34:
            c1, c2 = chine(s, 1, -1), chine(r, 1, -1)
            face(
                mesh,
                [c1, c2, chine(r, 1, 1), chine(s, 1, 1)],
                "teak" if i % 2 else "whiteOak",
            )
    for station in [STATIONS[0], STATIONS[-1]]:
        edge = [chine(station, j / courses, -1) for j in range(courses + 1)]
        face(mesh, edge + [(-x, y, z) for x, y, z in reversed(edge)], "hullCarvel")
    cockpit_sole(mesh, detail)
    for s in STATIONS[2:8]:
        if detail:
            for side in (-1, 1):
                x, y, z = chine(s, 1, side)
                beam(
                    mesh,
                    (side * (inner_breadth(s, 0.11) - 0.033), 0.11, z),
                    (x * 0.87, y - 0.018, z),
                    0.052,
                    0.045,
                    "endgrain",
                )


def cabin(mesh, detail):
    # Three transverse roof bows create camber and small swept ends. The
    # sides, rear and forward lights are actual open sight lines.
    for site in [-0.37, 0.42, 1.20]:
        for side in (-1, 1):
            x = side * (0.70 if site < 0.8 else 0.61)
            beam(
                mesh,
                (x, 0.48, site),
                (x * 0.936, 1.62, site - 0.05),
                0.081,
                0.089,
                "whiteOak",
            )
            if detail:
                # Cut lodging knees support the deckhead without closing the side light.
                for front in [-1, 1] if site == 0.42 else [1 if site < 0 else -1]:
                    edges = [
                        (0, 1.285),
                        (0.036, 1.322),
                        (0.067, 1.428),
                        (0.136, 1.498),
                        (0.268, 1.545),
                        (0.298, 1.61),
                        (0, 1.61),
                    ]
                    rings = [
                        [
                            (x * 0.936 + dx, y, site - 0.05 + front * travel)
                            for travel, y in edges
                        ]
                        for dx in [-0.034, 0.034]
                    ]
                    for k in range(2):
                        face(mesh, rings[k], "teak")
                    for i in range(len(edges)):
                        j = (i + 1) % len(edges)
                        face(
                            mesh,
                            [rings[0][i], rings[1][i], rings[1][j], rings[0][j]],
                            "whiteOak",
                        )
                    for y, zoff in [(1.42, 0.049), (1.56, 0.169)]:
                        rod(
                            mesh,
                            (x * 0.936 - 0.040, y, site - 0.05 + front * zoff),
                            (x * 0.936 + 0.041, y, site - 0.05 + front * zoff),
                            0.012,
                            "brass",
                            7,
                        )
    for s in (-1, 1):
        a = (s * 0.70, 0.63, -0.38)
        b = (s * 0.61, 0.70, 1.21)
        beam(mesh, a, b, 0.12, 0.21, "ivoryEnamel")
        beam(mesh, (a[0], 0.765, a[2]), (b[0], 0.835, b[2]), 0.123, 0.043, "teak")
        beam(
            mesh,
            (s * 0.70, 1.615, -0.45),
            (s * 0.59, 1.615, 1.26),
            0.10,
            0.07,
            "endgrain",
        )
    for i in range(8):
        left = -1 + i * 0.25
        right = left + 0.25

        def roof(q, z):
            width = 0.82 if z < 0 else 0.72
            return (
                q * width,
                1.65 + 0.070 * (1 - q * q),
                z - 0.043 * q * q if z > 0 else z + 0.035 * q * q,
            )

        a, b, c, d = (
            roof(left, -0.48),
            roof(right, -0.48),
            roof(right, 1.32),
            roof(left, 1.32),
        )
        face(mesh, [a, b, c, d], "deckcloth")
        under = [(x, y - 0.072, z) for x, y, z in [a, b, c, d]]
        face(mesh, under[::-1], "whiteOak")
        for first, second, ua, ub in [
            (a, b, under[0], under[1]),
            (c, d, under[2], under[3]),
        ]:
            face(mesh, [first, second, ub, ua], "rimGreen")
        if detail and i % 2 == 0:
            beam(mesh, under[0], under[3], 0.024, 0.034, "teak")
    for q in [-1, 1]:
        beam(
            mesh,
            (q * 0.82, 1.637, -0.44),
            (q * 0.72, 1.637, 1.28),
            0.044,
            0.065,
            "rimGreen",
        )
    beam(mesh, (-0.57, 0.85, 1.22), (0.57, 0.85, 1.22), 0.084, 0.09, "teak")
    beam(mesh, (-0.58, 1.57, 1.17), (0.58, 1.57, 1.17), 0.07, 0.065, "teak")
    beam(mesh, (0, 0.87, 1.22), (0, 1.59, 1.16), 0.043, 0.05, "teak")
    for s in [-1, 1]:
        x = s * 0.62
        box(mesh, x, 1.70, 0.58, 0.105, 0.075, 0.17, "tarred")
        box(
            mesh,
            x + s * 0.015,
            1.745,
            0.58,
            0.074,
            0.047,
            0.109,
            "starLens" if s < 0 else "portLens",
        )
    cylinder(mesh, (0, 1.75, 0.79), 0.066, 0.09, "brass", 10)
    cylinder(mesh, (0, 1.84, 0.79), 0.051, 0.10, "wick", 10)
    cylinder(mesh, (0, 1.907, 0.79), 0.067, 0.035, "tarred", 10)
    if detail:
        for x in (0.35,):
            rod(mesh, (x, 0.871, 1.245), (x - 0.135, 1.269, 1.221), 0.011, "tarred")
            beam(
                mesh,
                (x - 0.17, 1.21, 1.217),
                (x - 0.10, 1.34, 1.218),
                0.014,
                0.018,
                "tarred",
            )


def seats_and_compass(mesh, card, detail):
    for z in (-1.97, -1.82, -1.67):
        box(mesh, 0, 0.497, z, 1.58, 0.066, 0.131, "whiteOak" if z == -1.82 else "teak")
    for x in (-0.65, 0.63):
        box(mesh, x, 0.292, -1.825, 0.115, 0.36, 0.41, "endgrain")
        beam(mesh, (x, 0.48, -2.05), (x, 0.81, -2.12), 0.057, 0.080, "teak")
    for y in (0.625, 0.756):
        box(mesh, 0, y, -2.093, 1.54, 0.086, 0.055, "teak")
    box(mesh, -0.75, 0.436, -1.20, 0.37, 0.068, 0.263, "whiteOak")
    beam(mesh, (-0.86, 0.121, -1.20), (-0.64, 0.40, -1.20), 0.061, 0.070, "endgrain")
    if not detail:
        return
    # Starboard chart locker supports a cantilevered compass shelf. There is
    # a real opening to step around it on the starboard side of the cockpit.
    box(mesh, -0.69, 0.456, -0.79, 0.356, 0.704, 0.386, "teak")
    for x in (-0.845, -0.545):
        box(mesh, x, 0.455, -0.993, 0.036, 0.637, 0.033, "endgrain")
    box(mesh, -0.693, 0.776, -0.994, 0.334, 0.035, 0.031, "whiteOak")
    box(mesh, -0.689, 0.463, -1.008, 0.241, 0.50, 0.020, "teak")
    box(mesh, -0.613, 0.584, -1.028, 0.051, 0.021, 0.037, "brass")
    for z in (-0.97, -0.65):
        beam(mesh, (-0.56, 0.587, z), (-0.218, 0.831, z), 0.052, 0.07, "endgrain")
    box(mesh, -0.534, 0.837, -0.806, 0.682, 0.068, 0.438, "whiteOak")
    box(mesh, -0.532, 0.795, -1.008, 0.643, 0.053, 0.051, "endgrain")
    for x in (-0.80, -0.246):
        for z in (-0.975, -0.636):
            cylinder(mesh, (x, 0.872, z), 0.012, 0.008, "brass", 8)
    cylinder(mesh, (-0.32, 0.878, -0.83), 0.123, 0.044, "brass")
    oval(
        mesh,
        [
            (-0.32, 0.893, -0.83, 0.117, 0.117),
            (-0.32, 0.913, -0.83, 0.084, 0.084),
            (-0.32, 0.953, -0.83, 0.125, 0.125),
            (-0.32, 0.976, -0.83, 0.148, 0.148),
        ],
        "brass",
        32,
    )
    cylinder(mesh, (-0.32, 0.9835, -0.83), 0.151, 0.029, "polished", 40)
    # Keep the ring fixed. The printable upper surface is a separate local
    # mesh added as a child of the card pivot in make_launch.
    cylinder(card, (0, -0.001, 0), 0.134, 0.004, "compassFace", 40)
    # The lubber mark stays fixed just beyond the rotating compass-card circle.
    box(mesh, -0.32, 1.006, -0.685, 0.014, 0.012, 0.019, "needle")
    for a in [0, pi * 0.5, pi, pi * 1.5]:
        rod(
            mesh,
            (-0.32 + 0.147 * sin(a), 0.989, -0.83 + 0.147 * cos(a)),
            (-0.32 + 0.147 * sin(a), 0.997, -0.83 + 0.147 * cos(a)),
            0.007,
            "brass",
        )


def helm_and_gear(m, detail):
    box(m, 0.30, 0.28, -0.075, 0.16, 0.38, 0.17, "oilGreen")
    box(m, 0.30, 0.451, -0.075, 0.39, 0.068, 0.36, "teak")
    for x in (0.154, 0.446):
        beam(m, (x, 0.42, -0.235), (x, 0.842, -0.308), 0.041, 0.057, "brass")
    for y, z, w in [
        (0.694, -0.288, 0.403),
        (0.775, -0.300, 0.423),
        (0.828, -0.306, 0.388),
    ]:
        box(m, 0.30, y, z, w, 0.078, 0.044, "teak")
    for x in (0.153, 0.447):
        for y in (0.715, 0.810):
            rod(m, (x, y, -0.253), (x, y, -0.335), 0.012, "polished", 9)
    box(m, 0.328, 0.612, 0.736, 0.68, 0.32, 0.27, "ivoryEnamel")
    beam(m, (-0.025, 0.795, 0.528), (0.025, 0.78, 0.856), 0.031, 0.053, "teak")
    box(m, 0.32, 0.794, 0.735, 0.71, 0.040, 0.34, "teak")
    rod(m, (0.21, 0.85, 0.784), (0.21, 0.935, 0.56), 0.039, "brass", 10)
    cx, cy, cz = ANCHORS["Launch_WheelHub"]
    n = 32 if detail else 12
    r = 0.206

    def wheel(a):
        return (cx + r * sin(a), cy + r * cos(a), cz + 0.075 * r * cos(a))

    closed_tube(
        m, [wheel(i * tau / n) for i in range(n)], (0, -0.075, 1), 0.018, 6, "whiteOak"
    )
    for j in range(5):
        a = j * tau / 5 + 0.17
        rod(m, (cx, cy, cz), wheel(a), 0.013, "brass", 7)
        if detail:
            q = wheel(a)
            rod(
                m,
                q,
                (cx + 0.243 * sin(a), cy + 0.243 * cos(a), cz + 0.075 * r * cos(a)),
                0.012,
                "teak",
                8,
            )
    rod(m, (cx, cy, cz + 0.02), (cx, cy, cz - 0.020), 0.042, "polished", 12)
    rod(m, (0.535, 0.713, 0.541), (0.549, 0.799, 0.459), 0.016, "polished", 8)
    if not detail:
        return
    # Two turns of heaving line on the after cheek next to the throttle.
    for i in range(3):
        xx = 0.594 + 0.011 * i
        closed_tube(
            m,
            [
                (
                    xx,
                    0.517 + 0.144 * cos(tau * j / 18),
                    0.68 + 0.058 * sin(tau * j / 18),
                )
                for j in range(18)
            ],
            (1, 0, 0),
            0.010,
            5,
            "offWhite",
        )
    # Recessed oil dial and maker-free numeric tick marks on the sloping dash.
    for x in (0.168, 0.347):
        cylinder(m, (x, 0.82, 0.717), 0.066, 0.022, "brass")
        cylinder(m, (x, 0.833, 0.717), 0.055, 0.006, "compassFace")
        beam(m, (x, 0.838, 0.715), (x - 0.025, 0.838, 0.749), 0.006, 0.004, "chalk")
    for z in (1.38, 1.58, 1.80, 2.03, 2.23):
        w = 0.51 * (2.62 - z)
        beam(
            m,
            (-w, 0.577 + (z - 1.38) * 0.188, z),
            (w, 0.577 + (z - 1.38) * 0.188, z),
            0.012,
            0.008,
            "endgrain",
        )
    for side in (-1, 1):
        for z in (-1.44, 0.84):
            x = side * (0.905 if z < 0 else 0.880)
            y = 0.511 if z < 0 else 0.576
            for o in (-0.032, 0.032):
                rod(m, (x, y, z + o), (x, y + 0.065, z + o), 0.016, "brass", 7)
            beam(
                m,
                (x, y + 0.068, z - 0.095),
                (x, y + 0.068, z + 0.095),
                0.030,
                0.026,
                "polished",
            )
    closed_tube(
        m,
        [
            (0.17 + 0.132 * cos(tau * j / 24), 0.662, 1.862 + 0.167 * sin(tau * j / 24))
            for j in range(24)
        ],
        (0, 1, 0),
        0.014,
        5,
        "offWhite",
    )


def traffic_silhouette(kit, parent, mat):
    root = kit.empty(
        "Launch_Root", parent, units="metres", forward="+Z", pivot="waterline"
    )
    m = kit.Mesh()
    hull(m, False)
    # The four unglazed posts and cambered roof survive at water level, as
    # do the pilot's jacket and cap. Interior instruments have their own near GLB.
    for side in (-1, 1):
        for z, x in [(-0.38, 0.70), (1.19, 0.61)]:
            beam(
                m,
                (side * x, 0.51, z),
                (side * x * 0.94, 1.61, z - 0.05),
                0.072,
                0.076,
                "creamLine",
            )
        beam(
            m,
            (side * 0.70, 0.70, -0.38),
            (side * 0.61, 0.78, 1.19),
            0.09,
            0.18,
            "ivoryEnamel",
        )
        q = side
        face(
            m,
            [
                (0, 1.72, -0.48),
                (q * 0.82, 1.65, -0.44),
                (q * 0.72, 1.65, 1.28),
                (0, 1.72, 1.32),
            ],
            "deckcloth",
        )
        face(
            m,
            [
                (q * 0.82, 1.65, -0.44),
                (q * 0.72, 1.65, 1.28),
                (q * 0.72, 1.57, 1.28),
                (q * 0.82, 1.57, -0.44),
            ],
            "rimGreen",
        )
    box(m, 0, 0.50, -1.80, 1.54, 0.068, 0.45, "whiteOak")
    box(m, 0.25, 0.66, 0.70, 0.78, 0.27, 0.24, "teak")
    from launch_pilot import fit_pilot
    fit_pilot(kit,m,distant=True)
    cylinder(m, (0, 1.807, 0.79), 0.059, 0.19, "brass", 6)
    m.object("Launch_ChinedHullAndCabin", mat, root)
    return root


def surface_coordinates(kit, mesh, portrait=None):
    geo = mesh.data
    uv = geo.uv_layers.new(name="Timber and uniform")
    wood = ["teak", "endgrain", "whiteOak", "creosote", "deck", "cap"]
    cloth = [
        "jacket",
        "jacketShade",
        "jacketEdge",
        "stormCollar",
        "capTop",
        "pilotCap",
        "pants",
    ]
    cloth.extend(name for name in kit.PALETTE if name.startswith("pilot_") and name.removeprefix("pilot_") not in {"skin","hair","sole","shoe"})
    tones = {
        tuple(round(v, 4) for v in kit.color(t)[:3]): group
        for group, ts in [("wood", wood), ("cloth", cloth)]
        for t in ts
    }
    if mesh.name=="HarborLaunch_PilotAtWheel":
        geo.polygons.foreach_set("use_smooth",[True]*len(geo.polygons))
    pigment = geo.color_attributes["PaletteColor"]
    for poly in geo.polygons:
        loops = list(poly.loop_indices)
        color = tuple(round(v, 4) for v in pigment.data[loops[0]].color[:3])
        group = tones.get(color)
        pts = [geo.vertices[geo.loops[i].vertex_index].co for i in loops]
        # Long axes follow the grain of each beam or plank. A bounded mapping
        # keeps micron-sized screw faces from repeating a floorboard-sized knot.
        axis = max(
            (b - a for a, b in zip(pts, pts[1:] + pts[:1])),
            key=lambda d: d.length_squared,
        ).normalized()
        cross = poly.normal.cross(axis).normalized()
        xs = [a.dot(axis) for a in pts]
        ys = [a.dot(cross) for a in pts]
        u0, v0 = min(xs), min(ys)
        span = max(xs) - u0
        rise = max(ys) - v0
        seed = ((poly.index * 73) % 241) / 241
        for i, pt, xx, yy in zip(loops, pts, xs, ys):
            if mesh.name == "Launch_DialPaper":
                u, v = 0.5 + pt.x / 0.26, 0.5 - pt.y / 0.26
            elif mesh.name=="HarborLaunch_PilotAtWheel" and group=="cloth":
                # A continuous garment-space weave lets adjacent fabric vertices share an index.
                u=.50+.56*(pt.x-.30)-.12*pt.y
                v=.51+.27*pt.z
            elif group:
                su = min(0.90, span / (1.70 if group == "wood" else 0.48))
                sv = min(
                    0.40 if group == "wood" else 0.29,
                    rise / (0.52 if group == "wood" else 0.25),
                )
                u = 0.04 + seed * (0.91 - su) + (xx - u0) / max(0.00001, span) * su
                base = 0.023 if group == "wood" else 0.52
                v = (
                    base
                    + seed * ((0.41 if group == "wood" else 0.30) - sv)
                    + (yy - v0) / max(0.00001, rise) * sv
                )
            else:
                u, v = 0.40, 0.946
            if mesh.name=="Launch_DialPaper":
                uv.data[i].uv=(u,v)
            elif portrait and color==(1.,1.,1.) and geo.loops[i].vertex_index in portrait:
                uv.data[i].uv=portrait[geo.loops[i].vertex_index]
            else:
                uv.data[i].uv=(u*.70,v)


def make_launch(kit, parent, mat, detailed):
    kit.PALETTE.update(PIGMENTS)
    if not detailed:
        return traffic_silhouette(kit, parent, mat)
    M = kit.Mesh
    root = kit.empty(
        "HarborLaunch_Root", parent, units="metres", forward="+Z", pivot="waterline"
    )
    naked, house, gear, pilot, card = [M() for _ in range(5)]
    hull(naked, detailed)
    cabin(house, detailed)
    seats_and_compass(gear, card, detailed)
    helm_and_gear(gear, detailed)
    bevel_locker_to_bilge(gear)
    from launch_pilot import fit_pilot
    fit_pilot(kit,pilot)
    for mesh, name in [
        (naked, "HullAndCockpit"),
        (house, "Pilothouse"),
        (gear, "WorkingDeck"),
        (pilot, "PilotAtWheel"),
    ]:
        mesh.object("HarborLaunch_" + name, mat, root)
    pivot = kit.empty(
        "Launch_CompassCard",
        root,
        g(ANCHORS["Launch_CompassPivot"]),
        north="+Z",
        axis="+Y",
    )
    card.object("Launch_CompassRose", mat, pivot)
    paper = M()
    face(
        paper,
        [
            (0.130 * sin(t * tau / 40), 0.003, 0.130 * cos(t * tau / 40))
            for t in range(40)
        ],
        "chalk",
    )
    paper.object("Launch_DialPaper", mat, pivot)
    for part in root.children_recursive:
        if part.type == "MESH":
            surface_coordinates(kit,part,pilot.face_uv if part.name=="HarborLaunch_PilotAtWheel" else None)
    # A fixed laminated windscreen behind the starboard wiper. The other
    # light is hinged open; both sides and the after entrance stay open.
    glazing = M()
    face(
        glazing,
        [
            (0.040, 0.902, 1.207),
            (0.559, 0.902, 1.207),
            (0.537, 1.518, 1.156),
            (0.040, 1.518, 1.156),
        ],
        "glassCraft",
    )
    glazing.object(
        "HarborLaunch_ForwardLight",
        kit.palette_material("Launch_LaminatedLight", 0.23, 0, 0.095),
        root,
    )
    for name, point in ANCHORS.items():
        kit.empty(name, root, g(point), role="runtimeAnchor")
    return root
