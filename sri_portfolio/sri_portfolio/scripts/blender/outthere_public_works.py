"""The trail's independent timber kit. Coordinates are metres, with Y up."""

import math
from mathutils import Vector

OAK = (0.31, 0.19, 0.104)
END_GRAIN = (0.19, 0.112, 0.066)
IRON = (0.07, 0.08, 0.075)
STONE = (0.29, 0.28, 0.25)


class Assembly:
    def __init__(self):
        self.points, self.faces, self.colours = [], [], []

    def polygon(self, points, faces, colour):
        offset = len(self.points)
        self.points.extend(points)
        for face in faces:
            self.faces.append(tuple(i + offset for i in face))
            self.colours.append(colour)

    def timber(self, a, b, width, thickness, colour):
        start, finish = Vector(a), Vector(b)
        axis = (finish - start).normalized()
        across = axis.cross(Vector((0, 1, 0)))
        if across.length < 0.001:
            across = Vector((1, 0, 0))
        across.normalize()
        normal = across.cross(axis).normalized()
        bevel = min(0.014, width / 6, thickness / 6)
        w, h = width / 2, thickness / 2
        outline = [
            (-w + bevel, -h),
            (w - bevel, -h),
            (w, -h + bevel),
            (w, h - bevel),
            (w - bevel, h),
            (-w + bevel, h),
            (-w, h - bevel),
            (-w, -h + bevel),
        ]
        points = [
            p + across * x + normal * y for p in (start, finish) for x, y in outline
        ]
        faces = [list(reversed(range(8))), list(range(8, 16))]
        faces.extend((i, (i + 1) % 8, (i + 1) % 8 + 8, i + 8) for i in range(8))
        self.polygon(points, faces, colour)

    def emit(self, name, mesh):
        return mesh(name, self.points, self.faces, self.colours)


def crossing(assembly, start, end, width, stairs=False, rails=True):
    a, b = Vector(start), Vector(end)
    axis = Vector((b.x - a.x, 0, b.z - a.z))
    length = axis.length
    axis.normalize()
    across = Vector((-axis.z, 0, axis.x))
    up = Vector((0, 1, 0))
    boards = math.ceil(abs(b.y - a.y) / 0.165) if stairs else math.ceil(length / 0.235)
    boards = max(boards, 1)
    for index in range(boards):
        t = (index + 0.5) / boards
        centre = a.lerp(b, t)
        if stairs:
            centre.y = a.y + (b.y - a.y) * (index + 1) / boards
        centre -= up * 0.045
        tone = tuple(
            channel * (0.95 + 0.05 * math.sin(index * 1.73)) for channel in OAK
        )
        half = across * (width / 2)
        assembly.timber(
            centre - half, centre + half, length / boards - 0.009, 0.09, tone
        )
    for sign in (-1, 1):
        edge = across * sign * (width / 2 - 0.13)
        assembly.timber(
            a + edge - up * 0.19, b + edge - up * 0.19, 0.14, 0.25, END_GRAIN
        )
        if not rails:
            continue
        # Posts stand outside the full tread. A wheelchair/walker can use
        # the full clear width without a rail intruding at shoulders.
        guard = across * sign * (width / 2 + 0.065)
        spans = max(1, math.ceil(length / 1.85))
        for j in range(spans + 1):
            p = a.lerp(b, j / spans) + guard
            assembly.timber(p - up * 0.22, p + up * 1.03, 0.095, 0.095, END_GRAIN)
        for h in (0.49, 1.02):
            assembly.timber(a + guard + up * h, b + guard + up * h, 0.085, 0.075, OAK)
    return boards


def build_public_works(mesh, hooks):
    walkway = Assembly()
    crossing(walkway, hooks["FB_W"], hooks["FB_E"], 2.12)
    crossing(walkway, hooks["J3"], hooks["STAIR_TOP"], 2.12, stairs=True)
    crossing(walkway, hooks["STAIR_TOP"], hooks["DOOR"], 2.12, rails=False)
    walkway.emit("bridges_paths_p8", mesh)
    dock = Assembly()
    y = 4.62
    # A broad landing leaves space for the two standing residents; the
    # approach along J4--DOCK stays free of benches and mooring posts.
    crossing(dock, [-24.6, y, 10.7], [-18.65, y, 7.65], 3.24, rails=False)
    for x, z in [(-24.7, 9.45), (-23.6, 12), (-18.1, 8.65), (-19.15, 6.6)]:
        dock.timber((x, 2.3, z), (x, y + 0.33, z), 0.18, 0.18, END_GRAIN)
    dock.emit("dock_boats", mesh)
