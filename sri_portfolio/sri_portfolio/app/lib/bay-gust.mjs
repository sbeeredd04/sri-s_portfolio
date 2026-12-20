// The lawn, trees, water and wind bed sample one travelling pressure field.
// windTravel is already integrated by the bay. Changing the wind direction
// must not relocate the front or restart the audio phase.
const drift = 0.155;
const frontX = 0.38,
  frontZ = 0.16,
  sweep = 0.45,
  swell = 0.61;
const wakeX = -0.29,
  wakeZ = 0.53,
  curl = 0.56,
  rate = 0.73;
const low = -0.86,
  high = 0.92,
  a = 0.64,
  b = 0.36;
export const gustGLSL = `
float bayGust(vec2 worldXZ, vec2 windTravel, float elapsed) {
  vec2 p = worldXZ - windTravel * ${drift};
  float front = sin(dot(p,vec2(${frontX},${frontZ}))+${sweep}*sin(elapsed*${swell}));
  float wake = sin(dot(p,vec2(${wakeX},${wakeZ}))+${curl}*front-elapsed*${rate});
  return smoothstep(${low},${high},${a}*front+${b}*wake);
}
`;

// Keep a scalar on the audio frame. The mixer's retained listener snapshot
// must not retain the whole set of render uniforms and their textures.
export function listenerGust(u, point) {
  if (!u) return null;
  const travel = u.windTravel.value,
    time = u.elapsed.value;
  const x = point.x - travel.x * drift,
    z = point.z - travel.y * drift;
  const front = Math.sin(
    x * frontX + z * frontZ + sweep * Math.sin(time * swell),
  );
  const wake = Math.sin(x * wakeX + z * wakeZ + curl * front - time * rate);
  const t = Math.max(
    0,
    Math.min(1, (a * front + b * wake - low) / (high - low)),
  );
  return t * t * (3 - 2 * t);
}
