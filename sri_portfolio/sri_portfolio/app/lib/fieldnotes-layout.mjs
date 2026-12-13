import { CubicBezierCurve, Vector2 } from "three";
import { binderyArcades, bookPress } from "./fieldnotes-bindery-site.mjs";
import { regions } from "./world-layout.mjs";
import { walkingRoutes, pathPose, pathSample, pathHalfWidth } from "./world-paths.mjs";
import { renderedSurfaceHeight } from "./terrain-geometry.mjs";

// One publishing garden. Paths, furniture, cameras and paving share these metres.
export const fieldnotesRoute = {
  west: -6.35,
  east: 5.15,
  south: -4.7,
  north: 5.45,
  loopWidth: 1.85,
  spurZ: 0.95,
  spurEnd: -3.72,
  spurWidth: 1.64,
  pavingStart: -7.88,
  bookstallEnd: -7.65,
};

export const fieldnotesSpawn = [0, -7.2];
// The lookout wall stands here; its bench sits just inside.
export const fieldnotesLookoutZ = 17.2;

export const fieldnotesCanopy = {
  x0: -5.15,
  x1: 0.25,
  zBack: 4.37,
  zFront: -0.25,
  thickness: 0.2,
};

export const fieldnotesWall = {
  x0: -5.02,
  x1: 0.12,
  z: 4.14,
  thickness: 0.18,
};

export const fieldnotesReturn = {
  x: -5.02,
  thickness: 0.16,
  z0: 2.3,
  z1: 4.06,
};

export const fieldnotesDesk = {
  x: -2.15,
  z: 3.46,
  hx: 0.7,
  hz: 0.34,
  top: 0.74,
};

// An open folio on the existing writing-table datum. u starts at the
// gutter, v at the visitor-facing edge. The rear pitches toward the lamp.
export const fieldnotesFolio = {
  x: -2.27,
  z: 3.43,
  halfWidth: 0.28,
  halfDepth: 0.205,
};
export function fieldnotesFolioPoint(side, u, v) {
  const page = fieldnotesFolio;
  const belly = Math.sin(Math.PI * u * 0.9) * 0.021;
  const curl = (side > 0 ? 0.026 : 0.011) * u ** 5 * (0.25 + 0.75 * v ** 3);
  return [
    page.x + side * (0.004 + u * page.halfWidth),
    fieldnotesDesk.top + 0.029 + 0.054 * v + belly + curl,
    page.z + (2 * v - 1) * page.halfDepth - 0.008 * u ** 3 * v,
  ];
}

export const fieldnotesChair = {
  x: -2.15,
  z: 2.5,
  hx: 0.26,
  back: 0.34,
  front: 0.24,
};

export const fieldnotesLoungeScale = 1;
export const fieldnotesTerraces = [
  { x: -2.45, z: 2.06, width: 5.4, depth: 4.62 },
  { x: 0.1, z: -2.12, width: 4.1, depth: 3.0 },
  { x: 3.55, z: 0.4, width: 1.34, depth: 2.05 },
];
export const fieldnotesWalkEntries = {
  writing: { point: [-5.7, 0.95], aim: [-3.72, 0.95] },
  socials: { point: [5.15, -1.8], aim: [5.15, 0.4] },
  collaborate: { point: [-2.7, -4.7], aim: [0.1, -4.7] },
};
export const fieldnotesLamp = { position: [2.65, 0.022, -2.12], scale: 0.72 };
export const fieldnotesDeskLamp = {
  base: [-1.62, 0.748, 3.5],
  bulb: [-1.73, 1.2, 3.43],
};

export const fieldnotesFire = { x: 0.1, z: -2.12, radius: 0.36, y: 0.031 };
export const fieldnotesLounge = [-1, 1].flatMap(side => [-1, 1].map(row => {
  const dx = side * 1.25, dz = row * 0.62;
  return { x: fieldnotesFire.x + dx, z: fieldnotesFire.z + dz,
    yaw: Math.atan2(-dx, -dz) };
}));

export const fieldnotesTable = {
  x: 0.1,
  z: -3.34,
  radius: 0.25,
  top: 0.5,
};

export const fieldnotesDisplay = {
  x: 3.25,
  z: 0.4,
  depth: 0.56,
  width: 1.5,
  plinth: 0.72,
  panelT: 0.05,
  panelH: 1.05,
};

export const fieldnotesBeds = [
  { x: -3.95, z: -1.8, w: 1.85, d: 2.4 },
  { x: 2.05, z: 3.2, w: 2.9, d: 1.35 },
];

// Scanned CC0 planting inside the two beds (model name, metres, scale).
// Footprints stay inside each bed's stone kerb.
export const fieldnotesPlants = [
  { kind: "shrub-sapling", x: -4.3, z: -2.6, s: 0.62, turn: 0.4 },
  { kind: "tropical-bush", x: -3.45, z: -2.2, s: 1.25, turn: 2.2 },
  { kind: "fern", x: -3.5, z: -0.95, s: 1.35, turn: 1.9 },
  { kind: "fern", x: -4.4, z: -1.05, s: 1.1, turn: 3.1 },
  { kind: "shrub-small", x: -4.05, z: -1.7, s: 2.2, turn: 0.9 },
  { kind: "shrub-sapling", x: 3.05, z: 3.25, s: 0.55, turn: 2.6 },
  { kind: "tropical-bush", x: 1.3, z: 3.2, s: 1.2, turn: 2.6 },
  { kind: "fern", x: 2.2, z: 3.3, s: 1.3, turn: 0.2 },
  { kind: "shrub-small", x: 2.25, z: 2.85, s: 2.1, turn: 1.4 },
  { kind: "fern", x: 1.05, z: 2.85, s: 0.95, turn: 2.8 },
];

const route = fieldnotesRoute;
export const fieldnotesPaths = [
  [[0, -8], [0, route.south], route.loopWidth],
  [[0, route.south], [route.west, route.south], route.loopWidth],
  [[route.west, route.south], [route.west, route.north], route.loopWidth],
  [[route.west, route.north], [route.east, route.north], route.loopWidth],
  [[route.east, route.north], [route.east, route.south], route.loopWidth],
  [[route.east, route.south], [0, route.south], route.loopWidth],
  [[route.west, route.spurZ], [route.spurEnd, route.spurZ], route.spurWidth],
  [[route.east, route.south], [route.east, route.bookstallEnd], route.loopWidth],
  // Out to the lookout bench at the sea edge.
  [[0, route.north], [0, fieldnotesLookoutZ - 1.6], 1.5],
];

let bridgeY;
export function fieldnotesBridgeY() {
  if (bridgeY !== undefined) return bridgeY;
  const future = regions.find((region) => region.id === "future");
  const crossing = walkingRoutes.find(
    (item) => item.from === "trail" && item.to === "future",
  );
  const point = pathPose(crossing, 1, 0, 0.115)
    .position.clone()
    .sub(future.center)
    .applyQuaternion(future.rotation.clone().invert());
  bridgeY = point.y;
  return bridgeY;
}

export function fieldnotesDeckHeight() {
  return fieldnotesBridgeY();
}

// A shallow weathering fall, visually a flat sandstone frame above the glass.
export function fieldnotesCanopyY(x, z) {
  return 3.24 + (z - fieldnotesCanopy.zFront) * 0.008;
}

export function fieldnotesColumnPoints() {
  const { x0, x1, zFront } = fieldnotesCanopy;
  return [x0 + 0.1, x1 - 0.1].map((x) => ({
    x,
    z: zFront + 0.1,
    size: 0.13,
  }));
}

// Wall/glass panels stop at this west entry, which is centred on the existing
// writing spur. The full path width (including shoulders) enters the studio.
export const fieldnotesStudio = {
  xWest: -5.02,
  xEast: 0.12,
  front: -0.12,
  back: 4.14,
  door: { z0: -0.04, z1: 2.05 },
  shelfBays: [
    [-4.84, -3.14],
    [-1.22, -0.02],
  ],
};

export function fieldnotesPathQuery(x, z) {
  let best = Infinity,
    width = route.loopWidth;
  for (const [a, b, segmentWidth] of fieldnotesPaths) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.min(
      1,
      Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / len2),
    );
    const distance = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
    if (distance < best) {
      best = distance;
      width = segmentWidth;
    }
  }
  return { distance: best, half: width / 2, width };
}

export function onFieldnotesPath(x, z, margin = 0) {
  const query = fieldnotesPathQuery(x, z);
  return query.distance <= query.half + margin;
}

export function fieldnotesFootHeight(x, z) {
  if (onFieldnotesPath(x, z, 0.04)) return fieldnotesDeckHeight() + 0.004;
  return renderedSurfaceHeight("future", x, z) + 0.031;
}

export function fieldnotesBridgeEdge(side) {
  const crossing = walkingRoutes.find((item) => item.to === "future");
  const future = regions.find((region) => region.id === "future");
  const point = pathSample(crossing, 1, side * pathHalfWidth(crossing, 1), .115)
    .position.sub(future.center).applyQuaternion(future.rotation.clone().invert());
  return [point.x, point.z];
}

// Turn only after reaching the garden. The east shoulder flares with the
// pedestrian's heading so the full lane clears the skew timber bearing.
export function fieldnotesEntryTurn() {
  const left = new Vector2(...fieldnotesBridgeEdge(-1));
  const right = new Vector2(...fieldnotesBridgeEdge(1));
  const start = left.clone().lerp(right, .5);
  const across = right.clone().sub(left).normalize();
  const forward = new Vector2(-across.y, across.x);
  const curve = new CubicBezierCurve(
    start, start.clone().addScaledVector(forward, 1.0), new Vector2(0, -6.55), new Vector2(0, -5.65),
  );
  return Array.from({ length: 17 }, (_, i) => {
    const t = i / 16;
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    const halfWidth = (left.distanceTo(right) * (1 - t) + fieldnotesRoute.loopWidth * t) / 2;
    const east = center.clone().addScaledVector(new Vector2(tangent.y, -tangent.x), halfWidth);
    return { center: center.toArray(), east: east.toArray() };
  });
}

// Match the oblique terminal bridge cross-section instead of a horizontal cap.
export function fieldnotesPavingStartAt(x) {
  const future = regions.find((region) => region.id === "future");
  const crossing = walkingRoutes.find((item) => item.to === "future");
  const forward = pathPose(crossing, 1)
    .forward.clone()
    .applyQuaternion(future.rotation.clone().invert());
  return route.pavingStart - (x * forward.x) / forward.z;
}

export function fieldnotesExpectsPaving(x, z) {
  if (!onFieldnotesPath(x, z, -0.05)) return false;
  if (
    z < fieldnotesPavingStartAt(x) + 0.04 &&
    Math.abs(x) < route.loopWidth / 2 + 0.08
  )
    return false;
  return true;
}

export function fieldnotesPathSamples(step = 0.4) {
  const samples = [];
  for (const [a, b, width] of fieldnotesPaths) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const length = Math.hypot(dx, dz) || 1;
    const count = Math.max(1, Math.ceil(length / step));
    const nx = -dz / length,
      nz = dx / length;
    for (let i = 0; i <= count; i++) {
      const x = a[0] + (dx * i) / count,
        z = a[1] + (dz * i) / count;
      for (const side of [-1, 0, 1]) {
        const offset = side * (width / 2 - 0.05);
        samples.push({ x: x + nx * offset, z: z + nz * offset });
      }
    }
  }
  return samples;
}

function footprint(x, z, yaw, hx, back, front) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const corners = [
    [-hx, -back],
    [hx, -back],
    [hx, front],
    [-hx, front],
  ].map(([lx, lz]) => [x + lx * c + lz * s, z - lx * s + lz * c]);
  const xs = corners.map((point) => point[0]),
    zs = corners.map((point) => point[1]);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}

export function fieldnotesDisplayFrame() {
  const display = fieldnotesDisplay;
  const y0 = display.plinth,
    y1 = display.plinth + display.panelH;
  return {
    plinth: {
      x: display.x,
      z: display.z,
      hx: display.depth / 2,
      hz: display.width / 2,
      hy: display.plinth / 2,
    },
    panel: {
      x: display.x + display.depth / 2 + display.panelT / 2,
      z: display.z,
      hx: display.panelT / 2,
      hz: display.width / 2 - 0.06,
      y: (y0 + y1) / 2,
      hy: (y1 - y0) / 2,
    },
  };
}

// The proof hangs from the back of the directory. Its lower edge naturally
// slopes away from the board. u runs right as seen from the reading terrace.
export function fieldnotesProofPoint(u, v, relief = 0) {
  const { panel } = fieldnotesDisplayFrame();
  const back = panel.x - panel.hx;
  const bottom = panel.y - panel.hy;
  return [back - 0.075 + 0.038 * v - relief, bottom + 0.12 + 0.79 * v,
    panel.z + (u - 0.5) * 1.16];
}

export function fieldnotesSignPoses() {
  const frame = fieldnotesDisplayFrame();
  const wallSouth = fieldnotesWall.z - fieldnotesWall.thickness / 2;
  const cardZ = fieldnotesTable.z - 0.22;
  return {
    writing: {
      position: [fieldnotesDesk.x, 1.64, wallSouth - 0.014],
      rotation: [0, Math.PI, 0],
      normal: [0, 0, -1],
      size: [1.46, 0.58],
      title: "Field notes by Sri",
      subtitle: "AI ENGINEERING · NOTES & IDEAS",
      accent: "#c6b39a",
    },
    socials: {
      position: [
        frame.panel.x + frame.panel.hx + 0.012,
        frame.panel.y,
        frame.panel.z,
      ],
      rotation: [0, Math.PI / 2, 0],
      normal: [1, 0, 0],
      size: [1.2, 0.72],
      title: "Elsewhere, together.",
      subtitle: "LINKEDIN · GITHUB · SAY HELLO",
      accent: "#8aa399",
    },
    collaborate: {
      position: [fieldnotesTable.x, 0.74, cardZ - 0.01 - 0.014],
      rotation: [0, Math.PI, 0],
      normal: [0, 0, -1],
      size: [0.46, 0.28],
      title: "Say hello.",
      subtitle: "LET’S MAKE SOMETHING",
      accent: "#c6b39a",
    },
  };
}

export function fieldnotesObstacles() {
  const room = fieldnotesStudio;
  const boxes = [
    {
      minX: room.xWest,
      maxX: room.xEast,
      minZ: room.front - 0.04,
      maxZ: room.front + 0.04,
    },
    {
      minX: room.xEast - 0.04,
      maxX: room.xEast + 0.04,
      minZ: room.front,
      maxZ: room.back,
    },
    {
      minX: room.xWest - 0.04,
      maxX: room.xWest + 0.04,
      minZ: room.door.z1,
      maxZ: room.back,
    },
    ...room.shelfBays.map(([minX, maxX]) => ({
      minX,
      maxX,
      minZ: 3.5,
      maxZ: 4.08,
    })),
    footprint(
      fieldnotesDesk.x,
      fieldnotesDesk.z,
      0,
      fieldnotesDesk.hx,
      fieldnotesDesk.hz,
      fieldnotesDesk.hz,
    ),
    footprint(
      fieldnotesChair.x,
      fieldnotesChair.z,
      0,
      fieldnotesChair.hx,
      fieldnotesChair.back,
      fieldnotesChair.front,
    ),
    {
      minX: fieldnotesWall.x0,
      maxX: fieldnotesWall.x1,
      minZ: fieldnotesWall.z - fieldnotesWall.thickness / 2,
      maxZ: fieldnotesWall.z + fieldnotesWall.thickness / 2,
    },
    {
      minX: fieldnotesReturn.x - fieldnotesReturn.thickness / 2,
      maxX: fieldnotesReturn.x + fieldnotesReturn.thickness / 2,
      minZ: fieldnotesReturn.z0,
      maxZ: fieldnotesReturn.z1,
    },
  ];
  for(const row of binderyArcades)
    for(const x of row.posts)boxes.push(footprint(x,row.z,0,.14,.14,.14));
  boxes.push(footprint(bookPress.x,bookPress.z,0,.37,.255,.255));
  boxes.push(footprint(bookPress.operator[0],bookPress.operator[2],Math.PI,.29,.14,.19));
  for (const seat of fieldnotesLounge)
    boxes.push(
      footprint(
        seat.x,
        seat.z,
        seat.yaw,
        0.37 * fieldnotesLoungeScale,
        0.46 * fieldnotesLoungeScale,
        0.46 * fieldnotesLoungeScale,
      ),
    );
  for (const column of fieldnotesColumnPoints())
    boxes.push({
      minX: column.x - 0.12,
      maxX: column.x + 0.12,
      minZ: column.z - 0.12,
      maxZ: column.z + 0.12,
    });
  const frame = fieldnotesDisplayFrame();
  boxes.push({
    minX: frame.plinth.x - frame.plinth.hx,
    maxX: frame.panel.x + frame.panel.hx,
    minZ: frame.plinth.z - frame.plinth.hz,
    maxZ: frame.plinth.z + frame.plinth.hz,
  });
  return {
    boxes,
    circles: [
      fieldnotesTable,
      fieldnotesFire,
      {
        x: fieldnotesLamp.position[0],
        z: fieldnotesLamp.position[2],
        radius: 0.21,
      },
      ...fieldnotesPlants.map((plant) => ({
        x: plant.x,
        z: plant.z,
        radius: plant.r,
      })),
    ],
  };
}

export function fieldnotesBlocks(x, z, pad = 0.03) {
  const { boxes, circles } = fieldnotesObstacles();
  for (const box of boxes)
    if (
      x >= box.minX - pad &&
      x <= box.maxX + pad &&
      z >= box.minZ - pad &&
      z <= box.maxZ + pad
    )
      return true;
  for (const circle of circles)
    if (Math.hypot(x - circle.x, z - circle.z) <= circle.radius + pad)
      return true;
  return false;
}

export const fieldnotesArrival = {
  // From the paved turn, look along the occupied print shop toward the bay.
  position: [3.70, 1.80, -4.42], target: [8.30, 1.60, -8.55], fov: 62,
  // From the bend, the cypress and the working vat share the open shopfront.
  portrait: { position: [3.65, 1.78, -3.97], target: [7.23, 1.85, -9.56], fov: 94 },
};

export const fieldnotesOverview = {
  position: [-27, 25, -40],
  target: [-7, 3, 5],
  fov: 48,
  portrait: { position: [-5, 15, -27], target: [0, 0.8, -1.2], fov: 56 },
};

export const fieldnotesCameras = {
  socials: {
    position: [6.9, 2.05, 1.6],
    target: [3.45, 1.15, 0.4],
    portrait: { position: [7.3, 2.7, 2.5], target: [3.4, 1.05, 0.4] },
  },
  writing: {
    position: [-2.25, 1.86, -2.1],
    target: [-2.45, 1.28, 3.5],
    fov: 46,
    portrait: { position: [-2.35, 1.93, -4.45], target: [-2.45, 1.38, 3.5], fov: 75 },
  },
  collaborate: {
    position: [-1.8, 3.1, -8.7],
    target: [0.1, 1, -2.12],
    fov: 50,
    portrait: { position: [-1, 3.3, -11.2], target: [0.1, 1, -2.12], fov: 56 },
  },
};

export const fieldnotesStreet = [
  { label: "The publishing garden", point: [0, -6.2], look: [-0.4, 1.2] },
  { label: "Along the bindery", point: [-6.35, -0.2], look: [-2.2, 2.5] },
  { label: "A place to write", point: [-4.9, 0.95], look: [-2.15, 2.8] },
  { label: "Pull up a chair", point: [0.1, -4.7], look: [0.1, -2.12] },
  { label: "Say hello", point: [5.15, 0.4], look: [3.25, 0.4] },
];

export const fieldnotesMaterialNames = [
  "stone",
  "timber",
  "charcoal",
  "copper",
  "ivory",
  "garden",
  "paving",
  "glass",
];
