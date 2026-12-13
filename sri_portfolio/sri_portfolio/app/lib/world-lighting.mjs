import { fallbackWeather } from "./weather.mjs";

export const lightModes = ["live", "day", "dusk", "night"];

// Time previews change the sun, never the measured/selected weather or clock.
export function resolveWorldLight(mode, live, weather) {
  const presets = {
    day: { daylight: 1, direction: [-0.72, 0.56, 0.41], warmth: 0.18 },
    dusk: { daylight: 0.48, direction: [-0.91, 0.16, 0.41], warmth: 1 },
    night: { daylight: 0, direction: [0, -1, 0], warmth: 0 },
  };
  return {
    ...live,
    ...(presets[mode] || {
      daylight: live?.daylight ?? 0,
      direction: live?.direction || [0, -1, 0],
      warmth: live?.warmth || 0,
    }),
    weather: weather || fallbackWeather,
  };
}

// Cloud cover exchanges directional light for broad sky fill. Keep the floor
// low at night so amber practicals illuminate surfaces instead of disappearing
// against an equally bright blue wash. All intensities are scene-linear.
export function illumination({ daylight, weather }, interior = false) {
  const d = Math.max(0, Math.min(1, daylight));
  const cloud = weather?.cloud ?? 0;
  const rain = weather?.rain ?? 0;
  const diffuse = cloud * cloud;
  // A broad key under the cloud deck keeps recesses and roof planes readable in rain.
  const dayKey = 3.1 * (1 - diffuse * .84);
  return {
    direct: (0.76 * (1 - d) * (1 - diffuse * .8) + d * dayKey) *
      (interior ? 0.6 : 1),
    sky: (0.34 + (1 - d) * diffuse * .1 + d * (1.08 + diffuse * 0.43)) *
      (1 - rain * 0.18) * (interior ? 0.58 : 1),
    ambient: (0.05 + d * 0.03) * (interior ? 0.6 : 1),
    practical: Math.min(1, 0.14 + (1 - d) * 0.86 + diffuse * 0.16),
  };
}

// The renderer uses scene.environmentIntensity for standard materials
// without an explicit environment map, so shape probe energy at the source.
export function environmentLightIntensity(daylight, cloud = 0) {
  const d = Math.max(0, Math.min(1, daylight));
  const cover = Math.max(0, Math.min(1, cloud));
  return 0.28 + d * (0.27 - 0.2 * cover * cover);
}
