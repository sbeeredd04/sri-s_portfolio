import {
  Color,
  Float32BufferAttribute,
  CylinderGeometry,
  Vector3,
  Quaternion,
} from "three";
import { roundedBox } from "./model-geometry.mjs";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  foundryActivityFloor,
  advanceFoundryClock,
} from "./foundry-activities.mjs";

export { advanceFoundryClock as advanceRobotClock };
export const foundryRobotFloor = foundryActivityFloor;
// Campus-local metres, aligned with the exported Agentex receiving shelf.
export const agentexReceiving = {
  floor: 2.234,
  shelfTop: 2.93,
  shelfFront: -18,
  caseCenter: -18.24,
  dock: [-3.34, -17.23],
  standby: [-3.34, -15.55],
};
export const foundryRobots = [
  {
    id: "receiving-courier",
    kind: "service",
    floor: agentexReceiving.floor,
    route: [agentexReceiving.dock, agentexReceiving.standby],
    radius: 0.69,
    height: 1.08,
  },
  {
    id: "wayfinding-automaton",
    kind: "protocol",
    position: [7, 15],
    yaw: -Math.PI / 2,
    radius: 0.92,
    height: 1.84,
  },
];
export const robotSurfaces = {
  case: { vertexColors: true, roughness: 0.72 },
  cream: { color: "#e5e0cc", roughness: 0.63, metalness: 0.18 },
  teal: { color: "#31736c", roughness: 0.51, metalness: 0.22 },
  joint: { color: "#283439", roughness: 0.6, metalness: 0.4 },
  orange: { color: "#bd5736", roughness: 0.47, metalness: 0.26 },
  lens: {
    color: "#8ac8d5",
    emissive: "#4ca4b6",
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.25,
  },
};
const smooth = (t) => t * t * (3 - 2 * t);
export function foundryRobotAt(robot, time) {
  if (robot.kind === "service") {
    // A reusable equipment case stays on the receiving lip while the trolley
    // backs away, then comes back aboard. The empty trolley never carries a
    // parcel that is meant to be resting on the shelf.
    const { dock, standby, caseCenter, shelfFront } = agentexReceiving;
    const cycle = time % 42;
    const step = (start, end) => smooth(Math.min(1, Math.max(0, (cycle - start) / (end - start))));
    const retreat = step(5, 12) - step(15, 22) + step(26, 33) - step(35, 42);
    const z = dock[1] + (standby[1] - dock[1]) * retreat;
    const transfer = step(0, 3) - step(23, 26);
    const reach = step(0, 1.2) - step(3.6, 5) + step(22, 23) - step(25.4, 26);
    return {
      position: [dock[0], z],
      yaw: Math.PI,
      headYaw: 0.24 * Math.sin(time * 0.8),
      armAngle: 0,
      caseOffset: 0.035 + transfer * (z - caseCenter - 0.035),
      railLength: 0.32 + reach * (dock[1] - shelfFront - 0.32 - 0.004),
    };
  }
  const cycle = time % 14;
  const gesture =
    smooth(Math.min(1, Math.max(0, (cycle - 2) / 1.4))) *
    smooth(Math.min(1, Math.max(0, (7 - cycle) / 1.4)));
  return {
    position: robot.position,
    yaw: robot.yaw,
    headYaw: Math.sin(time * 0.45) * 0.18,
    armAngle: gesture * (0.9 + Math.sin(time * 2) * 0.06),
  };
}

// Low-segment, rounded silhouettes with material-grouped geometry. The only
// articulated pieces are the sensor and the wayfinder’s semaphore.
export function buildFoundryRobot(kind) {
  const groups = new Map();
  function put(
    part,
    tone,
    g,
    position = [0, 0, 0],
    scale = [1, 1, 1],
    quaternion,
  ) {
    g.scale(...scale);
    if (quaternion) g.applyQuaternion(quaternion);
    g.translate(...position);
    const key = part + ":" + tone;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(g);
  }
  const box = (part, tone, position, size, radius = .035) =>
    put(part, tone, roundedBox(size, radius, 1), position);
  const tube = (part, tone, a, b, ra, rb = ra, segments = 10) => {
    const start = new Vector3(...a),
      end = new Vector3(...b),
      direction = end.clone().sub(start);
    put(
      part,
      tone,
      new CylinderGeometry(rb, ra, direction.length(), segments, 1),
      start.clone().add(end).multiplyScalar(0.5).toArray(),
      [1, 1, 1],
      new Quaternion().setFromUnitVectors(
        new Vector3(0, 1, 0),
        direction.normalize(),
      ),
    );
  };
  if (kind === "service") {
    // A low freight trolley with four wheel contacts and a rotating sensor.
    box("body", "orange", [0, .38, 0], [.65, .37, .78], .07);
    box("body", "cream", [0, .60, -.06], [.59, .12, .61], .025);
    box("body", "joint", [0, .21, 0], [.62, .13, .75]);
    for (const x of [-.33, .33])
      for (const z of [-.27, .27]) {
        tube("body", "joint", [x-.065,.115,z],[x+.065,.115,z],.115,.115,12);
        tube("body", "teal", [x-.071,.115,z],[x+.071,.115,z],.061,.061,10);
      }
    box("body", "joint", [0, .37, .40], [.49, .10, .045]);
    box("body", "lens", [0, .46, .40], [.31, .042, .025], .012);
    const deck = agentexReceiving.shelfTop - agentexReceiving.floor;
    box("body", "joint", [0, (deck + .66) / 2, .035], [.49, deck - .66, .49], .008);
    // The sensor lives behind the case, leaving the entire transfer width clear.
    tube("body", "joint", [0,.63,-.29],[0,.78,-.29],.045);
    for (const x of [-.14, .14])
      box("rail", "joint", [x, deck - .016, .5], [.06,.032,1], .008);
    function casePiece(color, at, size, radius) {
      const geometry = roundedBox(size, radius, 1);
      const rgb = new Color(color).toArray();
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) colors.set(rgb, i);
      geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
      put("case", "case", geometry, at);
    }
    casePiece("#325459", [0,deck+.118,0], [.41,.236,.31], .025);
    casePiece("#eadac0", [0,deck+.246,0], [.418,.028,.32], .009);
    for (const x of [-.145,.145])
      casePiece("#ce794a", [x,deck+.224,-.158], [.036,.065,.012], .004);
    box("head", "teal", [0,.045,0], [.23,.14,.17]);
    box("head", "lens", [0,.045,.087], [.14,.044,.018], .008);
  } else {
    // An enamel wayfinding column with a single articulated signal paddle.
    box("body", "joint", [0,.075,0], [.48,.15,.44], .05);
    box("body", "teal", [0,.54,0], [.29,.82,.26], .058);
    box("body", "cream", [0,1.085,0], [.46,.42,.29], .057);
    box("body", "joint", [0,1.10,.148], [.30,.21,.04], .022);
    box("body", "lens", [0,1.10,.173], [.22,.025,.012], .004);
    tube("body", "joint", [0,1.3,0],[0,1.43,0],.064);
    box("head", "orange", [0,.115,0], [.34,.25,.27], .065);
    box("head", "lens", [0,.12,.14], [.25,.05,.018], .012);
    tube("arm", "joint", [0,0,0],[.02,-.27,0],.058,.038,8);
    box("arm", "orange", [.02,-.38,0], [.15,.27,.08], .03);
    box("arm", "cream", [.02,-.42,.04], [.105,.044,.012], .004);
  }
  const parts = [];
  for (const [key, list] of groups) {
    const normalized = list.map((g) => {
      const n = g.index ? g.toNonIndexed() : g;
      if (n !== g) g.dispose();
      return n;
    });
    const geometry = mergeGeometries(normalized, false);
    // mergeGeometries copies the buffers, so release construction geometries.
    normalized.forEach((g) => g.dispose());
    geometry.computeVertexNormals();
    const [part, tone] = key.split(":");
    parts.push({ part, tone, geometry });
  }
  return {
    parts,
    pivots: {
      head: kind === "service" ? [0, 0.78, -0.29] : [0, 1.43, 0],
      arm: [0.235, 1.29, 0],
    },
    dispose: () => parts.forEach((p) => p.geometry.dispose()),
  };
}

// The distant, stationary equipment keeps its current articulated pose and
// pigment. Keep the illuminated optics separate from the enamel/metal body.
export function buildPanoramicRobot(built, pose) {
  const body = [], optics = [];
  for (const { part, tone, geometry } of built.parts) {
    const g = geometry.clone();
    if (part === "head") g.rotateY(pose.headYaw).translate(...built.pivots.head);
    if (part === "arm") g.rotateZ(pose.armAngle).translate(...built.pivots.arm);
    if (part === "rail") g.scale(1, 1, pose.railLength);
    if (part === "case") g.translate(0, 0, pose.caseOffset);
    if (tone !== "lens" && !g.hasAttribute("color")) {
      const color = new Color(robotSurfaces[tone].color);
      const colors = new Float32BufferAttribute(g.getAttribute("position").count * 3, 3);
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, color.r, color.g, color.b);
      g.setAttribute("color", colors);
    }
    (tone === "lens" ? optics : body).push(g);
  }
  const joined = [body, optics].map(parts => {
    const g = mergeGeometries(parts);
    parts.forEach(part => part.dispose());
    return g;
  });
  return { body: joined[0], optics: joined[1], dispose: () => joined.forEach(g => g.dispose()) };
}
