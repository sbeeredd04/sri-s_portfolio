import {
  Vector3,
  Quaternion,
  CatmullRomCurve3,
  MathUtils,
  BufferGeometry,
  Float32BufferAttribute,
  Color,
} from "three";
import { worldPoint, WORLD_RADIUS } from "./world-layout.mjs";
import { outThereEntry } from "./out-there-walk-runtime.mjs";
import { afterHoursLandingApron } from "./afterhours-landing-walk.mjs";

const westApron = afterHoursLandingApron.outline.map(([x, z]) =>
  worldPoint("court", [x, afterHoursLandingApron.height, z]));
function outlineSides(outline) {
  return outline.map((a, i) => {
    const b = outline[(i + 1) % outline.length];
    return (x, z) => (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
  });
}
const westApronSides = outlineSides(westApron);

// Keep the part of each triangle outside a convex deck or landing footprint.
function trimPaving(sides, indices, positions, colors, finish, lateral, triangle) {
  const distance = (side, index) => side(positions[index * 3], positions[index * 3 + 2]);
  if (sides.some((side) => triangle.every((index) => distance(side, index) <= 0))) {
    indices.push(...triangle);
    return;
  }
  let remaining = triangle;
  for (const side of sides) {
    const inside = [], outside = [];
    for (let i = 0; i < remaining.length; i++) {
      const a = remaining[i], b = remaining[(i + 1) % remaining.length];
      const da = distance(side, a), db = distance(side, b);
      (da >= 0 ? inside : outside).push(a);
      if ((da >= 0) === (db >= 0)) continue;
      const t = da / (da - db), cut = positions.length / 3;
      for (const buffer of [positions, colors])
        for (let j = 0; j < 3; j++)
          buffer.push(MathUtils.lerp(buffer[a * 3 + j], buffer[b * 3 + j], t));
      for (let j = 0; j < 4; j++)
        finish.push(MathUtils.lerp(finish[a * 4 + j], finish[b * 4 + j], t));
      lateral.push(MathUtils.lerp(lateral[a], lateral[b], t));
      inside.push(cut);
      outside.push(cut);
    }
    for (let i = 1; i + 1 < outside.length; i++)
      indices.push(outside[0], outside[i], outside[i + 1]);
    remaining = inside;
    if (remaining.length < 3) break;
  }
}

export const connections = [
  ["studio", "court", [61.4, 2.63, 30], [-40.5, 2.821, 12.3]],
  // The red span joins the working waterfront to the After hours west landing.
  ["projects", "court", [37, 2.224, -38], [-40.5, 2.821, 12.3]],
  ["trail", "projects", outThereEntry, [-44, 2.2, -34]],
  ["trail", "future", outThereEntry, [0, 0.1149818314670128, -8]],
  ["court", "entertainment", [24, 2.8, 13], [24, 2.8, 7]],
];

// The coast shader and the rendered causeway share the same shoulder widths.
export const causeway = { solidHalfWidth: 1.75, shoreHalfWidth: 3.0 };
// Made branches from the existing south-water approach. One physical trunk
// serves both destinations, instead of laying two almost-coincident decks.
const trailApproach = new CatmullRomCurve3([
  worldPoint("trail", outThereEntry),
  ...[[-126,4.05,25],[-132,4.2,34],[-130,3.9,49]].map(([x,y,z]) => new Vector3(x,WORLD_RADIUS+y,z)),
  worldPoint("future", connections.find(([a,b]) => a === "trail" && b === "future")[3]),
]);
export const walkingRoutes = connections.map(
  ([from, to, startLocal, endLocal]) => {
    const branches = from === "trail" && to === "projects";
    const startPoint = branches ? trailApproach.getPointAt(.20) : worldPoint(from, startLocal);
    const endPoint = worldPoint(to, endLocal);
    const start = startPoint.clone().normalize();
    const end = endPoint.clone().normalize();
    const turns = {
      "trail:projects": [[-120, 4.1, 43], [-80, 4.1, 40], [-46, 3.6, 25], [-36.9, 3.2, 26.3], [-36.8, 2.9, 30.2]],
      "trail:future": [[-126, 4.05, 25], [-132, 4.2, 34], [-130, 3.9, 49]],
    }[`${from}:${to}`] ?? [];
    const pts = [
      startPoint,
      ...turns.map(([x, y, z]) => new Vector3(x, WORLD_RADIUS + y, z)),
      endPoint,
    ];
    const curve = from === "trail" && to === "future" ? trailApproach : new CatmullRomCurve3(pts);
    return {
      from,
      to,
      joinsRoute: branches ? { from: "trail", to: "future", t: .20 } : null,
      start,
      end,
      startPoint,
      endPoint,
      curve,
      authored: from === "court" && to === "entertainment",
      turn: new Quaternion().setFromUnitVectors(start, end),
      axis: new Vector3().crossVectors(start, end).normalize(),
      length: curve.getLength(),
    };
  },
);

export const bayCrossing = {
  from: "projects",
  to: "court",
  start: 0.17,
  end: 0.87,
  towers: [0.32, 0.70],
  halfWidth: 1.4,
};
export function isBayCrossing(route) {
  return route.from === bayCrossing.from && route.to === bayCrossing.to;
}
export function crossingLift(route, t) {
  return isBayCrossing(route)
    ? 3.2 *
        MathUtils.smoothstep(t, 0, 0.36) *
        (1 - MathUtils.smoothstep(t, 0.64, 1))
    : route.to === "court"
      ? 1.5 * Math.sin(Math.PI * t) ** 2
      : 0;
}

export function pathSample(route, t, lane = 0, lift = 0.08) {
  const normal = new Vector3(0, 1, 0);
  const position = route.curve.getPointAt(t);
  const tangent = route.curve.getTangentAt(t);
  const side = new Vector3().crossVectors(normal, tangent).normalize();
  position.addScaledVector(side, lane);
  position.y +=
    crossingLift(route, t) + lift - (route.authored ? 0.093 : 0.115);
  return { position, normal };
}
export function pathHalfWidth(route, t) {
  return (
    0.95 +
    (isBayCrossing(route)
      ? (bayCrossing.halfWidth - 0.95) *
        MathUtils.smoothstep(t, 0, bayCrossing.start) *
        (1 - MathUtils.smoothstep(t, bayCrossing.end, 0.92))
      : 0)
  );
}
export function pathPose(route, t, lane = 0, lift = 0.08) {
  const sample = pathSample(route, t, lane, lift);
  const next = pathSample(route, Math.min(1, t + 0.001), lane, lift);
  const previous = pathSample(route, Math.max(0, t - 0.001), lane, lift);
  const forward = next.position.sub(previous.position).normalize();
  const right = new Vector3().crossVectors(sample.normal, forward).normalize();
  const up = new Vector3().crossVectors(forward, right).normalize();
  return { ...sample, forward, right, up };
}

// Match the actual outer rows of the trunk mesh around the branch joint.
const timberTrunk = walkingRoutes.find((route) => route.curve === trailApproach);
const trunkSteps = Math.ceil(timberTrunk.length / 0.72);
const forkRow = Math.floor(trunkSteps * 0.20);
const trunkEdge = (row, side) => pathSample(timberTrunk, row / trunkSteps, side * 1.005).position;
const forkFootprints = Array.from({ length: 12 }, (_, offset) => {
  const row = forkRow + offset - 5;
  return outlineSides([
    trunkEdge(row, 1), trunkEdge(row + 1, 1),
    trunkEdge(row + 1, -1), trunkEdge(row, -1),
  ]);
});

const timberRoutes = walkingRoutes.filter(({ from }) => from === "trail");

function projectedBounds(points) {
  return {
    minX: Math.min(...points.map((point) => point.x)),
    maxX: Math.max(...points.map((point) => point.x)),
    minZ: Math.min(...points.map((point) => point.z)),
    maxZ: Math.max(...points.map((point) => point.z)),
  };
}

function deckPanels(route, allowance = 0) {
  const rows = Math.ceil(route.length / 0.72);
  return Array.from({ length: rows }, (_, row) => {
    const a = row / rows;
    const b = (row + 1) / rows;
    const half = pathHalfWidth(route, a) + allowance;
    const points = [
      pathSample(route, a, half).position,
      pathSample(route, b, half).position,
      pathSample(route, b, -half).position,
      pathSample(route, a, -half).position,
    ];
    return { points, ...projectedBounds(points) };
  });
}

function overlapsPanel(a, b) {
  if (a.maxX <= b.minX || b.maxX <= a.minX || a.maxZ <= b.minZ || b.maxZ <= a.minZ) return false;
  // Separate the remaining convex footprints along their edge normals.
  const separated = (x, z) => {
    const first = a.points.map((p) => p.x * x + p.z * z);
    const second = b.points.map((p) => p.x * x + p.z * z);
    return Math.max(...first) <= Math.min(...second) ||
      Math.max(...second) <= Math.min(...first);
  };
  return ![a.points, b.points].some((polygon) => polygon.some((point, i) => {
    const next = polygon[(i + 1) % polygon.length];
    return separated(next.z - point.z, point.x - next.x);
  }));
}

function timberGuardrailPlacements(route) {
  const own = deckPanels(route);
  const other = deckPanels(timberRoutes.find((candidate) => candidate !== route), 0.055);
  const globalUp = new Vector3(0, 1, 0);
  const widths = { post: 0.105, rail: 0.09, sill: 0.22 };
  const result = [];
  // The destination paving and trail entry stay open for visitors to turn.
  const start = route.joinsRoute ? 0 : 3.8;
  const end = route.length - (route.to === "future" ? 6.5 : 9);
  const bays = Math.ceil((end - start) / 2.45);
  for (const side of [-1, 1]) {
    const usedPosts = new Set();
    const at = (row, inset = 0) =>
      pathSample(route, (start + row / bays * (end - start)) / route.length,
        side * (1.035 + inset), 0.115).position;
    const beam = (a, b, height, width, depth) => {
      const forward = b.clone().sub(a).normalize();
      const right = globalUp.clone().cross(forward).normalize();
      const up = forward.clone().cross(right);
      return { position: a.clone().lerp(b, 0.5).addScaledVector(globalUp, height),
        right, up, forward, size: [width, depth, a.distanceTo(b)] };
    };
    const post = (row) => {
      const position = at(row).addScaledVector(globalUp, 0.452);
      const forward = route.curve.getTangentAt((start + row / bays * (end - start)) / route.length).setY(0).normalize();
      const right = globalUp.clone().cross(forward).normalize();
      return { position, right, up: globalUp, forward, size: [widths.post, 1.06, widths.post] };
    };
    const clears = (placement, panels) => {
      const points = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) =>
        placement.position.clone()
          .addScaledVector(placement.right, x * placement.size[0] / 2)
          .addScaledVector(placement.forward, z * placement.size[2] / 2));
      const footprint = { points, ...projectedBounds(points) };
      return !panels.some((panel) => overlapsPanel(footprint, panel));
    };
    const addBay = (row, next, divisions = 0) => {
      const a = at(row), b = at(next);
      const aPost = post(row), bPost = post(next);
      const upper = beam(a, b, 0.938, widths.rail, 0.095);
      const sill = beam(at(row, -0.012), at(next, -0.012), -0.147, widths.sill, 0.165);
      if (![upper, aPost, bPost].every((piece) => clears(piece, own)) ||
          ![sill, aPost, bPost].every((piece) => clears(piece, other))) {
        // Keep curving edges supported and stop the rails exactly where the
        // sibling route opens. A short bay can fit where a long chord cannot.
        if (divisions < 2) {
          const middle = (row + next) / 2;
          addBay(row, middle, divisions + 1);
          addBay(middle, next, divisions + 1);
        }
        return;
      }
      const lower = beam(a, b, 0.472, 0.065, 0.075);
      for (const [index, placement] of [[row, aPost], [next, bPost]]) {
        if (usedPosts.has(index)) continue;
        usedPosts.add(index);
        result.push({ ...placement, guard: "post", route: route.to });
      }
      for (const [guard, piece] of [["sill", sill], ["upper", upper], ["lower", lower]])
        result.push({ ...piece, guard, route: route.to });
    };
    for (let i = 0; i < bays; i++) addBay(i, i + 1);
  }
  return result;
}

// The timber frame bears on the shore just before the Fieldnotes garden.
export const fieldnotesBearingLength = 2.05;
// The right bank recedes sharply at the garden. Skew the face so both ends
// sit on the measured shoreline instead of leaving a masonry wing over water.
export function fieldnotesBearingDepth(lane) {
  return MathUtils.lerp(fieldnotesBearingLength, .42, MathUtils.clamp((lane + 1.02) / 2.04, 0, 1));
}
function addFieldnotesBearing(route, positions, colors, finish, indices, lateral) {
  const stone = new Color("#a39a85");
  const coping = new Color("#d1c5aa");
  function quad(a, b, c, d, tone) {
    const start = positions.length / 3;
    for (const vertex of [a, b, c, d]) {
      positions.push(vertex.x, vertex.y, vertex.z);
      colors.push(tone.r, tone.g, tone.b);
      finish.push(0, 0, 0, 0);
      lateral.push(0);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  // Sections run from the seaward face to the terrace. The abutment sits
  // under the ribbon, with two splayed cheeks carrying its cut stone coping.
  const row = (distance, lane, height) => pathSample(route,
    1 - distance / fieldnotesBearingLength * fieldnotesBearingDepth(lane) / route.length, lane, .115 + height).position;
  function block(rows, tone) {
    const sections = rows.map(([distance, left, right, bottom, top]) => [
      row(distance, left, bottom), row(distance, left, top),
      row(distance, right, top), row(distance, right, bottom),
    ]);
    const [sea, land] = sections;
    quad(...sea, tone);
    quad(...land.slice().reverse(), tone);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(sea[i], land[i], land[j], sea[j], tone);
    }
  }
  // At the shore the springing is below the decoded bluff and meadow. The
  // top meets the deck bevel; no second walking plane competes with it.
  block([[fieldnotesBearingLength, -1.32, 1.32, -.55, -.069],
         [0, -1.49, 1.49, -.38, -.069]], stone);
  for (const sign of [-1, 1]) {
    const span = (inner, outer) => sign < 0 ? [-outer, -inner] : [inner, outer];
    const sea = span(1.017, 1.32), land = span(1.15, 1.49);
    block([[fieldnotesBearingLength, ...sea, -.069, .42], [0, ...land, -.069, .15]], stone);
    block([[fieldnotesBearingLength, ...sea, .42, .50], [0, ...land, .15, .23]], coping);
  }
}

// A continuous bevelled surface following the exact navigation curve.
// Four across the top keeps each triangle small without stacked tile boxes.
export function worldPavingGeometry(routes = walkingRoutes, timberLights = []) {
  const lateral = [];
  const positions = [],
    colors = [],
    finish = [],
    indices = [];
  const color = new Color("#b7a48b"),
    edge = new Color("#9d8d77"),
    bridgeDeck = new Color("#929798"),
    bridgeCurb = new Color("#6a7072");
  const joinedTimber = routes.includes(timberTrunk);
  for (const route of routes) {
    if (route.authored) continue;
    const harbor = route.from === "studio" && route.to === "court";
    const timber = route.from === "trail";
    const deckOffset = route.joinsRoute ? trailApproach.getLength() * route.joinsRoute.t : 0;
    const steps = Math.ceil(route.length / 0.72);
    const origin = positions.length / 3;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        half = pathHalfWidth(route, t);
      const deckBlend = isBayCrossing(route)
        ? MathUtils.smoothstep(t, bayCrossing.start, bayCrossing.start + .035) *
          (1 - MathUtils.smoothstep(t, bayCrossing.end - .035, bayCrossing.end))
        : 0;
      const harborBlend = harbor ? MathUtils.smoothstep(t, 0.10, 0.16) *
        (1 - MathUtils.smoothstep(t, 0.84, 0.90)) : 0;
      // The first sill touches the mineral tread at the forest landing.
      // Carry the same crosswise, weathered fir boards across that raised approach.
      const timberBlend = timber
        ? (route.to === "future" ? 1 : 1 - MathUtils.smoothstep(t, 0.84, 0.98))
        : 0;
      const rows = [
        [-half - 0.055, 0.048],
        [-half, 0.115],
        [-half * 0.34, 0.116],
        [half * 0.34, 0.116],
        [half, 0.115],
        [half + 0.055, 0.048],
      ];
      rows.forEach(([lane, lift], j) => {
        const p = pathSample(route, t, lane, lift).position;
        positions.push(p.x, p.y, p.z);
        const remaining = (1 - t) * route.length;
        const shore = route.to === "future" ? fieldnotesBearingDepth(lane) : 0;
        const plank = shore ? timberBlend * MathUtils.smoothstep(remaining, shore - .35, shore) : timberBlend;
        lateral.push(lane);
        finish.push(deckOffset + t * route.length, harborBlend, plank, deckBlend);
        const outer = j === 0 || j === 5;
        const c = (outer ? edge : color)
          .clone()
          .lerp(outer ? bridgeCurb : bridgeDeck, deckBlend)
          .multiplyScalar(0.98 + 0.02 * Math.sin(i * 0.41 + j * 1.2));
        colors.push(c.r, c.g, c.b);
      });
    }
    for (let i = 0; i < steps; i++) {
      for (let j = 0; j < 5; j++) {
        const a = origin + i * 6 + j,
          b = a + 1,
          c = a + 6,
          d = c + 1;
        if (route.to === "court" && i >= steps - 10) {
          trimPaving(westApronSides, indices, positions, colors, finish, lateral, [a, c, b]);
          trimPaving(westApronSides, indices, positions, colors, finish, lateral, [b, c, d]);
        } else if (joinedTimber && route.joinsRoute && i < 6) {
          let pieces = [a, c, b, b, c, d];
          for (const footprint of forkFootprints) {
            const outside = [];
            for (let k = 0; k < pieces.length; k += 3)
              trimPaving(footprint, outside, positions, colors, finish, lateral, pieces.slice(k, k + 3));
            pieces = outside;
          }
          indices.push(...pieces);
        } else indices.push(a, c, b, b, c, d);
      }
    }
  }
  if (routes.includes(timberTrunk)) addFieldnotesBearing(timberTrunk, positions, colors, finish, indices, lateral);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.setAttribute("deckLane", new Float32BufferAttribute(lateral, 1));
  g.setAttribute("deckFinish", new Float32BufferAttribute(finish, 4));
  const spill = new Float32Array(positions.length / 3);
  if (timberLights.length) {
    for (let i = 0; i < spill.length; i++) {
      const timber = finish[i * 4 + 2];
      if (!timber) continue;
      for (const lamp of timberLights) {
        const distance = Math.hypot(positions[i * 3] - lamp.x, positions[i * 3 + 2] - lamp.z);
        spill[i] = Math.max(spill[i], timber * (1 - MathUtils.smoothstep(distance, 0, 3.1)));
      }
    }
  }
  g.setAttribute("deckSpill", new Float32BufferAttribute(spill, 1));
  g.setIndex(indices);
  // Arc offset side points have the same up orientation as pathPose.
  g.computeVertexNormals();
  return g;
}

// The same slab, curb and lamp footprints drive rendering and clearance checks.
export function walkwayPlacements() {
  const tiles = [],
    edge = [],
    posts = [],
    lamps = [],
    footings = [];
  const piers = [];
  const trestles = [];
  function placeLamp(pose, boardwalk = false) {
    const raised = (height, size) => ({
      ...pose,
      position: pose.position.clone().addScaledVector(pose.up, height),
      size,
    });
    footings.push({ ...raised(0.035, [0.3, 0.07, 0.3]), boardwalk });
    posts.push(raised(0.48, [0.12, 0.9, 0.12]));
    lamps.push(raised(0.87, [0.135, 0.15, 0.135]));
    posts.push(raised(0.97, [0.19, 0.055, 0.19]));
  }
  for (const route of walkingRoutes) {
    if (route.authored) continue;
    const count = Math.ceil(route.length / 0.85);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const pose = pathPose(route, t);
      const before = pathPose(route, i / count).position;
      const after = pathPose(route, (i + 1) / count).position;
      const length = before.distanceTo(after);
      const halfWidth = pathHalfWidth(route, t);
      tiles.push({
        ...pose,
        size: [halfWidth * 2, 0.07, Math.max(0.1, length - 0.035)],
      });
      for (const side of [-1, 1]) {
        edge.push({
          ...pathPose(route, t, side * (halfWidth + 0.08), 0.06),
          size: [0.13, 0.14, length - 0.018],
        });
      }
    }
    const countLamps = route.from === "trail" ? 0 : Math.max(2, Math.floor(route.length / 9));
    for (let i = 0; i < countLamps; i++) {
      const t = (i + 0.5) / countLamps;
      if (
        isBayCrossing(route) &&
        t >= bayCrossing.start &&
        t <= bayCrossing.end
      )
        continue;
      placeLamp(pathPose(route, t, (i % 2 ? -1 : 1) * (pathHalfWidth(route, t) + 0.47), 0.04));
    }
    const countPiers=Math.max(1,Math.ceil(route.length/7.2));
    for(let i=0;i<countPiers;i++){
      const t=(i+.5)/countPiers;
      if((route.from === "studio" && route.to === "court") || t<.12||t>.90||(isBayCrossing(route)&&t>bayCrossing.start&&t<bayCrossing.end))continue;
      const pose=pathPose(route,t);
      const length=Math.max(.2,pose.position.y-WORLD_RADIUS+.65);
      if (route.from === "trail") {
        const forward = pose.forward.clone().setY(0).normalize();
        const right = new Vector3().crossVectors(pose.normal, forward);
        const timber = (lane, drop, size) => ({
          position: pose.position.clone().addScaledVector(right, lane).addScaledVector(pose.normal, -drop),
          right,
          up: pose.normal,
          forward,
          size,
        });
        const lit = i % 2 === 0;
        const side = i % 4 === 0 ? 1 : -1;
        const cap = timber(lit ? side * 0.19 : 0, 0.14, [lit ? 2.54 : 2.16, 0.25, lit ? 0.40 : 0.30]);
        trestles.push(cap);
        if (lit) {
          const mount = timber(side * 1.24, 0.015, []);
          placeLamp(mount, true);
        }
        for (const side of [-1, 1]) {
          trestles.push(timber(side * 0.59, (length + 0.24) / 2, [0.24, length - 0.24, 0.26]));
        }
        trestles.push(timber(0, 0.76, [1.56, 0.16, 0.24]));
        continue;
      }
      piers.push({...pose,position:pose.position.clone().add(new Vector3(0,-length/2,0)),right:new Vector3(1,0,0),up:new Vector3(0,1,0),forward:new Vector3(0,0,1),size:[.72,length,.72]});
    }
  }
  const guards = timberRoutes.flatMap(timberGuardrailPlacements);
  return { tiles, edge, posts, lamps, footings, piers, trestles, guards };
}
