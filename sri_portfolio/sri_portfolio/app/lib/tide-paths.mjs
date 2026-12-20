import * as T from "three";
import { paving, rails } from "./tide-plan.mjs";
import { rainFilm, haloMap } from "./line-street.mjs";
const length = ([a, b], [c, d]) => Math.hypot(c - a, d - b);
const along = ([a, b], [c, d], f) => [a + (c - a) * f, b + (d - b) * f];

// At a bend the mitre is oblique to the span. Fan back to a square cut
// within the flat apron. Every plank on the climb is then level across
// its full width, avoiding a diagonal ridge through the contact surface.
function course(a, b, c, d, grade) {
  const start = along(a, b, 0.5),
    end = along(d, c, 0.5);
  if (!grade || !grade(...along(start, end, 0.5))) return along;
  const run = length(start, end);
  const dx = (end[0] - start[0]) / run,
    dz = (end[1] - start[1]) / run;
  return (p, q, t) => {
    const off = (p[0] - start[0]) * dx + (p[1] - start[1]) * dz;
    const blend = Math.min(1, (run * Math.min(t, 1 - t)) / 2);
    return along(p, q, t - (blend * off) / run);
  };
}

// Both finishes follow the same board edges. Fade out subpixel seams as
// the planks recede to avoid shimmering stripes while the camera moves.
const boardPitch = 0.052;
const boardJoint = `
  float boardJoint(float v) {
    float row = v / ${boardPitch};
    float footprint = max(.005, fwidth(row));
    float edge = abs(fract(row) - .5);
    return (1. - smoothstep(.16, .45, footprint)) *
      smoothstep(.482 - footprint * .5, .489 + footprint * .5, edge);
  }
`;

const timberFilm = {
  uniforms: { grainFinish: { value: null } },
  vertexShader: `
    uniform mat4 textureMatrix;
    #ifndef USE_TANGENT
      attribute vec4 tangent;
    #endif
    varying vec4 tex;
    varying vec3 wp;
    varying vec2 boardUv, grain;
    void main() {
      tex = textureMatrix * vec4(position, 1.);
      wp = (modelMatrix * vec4(position, 1.)).xyz;
      boardUv = uv;
      // Resolve the board's grain in the mirror camera's horizontal axis.
      // The reflector geometry is in local XY before it is laid flat.
      vec2 across = normalize(vec2(textureMatrix[0].x, textureMatrix[1].x)
        - .5 * vec2(textureMatrix[0].w, textureMatrix[1].w));
      grain = vec2(dot(tangent.xy, across), dot(vec2(-tangent.y, tangent.x), across));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse, grooves, grainFinish;
    uniform float amount;
    varying vec4 tex;
    varying vec3 wp;
    varying vec2 boardUv, grain;
    ${boardJoint}
    void main() {
      vec2 slope = texture2D(grooves, boardUv).xy * 2. - 1.;
      vec2 finish = texture2D(grainFinish, boardUv).rg;
      float polish = 1. - smoothstep(.54, .70, finish.g);
      vec2 bend = vec2(dot(grain, slope), dot(vec2(-grain.y, grain.x), slope));
      vec2 p = tex.xy / tex.w + bend * vec2(.018, .086);

      // A rough board spreads a lamp into a longer, softer reflection.
      // Five taps in the existing reflection buffer, shared on all spans.
      vec2 delta = vec2(.0008, .005) * mix(1.6, .84, polish);
      vec3 glow = .32 * texture2D(tDiffuse, p).rgb;
      glow += .225 * (texture2D(tDiffuse, p + delta).rgb + texture2D(tDiffuse, p - delta).rgb);
      glow += .115 * (texture2D(tDiffuse, p + 2. * delta).rgb + texture2D(tDiffuse, p - 2. * delta).rgb);

      float grazing = 1. - abs(normalize(cameraPosition - wp).y);
      float sheen = .15 + grazing * grazing * (.54 + .46 * grazing * grazing * grazing);
      float coat = amount * finish.r * mix(.58, 1.04, polish);
      float alpha = coat * sheen * (1. - .94 * boardJoint(boardUv.y));
      gl_FragColor = vec4(glow, clamp(alpha * (1. - .86 * smoothstep(.02,.55,wp.y)), 0., .72));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function floorMesh(grade) {
  const xyz = [],
    uv = [],
    index = [],
    rgb = [];
  function quad(a, b, c, d, height, u, v, shade) {
    const i = xyz.length / 3;
    for (const [x, z] of [a, b, c, d]) {
      xyz.push(x, height + (grade?.(x, z) ?? 0), z);
      rgb.push(shade, shade, shade);
    }
    uv.push(...u, ...v);
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  for (const [a, b, c, d] of paving) {
    const point = course(a, b, c, d, grade);
    const w = length(a, b),
      l = (length(b, c) + length(a, d)) / 2;
    const n = Math.round(l / 0.181);
    for (let i = 0; i < n; i++) {
      const j = i / n,
        k = (i + 1) / n;
      const u = i * 0.7548,
        v = i * boardPitch;
      const end = u + w / 3.6;
      quad(
        point(a, d, j),
        point(b, c, j),
        point(b, c, k),
        point(a, d, k),
        0,
        [u, v, end, v],
        [end, v + boardPitch, u, v + boardPitch],
        0.8 + 0.19 * Math.cos(i * 45.1),
      );
    }
  }
  const geo = new T.BufferGeometry();
  for (const [k, a, s] of [
    ["position", xyz, 3],
    ["color", rgb, 3],
    ["uv", uv, 2],
  ])
    geo.setAttribute(k, new T.Float32BufferAttribute(a, s));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
export function paths(maps, small, grade) {
  const group = new T.Group();
  const [map, normalMap, armMap] = maps.map((t) => {
    const s = t.clone();
    s.wrapS = s.wrapT = T.RepeatWrapping;
    s.anisotropy = 8;
    s.needsUpdate = true;
    return s;
  });
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new T.Vector2(0.53, 0.53),
    roughnessMap: armMap,
    roughness: 0.69,
    vertexColors: true,
    color: 0xe5b893,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader =
      boardJoint +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
    diffuseColor.rgb *= 1. - .7 * boardJoint(vMapUv.y);`,
      );
  };
  const floor = new T.Mesh(floorMesh(grade), material);
  floor.receiveShadow = true;
  const surface = floor.geometry.clone().rotateX(Math.PI / 2);
  surface.computeTangents();
  const film = rainFilm(normalMap, small, surface, timberFilm);
  film.material.uniforms.grainFinish.value = armMap;
  group.add(floor, film);
  const batches = {};
  const metal = new T.MeshStandardMaterial({
    color: 0x383438,
    roughness: 0.32,
    metalness: 0.68,
  });
  const brass = new T.MeshStandardMaterial({
    color: 0xc5804c,
    roughness: 0.26,
    metalness: 0.72,
  });
  const wire = new T.MeshStandardMaterial({
    color: 0xaa9a86,
    roughness: 0.28,
    metalness: 0.79,
  });
  const strip = new T.MeshBasicMaterial({
    color: new T.Color(1, 0.44, 0.109).multiplyScalar(4),
  });
  const pool = new T.MeshBasicMaterial({
    color: 0xff973a,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    blending: T.AdditiveBlending,
    map: haloMap(),
  });
  const dummy = new T.Object3D();
  const up = new T.Vector3(0, 1, 0),
    normal = up.clone();
  function part(m, [x, z], y, width, height, len, angle = 0, pitch = 0) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(pitch, angle, 0, "YXZ");
    if (m === pool) {
      dummy.quaternion.setFromUnitVectors(up, normal);
      dummy.rotateX(-Math.PI / 2);
    }
    dummy.scale.set(width, height, len);
    dummy.updateMatrix();
    const batch = (batches[m.uuid] ??= { m, items: [] });
    batch.items.push(dummy.matrix.clone());
  }
  for (const [a, b, span] of rails) {
    const angle = Math.atan2(b[0] - a[0], b[1] - a[1]),
      l = length(a, b);
    const n = Math.max(1, Math.ceil(l / 1.92));
    // Sample at post sockets and halfway between. The lengths below
    // follow the incline so the wires meet without daylight at each join.
    const steps = !grade
      ? 1
      : span
        ? n * 2
        : grade(...a) !== grade(...b)
          ? n * 4
          : 1;
    for (let j = 0; j < steps; j++) {
      const p = along(a, b, (j + 0.5) / steps);
      const y0 = grade?.(...along(a, b, j / steps)) ?? 0;
      const y1 = grade?.(...along(a, b, (j + 1) / steps)) ?? 0;
      const y = (y0 + y1) / 2,
        len = Math.hypot(l / steps, y1 - y0);
      const pitch = -Math.atan2(y1 - y0, l / steps);
      part(metal, p, y - 0.19, 0.157, 0.38, len + 0.035, angle, pitch);
      part(brass, p, y - 0.082, 0.164, 0.028, len + 0.003, angle, pitch);
      part(strip, p, y - 0.134, 0.159, 0.018, len + 0.002, angle, pitch);
      part(metal, p, y + 0.99, 0.061, 0.052, len + 0.02, angle, pitch);
      part(brass, p, y + 1.025, 0.063, 0.018, len + 0.025, angle, pitch);
      for (const h of [0.22, 0.41, 0.6, 0.79])
        part(wire, p, y + h, 0.009, 0.009, len + 0.001, angle, pitch);
    }
    for (let i = 0; i <= n; i++) {
      const q = along(a, b, i / n);
      const y = grade?.(q[0], q[1], normal) ?? 0;
      part(metal, q, y + 0.5, 0.058, 1, 0.055, angle);
      part(metal, q, y + 0.036, 0.132, 0.072, 0.136, angle);
      if (i % 3 === 1) {
        part(brass, q, y + 0.18, 0.106, 0.29, 0.106, angle);
        part(strip, q, y + 0.255, 0.112, 0.143, 0.112, angle);
        part(metal, q, y + 0.35, 0.121, 0.047, 0.121, angle);
        part(pool, q, y + 0.009, 2.3, 2.3, 1);
      }
      if (span && i % 4 === 1) {
        part(metal, q, y / 2 - 3.5, 0.32, 6.86 + y, 0.39, angle);
        part(brass, q, y - 0.73, 0.36, 0.088, 0.43, angle);
      }
    }
  }
  // The dark soffit is a single material and draw. Keep all four
  // surveyed corners of every section, including the mitred bends.
  const soffit = new T.BufferGeometry();
  const points = [],
    faces = [];
  for (const [a, b, c, d] of paving) {
    const point = course(a, b, c, d, grade);
    const n =
      grade && grade(...along(a, d, 0.5)) > 0
        ? Math.ceil(length(a, d) / 0.8)
        : 1;
    for (let k = 0; k < n; k++) {
      const i = points.length / 3;
      const quad = [
        point(a, d, k / n),
        point(b, c, k / n),
        point(b, c, (k + 1) / n),
        point(a, d, (k + 1) / n),
      ];
      for (const [x, z] of quad)
        points.push(x, (grade?.(x, z) ?? 0) - 0.307, z);
      faces.push(i, i + 2, i + 1, i, i + 3, i + 2);
    }
  }
  soffit.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  soffit.setIndex(faces);
  soffit.computeVertexNormals();
  group.add(new T.Mesh(soffit, metal));
  for (const { m, items } of Object.values(batches)) {
    const mesh = new T.InstancedMesh(
      m === pool ? new T.PlaneGeometry() : new T.BoxGeometry(),
      m,
      items.length,
    );
    items.forEach((mat, i) => mesh.setMatrixAt(i, mat));
    mesh.castShadow = m === metal;
    group.add(mesh);
  }
  return {
    group,
    grade,
    floor,
    film,
    timber: material,
    pool,
    dispose() {
      group.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.material?.dispose();
      });
      for (const t of [map, normalMap, armMap, pool.map]) t.dispose();
      film.dispose();
    },
  };
}
