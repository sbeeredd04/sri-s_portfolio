import { MathUtils } from "three";

const { clamp, damp } = MathUtils;

// Exact integration of an underdamped spring around a constant target for
// this frame. It settles the same way on a phone and a high-refresh screen.
function spring(decay, frequency) {
  let position = 0;
  let velocity = 0;
  return (goal, dt, reset) => {
    if (reset) position = velocity = 0;
    if (!dt) return position;
    const angle = frequency * dt;
    const scale = Math.exp(-decay * dt);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const x = position - goal;
    const y = (velocity + decay * x) / frequency;
    const next = scale * (x * c + y * s);
    velocity = scale * frequency * (y * c - x * s) - decay * next;
    position = goal + next;
    return position;
  };
}

function target(mesh, name) {
  const index = mesh?.morphTargetDictionary?.[name];
  return index === undefined
    ? null
    : (amount) => {
        mesh.morphTargetInfluences[index] = amount;
      };
}

function panel(mesh, decay, frequency) {
  const lift = target(mesh, "Lift");
  const trail = target(mesh, "Trail");
  const up = spring(decay, frequency);
  const lateral = spring(decay, frequency * 0.86);
  return (pressure, sideways, dt, reset) => {
    lift?.(clamp(up(pressure, dt, reset), 0, 1));
    trail?.(clamp(lateral(sideways, dt, reset), -1, 1));
  };
}

export function travellerMotion(avatar) {
  const trousers = avatar.getObjectByName("Human_Trousers");
  const knees = ["L", "R"].map((side) => {
    const shin = avatar.getObjectByName("Shin_" + side);
    const fold = target(trousers, "Knee_" + side);
    if (!shin || !fold) return null;
    return () => {
      // The local Y axis follows the length of the shin. Its dot with
      // thigh Y gives the bend after foot planting, including on turns.
      const { x, z } = shin.quaternion;
      fold(clamp((2 * (x * x + z * z) - 0.035) / 1.19, 0, 1));
    };
  });
  const hood = panel(avatar.getObjectByName("Storm_Hood"), 12, 19);
  const hem = panel(avatar.getObjectByName("Human_Shirt"), 16, 24);
  const wind = target(avatar.getObjectByName("Tide_Curls"), "Wind");
  const waves = target(avatar.getObjectByName("HairStrands"), "Wind");
  const hair = spring(15, 22);
  const face = avatar.getObjectByName("Human_HeadAndNeck");
  const eyes = avatar.getObjectByName("Eyes") ?? face;
  const left = target(eyes, "LookLeft");
  const right = target(eyes, "LookRight");
  const smile = target(face, "Smile");
  let gaze = 0,
    expression = 0;
  let last = -1,
    pace = 0,
    pitch = 0;
  return (
    sequence,
    dt,
    speed,
    phase,
    bank,
    still,
    glance = 0,
    time = 0,
    facing = -1,
  ) => {
    for (const fold of knees) fold?.();
    const reset = sequence !== last || still;
    last = sequence;
    // A little upper-body anticipation while starting, a counterweight
    // while braking. Do not tilt the capsule or change the foot targets.
    const drive = still ? 0 : clamp(speed / 4.85, 0, 1);
    if (reset) pace = pitch = gaze = expression = 0;
    pace = damp(pace, drive, 6, dt);
    pitch = damp(pitch, clamp((drive - pace) * 0.105, -0.048, 0.059), 16, dt);
    const beat = phase * Math.PI * 2;
    const pressure = drive * (0.69 + 0.27 * Math.cos(beat * 2 - 0.8));
    const drift = still ? 0 : 19 * bank;
    hood(pressure, drift + 0.48 * drive * Math.sin(beat), dt, reset);
    hem(pressure, drift - 0.64 * drive * Math.sin(beat - 0.4), dt, reset);
    const breeze = clamp(hair(pressure, dt, reset), 0, 1);
    wind?.(breeze);
    waves?.(breeze);
    // Look slightly into the turn, then let the head catch up. The two
    // targets trace the cornea, so the gaze also works during a blink.
    const interest = MathUtils.smoothstep(facing, 0.34, 0.96) * (1 - drive);
    const look =
      1.45 * glance +
      drift * 0.63 +
      (1 - drive) * 0.19 * Math.tanh(4 * Math.sin(time * 1.42));
    gaze = damp(gaze, still ? 0 : clamp(look, -1, 1), 23, dt);
    expression = damp(expression, still ? 0 : interest, 4, dt);
    left?.(Math.max(0, gaze));
    right?.(Math.max(0, -gaze));
    smile?.(expression);
    return pitch;
  };
}

// Hold a glance briefly after arrival. Both anchors are in the stop's local
// space, so a rotated island or relocated exhibit needs no additional tuning.
export function idleAttention() {
  const pose = { yaw: 0, pitch: 0, eye: 0 };
  let age = 0,
    last;
  return (dt, nearby, bearing, speed, reset) => {
    if (reset) {
      age = pose.yaw = pose.pitch = pose.eye = 0;
      last = null;
      return pose;
    }
    if (!dt) return pose;
    const { stop, distance, x, z } = nearby;
    if (speed > 0.08 || stop !== last || distance > 7) age = 0;
    else age += dt;
    last = stop;
    let aim = 0,
      nod = 0;
    if (age > 0.65 && age < 3.1) {
      const [tx, ty, tz] = stop.target;
      const dx = tx - x,
        dz = tz - z;
      const a = Math.atan2(dx, dz) - bearing;
      const forward = MathUtils.smoothstep(Math.cos(a), 0.18, 0.76);
      const weight =
        forward *
        MathUtils.smoothstep(age, 0.65, 0.97) *
        (1 - MathUtils.smoothstep(age, 2.23, 3.1));
      aim = clamp(Math.sin(a) * 0.62, -0.31, 0.31) * weight;
      nod =
        clamp(Math.atan2(1.61 - ty, Math.hypot(dx, dz)), -0.14, 0.19) * weight;
    }
    // The eyes find the screen before the chin follows. Release as soon
    // as movement begins so the next turning input always wins.
    const rate = speed > 0.08 ? 16 : 6;
    pose.eye = damp(pose.eye, aim, 22, dt);
    pose.yaw = damp(pose.yaw, aim, rate, dt);
    pose.pitch = damp(pose.pitch, nod, rate, dt);
    return pose;
  };
}
