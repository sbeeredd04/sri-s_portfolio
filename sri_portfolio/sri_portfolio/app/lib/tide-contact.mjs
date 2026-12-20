import { InstancedMesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { soleGeometry } from "./tide-grounding.mjs";

// In the authored neutral pose +Z points toward the toe. Use the actual
// lowest ring, not the rounded cap of the boot or its ankle pivot.
function tread(avatar, side) {
  const { foot, local } = soleGeometry(avatar, side);
  foot.updateWorldMatrix(true, false);
  const rest = local.map((p) => p.clone().applyMatrix4(foot.matrixWorld));
  const ground = Math.min(...rest.map((p) => p.y));
  let toe, heel;
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].y > ground + 0.002) continue;
    if (toe === undefined || rest[i].z > rest[toe].z) toe = i;
    if (heel === undefined || rest[i].z < rest[heel].z) heel = i;
  }
  return { foot, heel: local[heel], toe: local[toe] };
}

// Two small patches from the current skinned pose. Sun shadows are amortized
// over multiple frames. Near-field contact follows *every* footfall, even
// when the visitor is standing in shade. No new render target or texture.
export function soleShadows(avatar, grade) {
  const boots = ["L", "R"].map((side) => tread(avatar, side));
  const heels = boots.map(() => new Vector3());
  const toes = boots.map(() => new Vector3());
  const plane = new Vector3(0, 0, 0),
    normal = new Vector3();
  const material = new ShaderMaterial({
    uniforms: {
      plane: { value: plane },
      heels: { value: heels },
      toes: { value: toes },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform vec3 heels[2], toes[2], plane;
      varying vec2 offset, rise;
      varying float span;
      void main(){
        vec3 h = heels[gl_InstanceID], t = toes[gl_InstanceID];
        rise = vec2(h.y-dot(plane,vec3(h.xz,1.)),t.y-dot(plane,vec3(t.xz,1.)));
        vec2 axis = t.xz - h.xz;
        span = length(axis);
        axis = span > .001 ? axis / span : vec2(0.,1.);
        offset = position.xy * vec2(.33,span+.30);
        vec2 ground = .5*(t.xz+h.xz) + offset.y*axis + offset.x*vec2(-axis.y,axis.x);
        gl_Position = projectionMatrix * viewMatrix * vec4(ground.x,.009+dot(plane,vec3(ground,1.)),ground.y,1.);
      }`,
    fragmentShader: `
      varying vec2 offset, rise;
      varying float span;
      void main(){
        float phase = clamp(.5 + offset.y/max(.001,span),0.,1.);
        float gap = max(0., mix(rise.x,rise.y,phase));
        float d = length(vec2(offset.x,max(0.,abs(offset.y)-span*.34)));
        float width = .049 + .36*min(gap,.10);
        float core = exp(-1.15*d*d/(width*width));
        float softness = 1.-smoothstep(.025,.148,d);
        float contact = (.50*core + .22*softness)*exp(-19.*gap);
        gl_FragColor = vec4(.006,.005,.012,contact);
      }`,
  });
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, 2);
  mesh.name = "Boot contact";
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return {
    mesh,
    update() {
      mesh.visible = avatar.visible;
      if (!mesh.visible) return;
      if (grade) {
        const { x, z } = avatar.position;
        const h = grade(x, z, normal);
        plane.set(-normal.x / normal.y, -normal.z / normal.y, 0);
        plane.z = h - plane.x * x - plane.y * z;
      }
      for (let i = 0; i < boots.length; i++) {
        const { foot, heel, toe } = boots[i];
        foot.updateWorldMatrix(true, false);
        heels[i].copy(heel).applyMatrix4(foot.matrixWorld);
        toes[i].copy(toe).applyMatrix4(foot.matrixWorld);
      }
    },
    dispose() {
      mesh.dispose();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
