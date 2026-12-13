// One metre-scale wave field for hull buoyancy, wakes and visible sea normals.
// Unequal directions, wavelengths and local envelopes keep individual crests
// from running as a regular grating across the entire bay.
export const seaWaves = [
  { k: [.24, .17], amplitude: 1, speed: .69, seed: .4 },
  { k: [-.39, .28], amplitude: .63, speed: .91, seed: 2.3 },
  { k: [.67, .46], amplitude: .34, speed: 1.27, seed: 4.1 },
  { k: [-.83, 1.19], amplitude: .18, speed: 1.66, seed: 1.7 },
  { k: [1.53, -.91], amplitude: .09, speed: 1.97, seed: 5.6 },
  { k: [2.47, 1.73], amplitude: .045, speed: 2.43, seed: 3.2 },
];
const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
export function seaHeight(x, z, time, wind = 4) {
  const strength = .025 + clamp(wind / 15, 0, 1) * .065;
  let height = 0;
  for (const { k, amplitude, speed, seed } of seaWaves) {
    const warp = 1.3 * Math.sin(x * .127 + z * .191 + time * .04 + seed)
      + .55 * Math.sin(-x * .273 + z * .139 - time * .07 + seed * .37);
    const envelope = .7 + .3 * Math.sin(x * .113 - z * .173 + seed + time * .025);
    height += amplitude * envelope * Math.sin(x * k[0] + z * k[1] + warp - time * speed + seed);
  }
  return strength * height;
}
const glsl = (value) => Number.isInteger(value) ? `${value}.0` : String(value);
// The GPU uses the same spectrum; only unresolved detail is filtered according
// to its projected footprint. Boats sample the unfiltered physical field.
export const seaHeightGLSL = `
float bayWave(vec2 q,float t,vec2 k,float speed,float seed) {
  float warp=1.3*sin(dot(q,vec2(.127,.191))+t*.04+seed)
    +.55*sin(dot(q,vec2(-.273,.139))-t*.07+seed*.37);
  float envelope=.7+.3*sin(dot(q,vec2(.113,-.173))+seed+t*.025);
  return envelope*sin(dot(q,k)+warp-t*speed+seed);
}
float bayHeight(vec2 q,float t,float wind,float footprint) {
  return (.025+clamp(wind,0.,1.)*.065)*(
${seaWaves.map(({ k, amplitude, speed, seed }) => `    ${glsl(amplitude)}*bayWave(q,t,vec2(${k.map(glsl).join(',')}),${glsl(speed)},${glsl(seed)})*(1.-smoothstep(.4,1.25,footprint*${glsl(Math.hypot(...k))}))`).join('+\n')});
}
float bayHeight(vec2 q,float t,float wind) {return bayHeight(q,t,wind,0.);}
`;
