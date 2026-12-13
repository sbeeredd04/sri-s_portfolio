import * as T from "three";
import { globalPoint, islands } from "./tide-survey.mjs";
import { paving, districts } from "./tide-plan.mjs";
import { road } from "./night-walk.mjs";

// Conservative envelopes in the same metres as loft.glb and tram.glb.
// The west edge of the swept copper roof projects 1.261 m past the facade.
// On the hill the high end of the tram roof projects past the underframe.
export const shelter = {
  eave: road.front - 1.33,
  halfWidth: 1.31,
  halfLength: 4.86,
  height: 3.61,
};
const span = 48;
const dimensions = `
uniform float elapsed,rain,dark,activeHits;
uniform vec2 wind;
uniform vec3 car;
uniform vec3 horizon;
attribute vec4 seed;
varying float visibility;
varying vec2 grain;
varying float cycle;
varying vec3 tint;
float roadY(float z){return max(0.,${road.brow.toFixed(1)}-z)*${road.grade};}
float underCar(vec3 p){
 vec3 box = vec3(abs(p.x-(${road.track})),abs(p.z-car.x),p.y-car.y+(p.z-car.x)*car.z);
 return float(all(lessThan(box,vec3(${shelter.halfWidth},${shelter.halfLength},${shelter.height}))));
}
void main(){
 // World-anchored landing sites wrap at the far edges of the rain volume.
 // Every ring grows from the exact landing of an individual drop.
 float z=cameraPosition.z+mod(seed.z-cameraPosition.z+24.,48.)-24.;
 float floorY=roadY(z);
 bool street=seed.x>${road.cliff} && z>${road.min.toFixed(1)} && z<${road.max.toFixed(1)};
 vec3 hit=vec3(seed.x,street?floorY:-5.,z);
 float seconds=1.28+.53*seed.w;
 float phase=fract(seed.y+elapsed/seconds);
 float alpha=1.;
 vec3 p;
 grain=position.xy;
 #ifdef RING
   cycle=phase*seconds/.39;
   alpha=(1.-smoothstep(.24,1.,cycle))*(1.-underCar(hit));
   alpha*=float(z>${road.min + 0.5} && z<${road.max - 0.5});
   vec2 d=grain*mix(.034,.103,seed.w)*sqrt(min(1.,cycle));
   p=hit+vec3(d.x,.013,d.y);
   p.y=roadY(p.z)+.013;
   alpha*=1.-smoothstep(6.,12.,distance(cameraPosition,hit));
 #else
   float shutter=(.015+.013*rain)*(.74+.45*seed.w);
   float tail=position.y*.5+.5;
   float untilHit=(1.-phase)*seconds;
   vec3 velocity=vec3(wind.x*.29,-(9.+2.7*seed.w),wind.y*.29);
   vec3 centre=hit-velocity*untilHit;
   float distanceToEye=distance(centre,cameraPosition);
   p=centre-velocity*shutter*tail;
   p+=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x*clamp(.00091*distanceToEye,.004,.016);
   float cover=max(underCar(centre),underCar(centre-velocity*shutter));
   float edge=max(centre.x,centre.x-velocity.x*shutter);
   float height=centre.x>${road.cliff}?roadY(centre.z):-5.;
   alpha=float(seed.x<.35 || float(gl_InstanceID)<activeHits)*(1.-cover)*(1.-smoothstep(${shelter.eave - 0.12},${shelter.eave},edge));
   alpha*=smoothstep(.03,.25,centre.y-height)*smoothstep(.05,.3,phase);
   alpha*=smoothstep(.58,1.9,distanceToEye)*(1.-smoothstep(13.,23.,distanceToEye));
   cycle=tail;
 #endif
 alpha*=1.-smoothstep(17.,23.8,abs(z-cameraPosition.z));
 tint=mix(vec3(.72,.84,1.02),vec3(.36,.55,.85),dark)+.22*horizon;
 visibility=alpha*(.59+.41*seed.w)*(.64+.36*rain);
 gl_Position=alpha>.002?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
}
`;
// Eaves measured from the local finished models. The allowance covers a
// streak's half-width as well as the small position error of Meshopt packing.
export const localEaves = {
  home: [-16.76, 13.54, -11.35, 11.11],
  foundry: [-12.73, 12.73, -8.81, 8.81],
  "after-hours": [-13.18, 13.18, -12.26, 9.21],
  fieldnotes: [-13.48, 13.48, -9.52, 9.36],
};
function cover(site, [left, right, back, front]) {
  const [x, , z] = globalPoint(site, [left, 0, back]);
  const [u, , v] = globalPoint(site, [right, 0, front]);
  return new T.Vector4(
    Math.min(x, u),
    Math.min(z, v),
    Math.max(x, u),
    Math.max(z, v),
  );
}
export const islandRoofs = [
  ...islands.map((site) => cover(site, localEaves[site.id])),
  ...islands.map((site) => {
    const [left, right, back, front] = districts[site.id].bounds;
    // Include the gutters and the glazed entrance at the outer end.
    return cover(site, [left - 0.18, right + 0.18, back - 0.18, front + 0.18]);
  }),
];

// The deck polygons include both edges of each mitred bend. Evaluate their
// inward half-planes in world metres. Rings stop short of the guardrails.
function deckConditions(poly) {
  const planes = poly.map(([x, z], i) => {
    const [u, v] = poly[(i + 1) % poly.length];
    const len = Math.hypot(u - x, v - z);
    const a = (v - z) / len,
      b = (x - u) / len;
    return `dot(q,vec2(${a.toFixed(7)},${b.toFixed(7)}))>${(a * x + b * z + 0.23).toFixed(6)}`;
  });
  return `if(${planes.join(" && ")}) return true;`;
}

const islandRain = `
uniform float elapsed,rain,dark,tide;
uniform vec2 wind;
uniform vec3 horizon;
uniform vec4 roofs[${islandRoofs.length}];
attribute vec4 seed;
varying float visibility;
varying vec2 grain;
varying float cycle;
varying vec3 tint;
bool deck(vec2 q){
 ${paving.map(deckConditions).join("\n")}
 return false;
}
bool sheltered(vec2 a,vec2 b){
 for(int i=0;i<${islandRoofs.length};i++){
   vec4 box=roofs[i];
   if(all(greaterThanEqual(max(a,b),box.xy)) && all(lessThanEqual(min(a,b),box.zw)))return true;
 }
 return false;
}
void main(){
 // Wrap both axes of the camera volume. Sites stand still in world space
 // until they pass the faded perimeter and can reappear on the other side.
 vec2 delta=mod(seed.xz-cameraPosition.xz+24.,48.)-24.;
 vec2 xz=cameraPosition.xz+delta;
 bool boards=deck(xz);
 vec3 hit=vec3(xz.x,boards?0.:-5.+tide,xz.y);
 float seconds=1.28+.53*seed.w;
 float phase=fract(seed.y+elapsed/seconds);
 vec3 p;
 float alpha=0.;
 grain=position.xy;
 #ifdef RING
   cycle=phase*seconds/.39;
   alpha=float(boards && !sheltered(xz-.103,xz+.103))*(1.-smoothstep(.24,1.,cycle));
   vec2 d=grain*mix(.034,.103,seed.w)*sqrt(min(1.,cycle));
   p=hit+vec3(d.x,.013,d.y);
   alpha*=1.-smoothstep(6.,12.,distance(cameraPosition,hit));
 #else
   float shutter=(.015+.013*rain)*(.74+.45*seed.w);
   float tail=position.y*.5+.5;
   vec3 velocity=vec3(wind.x*.29,-(9.+2.7*seed.w),wind.y*.29);
   vec3 centre=hit-velocity*((1.-phase)*seconds);
   vec3 endPoint=centre-velocity*shutter;
   float distanceToEye=distance(centre,cameraPosition);
   p=mix(centre,endPoint,tail);
   p+=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x*clamp(.00091*distanceToEye,.004,.016);
   alpha=float(!sheltered(centre.xz,endPoint.xz));
   alpha*=smoothstep(.03,.25,centre.y-hit.y)*smoothstep(.05,.3,phase);
   alpha*=smoothstep(.58,1.9,distanceToEye)*(1.-smoothstep(13.,23.,distanceToEye));
   cycle=tail;
 #endif
 alpha*=1.-smoothstep(17.,23.8,max(abs(delta.x),abs(delta.y)));
 tint=mix(vec3(.72,.84,1.02),vec3(.36,.55,.85),dark)+.22*horizon;
 visibility=alpha*(.59+.41*seed.w)*(.64+.36*rain);
 gl_Position=alpha>.002?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
}
`;

const streak = `
varying vec3 tint;
varying vec2 grain;
varying float cycle,visibility;
void main(){
 #ifdef RING
   float d=length(grain);
   float rim=1.-smoothstep(.06,.225,abs(d-.77));
   float centre=(1.-smoothstep(.1,.53,d))*(1.-smoothstep(.09,.41,cycle));
   float a=visibility*(.59*rim+.79*centre);
 #else
   float a=visibility*.52*(1.-smoothstep(.07,1.,abs(grain.x)))*(1.-cycle*.9);
 #endif
 gl_FragColor=vec4(tint,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;

// Two instanced draws, no per-frame buffer uploads. The first block lands on
// bare paving, followed by drops over rail, parapet and water.
export function precipitation(small, u, archipelago = false) {
  const group = new T.Group();
  group.visible = false;
  group.name = "Harbour precipitation";
  const count = small ? 2400 : 5200;
  const hits = Math.round(count * 0.29);
  const data = new Float32Array(count * 4);
  let state = 4923;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const x = archipelago
      ? span * random()
      : i < hits
        ? 0.36 + random() * 3.04
        : i % 2 === 0
          ? -5.27 + random() * 5.57
          : -5.75 - random() * 16;
    data.set([x, random(), span * random(), random()], i * 4);
  }
  const samples = new T.InstancedBufferAttribute(data, 4);
  u.activeHits = { value: 0 };
  if (archipelago) u.roofs = { value: islandRoofs };
  u.car = { value: new T.Vector3(1e4, 0, 0) };
  function make(ring) {
    const geo = new T.InstancedBufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
    );
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute("seed", samples);
    geo.instanceCount = 0;
    const mat = new T.ShaderMaterial({
      uniforms: u,
      defines: ring ? { RING: 1 } : {},
      vertexShader: archipelago ? islandRain : dimensions,
      fragmentShader: streak,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    });
    mat.forceSinglePass = true;
    const mesh = new T.Mesh(geo, mat);
    mesh.name = ring ? "Paving impacts" : "Rain";
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    group.add(mesh);
    return mesh;
  }
  const drops = make(false),
    rings = make(true);
  return {
    group,
    set(rain) {
      // The paving sites form the first block, so keep a representative share
      // of the offshore/rail sites even at the lowest measured drizzle.
      const fraction = Math.sqrt(rain);
      if (archipelago) {
        drops.geometry.instanceCount = Math.ceil(count * fraction);
        rings.geometry.instanceCount = Math.ceil(count * 0.68 * fraction);
        return;
      }
      rings.geometry.instanceCount = Math.ceil(hits * fraction);
      drops.geometry.instanceCount = rain
        ? hits + Math.ceil((count - hits) * fraction)
        : 0;
      u.activeHits.value = rings.geometry.instanceCount;
    },
    update(camera, view, still, tram) {
      group.visible = !still && u.rain.value > 0 && view !== "world";
      if (!group.visible) return;
      rings.visible = view !== "studio";
      if (archipelago) return;
      if (tram)
        u.car.value.set(
          tram.position.z,
          tram.position.y,
          Math.tan(tram.rotation.x),
        );
      else u.car.value.set(1e4, 0, 0);
    },
    dispose() {
      for (const part of [drops, rings]) {
        part.geometry.dispose();
        part.material.dispose();
      }
    },
  };
}
