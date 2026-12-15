import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import {
  deck,
  ground,
  lampX,
  lampZ,
  road,
  surface,
  track,
} from "./night-walk.mjs";

export function paving(rect) {
  const geo = new T.BufferGeometry(),
    v = surface(rect),
    uv = [];
  for (let i = 0; i < v.length; i += 3) uv.push(v[i] / 3.35, -v[i + 2] / 3.35);
  geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("uv1", geo.getAttribute("uv"));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}
// One cached reflection target per scene. The street uses a stone finish,
// while the waterfront supplies its own grain and joint response.
export function rainFilm(normal, small, surface, finish) {
  const [l, r, a, b] = [road.cliff, road.front, road.brow, road.max];
  const ref = new Reflector(surface || new T.PlaneGeometry(r - l, b - a), {
    multisample: 0,
    clipBias: 0.00001,
    textureWidth: small ? 288 : 640,
    textureHeight: small ? 384 : 384,
    shader: {
      uniforms: {
        ...Reflector.ReflectorShader.uniforms,
        grooves: { value: null },
        amount: { value: 0.45 },
        ...finish?.uniforms,
      },
      vertexShader:
        finish?.vertexShader ??
        `
      uniform mat4 textureMatrix;
      varying vec4 tex; varying vec3 wp;
      void main(){
        tex=textureMatrix*vec4(position,1.);
        wp=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:
        finish?.fragmentShader ??
        `
      uniform sampler2D tDiffuse,grooves;
      uniform float amount;
      varying vec4 tex; varying vec3 wp;
      void main(){
        vec2 uv=wp.xz*vec2(1.,-1.)/3.35;
        vec3 n=texture2D(grooves,uv).xyz*2.-1.;
        float ripple=texture2D(grooves,uv*vec2(2.3,4.)).x-.5;
        vec2 p=tex.xy/tex.w+vec2(n.x*.018,(n.y+ripple)*.095);
        vec3 glow=.4*texture2D(tDiffuse,p).rgb;
        for(int i=1;i<=3;i++){
          vec2 shift=vec2(.0008,.005)*float(i);
          glow+=.10*(texture2D(tDiffuse,p+shift).rgb+texture2D(tDiffuse,p-shift).rgb);
        }
        float f=1.-abs(normalize(cameraPosition-wp).y);
        float puddle=smoothstep(-.2,.26, sin(wp.x*1.7+wp.z*.61)*.24 + sin(wp.z*2.5-wp.x)*.11 + ripple);
        float edge=${surface ? "1." : "smoothstep(-16.,-12.,wp.z)"};
        gl_FragColor=vec4(glow, edge*amount*(.43+.57*puddle)*(.25+f)*max(.2,n.z));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    },
  });
  // The transparency pass can revisit the same reflector. Only the main
  // camera can refresh it, and never more than once per simulation tick.
  const refresh = ref.onBeforeRender;
  ref.userData.dirty = true;
  ref.onBeforeRender = function (renderer, scene, camera, ...rest) {
    if (!this.userData.dirty || scene.overrideMaterial) return;
    this.userData.dirty = false;
    refresh.call(this, renderer, scene, camera, ...rest);
  };
  ref.material.uniforms.grooves.value = normal;
  ref.material.transparent = true;
  ref.material.depthWrite = false;
  ref.rotation.x = -Math.PI / 2;
  if (surface) ref.position.y = 0.003;
  else ref.position.set((r + l) / 2, 0.003, (a + b) / 2);
  return ref;
}
export function haloMap() {
  const n = 128,
    data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - 63.5, y - 63.5) / 64;
      data.set(
        [
          255,
          255,
          255,
          255 *
            Math.max(
              0,
              (Math.exp(-d * d * 6) * 0.27 + Math.exp(-d * d * 53) * 0.72) *
                (1 - d),
            ),
        ],
        (y * n + x) * 4,
      );
    }
  const t = new T.DataTexture(data, n, n);
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export function streetSet(textures, small) {
  const group = new T.Group(),
    floors = [];
  const [c, n, arm, brick, bn, ba] = textures;
  for (const t of textures) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    t.needsUpdate = true;
  }
  brick.colorSpace = c.colorSpace = T.SRGBColorSpace;
  const standard = (color, options = {}) =>
    new T.MeshStandardMaterial({ color, ...options });
  const path = standard(0xadaebe, {
    map: c,
    normalMap: n,
    roughnessMap: arm,
    aoMap: arm,
    roughness: 0.59,
    normalScale: new T.Vector2(0.7, 0.7),
  });
  const street = standard(0x797784, {
    map: brick,
    normalMap: bn,
    roughnessMap: ba,
    aoMap: ba,
    roughness: 0.58,
  });
  // Local bounced lamplight is evaluated in street metres. Its pools remain
  // fixed under each lamp even when the directional shadow camera moves.
  const pool = { value: 1 };
  for (const mat of [street, path]) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.warmPool = pool;
      shader.vertexShader =
        "varying vec3 streetPos;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nstreetPos=position;",
        );
      shader.fragmentShader =
        "uniform float warmPool; varying vec3 streetPos;\n" +
        shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `
      #include <emissivemap_fragment>
      float dx = streetPos.x - ${lampX.toFixed(2)};
      float lamps = 0.;
      ${lampZ.map((z) => "lamps += exp(-.21*pow(abs(streetPos.z-(" + z.toFixed(2) + ")),2.));").join("\n")}
      totalEmissiveRadiance += diffuseColor.rgb * vec3(.95,.398,.106)*warmPool*lamps*exp(-.18*dx*dx);
      `,
        );
    };
  }
  for (const rect of deck) {
    const mesh = new T.Mesh(
      paving(rect),
      rect[0] === road.cliff ? street : path,
    );
    mesh.receiveShadow = true;
    group.add(mesh);
    floors.push(mesh);
  }
  const film = rainFilm(n, small);
  group.add(film);
  const bronze = standard(0xae7440, { metalness: 0.68, roughness: 0.32 });
  const iron = standard(0x25303b, { metalness: 0.57, roughness: 0.41 });
  const steel = standard(0xa79b8c, { metalness: 0.74, roughness: 0.22 });
  const curb = standard(0x787675, { roughness: 0.67 });
  const lamp = new T.MeshBasicMaterial({
    color: new T.Color(3.9, 2.15, 0.67),
    toneMapped: false,
  });
  const batches = new Map();
  function add(m, g, x, y, z, ax = 0) {
    g.rotateX(ax);
    g.translate(x, y, z);
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m).push(g);
  }
  function block(m, x, y, z, w, h, d, ax = 0) {
    add(m, new T.BoxGeometry(w, h, d), x, y, z, ax);
  }
  function turn(m, x, y, z, profile, sides = 12) {
    add(
      m,
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        sides,
      ),
      x,
      y,
      z,
    );
  }
  // The hill and level section meet along one transverse joint. The two
  // running rails flank the dark cable slot. Street ends have stone parapets.
  for (const [a, b] of [
    [road.min, road.brow],
    [road.brow, road.max],
  ]) {
    const z = (a + b) / 2,
      y = ground(z),
      length = Math.hypot(b - a, ground(a) - ground(b)),
      angle = Math.atan2(ground(a) - ground(b), b - a);
    const beam = (m, x, h, w, d) => block(m, x, y + h, z, w, d, length, angle);
    beam(curb, -0.3, -0.29, 10.6, 0.56);
    beam(curb, road.curb, -0.037, 0.25, 0.091);
    beam(iron, road.track, 0.005, 0.095, 0.012);
    for (const sign of [-1, 1]) {
      const axis = road.track + (sign * track.gauge) / 2;
      beam(iron, axis, 0.006, 0.183, 0.011);
      beam(steel, axis, 0.013, 0.079, 0.012);
      beam(steel, road.track + sign * 0.065, 0.008, 0.035, 0.009);
    }
    beam(curb, -5.4, 0.13, 0.39, 0.28);
    for (const h of [0.38, 0.92]) beam(iron, -5.39, h, 0.053, 0.062);
    beam(bronze, -5.39, 0.97, 0.077, 0.045);
    const count = Math.ceil((b - a) / 1.93);
    for (let i = 0; i < count; i++) {
      const s = a + ((b - a) * i) / count;
      turn(
        iron,
        -5.39,
        ground(s),
        s,
        [
          [0.079, 0.23],
          [0.079, 0.39],
          [0.05, 0.44],
          [0.039, 0.85],
          [0.066, 0.88],
          [0.066, 0.96],
          [0, 0.96],
        ],
        8,
      );
    }
  }
  for (const z of [road.min + 0.15, road.max - 0.15]) {
    const y = ground(z);
    block(curb, -0.325, y + 0.09, z, 10.55, 0.28, 0.3);
    for (let i = 0; i <= 11; i++) {
      const x = -5.44 + i * 0.925;
      turn(
        iron,
        x,
        y,
        z,
        [
          [0.08, 0.22],
          [0.08, 0.31],
          [0.045, 0.36],
          [0.034, 0.915],
          [0.05, 0.945],
          [0.05, 1.01],
        ],
        8,
      );
    }
    for (const h of [0.38, 0.63, 0.96])
      block(iron, -0.35, y + h, z, 10.29, 0.055, 0.06);
    block(bronze, -0.35, y + 1.01, z, 10.29, 0.05, 0.075);
  }
  const glow = new T.SpriteMaterial({
    map: haloMap(),
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    color: 0xff963d,
  });
  for (const z of lampZ) {
    const y = ground(z),
      x = lampX;
    turn(iron, x, y, z, [
      [0.19, -0.06],
      [0.19, 0.12],
      [0.15, 0.15],
      [0.126, 0.43],
      [0.14, 0.47],
      [0.14, 0.51],
      [0.092, 0.57],
      [0.058, 0.83],
      [0.044, 2.52],
      [0.086, 2.59],
      [0.09, 2.66],
      [0.184, 2.72],
      [0.184, 2.77],
      [0, 2.77],
    ]);
    turn(bronze, x, y, z, [
      [0.14, 0.45],
      [0.147, 0.48],
      [0.14, 0.5],
      [0.109, 0.53],
    ]);
    turn(
      lamp,
      x,
      y,
      z,
      [
        [0.132, 2.765],
        [0.203, 3.14],
        [0.203, 3.19],
      ],
      6,
    );
    for (let i = 0; i < 6; i++) {
      const t = (i * Math.PI) / 3,
        stem = new T.CylinderGeometry(0.013, 0.01, 0.44, 6);
      stem.rotateZ(-0.168);
      stem.rotateY(t - Math.PI / 2);
      add(
        iron,
        stem,
        x + Math.sin(t) * 0.171,
        y + 2.969,
        z + Math.cos(t) * 0.171,
      );
    }
    turn(
      iron,
      x,
      y,
      z,
      [
        [0.229, 3.16],
        [0.235, 3.225],
        [0.26, 3.23],
        [0.26, 3.25],
        [0.08, 3.36],
        [0.036, 3.44],
        [0, 3.48],
      ],
      6,
    );
    turn(
      bronze,
      x,
      y,
      z,
      [
        [0.24, 3.19],
        [0.24, 3.21],
      ],
      6,
    );
    const aura = new T.Sprite(glow);
    aura.scale.setScalar(2.62);
    aura.position.set(x, y + 3, z);
    group.add(aura);
  }
  for (const [m, gs] of batches) {
    const part = new T.Mesh(mergeGeometries(gs), m);
    part.castShadow = part.receiveShadow = true;
    group.add(part);
    gs.forEach((g) => g.dispose());
  }
  return {
    group,
    glow,
    film,
    floors,
    pool,
    dispose() {
      group.traverse((p) => {
        if (p.isMesh) {
          p.geometry.dispose();
          p.material.dispose();
        }
      });
      film.getRenderTarget().dispose();
      glow.map.dispose();
      glow.dispose();
    },
  };
}
