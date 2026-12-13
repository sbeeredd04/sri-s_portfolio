import { BoxGeometry, Color, Matrix4, Vector3, Float32BufferAttribute, BufferGeometry } from "three";
import { bayCrossing, pathPose, pathSample, walkingRoutes } from "./world-paths.mjs";
import { WORLD_RADIUS, worldPoint } from "./world-layout.mjs";

const vertical = new Vector3(0, 1, 0);
const steel = new Color("#355d61");
const concrete = new Color("#878477");

const route = walkingRoutes.find(({ from, to }) => from === "studio" && to === "court");
const homeOrigin = worldPoint("studio", [0, 0, 0]);
const cameraPoint = (t, lane, lift) => pathSample(route, t, lane, lift).position.sub(homeOrigin).toArray();

export const homeCrossingView = {
  position: cameraPoint(0.22, -0.46, 1.88),
  target: cameraPoint(0.72, 0, 1.42),
  fov: 54,
  portrait: {
    position: cameraPoint(0.20, -0.24, 1.94),
    target: cameraPoint(0.76, 0, 1.46),
    fov: 65,
  },
};

const redSpan = walkingRoutes.find(({from,to}) => from === bayCrossing.from && to === bayCrossing.to);
const towerView = pathPose(redSpan, bayCrossing.towers[1]).position;
towerView.y += 4.4;

export const homeCrossingWalk = [
  [0.12, "The Home approach"],
  [0.32, "Above the channel"],
  [0.53, "Beside the Red Span"],
  [0.74, "Toward the pavilion"],
  [0.95, "The After Hours landing"],
].map(([t, label]) => {
  const pose = pathPose(route, t);
  return {
    label,
    group: "viaduct",
    crossing: route,
    crossingT: t,
    point: [pose.position.x, pose.position.z],
    worldPosition: pose.position.toArray(),
    worldLook: (t === .53 ? towerView : pathSample(route, t + 0.04).position).toArray(),
    up: pose.normal.toArray(),
  };
});

export function homeCrossingGeometry() {
  const positions = [],
    colors = [],
    indices = [];
  const swatch = (hex) => new Color(hex);
  const paint = steel,
    paintShadow = swatch("#304b4b"),
    paintFace = swatch("#456765");
  const flange = swatch("#4a6c67"),
    crown = swatch("#72908a"),
    grip = swatch("#87958a");
  const joint = swatch("#344642"),
    bronze = swatch("#a38654"),
    bolt = swatch("#789089");
  const stone = concrete,
    stoneCap = swatch("#aaa797"),
    stoneShadow = swatch("#71786e");
  const first = 0.12,
    last = 0.88,
    bays = 18,
    bay = (last - first) / bays;
  const pitch = 1 / route.length;
  const samples = new Map();
  function at(t, lane, h) {
    if (!samples.has(t)) {
      const pose = pathPose(route, t, 0, 0.115);
      samples.set(t, { centre: pose.position, right: pose.right });
    }
    const { centre, right } = samples.get(t);
    return new Vector3(
      centre.x + right.x * lane,
      centre.y + h,
      centre.z + right.z * lane,
    );
  }
  function face(points, color) {
    const index = positions.length / 3;
    for (const p of points) {
      positions.push(p.x, p.y, p.z);
      colors.push(color.r, color.g, color.b);
    }
    for (let j = 1; j < points.length - 1; j++)
      indices.push(index, index + j, index + j + 1);
  }
  function strip(a, b, color) {
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length;
      face([a[j], a[k], b[k], b[j]], Array.isArray(color) ? color[j] : color);
    }
  }
  function solid(rings, colors, cap = paintShadow) {
    face(rings[0].slice().reverse(), cap);
    for (let j = 1; j < rings.length; j++)
      strip(rings[j - 1], rings[j], colors[j - 1]);
    face(rings.at(-1), cap);
  }
  function rectangle(w, h) {
    return [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ];
  }
  function longitudinal(a, b, lane, ha, hb, profile, sideColors, cap) {
    const ring = (t, y) => profile.map(([l, h]) => at(t, lane + l, y + h));
    const start = ring(a, ha),
      end = ring(b, hb);
    strip(start, end, sideColors);
    if (a <= first || cap === bronze) face(start.slice().reverse(), cap);
    if (b >= last || cap === bronze) face(end, cap);
  }
  function post(t, lane, levels, coats, cap) {
    // Plan coordinates run along the span then across it. Their cross
    // product points up, so every ring is ordered outwards.
    const rings = levels.map(([height, w, d]) =>
      rectangle(w, d).map(([u, l]) => at(t + u * pitch, lane + l, height)),
    );
    if (cap === null) strip(rings[0], rings[1], coats[0]);
    else solid(rings, coats, cap);
  }
  function rivet(t, lane, h, side, r = 0.022) {
    const ring = (depth, radius) =>
      Array.from({ length: 8 }, (_, i) => {
        const a = (-side * 2 * Math.PI * i) / 8;
        return at(
          t + Math.cos(a) * radius * pitch,
          lane + side * depth,
          h + Math.sin(a) * radius,
        );
      });
    const base = ring(0, r),
      head = ring(0.007, r * 0.82);
    strip(base, head, joint);
    face(head, bolt);
  }

  // Each shaped web continues below the paving as a plate girder. An
  // elongated, round-ended scupper above deck drains the curb at each half bay.
  function web(a, b, side, lowA, lowB) {
    const mid = (a + b) / 2,
      w = (b - a) * route.length,
      top = 0.273;
    const lane = side * 1.115,
      thick = 0.036,
      inner = lane - thick / 2,
      outer = lane + thick / 2;
    const holeWidth = w - 0.185,
      rad = 0.054,
      y = 0.163;
    const end = holeWidth / 2 - rad;
    const hole = [],
      outline = [];
    for (const sign of [1, -1])
      for (let j = 0; j <= 4; j++) {
        const angle = (sign === 1 ? -0.5 : 0.5) * Math.PI + (Math.PI * j) / 4;
        const x = sign * end + rad * Math.cos(angle),
          v = y + rad * Math.sin(angle);
        hole.push([x, v]);
        const edgeX = j === 0 || j === 4 ? sign * end : (sign * w) / 2;
        const floor = lowA + (lowB - lowA) * (edgeX / w + 0.5);
        outline.push([
          edgeX,
          j < 2
            ? sign === 1
              ? floor
              : top
            : j > 2
              ? sign === 1
                ? top
                : floor
              : y,
        ]);
      }
    const ring = (profile, l) =>
      profile.map(([u, v]) => at(mid + u * pitch, l, v));
    const front = ring(outline, inner),
      back = ring(outline, outer);
    const aperture = ring(hole, inner),
      reveal = ring(hole, outer);
    for (let j = 0; j < hole.length; j++) {
      const k = (j + 1) % hole.length;
      face(
        [front[j], front[k], aperture[k], aperture[j]],
        side > 0 ? paintFace : paint,
      );
      face(
        [back[k], back[j], reveal[j], reveal[k]],
        side > 0 ? paint : paintFace,
      );
      face([aperture[j], aperture[k], reveal[k], reveal[j]], paintShadow);
    }
    // The separate flanges close both long edges. Panel ends meet their
    // neighbours along a full-height butt joint.
  }
  const depthAt = (t) =>
    -0.42 - 0.2 * Math.sin((Math.PI * (t - first)) / (last - first)) ** 2;
  const rail = Array.from({ length: 10 }, (_, i) => {
    const a = (2 * Math.PI * i) / 10;
    return [0.035 * Math.cos(a), 0.031 * Math.sin(a)];
  });
  const upperRailColors = rail.map((_, i) =>
    i === 1 || i === 2
      ? grip
      : i === 0 || i === 3
        ? crown
        : i < 5
          ? flange
          : paintShadow,
  );
  const standards = [];
  for (let i = 0; i <= bays; i++) standards.push(first + bay * i);
  for (const side of [-1, 1]) {
    const lane = side * 1.13;
    for (let i = 0; i < bays; i++) {
      const a = standards[i],
        b = standards[i + 1],
        m = (a + b) / 2;
      web(a, m, side, depthAt(a), depthAt(m));
      web(m, b, side, depthAt(m), depthAt(b));
      longitudinal(
        a,
        b,
        lane,
        depthAt(a),
        depthAt(b),
        rectangle(0.202, 0.049),
        [joint, flange, paintFace, flange],
        joint,
      );
      longitudinal(
        a,
        b,
        lane,
        0.276,
        0.276,
        rectangle(0.147, 0.035),
        [paintShadow, flange, crown, flange],
        joint,
      );
      longitudinal(
        a,
        b,
        lane,
        0.875,
        0.875,
        rectangle(0.075, 0.039),
        [paintShadow, paintFace, flange, paintFace],
        joint,
      );
      // Narrow uprights keep the tidal channel visible through each panel.
      // A centre pair frames the joint between the two lower punched plates.
      const count = 13;
      for (let j = 1; j <= count; j++) {
        const t = a + ((b - a) * j) / (count + 1);
        post(
          t,
          lane,
          [
            [0.289, 0.022, 0.028],
            [0.861, 0.022, 0.028],
          ],
          [[paintFace, paintShadow, paint, flange]],
          null,
        );
      }
      longitudinal(
        a,
        b,
        lane,
        1.035,
        1.035,
        rail,
        upperRailColors,
        paintShadow,
      );
      if (i % 3 === 0) {
        // Bronze joint sleeve on the protected panel side of the standard.
        longitudinal(
          a + 0.1 * pitch,
          a + 0.145 * pitch,
          lane,
          1.035,
          1.035,
          rail.map(([x, y]) => [x * 1.12, y * 1.12]),
          bronze,
          bronze,
        );
      }
      // Floor beams bear directly against the girder web on both sides.
      if (side === 1)
        post(
          a,
          0,
          [
            [-0.209, 0.18, 2.26],
            [-0.104, 0.18, 2.26],
          ],
          [[paintFace, paintShadow, paint, paintShadow]],
          flange,
        );
    }
    for (const [i, t] of standards.entries()) {
      // A cast shoe straddles the web. Its tapered shoulders stiffen the
      // standard at the lower flange; the small saddle bears on the round grip.
      post(
        t,
        lane,
        [
          [-0.185, 0.183, 0.155],
          [0.293, 0.183, 0.155],
          [0.354, 0.154, 0.122],
          [0.477, 0.067, 0.08],
          [0.944, 0.067, 0.08],
          [0.993, 0.114, 0.103],
          [1.009, 0.105, 0.09],
        ],
        [paintShadow, flange, paintFace, paint, paintFace, flange],
        flange,
      );
      for (const h of [-0.092, 0.218]) rivet(t, lane - side * 0.0776, h, -side);
      if (i === 0 || i === bays) {
        // Low battered end blocks catch the girder and carry a returned
        // rail end beyond the first/last upright, outside the walking slab.
        const end = t + (i === 0 ? -1 : 1) * 0.21 * pitch;
        longitudinal(
          Math.min(end, t),
          Math.max(end, t),
          lane,
          1.035,
          1.035,
          rail,
          upperRailColors,
          bronze,
        );
        post(
          end,
          lane,
          [
            [0.33, 0.071, 0.07],
            [1.032, 0.071, 0.07],
          ],
          [paint],
          bronze,
        );
        const foundation = WORLD_RADIUS - 0.65 - at(t, lane, 0).y;
        post(
          t,
          lane,
          [
            [foundation, 0.8, 0.35],
            [-0.72, 0.8, 0.35],
            [-0.59, 0.64, 0.31],
            [-0.28, 0.64, 0.31],
            [0.272, 0.49, 0.255],
            [0.335, 0.45, 0.235],
          ],
          [stoneShadow, stoneCap, stoneShadow, stone, stoneCap],
          stoneCap,
        );
        if (side === 1)
          post(
            t,
            0,
            [
              [-0.68, 0.6, 2.22],
              [-0.49, 0.6, 2.22],
            ],
            [stoneShadow],
            stoneCap,
          );
      }
    }
  }

  // Five stepped concrete piers carry crossheads, sole plates and bearing
  // pads. Their seats touch the underside of each flange on the actual grade.
  for (const t of [0.19, 0.34, 0.5, 0.66, 0.81]) {
    const d = depthAt(t),
      floor = WORLD_RADIUS - 0.65 - at(t, 0, 0).y;
    post(
      t,
      0,
      [
        [floor, 0.73, 0.9],
        [floor + 0.25, 0.73, 0.9],
        [floor + 0.39, 0.63, 0.76],
        [d - 0.69, 0.58, 0.69],
        [d - 0.51, 0.76, 1.32],
        [d - 0.29, 0.85, 2.45],
        [d - 0.185, 0.85, 2.53],
      ],
      [stoneShadow, stoneCap, stone, stone, stone, stoneCap],
      stoneCap,
    );
    for (const side of [-1, 1]) {
      const lane = side * 1.13;
      post(
        t,
        lane,
        [
          [d - 0.185, 0.36, 0.27],
          [d - 0.152, 0.36, 0.27],
          [d - 0.145, 0.28, 0.22],
        ],
        [joint, flange],
        paintFace,
      );
      post(
        t,
        lane,
        [
          [d - 0.145, 0.25, 0.2],
          [d - 0.059, 0.25, 0.2],
        ],
        [paintShadow],
        joint,
      );
      post(
        t,
        lane,
        [
          [d - 0.059, 0.34, 0.25],
          [d - 0.022, 0.34, 0.25],
        ],
        [flange],
        flange,
      );
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return geometry;
}
