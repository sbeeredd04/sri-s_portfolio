import { Color, Vector3 } from "three";
import { skyState } from "./atmosphere.mjs";
import { regions } from "./world-layout.mjs";

// Diffuse reflectance of the surfaces below a visitor at each waterfront.
// The light incident on those surfaces still comes from the current sky.
const groundReflectance = {
  studio: new Color("#96958c"),       // pale concrete and salt-weathered timber
  projects: new Color("#a59b8a"),     // stone apron
  court: new Color("#626b75"),        // dark, wet cinema deck
  entertainment: new Color("#626b75"),
  trail: new Color("#6b7158"),        // moss, needles and granite
  future: new Color("#969587"),       // shell aggregate and paper court
};

// Reflected light belongs to the world, not to the viewing camera. In
// particular, the globe's screen-space horizon must never enter the probe.
export function environmentProbeKey(world, solar) {
  const q = (n, steps) => Math.round((n || 0) * steps);
  return [world, q(solar.daylight, 16), q(solar.warmth, 16),
    ...solar.direction.map(n => q(n, 16)),
    q(solar.weather?.cloud, 8), q(solar.weather?.rain, 8)].join();
}

export function environmentProbeState(world, solar) {
  const region = regions.find(r => r.id === world);
  const up = region?.normal.clone() || new Vector3(0, 1, 0);
  const sun = new Vector3(...solar.direction).normalize();
  if (region) sun.applyQuaternion(region.rotation);
  const sky = skyState({world, altitude: 0, focusDistance: 100,
    daylight: solar.daylight, warmth: solar.warmth || 0,
    sunHeight: sun.dot(up), weather: solar.weather});
  const ground = groundReflectance[world];
  return {up, sun, ...sky, groundLight: ground ? sky.horizon.clone().multiply(ground) : null};
}
