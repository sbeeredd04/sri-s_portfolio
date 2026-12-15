import { MathUtils, Quaternion, Vector3 } from "three";
import { BODY_RADIUS } from "./night-walk.mjs";

const { clamp, smoothstep } = MathUtils;
const radius2 = (BODY_RADIUS - 0.001) ** 2;

// The planted frames in scripts/blender/tide_walker.py describe different
// fractions of a cycle. Blend their distances, then convert back to phase.
export function stancePhase(walk, jog, run, j, r, stride) {
  return (
    (walk * (1 - j) * (15 / 28) +
      jog * (j - r) * (9 / 24) +
      run * r * (7 / 32)) /
    stride
  );
}

// Reuse the clip's knee plane and ankle orientation. Only the upper and
// lower leg rotate. No translation or stretching of any skinned bone.
function legSolver(foot) {
  const shin = foot.parent,
    thigh = shin.parent;
  const hip = new Vector3(),
    upper = new Vector3(),
    lower = new Vector3();
  const axis = new Vector3(),
    pole = new Vector3(),
    bent = new Vector3();
  const pelvis = new Quaternion(),
    a = new Quaternion(),
    b = new Quaternion();
  const orientation = new Quaternion(),
    delta = new Quaternion();
  const u = shin.position.length(),
    v = foot.position.length();
  const reach = u + v - 0.0001;
  return (ankle, goal) => {
    hip.setFromMatrixPosition(thigh.matrixWorld);
    upper.setFromMatrixPosition(shin.matrixWorld).sub(hip);
    lower.subVectors(ankle, hip).sub(upper);
    axis.subVectors(goal, hip);
    // At full extension slide the boot inward instead of pulling the hip
    // down or straightening the knee through its physical limit.
    const horizontal = Math.hypot(axis.x, axis.z);
    const limit = Math.sqrt(Math.max(0, reach * reach - axis.y * axis.y));
    if (horizontal > limit) {
      axis.x *= limit / horizontal;
      axis.z *= limit / horizontal;
    }
    const distance = Math.min(reach, axis.length());
    axis.normalize();
    const along = (u * u - v * v + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, u * u - along * along));
    pole.crossVectors(lower, upper).cross(axis).normalize();
    bent.copy(axis).multiplyScalar(along).addScaledVector(pole, height);
    pelvis.setFromRotationMatrix(thigh.parent.matrixWorld);
    a.setFromRotationMatrix(thigh.matrixWorld);
    b.setFromRotationMatrix(shin.matrixWorld);
    orientation.setFromRotationMatrix(foot.matrixWorld);
    a.premultiply(
      delta.setFromUnitVectors(upper.normalize(), pole.copy(bent).normalize()),
    );
    axis.multiplyScalar(distance).sub(bent);
    b.premultiply(
      delta.setFromUnitVectors(lower.normalize(), axis.normalize()),
    );
    thigh.quaternion.multiplyQuaternions(pelvis.invert(), a);
    shin.quaternion.multiplyQuaternions(a.invert(), b);
    foot.quaternion.multiplyQuaternions(b.invert(), orientation);
  };
}

// Each boot is rigidly weighted to its ankle. Convert the actual GLB
// vertices to foot space once, outside the frame loop.
export function soleGeometry(avatar, side) {
  const boot = avatar.getObjectByName("Human_Shoe_" + side);
  if (!boot?.isSkinnedMesh) return;
  const foot = avatar.getObjectByName("Foot_" + side);
  const { bones, boneInverses } = boot.skeleton;
  if (!foot || !bones.includes(foot)) return;
  const bind = boneInverses[bones.indexOf(foot)]
    .clone()
    .multiply(boot.bindMatrix);
  const vertices = boot.geometry.attributes.position;
  const local = Array.from({ length: vertices.count }, (_, i) =>
    new Vector3().fromBufferAttribute(vertices, i).applyMatrix4(bind),
  );
  return { foot, local };
}

export function bootPlant(avatar, side) {
  const sole = soleGeometry(avatar, side);
  if (!sole) return;
  const { foot, local } = sole;
  const joints = [foot, foot.parent, foot.parent.parent];
  const poses = joints.map((joint) => joint.quaternion.clone());
  const solve = legSolver(foot);
  const ankle = new Vector3(),
    goal = new Vector3(),
    pin = new Vector3(),
    release = new Vector3();
  let lastPhase = 1,
    lastSequence = -1,
    planted = false;
  return {
    // AnimationMixer may skip unchanged quaternion writes on pause.
    restore() {
      for (let i = 0; i < joints.length; i++)
        joints[i].quaternion.copy(poses[i]);
    },
    fit(phase, stance, blend, sequence, dt) {
      for (let i = 0; i < joints.length; i++)
        poses[i].copy(joints[i].quaternion);
      if (sequence !== lastSequence || blend < 0.001) {
        planted = false;
        release.set(0, 0, 0);
        lastSequence = sequence;
      }
      if (blend < 0.001) return;
      foot.updateWorldMatrix(true, false);
      ankle.setFromMatrixPosition(foot.matrixWorld);
      const loaded = phase <= stance && blend > 0.9;
      if (loaded) {
        if (!planted || phase < lastPhase) pin.copy(ankle);
        release.subVectors(pin, ankle);
        release.y = 0;
        release.clampLength(0, 0.12);
        // A reversing step must yield before one boot crosses the other.
        const x = avatar.matrixWorld.elements[0],
          z = avatar.matrixWorld.elements[2];
        const lateral = release.x * x + release.z * z;
        const soften = clamp(lateral, -0.036, 0.036) - lateral;
        release.x += x * soften;
        release.z += z * soften;
      } else {
        release.multiplyScalar(Math.exp(-23 * dt));
      }
      // Constrain the entire transformed shoe, including its toe and heel,
      // to the collision capsule even through a sudden change of heading.
      const m = foot.matrixWorld.elements;
      const dx = release.x,
        dz = release.z,
        d2 = dx * dx + dz * dz;
      let lowest = Infinity,
        fraction = 1;
      for (const p of local) {
        lowest = Math.min(lowest, m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13]);
        if (d2 < 1e-10) continue;
        const x =
          m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12] - avatar.position.x;
        const z =
          m[2] * p.x + m[6] * p.y + m[10] * p.z + m[14] - avatar.position.z;
        const u = x + dx * fraction,
          v = z + dz * fraction;
        if (u * u + v * v > radius2) {
          const dot = x * dx + z * dz;
          const disc = dot * dot + d2 * (radius2 - x * x - z * z);
          fraction = clamp(
            (Math.sqrt(Math.max(0, disc)) - dot) / d2,
            0,
            fraction,
          );
        }
      }
      release.multiplyScalar(fraction);
      planted = loaded;
      lastPhase = phase;
      goal.copy(ankle).add(release);
      if (loaded) pin.copy(goal);
      // The clips lift at different times. Keep the toe clear of the deck
      // through their blended swing without erasing the authored flight.
      const lift =
        blend *
        0.012 *
        smoothstep(phase, stance, stance + 0.035) *
        (1 - smoothstep(phase, 0.95, 1));
      goal.y += phase <= stance ? -lowest : Math.max(0, lift - lowest);
      if (goal.distanceToSquared(ankle) > 1e-12) solve(ankle, goal);
    },
  };
}
