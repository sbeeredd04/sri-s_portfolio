import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Shape,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const proofRoll = {
  x: -0.07,
  width: 1.62,
  lower: 0.93,
  upper: 2.1,
  radius: 0.071,
  shaftZ: 0.16,
};
export const paperTravel = proofRoll.upper - proofRoll.lower;
// Both drums turn about local X. Negative rotation lifts the paper on their front (+Z) tangent.
export function proofRollAngle(progress) {
  return (-progress * paperTravel) / proofRoll.radius;
}

export function buildProofPaper() {
  const { width, radius } = proofRoll;
  const skin = radius + 0.0009;
  const vertices = [],
    normals = [],
    uv = [],
    indices = [];
  // Unwrap by arc length. The illustration therefore keeps its size while moving
  // from the straight section onto the top drum, and reverses on the lower drum.
  for (const upper of [false, true]) {
    for (let i = 0; i <= 8; i++) {
      const angle = ((i / 8 - (upper ? 0 : 1)) * Math.PI) / 2;
      const y = (upper ? 0.5 : -0.5) * paperTravel + skin * Math.sin(angle);
      const z = skin * Math.cos(angle) - radius;
      const v = (upper ? 1 : 0) + (skin * angle) / paperTravel;
      for (const side of [-1, 1]) {
        vertices.push((side * width) / 2, y, z);
        normals.push(0, Math.sin(angle), Math.cos(angle));
        uv.push((side + 1) / 2, v);
      }
      const end = vertices.length / 3 - 1;
      if (end > 1) indices.push(end - 3, end - 2, end, end - 3, end, end - 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  g.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  return g;
}

function linenfoldPanel(x) {
  // Alternating high and tucked edges follow the folds of a carved cloth panel.
  const positions = [],
    uv = [],
    indices = [];
  const ridges = [-0.093, -0.066, -0.027, -0.008, 0.027, 0.061, 0.092];
  const depths = [0, 0.009, 0.028, 0.004, 0.023, 0.011, 0];
  for (const height of [0, 0.037, 0.27, 0.352]) {
    const end = height === 0 || height === 0.352;
    for (let i = 0; i < ridges.length; i++) {
      const v = height + (end ? depths[i] * 0.7 : 0);
      positions.push(x + ridges[i], 0.247 + v, 0.083 + depths[i] * (end ? 0.65 : 1));
      uv.push(ridges[i] * 3.2, v * 2.5);
    }
  }
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < ridges.length - 1; col++) {
      const a = row * ridges.length + col,
        b = a + ridges.length;
      indices.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  const flat = g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  return flat;
}

const vec = (x, y, z) => new Vector3(x, y, z);

function colored(geometry, pigment) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  const color = new Color(pigment);
  const data = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < data.length; i += 3) color.toArray(data, i);
  g.setAttribute("color", new Float32BufferAttribute(data, 3));
  g.clearGroups();
  return g;
}

export function buildProofCase() {
  const frame = [],
    hardware = [],
    driving = [],
    idle = [];
  const oak = "#876145",
    straw = "#ba966b",
    recess = "#433b36",
    brass = "#a67c42",
    iron = "#4a5354",
    blue = "#405761";
  function board(points, at, thickness, pigment, bucket = frame) {
    const shape = new Shape();
    points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    shape.closePath();
    const g = new ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelSize: 0.007,
      bevelThickness: 0.006,
      bevelSegments: 1,
    });
    g.translate(...at);
    bucket.push(colored(g, pigment));
  }
  function plank(cx, y, w, h, z, thick, pigment, corner = 0.018, bucket = frame) {
    board(
      [
        [-w / 2 + corner, 0],
        [w / 2 - corner, 0],
        [w / 2, corner],
        [w / 2, h - corner],
        [w / 2 - corner, h],
        [-w / 2 + corner, h],
        [-w / 2, h - corner],
        [-w / 2, corner],
      ],
      [cx, y, z],
      thick,
      pigment,
      bucket,
    );
  }
  function pin(from, to, r1, r2, pigment, bucket = hardware, segments = 10) {
    const delta = to.clone().sub(from);
    const q = new Quaternion().setFromUnitVectors(vec(0, 1, 0), delta.clone().normalize());
    const g = new CylinderGeometry(r2, r1, delta.length(), segments).applyMatrix4(
      new Matrix4().compose(from.clone().lerp(to, 0.5), q, vec(1, 1, 1)),
    );
    bucket.push(colored(g, pigment));
  }
  // Mortised uprights rise to a shouldered hood. Their arched rebates leave
  // the ink carrier and the journals visible from the garden approach.
  for (const side of [-1, 1]) {
    const x = side * 1.23;
    board(
      [
        [-0.095, 0],
        [0.095, 0],
        [0.095, 2.3],
        [0.145, 2.36],
        [0.145, 2.5],
        [-0.145, 2.5],
        [-0.145, 2.36],
        [-0.095, 2.3],
      ],
      [x, 0.146, 0.003],
      0.108,
      oak,
    );
    plank(x, 0.22, 0.122, 0.49, 0.11, 0.024, straw);
    const ogee = [
      [0, 0],
      [0.27, 0],
      [0.26, -0.078],
      [0.179, -0.091],
      [0.135, -0.158],
      [0.116, -0.242],
      [0.061, -0.273],
      [0, -0.286],
    ];
    board(
      ogee.map(([u, v]) => [-side * u, v]),
      [x, 2.48, 0.05],
      0.17,
      straw,
    );
    for (const y of [0.3, 0.66, 2.37]) pin(vec(x, y, 0.11), vec(x, y, 0.135), 0.016, 0.02, recess);
  }
  plank(0, 0.16, 2.54, 0.55, 0.003, 0.033, recess);
  // Folded, linen-carved lower panels are part of the cabinet doors.
  for (let i = 0; i < 8; i++) {
    const x = -1.035 + i * 0.296;
    plank(x, 0.21, 0.285, 0.45, 0.037, 0.035, i % 2 ? oak : "#986d4d");
    frame.push(colored(linenfoldPanel(x), straw));
  }
  plank(0, 0.68, 2.55, 0.115, 0.018, 0.122, oak);
  plank(0, 2.35, 2.56, 0.125, 0.02, 0.123, oak);
  board(
    [
      [-1.33, 0],
      [1.33, 0],
      [1.31, 0.13],
      [1.04, 0.16],
      [0.84, 0.2],
      [0.5, 0.22],
      [0, 0.34],
      [-0.5, 0.22],
      [-0.84, 0.2],
      [-1.04, 0.16],
      [-1.31, 0.13],
    ],
    [0, 2.46, 0.005],
    0.16,
    blue,
  );
  const drip = new BoxGeometry(2.7, 0.045, 0.33);
  drip.rotateX(0.19);
  drip.translate(0, 2.49, 0.125);
  hardware.push(colored(drip, "#75837c"));
  // Belts run between two turned spools. Each passes through bearings
  // fixed to a cheek screwed into the wall.
  const { x, width, radius, lower, upper, shaftZ } = proofRoll;
  for (const y of [lower, upper])
    for (const side of [-1, 1]) {
      const bx = x + side * 0.944;
      plank(bx, y - 0.103, 0.133, 0.206, 0.006, 0.158, iron, 0.018, hardware);
      pin(vec(bx - 0.051, y, shaftZ), vec(bx + 0.051, y, shaftZ), 0.058, 0.058, brass);
    }
  for (const bucket of [idle, driving]) {
    pin(vec(-1.02, 0, 0), vec(1.022, 0, 0), 0.026, 0.026, iron, bucket);
    pin(vec(-width / 2 - 0.041, 0, 0), vec(width / 2 + 0.041, 0, 0), radius, radius, "#b69a76", bucket, 20);
    for (const s of [-1, 1]) {
      pin(
        vec(s * (width / 2 + 0.02), 0, 0),
        vec(s * (width / 2 + 0.045), 0, 0),
        radius + 0.018,
        radius + 0.018,
        brass,
        bucket,
        16,
      );
    }
  }
  const gripPath = new CatmullRomCurve3([
    vec(1.013, 0, 0),
    vec(1.05, 0, 0),
    vec(1.071, -0.043, 0.012),
    vec(1.078, -0.127, 0.081),
    vec(1.11, -0.15, 0.096),
    vec(1.168, -0.15, 0.096),
  ]);
  driving.push(colored(new TubeGeometry(gripPath, 14, 0.018, 8, false), brass));
  pin(vec(1.125, -0.15, 0.096), vec(1.225, -0.15, 0.096), 0.029, 0.036, oak, driving);
  function finish(parts) {
    const g = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
  return {
    frame: finish(frame),
    hardware: finish(hardware),
    driving: finish(driving),
    idle: finish(idle),
    paper: buildProofPaper(),
  };
}
