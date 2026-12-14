import * as T from "three";
import { paving, rails } from "./tide-plan.mjs";
import { rainFilm, haloMap } from "./line-street.mjs";
const length = ([a, b], [c, d]) => Math.hypot(c - a, d - b);
const along = ([a, b], [c, d], f) => [a + (c - a) * f, b + (d - b) * f];
export function floorMesh() {
  const xyz = [],
    uv = [],
    index = [],
    rgb = [];
  function quad(a, b, c, d, height, u, v, shade) {
    const i = xyz.length / 3;
    for (const [x, z] of [a, b, c, d]) {
      xyz.push(x, height, z);
      rgb.push(shade, shade, shade);
    }
    uv.push(...u, ...v);
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  for (const [a, b, c, d] of paving) {
    const w = length(a, b),
      l = (length(b, c) + length(a, d)) / 2;
    const n = Math.round(l / 0.181);
    for (let i = 0; i < n; i++) {
      const j = i / n,
        k = (i + 1) / n;
      const u = i * 0.7548,
        v = i * 0.052;
      const end = u + w / 3.6;
      quad(
        along(a, d, j),
        along(b, c, j),
        along(b, c, k),
        along(a, d, k),
        0,
        [u, v, end, v],
        [end, v + 0.052, u, v + 0.052],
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
export function paths(maps, small) {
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
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
    float edge=abs(fract(vMapUv.y/.052)-.5);
    float filterWidth=max(.005,fwidth(vMapUv.y/.052));
    diffuseColor.rgb*=1.-.7*(1.-smoothstep(.16,.45,filterWidth))*smoothstep(.482-filterWidth*.5,.489+filterWidth*.5,edge);`,
    );
  };
  const floor = new T.Mesh(floorMesh(), material);
  floor.receiveShadow = true;
  const film = rainFilm(
    normalMap,
    small,
    floor.geometry.clone().rotateX(Math.PI / 2),
  );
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
  function part(m, [x, z], y, width, height, len, angle = 0) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(m === pool ? -Math.PI / 2 : 0, angle, 0);
    dummy.scale.set(width, height, len);
    dummy.updateMatrix();
    const batch = (batches[m.uuid] ??= { m, items: [] });
    batch.items.push(dummy.matrix.clone());
  }
  for (const [a, b, span] of rails) {
    const angle = Math.atan2(b[0] - a[0], b[1] - a[1]),
      l = length(a, b),
      p = along(a, b, 0.5);
    part(metal, p, -0.19, 0.157, 0.38, l + 0.035, angle);
    part(brass, p, -0.082, 0.164, 0.028, l, angle);
    part(strip, p, -0.134, 0.159, 0.018, l, angle);
    part(metal, p, 0.99, 0.061, 0.052, l + 0.02, angle);
    part(brass, p, 1.025, 0.063, 0.018, l + 0.025, angle);
    for (const h of [0.22, 0.41, 0.6, 0.79])
      part(wire, p, h, 0.009, 0.009, l, angle);
    const n = Math.max(1, Math.ceil(l / 1.92));
    for (let i = 0; i <= n; i++) {
      const q = along(a, b, i / n);
      part(metal, q, 0.5, 0.058, 1, 0.055, angle);
      part(metal, q, 0.036, 0.132, 0.072, 0.136, angle);
      if (i % 3 === 1) {
        part(brass, q, 0.18, 0.106, 0.29, 0.106, angle);
        part(strip, q, 0.255, 0.112, 0.143, 0.112, angle);
        part(metal, q, 0.35, 0.121, 0.047, 0.121, angle);
        part(pool, q, 0.009, 2.3, 2.3, 1);
      }
      if (span && i % 4 === 1) {
        part(metal, q, -3.5, 0.32, 6.86, 0.39, angle);
        part(brass, q, -0.73, 0.36, 0.088, 0.43, angle);
      }
    }
  }
  // The dark soffit is a single material and draw. Keep all four
  // surveyed corners of every section, including the mitred bends.
  const soffit = new T.BufferGeometry();
  const points = [],
    faces = [];
  for (const section of paving) {
    const i = points.length / 3;
    for (const [x, z] of section) points.push(x, -0.307, z);
    faces.push(i, i + 2, i + 1, i, i + 3, i + 2);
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
    film,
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
