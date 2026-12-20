import { gardens } from "./tide-gardens.mjs";
import { bridges, islands } from "./tide-survey.mjs";
import { width } from "./tide-plan.mjs";

// Keep both ends level, including the mitre at a change of direction.
// In metres. The central arch starts and ends with a horizontal tangent.
const profiles = {
  home: [2.05, 3.2],
  foundry: [1.42, 4],
  "after-hours": [0.82, 2.2],
  fieldnotes: [1.24, 4.3],
};
export const spans = bridges.map(({ from, path }) => {
  const mid = path.length / 2;
  const [x, z] = path[mid - 1],
    [u, v] = path[mid];
  const [peak, apron] = profiles[from];
  const length = Math.hypot(u - x, v - z);
  return {
    x,
    z,
    dx: (u - x) / length,
    dz: (v - z) / length,
    apron,
    length,
    peak,
  };
});

// The same height and tangent control the boards, route paint, motor,
// shoe contacts and camera. Normal is an optional caller-owned Vector3.
export function bridgeRise(x, z, normal) {
  normal?.set(0, 1, 0);
  for (const s of spans) {
    const u = x - s.x,
      v = z - s.z;
    if (Math.abs(u * s.dz - v * s.dx) > width / 2 + 0.6) continue;
    const t = u * s.dx + v * s.dz - s.apron;
    const run = s.length - 2 * s.apron;
    if (t <= 0 || t >= run) continue;
    const angle = (2 * Math.PI * t) / run;
    if (normal) {
      const slope = (s.peak * Math.PI * Math.sin(angle)) / run;
      normal.set(-s.dx * slope, 1, -s.dz * slope).normalize();
    }
    return s.peak * (0.5 - 0.5 * Math.cos(angle));
  }
  return 0;
}

// Precompute local frames. No matrix allocation or per-vertex trigonometry
// when sampling the verges under boots or the moving end of a guide line.
const wings = islands.map(({ id, wing, x, z, yaw }) => ({
  plan: gardens[id],
  x,
  z,
  wing,
  c: Math.round(Math.cos(yaw)),
  s: Math.round(Math.sin(yaw)),
}));
export function walkingRise(x, z, normal) {
  for (const w of wings) {
    const a = x - w.x,
      b = z - w.z;
    const u = w.wing * (a * w.c - b * w.s);
    if (u < 38 || u > 56.5) continue;
    const v = a * w.s + b * w.c;
    if (v < w.plan.bounds[2] - 0.5 || v > w.plan.bounds[3] + 0.5) continue;
    const row = w.plan.section;
    const t = Math.min((u - 38) * 4, row.length - 1),
      i = Math.min(Math.floor(t), row.length - 2);
    const dy = row[i + 1] - row[i];
    if (normal) {
      // Ease the tangent across two samples to avoid foot roll steps.
      const slope =
        2 *
        w.wing *
        ((row[i + 1] - row[Math.max(0, i - 1)]) * (1 - (t - i)) +
          (row[Math.min(i + 2, row.length - 1)] - row[i]) * (t - i));
      normal.set(-w.c * slope, 1, w.s * slope).normalize();
    }
    return row[i] + dy * (t - i);
  }
  return bridgeRise(x, z, normal);
}
