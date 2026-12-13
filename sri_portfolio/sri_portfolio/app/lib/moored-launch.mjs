import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Matrix4,
  TubeGeometry,
  Vector3,
} from "three";
import { bayTraffic } from "./bay-traffic.mjs";
import { WORLD_RADIUS } from "./world-layout.mjs";

export const mooredLaunch = bayTraffic.find(
  (boat) => boat.id === "moored-launch",
);
const V = (x, y, z) => new Vector3(x, y, z);
const rest = new Matrix4()
  .makeRotationY(mooredLaunch.yaw)
  .setPosition(...mooredLaunch.at);
const worldToBoat = rest.clone().invert();
export const mooredLaunchRestWorld = rest
  .clone()
  .setPosition(mooredLaunch.at[0], WORLD_RADIUS, mooredLaunch.at[2]);
const toBoat = (p) => new Vector3(...p).applyMatrix4(worldToBoat);

// Boat eyes lie within the two real wharf-side cleats of the working-deck GLB.
// The stop on the dock is an open fairlead above the surveyed seaward edge.
export const berthLines = [
  {
    name: "after spring",
    boat: [0.905, 0.567, -1.44],
    chock: [2.51, 1.475, -16.707],
    cleat: [2.1, 1.515, -17.08],
  },
  {
    name: "head line",
    boat: [0.88, 0.632, 0.84],
    chock: [6.81, 1.475, -16.707],
    cleat: [7.3, 1.515, -17.08],
  },
];

function collector() {
  const position = [],
    color = [],
    fixed = [],
    indices = [];
  const tint = new Color();
  function vertex(p, tone, weight = 0) {
    position.push(p.x, p.y, p.z);
    tint.set(tone);
    color.push(tint.r, tint.g, tint.b);
    fixed.push(weight);
    return fixed.length - 1;
  }
  function quad(a, b, c, d, tone, weight = 0) {
    const n = vertex(a, tone, weight);
    for (const p of [b, c, d]) vertex(p, tone, weight);
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  function append(geo, tone, weight) {
    const off = fixed.length,
      p = geo.attributes.position;
    for (let i = 0; i < p.count; i++)
      vertex(
        new Vector3().fromBufferAttribute(p, i),
        tone,
        typeof weight === "function" ? weight(i) : weight,
      );
    for (const j of geo.index.array) indices.push(off + j);
    geo.dispose();
  }
  function tube(
    pts,
    r,
    tone,
    { spans = pts.length * 2, sides = 6, loop = false, weight = 0 } = {},
  ) {
    const curve = new CatmullRomCurve3(pts, loop, "centripetal");
    append(new TubeGeometry(curve, spans, r, sides, loop), tone, weight);
  }
  function box(center, size, tone, weight = 0) {
    append(
      new BoxGeometry(...size).translate(center.x, center.y, center.z),
      tone,
      weight,
    );
  }
  function finish() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(position, 3));
    g.setAttribute("color", new Float32BufferAttribute(color, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return { geometry: g, weights: new Float32Array(fixed) };
  }
  return { quad, tube, box, finish };
}

function rolledFender(kit, center, horizontal = false) {
  const radius = 0.077,
    length = 0.4;
  const shape = [
    [-0.5, 0.25],
    [-0.44, 0.66],
    [-0.27, 0.98],
    [0.27, 1],
    [0.43, 0.69],
    [0.5, 0.26],
  ];
  function point(f, r, a) {
    const p = V(radius * r * Math.sin(a), length * f, radius * r * Math.cos(a));
    if (horizontal) p.applyAxisAngle(V(0, 0, 1), Math.PI / 2);
    return p.add(center);
  }
  for (let row = 0; row < shape.length - 1; row++)
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        b = ((i + 1) * Math.PI) / 5;
      kit.quad(
        point(...shape[row], a),
        point(...shape[row], b),
        point(...shape[row + 1], b),
        point(...shape[row + 1], a),
        row === 0 || row === 4 ? "#405553" : i % 2 ? "#79938a" : "#849d91",
      );
    }
  for (const level of [-0.32, 0.32]) {
    const pts = Array.from({ length: 12 }, (_, i) =>
      point(level, 0.94, (i * Math.PI) / 6),
    );
    kit.tube(pts, 0.006, "#c9b18b", { spans: 12, sides: 5, loop: true });
  }
}

// Hand-cut oiled canvas sits over the empty aft locker. Its overhang, bound
// hem and two diagonal seams drape around the stored kit, exposing the seat ends.
export function makeBerthStowage() {
  const kit = collector();
  const columns = [
    [-0.57, 0.595],
    [-0.49, 0.683],
    [-0.34, 0.697],
    [-0.1, 0.711],
    [0.09, 0.679],
    [0.27, 0.651],
    [0.43, 0.557],
  ];
  const rows = [
    [-2.015, -0.034],
    [-1.977, -0.001],
    [-1.814, 0.009],
    [-1.676, 0],
    [-1.611, -0.027],
  ];
  const point = (i, j) =>
    V(
      columns[i][0] + 0.011 * Math.sin(i + j),
      columns[i][1] + rows[j][1],
      rows[j][0],
    );
  for (let i = 0; i < columns.length - 1; i++)
    for (let j = 0; j < rows.length - 1; j++) {
      const a = point(i, j),
        b = point(i + 1, j),
        c = point(i + 1, j + 1),
        d = point(i, j + 1);
      kit.quad(
        a,
        b,
        c,
        d,
        ["#bf9b60", "#aa8e5c", "#b79a68", "#c4a571"][(i + 2 * j) % 4],
      );
    }
  for (const j of [0, rows.length - 1]) {
    const pts = columns.map((_, i) => point(i, j));
    kit.tube(pts, 0.012, "#7e724d", { spans: 14 });
  }
  for (const i of [1, 4]) {
    const pts = rows.map((_, j) => point(i, j).add(V(0, 0.004, 0)));
    kit.tube(pts, 0.006, "#d1b482");
  }
  rolledFender(kit, V(0.46, 0.65, -1.85), true);
  for (const z of [-0.98, 0.29]) {
    const x = z < 0 ? 0.993 : 1.008;
    rolledFender(kit, V(x, 0.259, z));
    kit.tube(
      [
        V(x, 0.45, z),
        V(x - 0.026, 0.505, z),
        V(x - 0.085, 0.529, z - 0.027),
        V(x - 0.122, 0.482, z - 0.041),
      ],
      0.014,
      "#ac946b",
    );
  }
  return kit.finish().geometry;
}

// Both eyes keep a turn around their moving gunwale cleat. The bights on the
// dock are fixed to the real iron cleats, beyond the public walking width.
export function makeBerthLeads() {
  const kit = collector(),
    hemp = "#c7a878",
    lay = "#b79a6d";
  for (const line of berthLines) {
    const a = new Vector3(...line.boat),
      b = toBoat(line.chock),
      c = toBoat(line.cleat);
    const mid = a.clone().lerp(b, 0.43);
    mid.y -= 0.078;
    const spans = 16,
      sides = 7;
    kit.tube([a, mid, b], 0.022, hemp, {
      spans,
      sides,
      weight: (i) => Math.floor(i / (sides + 1)) / spans,
    });
    // Eyes around the two cleat stanchions stay under their wooden-boat horns.
    kit.tube(
      Array.from({ length: 18 }, (_, i) =>
        V(
          a.x + 0.023 * Math.cos((i * Math.PI) / 9),
          a.y - 0.007 + 0.003 * Math.sin((i * Math.PI) / 9),
          a.z + 0.059 * Math.sin((i * Math.PI) / 9),
        ),
      ),
      0.013,
      lay,
      { spans: 18, loop: true },
    );
    const swept = b.clone().lerp(c, 0.56);
    swept.y = 1.428;
    kit.tube([b, swept, c], 0.022, hemp, { spans: 9, weight: 1 });
    const ring = [];
    for (let i = 0; i <= 23; i++) {
      const t = (i * Math.PI * 2) / 23;
      // Berth cleats run along world X, the long axis of the boat.
      ring.push(
        c
          .clone()
          .add(
            V(
              0.05 * Math.sin(t),
              -0.036 + 0.016 * Math.cos(t),
              0.099 * Math.sin(2 * t),
            ),
          ),
      );
    }
    kit.tube(ring, 0.015, lay, { spans: 24, weight: 1 });
    const base = b.clone();
    base.y = 1.365;
    kit.box(base, [0.09, 0.032, 0.26], "#746d57", 1);
    const tangent = c.clone().sub(b);
    tangent.y = 0;
    tangent.normalize();
    const across = V(-tangent.z, 0, tangent.x);
    for (const sign of [-1, 1]) {
      const foot = b.clone().addScaledVector(across, sign * 0.072);
      foot.y = 1.378;
      const elbow = foot.clone().add(V(0, 0.073, 0));
      const tip = elbow
        .clone()
        .addScaledVector(across, -sign * 0.017)
        .add(V(0, 0.045, 0));
      kit.tube([foot, elbow, tip], 0.018, "#a49164", { spans: 5, weight: 1 });
    }
  }
  const { geometry, weights } = kit.finish();
  const positions = geometry.attributes.position;
  const restPositions = positions.array.slice();
  const q = new Vector3();
  function deform(matrix) {
    for (let i = 0; i < weights.length; i++) {
      const w = weights[i];
      if (!w) continue;
      const j = i * 3,
        x = restPositions[j],
        y = restPositions[j + 1],
        z = restPositions[j + 2];
      q.set(x, y, z).applyMatrix4(matrix);
      positions.setXYZ(
        i,
        x + (q.x - x) * w,
        y + (q.y - y) * w,
        z + (q.z - z) * w,
      );
    }
    positions.needsUpdate = true;
  }
  return { geometry, deform };
}
