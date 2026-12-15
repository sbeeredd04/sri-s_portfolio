// Run with node scripts/bake-tide-floors.mjs after rebuilding any interior.
// Cosine-weighted hemisphere visibility at the floor. Project actual surfaces
// along each direction and keep only the nearest hit, so adding detail inside
// a drawer cannot change the light reaching the floor below it.
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { islands } from "../app/lib/tide-survey.mjs";
import {
  floorTile,
  isFloor,
  pixelsPerMetre as ppm,
  tileWidth as w,
  tileHeight as h,
} from "../app/lib/tide-floor.mjs";

const samples = 160;
const radius = 2.25;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register((parser) => {
  parser.loadTextureImage = () => Promise.resolve(new Texture());
  return { name: "geometry" };
});

async function geometry(file, tile) {
  const data = await readFile("public/tide/" + file + ".glb");
  const { scene } = await loader.parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    "",
  );
  scene.updateMatrixWorld(true);
  const triangles = [];
  scene.traverse((o) => {
    if (
      !o.isMesh ||
      isFloor(o.material.name) ||
      o.material.transparent ||
      o.material.emissive?.getHex()
    )
      return;
    const g = o.geometry;
    const points = Array.from(
      { length: g.attributes.position.count },
      (_, i) => {
        const v = new Vector3()
          .fromBufferAttribute(g.attributes.position, i)
          .applyMatrix4(o.matrixWorld);
        return [
          (v.x - tile.x) * ppm + w / 2 - 0.5,
          v.y,
          v.z * ppm + h / 2 - 0.5,
        ];
      },
    );
    const idx = g.index?.array;
    for (let i = 0; i < (idx?.length ?? points.length); i += 3) {
      const a = points[idx?.[i] ?? i],
        b = points[idx?.[i + 1] ?? i + 1],
        c = points[idx?.[i + 2] ?? i + 2];
      if (
        Math.min(a[1], b[1], c[1]) < radius &&
        Math.max(a[1], b[1], c[1]) > 0.006
      )
        triangles.push(...a, ...b, ...c);
    }
  });
  return Float32Array.from(triangles);
}
function project(tri, dx, dz, reach, hits) {
  for (let i = 0; i < tri.length; i += 9) {
    const ay = tri[i + 1],
      by = tri[i + 4],
      cy = tri[i + 7];
    if (Math.min(ay, by, cy) >= reach) continue;
    const ax = tri[i] + ay * dx,
      az = tri[i + 2] + ay * dz;
    const bx = tri[i + 3] + by * dx,
      bz = tri[i + 5] + by * dz;
    const cx = tri[i + 6] + cy * dx,
      cz = tri[i + 8] + cy * dz;
    const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
    const right = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)));
    const top = Math.max(0, Math.ceil(Math.min(az, bz, cz)));
    const bottom = Math.min(h - 1, Math.floor(Math.max(az, bz, cz)));
    if (left > right || top > bottom) continue;
    const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    if (Math.abs(area) < 1e-7) continue;
    const ux = (cz - az) / area,
      uz = (ax - cx) / area,
      vx = (az - bz) / area,
      vz = (bx - ax) / area;
    for (let z = top; z <= bottom; z++) {
      for (let x = left; x <= right; x++) {
        const u = (x - ax) * ux + (z - az) * uz,
          v = (x - ax) * vx + (z - az) * vz;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const y = ay + (by - ay) * u + (cy - ay) * v;
        const k = z * w + x;
        if (y > 0.006 && y < hits[k]) hits[k] = y;
      }
    }
  }
}
const width = w * islands.length,
  height = h * 2;
const image = Buffer.alloc(width * height, 255);
for (let i = 0; i < islands.length * 2; i++) {
  const tile = floorTile(i);
  const file = islands[i % islands.length].id + (tile.row ? "-quarter" : "");
  const tri = await geometry(file, tile);
  const hits = new Float32Array(w * h),
    shade = new Float32Array(w * h);
  for (let j = 0; j < samples; j++) {
    const elevation = Math.sqrt((j + 0.5) / samples);
    const reach = radius * elevation;
    const slope = ppm * Math.sqrt(1 / (elevation * elevation) - 1);
    const phi = 2.39996322973 * j;
    hits.fill(reach);
    project(tri, slope * Math.cos(phi), slope * Math.sin(phi), reach, hits);
    for (let k = 0; k < hits.length; k++)
      if (hits[k] < reach) shade[k] += (1 - hits[k] / reach) ** 2;
  }
  for (let z = 0; z < h; z++)
    for (let x = 0; x < w; x++) {
      image[(z + tile.row) * width + x + tile.col] = Math.round(
        255 * (1 - shade[z * w + x] / samples),
      );
    }
  console.log(file, tri.length / 9);
}
console.log(
  await sharp(image, { raw: { width, height, channels: 1 } })
    .blur(0.58)
    .webp({ quality: 92 })
    .toFile("public/tide/interiors.webp"),
);
