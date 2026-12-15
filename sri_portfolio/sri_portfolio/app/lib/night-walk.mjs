// Right-handed, metres. Blender +Y (north) becomes Three -Z. Every surface,
// pick mesh, collision proxy, light socket and doorway uses this survey.
import { loft } from "./line-loft.mjs";
export const BODY_RADIUS = 0.49;
export const road = {
  min: -65,
  max: 21,
  brow: -16,
  grade: 0.19,
  cliff: -5.6,
  track: -2.6,
  curb: -0.42,
  front: 5,
};
export const ground = (z) => Math.max(0, road.brow - z) * road.grade;
export const lampZ = [18.5, 12.6, -5.8, -14.9, -21, -32, -43, -54, -63];
export const lampX = -0.08;
export const track = {
  start: -4.9,
  end: -58,
  gauge: 1.1,
  railTop: 0.019,
  bogie: 2.29,
  axle: 0.53,
};
export const spawn = { x: 1.72, z: 4.45 };
export const portals = [
  { id: "studio", label: "Enter studio", x: loft.door[0], z: loft.door[2] },
  { id: "after-hours", label: "After hours", x: 5, z: 3 },
  { id: "fieldnotes", label: "Fieldnotes", x: 5, z: -22 },
  { id: "out-there", label: "Out there", x: 0.24, z: -58 },
];
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const deck = [
  [road.cliff, road.curb, road.min, road.brow],
  [road.curb, road.front, road.min, road.brow],
  [road.cliff, road.curb, road.brow, road.max],
  [road.curb, road.front, road.brow, road.max],
];
export function surface([left, right, back, front]) {
  return [
    left,
    ground(front),
    front,
    right,
    ground(front),
    front,
    right,
    ground(back),
    back,
    left,
    ground(back),
    back,
  ];
}
function walls([left, right, back, front]) {
  return [
    [left - 1, left, back - 1, front + 1],
    [right, right + 1, back - 1, front + 1],
    [left, right, back - 1, back],
    [left, right, front, front + 1],
  ];
}
export const outside = [
  ...walls([road.curb, 7, road.min + 0.35, road.max - 0.35]),
  [4.58, 16, road.min, -15],
  [4.58, 16, -3, road.max],
  ...loft.baseBlockers,
  ...lampZ.map((z) => [lampX - 0.2, lampX + 0.2, z - 0.2, z + 0.2]),
];
export const inside = [...walls(loft.bounds), ...loft.blockers];
export function nearby({ x, z }, tramZ) {
  if (x < 1.15 && Math.abs(z - tramZ) < 3.9)
    return { id: "ride", label: "Ride the cable car" };
  return portals.find(
    (p) => Math.abs(x - p.x) < 2.16 && Math.abs(z - p.z) < 1.6,
  );
}
export function inLoft({ x, z }) {
  const [shelf, lift, seat, stereo] = loft.blockers.slice(-4);
  if (z < shelf[3] + 1.66 && x < loft.print.centre[0] + loft.print.width / 2)
    return { id: "fieldnotes", label: "Read Fieldnotes" };
  if (x > lift[1] && x < lift[1] + 1.65 && z > lift[2] && z < lift[3])
    return { id: "street", label: "Take lift down" };
  if (x > seat[0] - 1.15 && z > stereo[2] - 0.8 && z < stereo[3] + 0.8)
    return { id: "after-hours", label: "After hours" };
}
export function walkVector(x, fwd, yaw) {
  const scale = 1 / Math.max(1, Math.hypot(x, fwd));
  return [
    (Math.cos(yaw) * x - Math.sin(yaw) * fwd) * scale,
    (-Math.sin(yaw) * x - Math.cos(yaw) * fwd) * scale,
  ];
}
// The wheelsets of the two trucks meet the grade change independently. Solve
// the projected axle spacing, then support the body on the two truck centres.
function wheelset(z) {
  let reach = track.axle,
    a,
    b,
    pitch;
  for (let i = 0; i < 4; i++) {
    a = ground(z - reach);
    b = ground(z + reach);
    pitch = Math.atan2(a - b, 2 * reach);
    reach = track.axle * Math.cos(pitch);
  }
  return { y: (a + b) / 2 + track.railTop, pitch };
}
export function carriage(z, tram) {
  let reach = track.bogie,
    a,
    b,
    pitch;
  for (let i = 0; i < 4; i++) {
    a = wheelset(z - reach);
    b = wheelset(z + reach);
    pitch = Math.atan2(a.y - b.y, 2 * reach);
    reach = track.bogie * Math.cos(pitch);
  }
  const y = (a.y + b.y) / 2;
  if (tram) {
    tram.position.set(road.track, y, z);
    tram.rotation.x = pitch;
    tram.getObjectByName("Uphill").rotation.x = a.pitch - pitch;
    tram.getObjectByName("Downhill").rotation.x = b.pitch - pitch;
  }
  return { y, pitch };
}
// Two storeys have different floor heights and overlapping XZ extents.
// Keep each in its own collision space, with a character capsule sliding
// along the furniture and walls. Constrain foot Y to the surveyed surface.
export function makeWalk(R, studio = false, plan) {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  const solids = plan?.walls ?? (studio ? inside : outside);
  for (const [[x, z], [u, v]] of plan?.rails || []) {
    const angle = Math.atan2(z - v, u - x);
    world.createCollider(
      R.ColliderDesc.cuboid(Math.hypot(x - u, z - v) / 2 + 0.026, 1, 0.072)
        .setTranslation((x + u) / 2, 0, (z + v) / 2)
        .setRotation({
          x: 0,
          y: Math.sin(angle / 2),
          z: 0,
          w: Math.cos(angle / 2),
        }),
    );
  }
  for (const [a, b, c, d] of solids) {
    world.createCollider(
      R.ColliderDesc.cuboid((b - a) / 2, 10, (d - c) / 2).setTranslation(
        (a + b) / 2,
        5,
        (c + d) / 2,
      ),
    );
  }
  const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
  const capsule = world.createCollider(
    R.ColliderDesc.capsule(0.42, BODY_RADIUS),
    body,
  );
  const motor = world.createCharacterController(0.012);
  motor.setSlideEnabled(true);
  world.step();
  const floor = plan ? () => 0 : (z) => (studio ? loft.floor : ground(z));
  return {
    move(p, dx, dz) {
      const x = p.x,
        z = p.z;
      const steps = Math.ceil(Math.hypot(dx, dz) / 0.065);
      for (let i = 0; i < steps; i++) {
        body.setTranslation({ x: p.x, y: floor(p.z) + 0.91, z: p.z }, true);
        world.propagateModifiedBodyPositionsToColliders();
        motor.computeColliderMovement(capsule, {
          x: dx / steps,
          y: floor(p.z + dz / steps) - floor(p.z),
          z: dz / steps,
        });
        const delta = motor.computedMovement();
        p.x += delta.x;
        p.z += delta.z;
        // Sustained normal pressure against a collider seam can leak a few
        // millimetres past the solver skin. Restore the capsule radius before
        // carrying the result into the next substep.
        for (const [a, b, c, d] of solids) {
          const nx = p.x - clamp(p.x, a, b),
            nz = p.z - clamp(p.z, c, d);
          const gap = Math.hypot(nx, nz);
          if (gap > 0 && gap < BODY_RADIUS + 0.005) {
            const push = (BODY_RADIUS + 0.005 - gap) / gap;
            p.x += nx * push;
            p.z += nz * push;
          }
        }
      }
      return Math.hypot(p.x - x, p.z - z);
    },
    free() {
      world.removeCharacterController(motor);
      world.free();
    },
  };
}
export const BOOM_PADDING = 0.12;
// Camera boom against the very same exterior envelope. A wall immediately
// behind the player puts the eye in first person instead of inside a facade.
export function boom(x, z, dx, dz, max, tramZ, custom) {
  let len = max;
  for (const [a, b, c, d] of custom ?? [
    ...outside.slice(4),
    [-4.02, -1.2, tramZ - 4.2, tramZ + 4.2],
  ]) {
    const l = (a - BOOM_PADDING - x) / (dx || 1e-10),
      r = (b + BOOM_PADDING - x) / (dx || 1e-10);
    const u = (c - BOOM_PADDING - z) / (dz || 1e-10),
      v = (d + BOOM_PADDING - z) / (dz || 1e-10);
    const entry = Math.max(0, Math.min(l, r), Math.min(u, v));
    if (entry <= Math.min(Math.max(l, r), Math.max(u, v)))
      len = Math.min(len, entry);
  }
  return len;
}
