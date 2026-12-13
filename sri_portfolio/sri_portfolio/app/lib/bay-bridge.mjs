import {
  BoxGeometry,
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Shape,
  Matrix4,
  Quaternion,
  Vector3,
  TubeGeometry,
  CatmullRomCurve3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { walkingRoutes, pathPose, bayCrossing } from "./world-paths.mjs";
import { WORLD_RADIUS, worldPoint } from "./world-layout.mjs";

export const bayRoute = walkingRoutes.find(
  (r) => r.from === bayCrossing.from && r.to === bayCrossing.to,
);
const vertical = new Vector3(0, 1, 0);
export function bridgePoint(t, side = 0, height = 0) {
  const p = pathPose(bayRoute, t);
  return p.position
    .clone()
    .addScaledVector(p.right, side)
    .addScaledVector(p.normal, height);
}
// A distributed deck load produces a parabolic main span. Approach cables
// descend to anchor blocks; hangers meet this same curve, never float nearby.
export function cableHeight(t) {
  const [a, b] = bayCrossing.towers;
  if (t < a)
    return 1.1 + (11.3 * (t - bayCrossing.start)) / (a - bayCrossing.start);
  if (t > b) return 12.4 - (11.3 * (t - b)) / (bayCrossing.end - b);
  return 3.5 + 8.9 * ((t - (a + b) / 2) / ((b - a) / 2)) ** 2;
}
export function bridgeGeometry() {
  const groups = { steel: [], cable: [], stone: [], light: [] };
  const members = [];
  function painted(geometry, tint) {
    const { r, g, b } = tint;
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  }
  const paint = new Color(0xffffff);
  const gunmetal = new Color(0x84969b);
  const plateRed = new Color(0xffa998);
  function beam(kind, a, b, width, depth = width, tint = paint) {
    const along = b.clone().sub(a).normalize();
    let right = pathPose(bayRoute, 0.59).right;
    right.addScaledVector(along, -right.dot(along));
    if (right.lengthSq() < 0.001)
      right = new Vector3().crossVectors(along, vertical);
    right.normalize();
    const forward = new Vector3().crossVectors(right, along).normalize();
    const q = new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(right, along, forward),
    );
    const g = new BoxGeometry(width, a.distanceTo(b), depth).toNonIndexed();
    g.applyMatrix4(
      new Matrix4().compose(
        a.clone().add(b).multiplyScalar(0.5),
        q,
        new Vector3(1, 1, 1),
      ),
    );
    if (kind === "steel") painted(g, tint);
    groups[kind].push(g);
    members.push({ kind, a: a.toArray(), b: b.toArray(), width, depth });
  }
  function formedPlate(frame, outline, depth, offset = 0, tint = paint) {
    const shape = new Shape();
    outline.forEach(([x, y], index) => index ? shape.lineTo(x, y) : shape.moveTo(x, y));
    shape.closePath();
    const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geometry.translate(0, 0, offset - depth / 2);
    geometry.applyMatrix4(new Matrix4().makeBasis(frame.right, frame.normal, frame.forward)
      .setPosition(frame.position));
    painted(geometry, tint);
    groups.steel.push(geometry);
  }
  const { start, end, towers } = bayCrossing;
  const steps = 70;
  for (const side of [-1, 1]) {
    // A shallow Warren truss makes the deck read as an assembled span. Its
    // lower chord returns into the abutments instead of ending over the bay.
    const panels = 28;
    const foot = (t) => -.35 - .93 * Math.min(1, (t - start) / .065, (end - t) / .065);
    for (let i = 0; i < panels; i++) {
      const a = start + (end - start) * i / panels;
      const b = start + (end - start) * (i + 1) / panels;
      const chord = side * 1.43;
      beam("steel", bridgePoint(a, chord, foot(a)), bridgePoint(b, chord, foot(b)), .20, .23);
      beam("steel", bridgePoint(a, chord, i % 2 ? -.28 : foot(a)),
        bridgePoint(b, chord, i % 2 ? foot(b) : -.28), .125, .145);
    }
    const cablePoints = [];
    for (let i = 0; i <= 100; i++) {
      const t = start + ((end - start) * i) / 100;
      cablePoints.push(bridgePoint(t, side * 2.25, cableHeight(t)));
    }
    groups.cable.push(
      new TubeGeometry(
        new CatmullRomCurve3(cablePoints),
        120,
        0.085,
        6,
        false,
      ).toNonIndexed(),
    );
    for (let i = 0; i < steps; i++) {
      const t = start + ((end - start) * i) / steps,
        n = start + ((end - start) * (i + 1)) / steps;
      beam(
        "steel",
        bridgePoint(t, side * 1.53, -0.25),
        bridgePoint(n, side * 1.53, -0.25),
        0.22,
        0.34,
      );
      beam(
        "steel",
        bridgePoint(t, side * 1.58, 1.1),
        bridgePoint(n, side * 1.58, 1.1),
        0.065,
      );
      beam(
        "steel",
        bridgePoint(t, side * 1.58, 0.5),
        bridgePoint(n, side * 1.58, 0.5),
        0.045,
      );
      beam(
        "steel",
        bridgePoint(t, side * 1.58, 0.07),
        bridgePoint(t, side * 1.58, 1.1),
        0.045,
      );
      if (i % 3 === 0) {
        beam(
          "cable",
          bridgePoint(t, side * 2.25, -0.25),
          bridgePoint(t, side * 2.25, cableHeight(t)),
          0.043,
        );
        beam(
          "steel",
          bridgePoint(t, 0, -0.25),
          bridgePoint(t, side * 2.35, -0.25),
          0.13,
          0.18,
        );
      }
    }
    for (const t of [start, end]) {
      const shoreward = t === start ? -1 : 1;
      const cableAnchor = side * 2.25;
      const approach = t + shoreward * .023;
      const base = WORLD_RADIUS - bridgePoint(t).y - .6;
      // Put the cable socket over its actual foundation. The return wall
      // follows the shore approach and leaves the deck open between both wings.
      beam(
        "stone",
        bridgePoint(t, cableAnchor, base),
        bridgePoint(t, cableAnchor, .72),
        1.38,
        2.18,
      );
      beam("stone", bridgePoint(t, cableAnchor, .72), bridgePoint(t, cableAnchor, 1.07), 1.54, 2.30);
      beam("steel", bridgePoint(t, cableAnchor, .95), bridgePoint(t, cableAnchor, 1.16), .42, .63);
      beam("stone", bridgePoint(t, side * 1.83, -.20),
        bridgePoint(approach, side * 1.74, -.26), .55, .64);
      beam("stone", bridgePoint(t, side * 1.83, .115),
        bridgePoint(approach, side * 1.74, .07), .68, .16);
    }
  }
  for (const t of towers) {
    const p = pathPose(bayRoute, t);
    const footingHeight = p.position.y - WORLD_RADIUS + 1.5;
    for (const side of [-1, 1]) {
      beam(
        "stone",
        bridgePoint(t, side * 2.25, -footingHeight),
        bridgePoint(t, side * 2.25, -0.25),
        1.75,
        2.2,
      );
      // Riveted plate girders step inward above their reinforced bases.
      // The wide foot remains behind the outer handrail.
      const column = [
        [1.76,-.26],[2.77,-.26],[2.77,2.94],[2.62,3.19],
        [2.58,8.50],[2.49,9.04],[2.49,12.62],[2.23,12.92],
        [2.01,12.66],[2.01,4.24],[1.86,3.74],[1.76,3.52],
      ];
      formedPlate(p, column.map(([x,y]) => [x*side,y]), 1.09);
      for (const facing of [-1, 1]) {
        formedPlate(p, [[1.99,.24],[2.53,.24],[2.53,2.76],[2.40,3.15],[1.99,2.94]]
          .map(([x,y]) => [x*side,y]), .12, .59*facing, gunmetal);
        // A toe-height bronze reflector gives a sense of scale and keeps
        // the eye on the clear corridor between both column faces.
        beam("light",
          bridgePoint(t, side * 1.735, .58).addScaledVector(p.forward, .50*facing),
          bridgePoint(t, side * 1.735, 1.05).addScaledVector(p.forward, .50*facing),
          .075, .067);
      }
      // The dark iron saddle meets the wire at the actual top of its curve.
      beam("steel", bridgePoint(t, side*2.25, 12.28), bridgePoint(t, side*2.25,12.66),
        .54, 1.39, gunmetal);
    }
    // Distinct lower portals have shaped haunches and a slightly raised
    // central keystone. Upper spandrels get smaller with the supported load.
    const gateway = [
      [-2.43,2.83],[-1.85,3.37],[-1.53,3.84],[-1.15,4.03],[1.15,4.03],
      [1.53,3.84],[1.85,3.37],[2.43,2.83],[2.43,4.55],[.66,4.55],
      [.48,4.83],[-.48,4.83],[-.66,4.55],[-2.43,4.55],
    ];
    formedPlate(p, gateway, .87);
    for (const facing of [-1,1]) {
      formedPlate(p, [
        [-2.24,3.94],[-1.49,4.26],[-.60,4.32],[-.42,4.59],[.42,4.59],
        [.60,4.32],[1.49,4.26],[2.24,3.94],[2.24,4.48],[.53,4.48],[.43,4.69],[-.43,4.69],[-.53,4.48],[-2.24,4.48],
      ], .065, .462*facing, plateRed);
    }
    for (const [height, depth] of [[8.72,.68],[12.21,.57]]) {
      formedPlate(p, [
        [-2.28,height-.78],[-1.59,height-.20],[1.59,height-.20],[2.28,height-.78],
        [2.28,height+.29],[-2.28,height+.29],
      ], depth);
    }
    // The two column feet stand on a tied pier cap under the deck.
    beam("stone", bridgePoint(t, -2.25, -.53), bridgePoint(t, 2.25, -.53), 1.48, .46);
    for (const side of [-1,1]) {
      beam("steel", bridgePoint(t, side * 2.25, -.29), bridgePoint(t, side * 2.25, -.04), .88, 1.23, gunmetal);
    }
  }
  // Warm, unanimated lamps sit beyond the full pedestrian envelope.
  for (let i = 0; i < 8; i++) {
    const t = start + ((end - start) * (i + 0.5)) / 8,
      side = i % 2 ? 1 : -1;
    beam(
      "steel",
      bridgePoint(t, side * 1.9, -0.3),
      bridgePoint(t, side * 1.9, 2.9),
      0.085,
    );
    beam(
      "steel",
      bridgePoint(t, side * 1.9, 2.9),
      bridgePoint(t, side * 1.48, 3.1),
      0.075,
    );
    beam(
      "light",
      bridgePoint(t, side * 1.48, 3.08),
      bridgePoint(t, side * 1.48, 2.96),
      0.27,
      0.35,
    );
  }
  const geometries = Object.fromEntries(
    Object.entries(groups).map(([k, pieces]) => {
      const g = mergeGeometries(pieces);
      pieces.forEach((p) => p.dispose());
      g.computeBoundingSphere();
      g.computeBoundingBox();
      return [k, g];
    }),
  );
  return { geometries, members };
}
// Cameras use Made-local metres; structure and walkers share the bay route.
function madeCamera(v) {
  return v
    .clone()
    .sub(worldPoint("projects", [0, 0, 0]))
    .toArray();
}
const middle = pathPose(bayRoute, 0.59);
export const bridgeView = {
  // The bridge has travelled around the globe: its local vertical is no
  // longer the city normal. Share the deck frame with the camera.
  up: middle.normal.toArray(),
  fov: 55,
  position: madeCamera(
    middle.position
      .clone()
      .addScaledVector(middle.right, 70)
      .addScaledVector(middle.normal, 25)
      .addScaledVector(middle.forward, 35),
  ),
  target: madeCamera(
    middle.position.clone().addScaledVector(middle.normal, 3.5),
  ),
  portrait: {
    position: madeCamera(
      middle.position
        .clone()
        .addScaledVector(middle.right, 55)
        .addScaledVector(middle.normal, 35)
        .addScaledVector(middle.forward, 70),
    ),
    target: madeCamera(
      middle.position.clone().addScaledVector(middle.normal, 4),
    ),
    fov: 60,
  },
};

export const bayWalkingNodes = [0.17, 0.32, 0.51, 0.70, 0.87].map((t, i) => {
  const p = pathPose(bayRoute, t),
    ahead = pathPose(bayRoute, t + 0.012);
  return {
    label: [
      "The Made anchorage",
      "Under the first tower",
      "Above the bay",
      "Toward After hours",
      "The far anchorage",
    ][i],
    group: "bay",
    crossing: bayRoute,
    crossingT: t,
    point: [p.position.x, p.position.z],
    worldPosition: p.position.toArray(),
    worldLook: ahead.position.toArray(),
    up: p.normal.toArray(),
  };
});
