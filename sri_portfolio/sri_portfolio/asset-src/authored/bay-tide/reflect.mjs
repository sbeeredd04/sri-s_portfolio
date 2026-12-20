// Rebuild after re-exporting coastline, architecture, or boardwalk geometry.
// Run node asset-src/authored/bay-tide/reflect.mjs from the app directory.
import { readFile } from "node:fs/promises";
import { Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { bay } from "../../../app/lib/line-bay.mjs";
import { islands } from "../../../app/lib/tide-survey.mjs";
import { paving } from "../../../app/lib/tide-plan.mjs";
import { towerLights } from "../../../app/lib/tide-moorings.mjs";
import { reflectionSurvey, waterURLs } from "../../../app/lib/bay-tide.mjs";

const { plan: n, elevation: h, span, height } = reflectionSurvey;
const base = new URL("../../../public/tide/", import.meta.url);
const water = bay(false, undefined, true);
const frame = water.u.coastFrame.value;
water.dispose();
const atlas = Buffer.alloc(n * (n + h) * 3);
const samples = 4;
const section = new Uint8Array(n * h * samples * samples);
const [start, end] = towerLights.map((v) => new Vector3(...v));
const axis = end.clone().sub(start).normalize();
const mid = start.clone().lerp(end, 0.5);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register((parser) => {
  parser.loadTextureImage = () => Promise.resolve(new Texture());
  return { name: "geometry-only" };
});

function plan(x, z, y = 0) {
  return [((x - frame.x) * n) / frame.z, ((z - frame.y) * n) / frame.z, y + 5];
}
function profile(p) {
  const s = (p.x - mid.x) * axis.x + (p.z - mid.z) * axis.z;
  return [
    (s / span + 0.5) * n * samples,
    ((p.y + 5) / height) * h * samples,
    1,
  ];
}

// Conservative packed height is sufficient for silhouettes. The thin
// cables instead need supersampled side coverage to preserve their gaps.
function raster(a, b, c, layer) {
  const lines = layer === "span",
    w = lines ? n * samples : n,
    rows = lines ? h * samples : n;
  const ax = b[0] - a[0],
    ay = b[1] - a[1],
    bx = c[0] - a[0],
    by = c[1] - a[1];
  const det = ax * by - ay * bx;
  if (Math.abs(det) < 1e-7) return;
  const left = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))),
    right = Math.min(w, Math.ceil(Math.max(a[0], b[0], c[0])));
  const top = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))),
    bottom = Math.min(rows, Math.ceil(Math.max(a[1], b[1], c[1])));
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      const dx = x + 0.5 - a[0],
        dy = y + 0.5 - a[1];
      const u = (dx * by - dy * bx) / det,
        v = (ax * dy - ay * dx) / det;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const index = x + w * y;
      if (lines) section[index] = 1;
      else if (layer === "deck") atlas[3 * index + 2] = 255;
      else {
        const above = (1 - u - v) * a[2] + u * b[2] + v * c[2];
        atlas[3 * index] = Math.max(
          atlas[3 * index],
          Math.min(255, Math.round(above * 4)),
        );
      }
    }
}

async function capture(name, site) {
  const bytes = await readFile(new URL(name + ".glb", base));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  if (site) {
    scene.position.set(site.x, 0, site.z);
    scene.rotation.y = site.yaw;
  }
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const bridge = o.name === "Vermilion_span";
    if (
      !site &&
      !bridge &&
      !/^(Salt_fractured_granite|Mainland_waterfront|Far_ridges|Gale_shaped_sprays|Wooded_ridgelines|Downtown_glass|Hillside_houses|Embarcadero_stone)$/.test(
        o.name,
      )
    )
      return;
    const {
      index,
      attributes: { position },
    } = o.geometry;
    const v = new Vector3();
    const pts = Array.from({ length: position.count }, (_, i) => {
      v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
      return bridge ? profile(v) : plan(v.x, v.z, v.y);
    });
    const indices = index.array;
    for (let i = 0; i < indices.length; i += 3)
      raster(
        pts[indices[i]],
        pts[indices[i + 1]],
        pts[indices[i + 2]],
        bridge ? "span" : "ground",
      );
  });
}
await capture("bay");
for (const site of islands) {
  await capture(site.id, site);
  await capture(site.id + "-quarter", site);
}
for (const quad of paving) {
  const [a, b, c, d] = quad.map(([x, z]) => plan(x, z));
  raster(a, b, c, "deck");
  raster(a, c, d, "deck");
}

// Chamfer distance to the nearest solid, independent of open elevated spans.
// Use the conservative half-metre floor so a step cannot cut across a jetty.
const dist = Float32Array.from({ length: n * n }, (_, i) =>
  atlas[i * 3] ? 0 : 256,
);
for (const dir of [1, -1]) {
  for (let i = dir === 1 ? 0 : n * n - 1; i >= 0 && i < n * n; i += dir) {
    const prev = i - dir * n;
    const left = i % n !== (dir === 1 ? 0 : n - 1);
    const right = i % n !== (dir === 1 ? n - 1 : 0);
    if (left) dist[i] = Math.min(dist[i], dist[i - dir] + 1);
    if (prev < 0 || prev >= n * n) continue;
    dist[i] = Math.min(dist[i], dist[prev] + 1);
    if (left) dist[i] = Math.min(dist[i], dist[prev - dir] + Math.SQRT2);
    if (right) dist[i] = Math.min(dist[i], dist[prev + dir] + Math.SQRT2);
  }
}
for (let i = 0; i < n * n; i++)
  atlas[i * 3 + 1] = Math.min(255, Math.floor((dist[i] * 1.8 * frame.z) / n));
for (let y = 0; y < h; y++)
  for (let x = 0; x < n; x++) {
    let sum = 0;
    for (let v = 0; v < samples; v++)
      for (let u = 0; u < samples; u++)
        sum += section[(y * samples + v) * n * samples + x * samples + u];
    atlas[((y + n) * n + x) * 3] = Math.round(
      (sum * 255) / (samples * samples),
    );
  }
const file = await sharp(atlas, {
  raw: { width: n, height: n + h, channels: 3 },
})
  .webp({ lossless: true, effort: 6 })
  .toFile("public" + waterURLs[1]);
console.log(waterURLs[1], file.size, "bytes");
