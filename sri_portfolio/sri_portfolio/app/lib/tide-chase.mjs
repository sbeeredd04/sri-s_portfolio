import { MathUtils } from "three";
import { walls } from "./tide-plan.mjs";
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
