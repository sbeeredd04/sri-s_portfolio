import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";

// This loop stays in the navigable basin. Travel by arc length rather than
// control point index so the two narrows do not create bursts of speed.
const channel = new CatmullRomCurve3(
  [
    [-33, 14],
    [-25, 21],
    [-20, 26],
    [-19, 31],
    [-23, 36],
    [-30, 36],
    [-43, 29],
    [-49, 23],
    [-54, 15],
    [-55, 8],
    [-51, 3],
    [-44, 3],
  ].map(([x, z]) => new Vector3(x, 0, z)),
  true,
);
channel.arcLengthDivisions = 720;
const lap = channel.getLength();
export const foilPeriod = lap / 3.74;
const pointAt = (s, out) =>
  channel.getPointAt(s / lap - Math.floor(s / lap), out);

const rows = 40,
  columns = 12;
function wakeRibbon(water) {
  const geometry = new BufferGeometry();
  const positions = new BufferAttribute(
    new Float32Array((columns + 1) * (rows + 1) * 3),
    3,
  ).setUsage(DynamicDrawUsage);
  const uv = [],
    index = [];
  for (let row = 0; row <= rows; row++)
    for (let col = 0; col <= columns; col++) {
      const j = row * (columns + 1) + col;
      uv.push(col / columns, row / rows);
      if (row < rows && col < columns)
        index.push(
          j,
          j + 1,
          j + columns + 1,
          j + 1,
          j + columns + 2,
          j + columns + 1,
        );
    }
  geometry.setAttribute("position", positions);
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  const material = new ShaderMaterial({
    uniforms: { age: { value: 0 }, dark: water.u?.dark ?? { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
   varying vec2 coord;
   void main(){
     coord=uv;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
    fragmentShader: `
   varying vec2 coord;
   uniform float age,dark;
   float hash(vec2 p){return fract(sin(dot(p,vec2(17.43,61.93)))*4582.98);}
   float swell(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
   }
   void main(){
    vec2 p=coord*vec2(13.,65.)-vec2(.0,age*17.2);
    float foam=.62*swell(p)+.38*swell(p*2.413);
    float x=abs(coord.x*2.-1.);
    float t=coord.y;
    float edge=.62+.085*sin(21.*t-age*5.)+.23*(foam-.5);
    float rib=(x-edge)/(.105+.13*t);
    float wake=exp(-rib*rib)+.32*(1.-smoothstep(.3,.78,x));
    float a=smoothstep(.0,.055,t)*(1.-smoothstep(.23,1.,t))*smoothstep(.15,.76,foam)*wake;
    gl_FragColor=vec4(mix(vec3(.92,1.13,1.24),vec3(.21,.38,.62),dark),a*.86);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
  });
  material.forceSinglePass = true;
  const mesh = new Mesh(geometry, material);
  mesh.name = "Foil wake";
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.renderOrder = 1;
  return mesh;
}

export function foilMotion(model, water) {
  const group = new Group();
  group.name = "Channel shuttle";
  const boat = model.clone(true),
    wake = wakeRibbon(water);
  group.add(boat, wake);
  const front = new Vector3(),
    aft = new Vector3(),
    center = new Vector3(),
    dir = new Vector3();
  const vertices = wake.geometry.attributes.position;
  const height = (x, z) => -5 + water.heave(x, z);
  let last;
  function update(elapsed) {
    if (last === elapsed) return;
    last = elapsed;
    const s = (elapsed * lap) / foilPeriod;
    pointAt(s, center);
    pointAt(s + 1.85, front);
    pointAt(s - 1.85, aft);
    dir.subVectors(front, aft).normalize();
    const { x, z } = center;
    const pitch = (height(aft.x, aft.z) - height(front.x, front.z)) * 0.097;
    const roll =
      (height(x + dir.z, z - dir.x) - height(x - dir.z, z + dir.x)) * 0.17;
    const lean =
      ((front.x + aft.x - 2 * x) * dir.z - (front.z + aft.z - 2 * z) * dir.x) *
      0.127;
    boat.position.set(x, height(x, z), z);
    boat.rotation.set(
      pitch - 0.014,
      Math.atan2(dir.x, dir.z),
      roll - lean,
      "YXZ",
    );
    wake.material.uniforms.age.value = elapsed;
    // Each time slice starts at the two aft struts at their former heading.
    // The churn stays in the curved track even while the boat banks away.
    for (let i = 0; i <= rows; i++) {
      const t = i / rows,
        u = s - t * 12.9;
      pointAt(u, center);
      pointAt(u + 1.85, front);
      pointAt(u - 1.85, aft);
      dir.subVectors(front, aft).normalize();
      center.addScaledVector(dir, -2.39);
      for (let j = 0; j <= columns; j++) {
        const across = ((j * 2) / columns - 1) * (1.63 + t * 2.34);
        const px = center.x + dir.z * across,
          pz = center.z - dir.x * across;
        vertices.setXYZ(i * (columns + 1) + j, px, height(px, pz) + 0.065, pz);
      }
    }
    vertices.needsUpdate = true;
  }
  update(0);
  return {
    group,
    update,
    dispose() {
      wake.geometry.dispose();
      wake.material.dispose();
    },
  };
}
