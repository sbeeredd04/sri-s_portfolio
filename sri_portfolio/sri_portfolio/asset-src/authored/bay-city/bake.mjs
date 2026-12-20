// From the app directory: node asset-src/authored/bay-city/bake.mjs
// Condense the peninsula to the same scale as the existing downtown grid.
// Keep the skyline, the four islands and every walkable metre of the bay.
import { masonry, quayReturns } from "./waterfront.mjs";
import { writeFile } from "node:fs/promises";
import { Color, Vector3, Raycaster } from "three";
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
function face(poly, paint, lit = 0, tex, light) {
  const base = position.length / 3;
  const [p, q, r] = poly;
  v.fromArray(p);
  a.fromArray(q).sub(v).cross(b.fromArray(r).sub(v)).normalize();
  tint.setHex(paint);
  for (const [i, point] of poly.entries()) {
    position.push(...point);
    if (tex) uv.push(...tex[i]);
    else uv.push(0, 0);
    normal.push(a.x, a.y, a.z);
    const k = light?.[i] ?? 1;
    color.push(
      ...[tint.r * k, tint.g * k, tint.b * k, lit].map((n) =>
        Math.min(255, Math.round(255 * n)),
      ),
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
    face(
      [lower[i], lower[k], upper[k], upper[i]],
      paint,
      light,
      null,
      [0.52, 0.52, 0.95, 0.95],
    );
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
    13.5 * bump(x - 104 - 2.7 * Math.sin(z / 13), z - 15, 18, 24) +
    3.5 * bump(x - 89, z - 44, 16, 14);
  return Math.max(
    5.88 + 0.058 * Math.max(-z - 68, 0) + 1.9 * bump(x - 22, z + 79, 14, 18),
    5.55 + 2.9 * Math.min(1, Math.max(0, (z + 24) / 34)) + hill,
    level(x, z) + 0.56,
  );
}
const select = (i, j) => lots.find((t) => t.i === i && t.j === j);
const blocks = [];
for (let i = 0; i < 12; i++) {
  const first = [1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0][i];
  for (let j = first; j <= 7; j++) blocks.push(select(i, j));
}
// Hold a wooded headland between the water and the hillside. No road
// surface extends over the original inlet or the granite cliff below it.
const parks = new Set([
  "7/0",
  "5/2",
  "8/-1",
  "8/-4",
  "8/-8",
  "9/-6",
  "9/-9",
  "10/-3",
  "10/-8",
  "11/-6",
]);
for (let i = 8; i <= 11; i++)
  for (let j = -1; j >= -10; j--) {
    if (
      (i === 8 && [-3, -5, -9, -10].includes(j)) ||
      (i === 11 && (j <= -7 || j >= -2)) ||
      (i === 10 && j === -10)
    )
      continue;
    blocks.push({ x: px(i), z: pz(j), i, j });
  }
const exists = (i, j) => blocks.some((t) => t.i === i && t.j === j);
const edges = [];
const residential = [
  0xbab2a3, 0x849699, 0xba9282, 0x8c9aa9, 0xb4a880, 0xbfb6a9, 0xcfc8b8,
  0x83928f,
];
const roofs = [
  0x535e67, 0x757c78, 0x8d7661, 0x86614f, 0x7d888a, 0x9b9386, 0x57636a,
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
    eave = base + floors * 0.82 + 0.17;
  const glass = () => choose([0x394653, 0x546670, 0x576166, 0x40515a]);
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
    const y = base + 0.09 + f * 0.82;
    const window = (l, r, w, top, height) => {
      face(
        [
          xyz(l, y, w),
          xyz(r, y, w),
          xyz(r, y + height, w),
          xyz(l, y + height, w),
        ],
        glass(),
        roll() < 0.42 ? top : 0,
        null,
        [0.36, 0.36, 1.4, 1.4],
      );
    };
    window(-0.416, -0.012, 1.719, 0.51, 0.51);
    // Painted string courses wrap each projecting bay. The narrow
    // window returns read as a single train of light at a distance.
    face(
      [
        xyz(-0.63, y - 0.075, 1.728),
        xyz(0.2, y - 0.075, 1.728),
        xyz(0.2, y, 1.728),
        xyz(-0.63, y, 1.728),
      ],
      0xc5bba5,
    );
    window(0.46, 0.74, 1.463, 0.38, f === 0 ? 0.72 : 0.48);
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
// Reuse the existing woodland atlas on the common opaque batch. Reserve
// U=.25… .50 for trees. The two quay ends occupy .03… .11 and .71… .95.
// Two crossed sheets with both windings are visible from every approach.
function grove(x, z, base, h, upright) {
  const cell = Math.floor(roll() * 4) + (upright ? 0 : 4);
  const half = h * [0.35, 0.41, 0.31, 0.39, 0.54, 0.61, 0.47, 0.51][cell];
  const spin = roll() * Math.PI;
  const leaf = choose([0x425947, 0x51675a, 0x4f704e, 0x426458, 0x537052]);
  const uv = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ].map(([u, v]) => [
    0.25 + (cell + 0.009 + 0.984 * u) / 32,
    0.994 - 0.986 * v,
  ]);
  for (const angle of [spin, spin + Math.PI / 2]) {
    const right = half * Math.cos(angle),
      ahead = half * Math.sin(angle);
    const card = [
      [x - right, base, z - ahead],
      [x + right, base, z + ahead],
      [x + right, base + h, z + ahead],
      [x - right, base + h, z - ahead],
    ];
    face(card, leaf, 0, uv, [0.31, 0.31, 1.3, 1.3]);
    face(card.reverse(), leaf, 0, [...uv].reverse(), [1.3, 1.3, 0.31, 0.31]);
  }
}
// A separate band on that same UV channel carries the distant terrain
// coordinates. Unwrap by slope so a cut bank does not stretch vertically.
function groundFace(poly, color) {
  const tex = poly.map(([x, y, z]) => [
    0.52 + (x - 12) / 1024,
    (z + 112 - y * 0.56) / 192,
  ]);
  face(poly, color, 0, tex);
}
function lookout(x, z, base) {
  // Fluted concrete shaft above a stepped circular belvedere. A ring of
  // narrow warm apertures sits below the open crown.
  const ring = (r, flute = 0) =>
    Array.from({ length: 32 }, (_, i) => {
      const radius = r + (i % 2) * flute;
      return [
        x + Math.cos((-i * Math.PI) / 16) * radius * 0.76,
        z + Math.sin((-i * Math.PI) / 16) * radius * 0.76,
      ];
    });
  const shell = 0xbdb5a3;
  const crown = base + 9.8;
  raise(ring(3.28), base - 2, base + 0.48, 0x928678, stone);
  raise(ring(2.43), base + 0.48, base + 1.38, 0xae9f89, 0xd8c6ab);
  raise(ring(1.32, 0.19), base + 1.38, crown, shell, shell);
  raise(ring(1.55), crown, crown + 0.27, stone, stone);
  raise(ring(1.37), crown + 0.27, crown + 1.63, iron, iron, 0.59);
  for (let i = 0; i < 12; i++) {
    const t = (i * Math.PI) / 6;
    raise(
      frame(x + 1.08 * Math.cos(t), z + 1.08 * Math.sin(t), 0.105, 0.105),
      crown + 0.27,
      crown + 1.63,
      shell,
    );
  }
  raise(ring(1.6), crown + 1.63, crown + 1.87, shell, shell);
  raise(ring(1.48), crown + 1.87, crown + 2.53, stone, iron);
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
    0x52565a,
  );
  raise(
    sidewalk,
    street,
    ground,
    0x89827a,
    green ? 0x606d53 : choose([0x97938a, 0x94918b, 0x92928a, 0x858887]),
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
        // Keep the stone courses level along the grade. Only a narrow
        // return above the planted shoulder should be exposed.
        const wall = [[p[0], -2, p[2]], [q[0], -2, q[2]], q, p];
        face(
          wall,
          choose([0x868371, 0x817e74, 0x827e75, 0x848074]),
          0,
          wall.map(([x, y, z]) => [
            0.72 + Math.hypot(x - a, z - b) / 64,
            1 - (y + 4) / 32,
          ]),
          [0.28, 0.28, 1, 1],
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
          0xac956c,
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
  if (i === 10 && j === -6) {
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
        grove(X, Z, ground(X, Z), 2.7 + roll() * 2.7, n === 0 || side === 1);
      }
    }
    continue;
  }
  // Uphill blocks face the bay. Low-rise infill elsewhere faces the quay.
  const horizontal = j >= 0 || ((i + 3 * j) % 4 === 0 && j !== -5);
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
        j >= 0
          ? [3, 4, 4, 5, 5]
          : lower || i === 8
            ? [2, 2, 2, 3]
            : [2, 3, 3, 3, 4],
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
for (let i = 7; i <= 12; i++)
  for (let j = -1; j >= -11; j--) {
    if (exists(i, j)) continue;
    const N = 6;
    const terrain = (u, v) => {
      const x = px(i) + dx * ((u * 2) / N - 1),
        z = pz(j) + dz * ((v * 2) / N - 1);
      return [x, bank(x, z), z];
    };
    for (let u = 0; u < N; u++)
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
        groundFace(
          polygon,
          fall > 2.1
            ? choose([0x938d79, 0x8b8c7c])
            : choose([0x818967, 0x7c8767, 0x80856a]),
        );
      }
    // Sample without replacement so two crowns never occupy the
    // same root. Seven is coprime with the 25 interior grid vertices.
    const count = (N - 1) ** 2,
      start = Math.floor(roll() * count);
    for (let n = 0; n < (i <= 8 ? 8 : 4); n++) {
      const slot = (start + 7 * n) % count;
      const [x, y, z] = terrain(
        1 + (slot % (N - 1)),
        1 + Math.floor(slot / (N - 1)),
      );
      if (y > 2.8 && (i <= 8 || y > level(x, z) + 0.2))
        grove(x, z, y - 0.26, 2.1 + roll() * 3.5, roll() < 0.63);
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
      groundFace(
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
// The centre of a crossed card can touch ground while its offset trunk
// hangs off the lip. Exclude trees rooted on near-vertical rock.
const ray = new Raycaster(),
  down = new Vector3(0, -1, 0);
const shore = bay.getObjectByName("Mainland_waterfront");
function onCliff(x, y, z) {
  if (x < 52 || x >= px(8) - dx || Math.abs(z) > 52) return false;
  ray.set(new Vector3(x, y + 1, z), down);
  const hit = ray.intersectObject(shore, false)[0];
  return !hit || hit.face.normal.y < 0.54 || hit.point.y < y - 0.04;
}
const vacate = [];
for (const card of cards.values()) {
  const x = card.reduce((sum, i) => sum + trees[i].x, 0) / card.length;
  const z = card.reduce((sum, i) => sum + trees[i].z, 0) / card.length;
  const roof = Math.max(...card.map((i) => trees[i].y));
  if (
    onReturn(x, z) ||
    onCliff(x, Math.min(...card.map((i) => trees[i].y)), z) ||
    (roof > 5.4 &&
      blocks.some(
        (t) => Math.abs(t.x - x) < dx + 0.1 && Math.abs(t.z - z) < dz + 0.1,
      ))
  )
    vacate.push(...card);
}
// The original cottages share their mesh with the waterfront railing.
// Recover each footprint from the four foundation corners exported by
// tide_bay.py. Each corner has the same floor, 6cm trim and eave heights.
// The foundation includes 1m of burial. Allow 1.25m of visible masonry.
function cottages() {
  const columns = Map.groupBy(points(bay, "Hillside_houses"), (p) =>
    [p.x, p.z].join(),
  );
  const corners = [];
  for (const column of columns.values()) {
    const levels = [...new Set(column.map((p) => p.y))].sort((a, b) => a - b);
    if (levels.length === 4 && Math.abs(levels[2] - levels[1] - 0.06) < 0.014)
      corners.push({ p: column[0], levels });
  }
  const homes = [];
  for (const pad of Map.groupBy(corners, (p) => p.levels.join()).values()) {
    if (pad.length !== 4) throw new Error("Incomplete cottage survey");
    const x = pad.reduce((a, { p }) => a + p.x, 0) / 4,
      z = pad.reduce((a, { p }) => a + p.z, 0) / 4;
    // Cottages face the surveyed centre of the outer ridge (-35,10).
    const radius = Math.hypot(x + 35, z - 10),
      cs = (x + 35) / radius,
      sn = (z - 10) / radius;
    const across = (p) => Math.abs((p.z - z) * cs - (p.x - x) * sn);
    const depth = (p) => Math.abs((p.x - x) * cs + (p.z - z) * sn);
    // Include projecting eaves, chimney, trim, and compression tolerance.
    const w = across(pad[0].p) + 0.216,
      d = depth(pad[0].p) + 0.196;
    const [base, sill, , roof] = pad[0].levels;
    homes.push({
      hidden: sill - base > 2.25 || (x > 92 && Math.abs(z) < 48),
      contains: (p) =>
        p.y > base - 0.025 &&
        p.y < roof + 1.22 &&
        across(p) < w &&
        depth(p) < d,
    });
  }
  return homes;
}
// Store half-open ranges rather than a vertex list. The three masks cover
// all sides of each removed house, including the separate lit window draw.
function packed(count, vertices) {
  const runs = [];
  for (const i of [...vertices].sort((a, b) => a - b)) {
    if (runs.at(-1) === i) runs[runs.length - 1]++;
    else runs.push(i, i + 1);
  }
  return { count, runs };
}
const masks = { Wooded_ridgelines: packed(trees.length, vacate) };
const homes = cottages();
for (const name of ["Hillside_houses", "Hillside_windows"]) {
  const ps = points(bay, name),
    { index } = bay.getObjectByName(name).geometry;
  const skip = new Set();
  for (let j = 0; j < index.count; j += 3) {
    const ids = [0, 1, 2].map((k) => index.getX(j + k));
    const tri = ids.map((i) => ps[i]);
    const containing = homes.filter((home) => tri.every(home.contains));
    if (!containing.length && Math.hypot(tri[0].x + 35, tri[0].z - 10) > 125)
      throw new Error("Unsurveyed cottage part: " + name);
    if (containing.some((home) => home.hidden)) ids.forEach((i) => skip.add(i));
  }
  masks[name] = packed(ps.length, skip);
}
console.log(
  homes.length,
  "cottages surveyed,",
  homes.filter((h) => !h.hidden).length,
  "retained",
);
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
      .setExtras({ masks })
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
