// From the app directory: node asset-src/authored/bay-city/bake.mjs
// Condense the peninsula to the same scale as the existing downtown grid.
// Keep the skyline, the four islands and every walkable metre of the bay.
import { masonry, quayReturns } from "./waterfront.mjs";
import { writeFile } from "node:fs/promises";
import { Color, Vector3 } from "three";
import { MeshoptEncoder } from "meshoptimizer";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, weld } from "@gltf-transform/functions";
import { readScene, sample, points } from "./survey.mjs";

const bay = await readScene("bay.glb");
const { level, lots } = sample(bay);
const position = [],
  normal = [],
  uv = [],
  color = [],
  indices = [];
let seed = 3414;
function roll() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}
const choose = (a) => a[Math.floor(roll() * a.length)];
const tint = new Color();
const v = new Vector3(),
  a = new Vector3(),
  b = new Vector3();
function face(poly, paint, lit = 0, stoneUV) {
  const base = position.length / 3;
  const [p, q, r] = poly;
  v.fromArray(p);
  a.fromArray(q).sub(v).cross(b.fromArray(r).sub(v)).normalize();
  tint.setHex(paint);
  let pointIndex = 0;
  for (const point of poly) {
    position.push(...point);
    if (stoneUV) uv.push(...stoneUV[pointIndex++]);
    else uv.push(0, 0);
    normal.push(a.x, a.y, a.z);
    color.push(
      ...[tint.r, tint.g, tint.b, lit].map((n) => Math.round(n * 255)),
    );
  }
  for (let i = 2; i < poly.length; i++)
    indices.push(base, base + i - 1, base + i);
}
const frame = (x, z, w, d) => [
  [x - w, z - d],
  [x - w, z + d],
  [x + w, z + d],
  [x + w, z - d],
];
const stone = 0xded3bc,
  iron = 0x394d56;
function raise(path, bottom, top, paint, lid, light = 0) {
  const slice = (y) =>
    path.map(([x, z]) => [x, typeof y === "function" ? y(x, z) : y, z]);
  const lower = slice(bottom),
    upper = slice(top);
  if (lid !== undefined) face(upper, lid, light);
  for (let i = 0; i < path.length; i++) {
    const k = (i + 1) % path.length;
    face([lower[i], lower[k], upper[k], upper[i]], paint, light);
  }
}
const dx = 4.31,
  dz = 4.455,
  px = (i) => 12 + 2 * i * dx,
  pz = (j) => -36 - 2 * j * dz;
const bump = (x, z, w, d) => Math.exp(-((x / w) ** 2 + (z / d) ** 2));
function grade(x, z) {
  // The avenue rises in two pitches toward the hilltop and descends to
  // a lower saddle beyond it. Keep the two downtown landmarks at sea level.
  const hill =
    12.4 * bump(x - 91.5 - 3 * Math.sin(z / 13), z - 11, 15, 22) +
    4.6 * bump(x - 87, z - 44, 14, 13);
  return Math.max(
    5.88 + 0.058 * Math.max(-z - 68, 0) + 1.9 * bump(x - 22, z + 79, 14, 18),
    5.55 + 3.28 * Math.min(1, Math.max(0, (z + 24) / 34)) + hill,
    level(x, z) + 0.38,
  );
}
const select = (i, j) => lots.find((t) => t.i === i && t.j === j);
const blocks = [];
for (let i = 0; i < 12; i++) {
  const first = [1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0][i];
  for (let j = first; j <= 7; j++) blocks.push(select(i, j));
}
// Extend the existing boulevards up the eastern hillside. A two-block
// shoulder finishes the inlet, leaving the wooded foreshore undisturbed.
const cutouts = new Set([
  "7/-2",
  "7/-3",
  "7/-6",
  "7/-9",
  "7/-10",
  "8/-10",
  "10/-1",
  "10/-2",
  "10/-9",
  "10/-10",
]);
const parks = new Set([
  "7/0",
  "5/2",
  "7/-4",
  "8/-3",
  "8/-5",
  "9/-4",
  "10/-5",
  "8/-7",
  "9/-9",
]);
for (let i = 7; i <= 10; i++)
  for (let j = -1; j >= -10; j--) {
    if (cutouts.has(i + "/" + j)) continue;
    blocks.push({ x: px(i), z: pz(j), i, j });
  }
const exists = (i, j) => blocks.some((t) => t.i === i && t.j === j);
const edges = [];
const residential = [
  0xded8c8, 0x96afb5, 0xd0b6aa, 0xa6b1bd, 0xd8ceb2, 0xe1dcd3, 0xf0ebe0,
  0x94a7a1,
];
const roofs = [
  0x7c8b98, 0xa8aeab, 0xc4bfb7, 0x968679, 0xa1b2b2, 0xbdb8ac, 0x687888,
];
function house(x, z, heading, base, floors, flat, span, end) {
  const c = Math.cos(heading),
    s = Math.sin(heading);
  const world = (u, w) => [x + u * c * span + w * s, z + w * c - u * s * span];
  const xyz = (u, y, w) => {
    const [a, b] = world(u, w);
    return [a, y, b];
  };
  const rect = (u, w, a, b) => frame(u, w, a, b).map((p) => world(...p));
  const facade = choose(residential),
    slate = choose(roofs),
    eave = base + floors * 0.87 + 0.24;
  const glass = () => choose([0x344a56, 0x667780, 0x5a6971, 0x40515a]);
  // Projected, clipped bays underneath painted cornices.
  const footprint = [
    [-0.97, -1.44],
    [-0.97, 1.42],
    [-0.69, 1.42],
    [-0.46, 1.68],
    [0.05, 1.68],
    [0.28, 1.42],
    [0.97, 1.42],
    [0.97, -1.44],
  ].map((p) => world(...p));
  raise(footprint, base - 2.4, eave, facade);
  for (let f = 0; f < floors; f++) {
    const y = base + 0.12 + f * 0.87;
    const window = (l, r, w, top, height) => {
      face(
        [
          xyz(l, y, w),
          xyz(r, y, w),
          xyz(r, y + height, w),
          xyz(l, y + height, w),
        ],
        glass(),
        roll() < 0.47 ? top : 0,
      );
    };
    window(-0.4, 0.01, 1.729, 0.69, 0.55);
    window(0.4, 0.78, 1.473, 0.45, f === 0 ? 0.75 : 0.54);
    // End houses overlook a cross street. Place the stairwell glazing on
    // that face only, never on a party wall.
    if (end) {
      const left = 0.11 + end * 0.38;
      const right = 0.11 - end * 0.38;
      const side = (offset, v) => xyz(end * 0.994, y + v, offset);
      face(
        [
          side(left, 0.1),
          side(right, 0.1),
          side(right, 0.58),
          side(left, 0.58),
        ],
        f % 2 ? 0x425966 : 0x536672,
        Math.cos(x + 5 * f - z) > 0.5 ? 0.44 : 0,
      );
    }
  }
  raise(
    rect(0, 0.1, 1, 1.62),
    eave - 0.08,
    eave + 0.07,
    stone,
    flat ? slate : stone,
  );
  if (flat) {
    raise(
      rect(0.43, -0.62, 0.36, 0.46),
      eave + 0.07,
      eave + 0.49,
      0xa9a097,
      stone,
    );
  } else {
    const y = eave + 0.07,
      t = y + 0.34 + roll() * 0.53;
    const p = xyz(-1, y, -1.52),
      q = xyz(-1, y, 1.72),
      r = xyz(1, y, 1.72),
      u = xyz(1, y, -1.52),
      hip = Math.sin(x - z) > 0.15,
      v = xyz(0, t, hip ? 0.91 : 1.72),
      w = xyz(0, t, hip ? -0.91 : -1.52);
    face([p, q, v, w], slate);
    face([w, v, r, u], slate);
    face([q, r, v], hip ? slate : facade);
    face([p, w, u], hip ? slate : facade);
  }
}
// Oblique Monterey cypresses at the shore, layered firs above the roads.
// Use a separate seed per tree so editing one crown cannot shuffle a block.
function grove(x, z, base, h, upright) {
  const saved = seed;
  seed = (Math.round(x * 11913) ^ Math.round(z * 763997)) >>> 0;
  const shades = choose([
    [0x2c4a45, 0x4d7163, 0x74917a],
    [0x344840, 0x597353, 0x849063],
    [0x293e3e, 0x426159, 0x577863],
  ]);
  const twist = roll() * Math.PI;
  const drift = upright ? 0.015 + 0.06 * roll() : 0.12 + 0.16 * roll();
  const flare = upright ? 0.125 + 0.09 * roll() : 0.36 + 0.11 * roll();
  const ring = (count, y, scale, angle, shift = 0, sag = 0) =>
    Array.from({ length: count }, (_, k) => {
      const t = (-k * Math.PI * 2) / count + twist + angle;
      const r = h * flare * scale * (0.8 + 0.36 * roll());
      const offset = shift * h;
      return [
        x + drift * h * y * y + offset + r * Math.cos(t),
        base + h * (y - sag * roll()),
        z + shift * h * 0.55 + r * 0.84 * Math.sin(t),
      ];
    });
  const band = (a, b, c) =>
    a.forEach((p, i) => {
      const n = (i + 1) % a.length;
      face([p, a[n], b[n], b[i]], c);
    });
  // Three-sided tapered stems disappear inside the lowest canopy.
  const fork = upright ? 0.46 : 0.72;
  band(
    ring(3, -0.1, 0.027 / flare, 0),
    ring(3, fork, 0.014 / flare, 0),
    0x625a4d,
  );
  if (upright) {
    // Overlapping sweeps break up a single cone silhouette. Wind lifts
    // the outer branches on one side of each tier.
    for (let i = 0; i < 3; i++) {
      const skirt = ring(6, 0.32 + 0.19 * i, 1 - 0.19 * i, i * 0.54, 0, 0.12);
      const tip = [
        x + drift * h * (0.48 + i * 0.26),
        base + h * (0.66 + 0.17 * i),
        z,
      ];
      for (let j = 0; j < 6; j++) {
        const a = skirt[j],
          b = skirt[(j + 1) % 6];
        face([a, b, tip], shades[i]);
        face(
          [b, a, [x + h * drift * 0.3, base + h * (0.345 + 0.19 * i), z]],
          shades[0],
        );
      }
    }
  } else {
    // The crown forks towards the leeward side with a low, windswept
    // shelf and a taller, skewed top. Leave sky between the outer tips.
    for (const [y, off, span] of [
      [0.64, -0.13, 0.65],
      [0.8, 0.085, 0.81],
    ]) {
      const skirt = ring(6, y, span, 0.1, off, 0.087);
      const top = ring(6, y + 0.15, span * 0.64, 0.36, off, 0.035);
      band(skirt, top, shades[1]);
      face(top, shades[2]);
      face(skirt.reverse(), shades[0]);
    }
  }
  seed = saved;
  // Retain the block survey's original draw order.
  for (let i = 0; i < 72; i++) roll();
}
function lookout(x, z, base) {
  // Fluted concrete shaft above a stepped circular belvedere. A ring of
  // narrow warm apertures sits below the open crown.
  const ring = (r, flute = 0) =>
    Array.from({ length: 32 }, (_, i) => {
      const radius = r + (i % 2) * flute;
      return [
        x + Math.cos((-i * Math.PI) / 16) * radius,
        z + Math.sin((-i * Math.PI) / 16) * radius,
      ];
    });
  const shell = 0xe4ded1;
  raise(ring(3.28), base - 2, base + 0.48, 0x928678, stone);
  raise(ring(2.43), base + 0.48, base + 1.38, 0xae9f89, 0xd8c6ab);
  raise(ring(1.32, 0.19), base + 1.38, base + 10.85, shell, shell);
  raise(ring(1.55), base + 10.85, base + 11.12, stone, stone);
  raise(ring(1.37), base + 11.12, base + 12.48, iron, iron, 0.59);
  for (let i = 0; i < 12; i++) {
    const t = (i * Math.PI) / 6;
    raise(
      frame(x + 1.42 * Math.cos(t), z + 1.42 * Math.sin(t), 0.14, 0.14),
      base + 11.12,
      base + 12.48,
      shell,
    );
  }
  raise(ring(1.6), base + 12.48, base + 12.72, shell, shell);
  raise(ring(1.48), base + 12.72, base + 13.38, stone, iron);
}
for (const { x, z, i, j, occupied } of blocks) {
  const corners = frame(x, z, dx, dz);
  const [y0, y1, y2, y3] = corners.map(([a, b]) => grade(a, b));
  // Identical piecewise-linear crossfall on the shared diagonal of street,
  // sidewalk and paint. This keeps flush details attached to a 30% hill.
  function street(a, b) {
    const u = (a - x + dx) / (2 * dx),
      v = (b - z + dz) / (2 * dz);
    return (
      y0 * (1 - Math.max(u, v)) +
      y2 * Math.min(u, v) +
      y1 * Math.max(v - u, 0) +
      y3 * Math.max(u - v, 0)
    );
  }
  const at = (a, b, t = 0) => [a, street(a, b) + t, b];
  const landmark = (a, b) =>
    Math.hypot(a - 61, b + 64) < 6.36 ||
    Math.hypot(a - 30, b + 72) < 5.38 ||
    Math.hypot(a - 42.75, b + 80.55) < 4.54;
  const plaza = landmark(x, z);
  const green = parks.has(i + "/" + j);
  const sidewalk = frame(x, z, dx * 0.853, dz * 0.853);
  const ground = (a, b) => street(a, b) + 0.09;
  face(
    corners.map((p) => at(...p)),
    0x495056,
  );
  raise(
    sidewalk,
    street,
    ground,
    0x89827a,
    green ? 0x879773 : choose([0xbcbdb8, 0xb3b3ae, 0xb8b8b1, 0x9ba4a2]),
  );
  const adj = [
    [i - 1, j],
    [i, j - 1],
    [i + 1, j],
    [i, j + 1],
  ];
  // Each shared street is two lanes with a dashed center stripe and
  // pools of warm light at the junctions. Lose the lane at a city plaza.
  for (let k = 0; k < 4; k++) {
    const [a, b] = corners[k],
      [e, f] = corners[(k + 1) % 4];
    const road = (u, w) =>
      at(a + (e - a) * u + (f - b) * w, b + (f - b) * u - (e - a) * w, 0.045);
    if (!exists(...adj[k])) {
      if (j <= 0 && i >= 7) edges.push([a, b, e, f, street]);
      // Scored granite seawall returns to the existing ground mesh.
      for (let m = 0; m < 4; m++) {
        const p = road(m / 4, 0),
          q = road((m + 1) / 4, 0);
        face(
          [[p[0], -2, p[2]], [q[0], -2, q[2]], q, p],
          choose([0x9e9c92, 0x989387, 0xa59b8a, 0x898680]),
        );
        face(
          [
            road(m / 4, 0),
            road((m + 1) / 4, 0),
            road((m + 1) / 4, 0.018),
            road(m / 4, 0.018),
          ],
          stone,
        );
      }
    } else if (landmark((a + e) / 2, (b + f) / 2) || plaza) {
      face(
        [road(0.07, 0), road(0.93, 0), road(0.93, 0.074), road(0.07, 0.074)],
        0xbdb39f,
      );
    } else if (k < 2) {
      for (let n = 0; n < 4; n++) {
        const s = 0.155 + n * 0.197;
        face(
          [
            road(s, -0.004),
            road(s + 0.113, -0.004),
            road(s + 0.113, 0.004),
            road(s, 0.004),
          ],
          0xe5c688,
        );
      }
    }
    const [u, v] = sidewalk[k];
    if (!landmark(u, v)) {
      // Flush pavement reflectors follow the crossfall, even on the
      // steepest block. Keep them outside the side street's wheel tracks.
      const X = x * 0.042 + u * 0.958,
        Z = z * 0.042 + v * 0.958;
      face(
        frame(X, Z, 0.127, 0.127).map(([a, b]) => at(a, b, 0.121)),
        0xffdb9b,
        0.92,
      );
    }
  }
  if (i === 9 && j === -5) {
    lookout(x, z, ground(x, z));
    continue;
  }
  if (occupied || plaza) continue;
  if (green) {
    // Leave a walk through the middle from each street to the next.
    for (const side of [-1, 1]) {
      for (let n = -1; n <= 1; n++) {
        const X = x + side * (1.4 + 0.8 * roll()),
          Z = z + n * 2.22 + 0.55 * roll();
        grove(X, Z, ground(X, Z), 2.7 + roll() * 3.3, n === 0 || side === 1);
      }
    }
    continue;
  }
  // Uphill blocks face the bay. Low-rise infill elsewhere faces the quay.
  const horizontal = j >= 0 || ((i + 3 * j) % 3 === 0 && j !== -5);
  const lower = j < 0 && roll() < 0.35;
  for (const side of [-1, 1]) {
    const paired = j < 0 && roll() < 0.52;
    const offsets = paired ? [-1.61, 1.61] : [-2.13, 0, 2.13];
    const detached = roll() < 0.29 && j < 0;
    for (const n of offsets) {
      const X = x + (horizontal ? n : 1.78 * side),
        Z = z + (horizontal ? 1.78 * side : n);
      if (landmark(X, Z)) continue;
      const rotation =
        (horizontal ? 0 : Math.PI / 2) + (side < 0 ? Math.PI : 0);
      if (detached && n === offsets.at(-1)) {
        grove(X, Z, ground(X, Z), 3.4 + roll() * 2.3, true);
        continue;
      }
      const floors = choose(
        j >= 0 ? [3, 4, 4, 5, 5] : lower ? [1, 2, 2, 3] : [2, 3, 4, 4, 5],
      );
      house(
        X,
        Z,
        rotation,
        ground(X, Z),
        floors,
        roll() < (j >= 0 ? 0.72 : 0.54),
        paired ? 1.48 : 1,
        j <= 0 ? Math.sign(n) * side * (horizontal ? 1 : -1) : 0,
      );
    }
  }
}
// Fade the street walls into the actual terrain, including the bowl
// between adjacent switchbacks. Work in empty blocks so a slope never
// overlaps paving. A narrow granite lip remains above the cut.
function bank(x, z) {
  const land = level(x, z);
  let h = land - 0.17;
  for (const [a, b, c, d, street] of edges) {
    const u = Math.min(Math.max(a, c), Math.max(Math.min(a, c), x));
    const v = Math.min(Math.max(b, d), Math.max(Math.min(b, d), z));
    const distance = Math.hypot(x - u, z - v);
    if (distance > 8) continue;
    const shoulder = street(u, v) - 0.47;
    const contour = distance * (0.75 + 0.14 * Math.cos(x * 0.66 + z * 0.37));
    const toe = Math.max(
      0,
      Math.min(
        1,
        (8 - distance) / 3,
        (x - (px(6) - dx / 5)) / dx,
        (land - 0.5) / 2.4,
      ),
    );
    const cut = shoulder - contour;
    // Tie every exposed shoulder into the underlying terrain. The
    // surveying grid extends a full block beyond the last east street.
    h = Math.max(
      h,
      land - 0.23 + (cut - land + 0.23) * toe * toe * (3 - 2 * toe),
    );
  }
  return h;
}
for (let i = 6; i <= 11; i++)
  for (let j = -1; j >= -11; j--) {
    if (exists(i, j)) continue;
    const N = 5;
    const terrain = (u, v) => {
      const x = px(i) + dx * ((u * 2) / N - 1),
        z = pz(j) + dz * ((v * 2) / N - 1);
      return [x, bank(x, z), z];
    };
    // The western strip belongs to the existing shoreline.
    for (let u = i === 6 ? 2 : 0; u < N; u++)
      for (let v = 0; v < N; v++) {
        const polygon = [
          terrain(u, v),
          terrain(u, v + 1),
          terrain(u + 1, v + 1),
          terrain(u + 1, v),
        ];
        if (!polygon.some(([x, y, z]) => y > level(x, z))) continue;
        const fall =
          Math.max(...polygon.map((p) => p[1])) -
          Math.min(...polygon.map((p) => p[1]));
        face(
          polygon,
          fall > 2.1
            ? choose([0x696f64, 0x6c6d60])
            : choose([0x62795f, 0x62775f, 0x61725a]),
        );
      }
    for (const offset of [1.25, 3.75]) {
      const [x, y, z] = terrain(
        (i === 6 ? 2 : 1) + roll() * (i === 6 ? 2 : 3),
        offset,
      );
      if (y > level(x, z) + 0.4)
        grove(x, z, y - 0.46, 3.3 + roll() * 3, roll() < 0.58);
    }
  }
// A stepped slope between the first downtown blocks and the curved quay.
// Use actual paving, wall and promenade extents. Keep an unbroken walking
// strip behind the railing and leave the two tower silhouettes legible.
const wall = points(bay, "Embarcadero_stone");
const boundary = px(1) - dx;
const foot = pz(2) + dz;
const width = 6 * dx * 2;
const back = (x) => {
  const d = Math.min(...wall.map((p) => Math.abs(p.x - x)));
  return Math.min(
    ...wall.filter((p) => Math.abs(p.x - x) < d + 0.02).map((p) => p.z),
  );
};
const rows = [];
for (let k = 0; k <= 36; k++) {
  const x = boundary + (width * k) / 36;
  const z = back(x) - 0.21;
  const st = Math.min(1, k / 4, (36 - k) / 4);
  const y = level(x, foot) - 0.26;
  const top = y + st * (grade(x, foot) - 0.44 - y);
  const line = [0, 0.32, 0.64, 1].map((t) => {
    const a = foot + (z - foot) * t;
    const g = level(x, a) - 0.28;
    return [x, g + (1 - t) * Math.max(0, top - g), a];
  });
  if (k > 0) {
    const last = rows.at(-1);
    for (let n = 0; n < 3; n++) {
      face(
        [last[n], last[n + 1], line[n + 1], line[n]],
        n === 0 ? 0x717260 : n === 1 ? 0x657b58 : 0x627451,
      );
    }
  }
  rows.push(line);
}
for (const k of [3, 4, 6, 9, 10, 14, 15, 16, 23, 25, 26, 31, 32, 34]) {
  const [x, h, z] = rows[k][1];
  grove(x, z, h - 0.09, 2.28 + roll() * 1.7, k % 4 === 2);
}
for (const [x, z, h] of [
  [65.7, -42, 4.3],
  [66.9, -40, 3.4],
  [66.7, -37.7, 2.1],
  [66.64, -35, 2.7],
  [63.3, -29.6, 2.9],
]) {
  grove(x, z, level(x, z) - 0.18, h, x > 66);
}
// The existing coastal trees each use two four-vertex cards. Keep entire
// cards together, even where a single branch spans a lot boundary. Their
// original indices survive the base renderer’s frustum repacking.
const woods = bay.getObjectByName("Wooded_ridgelines");
const trees = points(bay, woods.name);
const linked = Array.from(trees, (_, i) => i);
function root(k) {
  return linked[k] === k ? k : (linked[k] = root(linked[k]));
}
const layout = woods.geometry.index.array;
for (let i = 0; i < layout.length; i += 3) {
  const one = root(layout[i]);
  linked[root(layout[i + 1])] = one;
  linked[root(layout[i + 2])] = one;
}
const cards = new Map();
for (let i = 0; i < trees.length; i++) {
  const key = root(i);
  if (!cards.has(key)) cards.set(key, []);
  cards.get(key).push(i);
}
// Keep whole tree pairs where the banks meet the existing forest. Prune
// roots inside the two new returns, including the edge of the back wall.
const returns = quayReturns(bay).flatMap((path) =>
  path.slice(1).map((q, i) => {
    const p = path[i];
    return [p(0.82), q(0.82), q(-1.65), p(-1.65)];
  }),
);
function onReturn(x, z) {
  return returns.some((path) => {
    let inside = false;
    for (let i = 0; i < 4; i++) {
      const [a, , b] = path[i],
        [c, , d] = path[(i + 1) % 4];
      if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b))
        inside = !inside;
    }
    return inside;
  });
}
const vacate = [];
for (const card of cards.values()) {
  const x = card.reduce((sum, i) => sum + trees[i].x, 0) / card.length;
  const z = card.reduce((sum, i) => sum + trees[i].z, 0) / card.length;
  const roof = Math.max(...card.map((i) => trees[i].y));
  if (
    onReturn(x, z) ||
    (roof > 5.4 &&
      blocks.some(
        (t) => Math.abs(t.x - x) < dx + 0.1 && Math.abs(t.z - z) < dz + 0.1,
      ))
  )
    vacate.push(...card);
}
masonry(bay, face);
const doc = new Document(),
  buffer = doc.createBuffer();
const attribute = (type, data) =>
  doc.createAccessor().setType(type).setArray(data).setBuffer(buffer);
const primitive = doc
  .createPrimitive()
  .setMaterial(
    doc.createMaterial("Terraces").setRoughnessFactor(1).setMetallicFactor(0),
  )
  .setIndices(attribute("SCALAR", new Uint32Array(indices)))
  .setAttribute("POSITION", attribute("VEC3", new Float32Array(position)))
  .setAttribute("TEXCOORD_0", attribute("VEC2", new Float32Array(uv)))
  .setAttribute("NORMAL", attribute("VEC3", new Float32Array(normal)))
  .setAttribute(
    "COLOR_0",
    attribute("VEC4", new Uint8Array(color)).setNormalized(true),
  );
doc
  .createScene()
  .addChild(
    doc
      .createNode("Telegraph Hill")
      .setExtras({ vacate, treeVertices: trees.length })
      .setMesh(doc.createMesh("Peninsula").addPrimitive(primitive)),
  );
await MeshoptEncoder.ready;
await doc.transform(
  weld(),
  meshopt({
    encoder: MeshoptEncoder,
    level: "medium",
    quantizePosition: 16,
    quantizeNormal: 10,
  }),
);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const glb = await io.writeBinary(doc);
await writeFile(
  new URL("../../../public/tide/study/city.glb", import.meta.url),
  glb,
);
console.log(
  blocks.length,
  "blocks,",
  indices.length / 3,
  "triangles,",
  glb.length,
  "bytes",
);
