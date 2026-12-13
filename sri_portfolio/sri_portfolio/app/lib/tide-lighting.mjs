import { globalPoint } from "./tide-survey.mjs";

const surfaceMaps = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "aoMap",
];
export function filterSurface(material, small, limit) {
  const lettering =
    material.name === "Studio prints" || material.name === "Night console";
  for (const key of surfaceMaps) {
    const map = material[key];
    if (!map) continue;
    const detail = lettering && key === "map" ? 8 : 4;
    const samples = Math.min(limit, small ? 2 : detail);
    // Shared GLTF maps (including packed roughness/metalness) upload once.
    if (map.anisotropy === samples) continue;
    map.anisotropy = samples;
    map.needsUpdate = true;
  }
}

export function aimShadow(sun, dir, place, view, body, reset) {
  const target = sun.target.position;
  if (view === "walk" || view === "desk") {
    // The driver moves the body to the exhibit stand even when the avatar
    // is hidden or the inspection lens is high above the bay.
    const dx = body.x - target.x;
    const dz = body.z - target.z;
    if (!reset && dx * dx + dz * dz <= (view === "desk" ? 0 : 64)) return;
    target.set(body.x, 0, body.z);
  } else {
    if (!reset) return;
    target.set(...globalPoint(place, [0, 0, 5.55]));
  }
  sun.position.copy(target).addScaledVector(dir, 49);
  sun.shadow.needsUpdate = true;
}

export function nextDpr(meter, fps, dpr, width, height, desktop, native) {
  // Require two fast two-second windows. Keep the lower budget on touch
  // devices, and back off before a demanding shot falls below 30 fps.
  if (!desktop || fps < 38) meter.fast = 0;
  else if (fps > 51) meter.fast = Math.min(2, meter.fast + 1);
  else if (meter.fast < 2) meter.fast = 0;
  const boost = meter.fast === 2;
  const max = Math.min(
    boost ? 1.85 : 1.5,
    Math.max(1, native),
    Math.sqrt((boost ? 4200000 : 2600000) / Math.max(1, width * height)),
  );
  const target = fps < 27 ? dpr - 0.16 : fps > 51 ? dpr + 0.09 : dpr;
  // A 4K viewport can exceed the pixel budget even at the usual DPR floor.
  return Math.min(max, Math.max(0.8, target));
}
