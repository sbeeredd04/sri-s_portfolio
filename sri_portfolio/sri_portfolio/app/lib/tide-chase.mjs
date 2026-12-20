import { MathUtils } from "three";
import { rails, walls } from "./tide-plan.mjs";
import { boom, BOOM_PADDING } from "./night-walk.mjs";

const { smoothstep } = MathUtils;

// Reserve another 13 cm for the near plane and projecting door trims.
// These bounds only shorten the lens boom, never the walkable floor.
const cameraWalls = walls.map(([l, r, b, f]) => [
  l - 0.13,
  r + 0.13,
  b - 0.13,
  f + 0.13,
]);

// Elliptical clearance around each doorpost. At zero lateral distance the
// limit must equal the true hit distance, however close it is. A minimum
// camera distance here would make the lens teleport when crossing a jamb.
function cornerLimit(x, z, dx, dz, lateral) {
  const along = x * dx + z * dz;
  const across = x * dz - z * dx;
  return along * along * (along < 0 ? 16 : 1) + lateral * across * across;
}

export function cameraClearance(p, dx, dz, reach, nearby, guided) {
  // The guided shoulder already centres itself at narrow openings, so its
  // soft margin can be narrower without changing the physical hit test.
  const lateral = 9 + 16 * guided;
  const hit = boom(p.x, p.z, dx, dz, reach, 0, nearby);
  let safeSquared = hit * hit;
  for (const wall of nearby) {
    const left = wall[0] - BOOM_PADDING - p.x,
      right = wall[1] + BOOM_PADDING - p.x,
      back = wall[2] - BOOM_PADDING - p.z,
      front = wall[3] + BOOM_PADDING - p.z;
    safeSquared = Math.min(
      safeSquared,
      cornerLimit(left, back, dx, dz, lateral),
      cornerLimit(left, front, dx, dz, lateral),
      cornerLimit(right, back, dx, dz, lateral),
      cornerLimit(right, front, dx, dz, lateral),
    );
  }
  return Math.sqrt(safeSquared);
}

// Reuse these same nearby colliders for shoulder framing and boom checks.
// Bring the lens toward the centre line as the visitor passes a doorpost.
export function shoulderSpace(p, nearby, radius) {
  nearby.length = 0;
  let room = 3.25;
  for (const wall of cameraWalls) {
    const x = Math.max(0, wall[0] - p.x, p.x - wall[1]);
    const z = Math.max(0, wall[2] - p.z, p.z - wall[3]);
    if (x > radius || z > radius) continue;
    nearby.push(wall);
    if (x < room && z < room) room = Math.min(room, Math.hypot(x, z));
  }
  return smoothstep(room, 0.85, 3.25);
}

// Exact critically damped response. Holding velocity as well as position
// keeps rapid changes of pace from kicking the lens in either direction.
export function chaseSpring() {
  let value = 0,
    velocity = 0;
  return {
    reset(at = 0) {
      value = at;
      velocity = 0;
    },
    step(goal, rate, dt) {
      if (!dt) return value;
      const tail = Math.exp(-rate * dt);
      const error = value - goal;
      const travel = (velocity + rate * error) * dt;
      value = goal + (error + travel) * tail;
      velocity = (velocity - rate * travel) * tail;
      return value;
    },
  };
}

// The top rail is 1.034 m above its deck socket. Intersect the horizontal
// eye-to-heel segment with the same surveyed rails used to build the bridge.
// Reserve the outside shoe and a small margin above the brass cap.
export function railLift(body, eye, grade) {
  const dx = eye.x - body.x;
  const dz = eye.z - body.z;
  const length = Math.hypot(dx, dz);
  let lift = 0;
  for (const [a, b, span] of rails) {
    if (!span) continue;
    const ax = a[0] - body.x,
      az = a[1] - body.z;
    const rx = b[0] - a[0],
      rz = b[1] - a[1];
    const cross = dx * rz - dz * rx;
    if (Math.abs(cross) < 1e-5) continue;
    const t = (ax * rz - az * rx) / cross;
    const u = (ax * dz - az * dx) / cross;
    if (t <= 0 || t >= 1 || u < 0 || u > 1) continue;
    const rise = grade
      ? grade(body.x + dx * t, body.z + dz * t) - grade(body.x, body.z)
      : 0;
    const heel = Math.max(0.1, t * length - 0.17);
    const height = ((1.09 + rise) * (length - 0.17)) / heel;
    lift = Math.max(lift, Math.min(2.94, height) - eye.y);
  }
  return lift;
}
