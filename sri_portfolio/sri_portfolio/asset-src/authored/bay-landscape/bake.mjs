// Run from any directory with the app's npm dependencies installed.
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";

const root = fileURLToPath(new URL("../../../public/", import.meta.url));
const output = root + "tide/study/landscape/";
await mkdir(output, { recursive: true });
const clamp = (x) => Math.max(0, Math.min(1, x));
const byte = (x) => Math.round(255 * clamp(x));
async function write(name, data, size, quality) {
  const result = await sharp(data, {
    raw: { width: size, height: size, channels: 3 },
  })
    .webp({ quality, effort: 6 })
    .toFile(output + name + ".webp");
  console.log(name, result.size, "bytes");
}

// Survey in metres, common to all four gardens, the headlands and the walks.
// Like glTF, texel (0,0) is the top left. V increases with world Z.
const originX = -112,
  originZ = -104,
  span = 224,
  size = 1024;
const pixelsPerMetre = size / span;

// Rasterise actual final triangles into one height field and two independent
// levels of canopy. Crossed branch sprays add density but never become cliffs.
async function coverMap() {
  const n = size ** 2;
  const floor = new Float32Array(n).fill(-5);
  const density = new Float32Array(n);
  const ceiling = new Float32Array(n);
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  for (const file of ["bay", "gardens"]) {
    const doc = await io.read(root + "tide/" + file + ".glb");
    for (const node of doc.getRoot().listNodes()) {
      const foliage =
        /^(Coast live oak|Gale shaped sprays|Silky shore sedge)$/.test(
          node.getName(),
        );
      if (
        !foliage &&
        !/^(Salt fractured granite|Decomposed granite|Leaf litter|Dressed granite|Oiled walnut)$/.test(
          node.getName(),
        )
      )
        continue;
      const prim = node.getMesh().listPrimitives()[0],
        idx = prim.getIndices().getArray(),
        attr = prim.getAttribute("POSITION");
      const m = node.getWorldMatrix();
      const points = Array.from({ length: attr.getCount() }, (_, i) => {
        const [x, y, z] = attr.getElement(i, []);
        const axis = (j) => m[j] * x + m[j + 4] * y + m[j + 8] * z + m[j + 12];
        return [
          (axis(0) - originX) * pixelsPerMetre - 0.5,
          (axis(2) - originZ) * pixelsPerMetre - 0.5,
          axis(1),
        ];
      });
      for (let i = 0; i < idx.length; i += 3) {
        const [a, b, h] = points[idx[i]],
          [u, v, k] = points[idx[i + 1]],
          [p, q, l] = points[idx[i + 2]];
        const det = (u - a) * (q - b) - (p - a) * (v - b);
        if (Math.abs(det) < 1e-7) continue;
        const right = Math.min(size - 1, Math.max(a, u, p)),
          bottom = Math.min(size - 1, Math.max(b, v, q));
        for (
          let z = Math.max(0, Math.ceil(Math.min(b, v, q)));
          z <= bottom;
          z++
        ) {
          for (
            let x = Math.max(0, Math.ceil(Math.min(a, u, p)));
            x <= right;
            x++
          ) {
            const s = ((x - a) * (q - b) - (z - b) * (p - a)) / det;
            const t = ((z - b) * (u - a) - (x - a) * (v - b)) / det;
            if (s < 0 || t < 0 || s + t > 1) continue;
            const j = x + z * size,
              y = h + s * (k - h) + t * (l - h);
            if (foliage) {
              density[j] += 1;
              ceiling[j] = Math.max(ceiling[j], y);
            } else floor[j] = Math.max(floor[j], y);
          }
        }
      }
    }
  }
  const pixels = Buffer.alloc(n * 3);
  // Estimate contact occlusion from the highest nearby horizon in each
  // direction. A short kernel keeps the ground contact under small plantings.
  const rays = Array.from({ length: 12 }, (_, i) =>
    [1, 2, 4, 8].map((r) => {
      const angle = (i * Math.PI) / 6;
      const offset =
        Math.round(Math.sin(angle) * r) * size +
        Math.round(Math.cos(angle) * r);
      return [offset, pixelsPerMetre / r];
    }),
  );
  for (let i = 8 * size; i < n - 8 * size; i++) {
    let horizon = 0,
      canopy = 0,
      top = 0,
      weights = 0;
    for (const ray of rays) {
      let angle = 0;
      for (const [offset, factor] of ray) {
        const j = i + offset;
        angle = Math.max(angle, (floor[j] - floor[i] - 0.07) * factor);
        if (density[j] > 0) {
          const w = Math.min(1, density[j] * 0.38);
          canopy += w;
          top += w * ceiling[j];
          weights += w;
        }
      }
      horizon += angle / Math.sqrt(1 + angle * angle);
    }
    pixels[3 * i] = byte(horizon / rays.length);
    pixels[3 * i + 1] = byte((canopy + Math.min(1, density[i] * 0.38)) / 32);
    pixels[3 * i + 2] = byte((top / Math.max(0.01, weights) + 1) / 18);
  }
  await write("canopy", pixels, size, 96);
}

// Periodic glens, sandstone ribs and scrub colonies. GLB vertex colours carry
// broad geology and altitude haze. This plate covers the intervening scale
// between folds of the mesh, about 30 to 80 metres around the horizon.
function field(seed, width, height) {
  const lattice = Float32Array.from({ length: width * height }, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  });
  return (x, y) => {
    x = (x - Math.floor(x)) * width;
    y = (y - Math.floor(y)) * height;
    const i = Math.floor(x),
      j = Math.floor(y);
    let a = x - i,
      b = y - j;
    a = a * a * (3 - 2 * a);
    b = b * b * (3 - 2 * b);
    const row = (r) =>
      lattice[r * width + i] * (1 - a) +
      lattice[r * width + ((i + 1) % width)] * a;
    return row(j) * (1 - b) + row((j + 1) % height) * b;
  };
}
async function relief() {
  const side = 512,
    n = side * side;
  const pigment = Buffer.alloc(n * 3),
    normals = Buffer.alloc(n * 3),
    height = new Float32Array(n);
  const bend = field(807, 4, 5),
    warp = field(119, 13, 10),
    rib = field(823, 11, 5),
    drain = field(599, 33, 14),
    fracture = field(929, 87, 34);
  const scrub = field(997, 74, 76),
    stone = field(244, 190, 171),
    grain = field(423, 409, 449);
  for (let i = 0; i < n; i++) {
    const x = (i % side) / side,
      y = Math.floor(i / side) / side;
    const u =
      x + bend(x, y) * 0.085 + warp(x, y) * 0.019 + fracture(x, y) * 0.0022;
    const v = y + warp(y, x) * 0.035 + scrub(x, y) * 0.002;
    const contour = Math.abs(rib(u, v)) * 0.72 + Math.abs(drain(u, v)) * 0.28;
    const rift = Math.abs(fracture(u, v)),
      speck = grain(x, y);
    const thicket = clamp(
      (0.42 - contour) * 2 + scrub(x, y) * 0.42 + stone(x, y) * 0.27,
    );
    const open = 1 - thicket;
    const rock = 0.88 * contour + 0.12 * rift;
    const chip = stone(u, v) * 0.044 + speck * 0.015;
    height[i] = rock + chip + thicket * 0.08;
    const tint = 0.56 + 0.23 * rock + chip * 1.35 + rift * 0.063;
    pigment[3 * i] = byte(tint * (0.83 * thicket + 1.15 * open));
    pigment[3 * i + 1] = byte(tint * (1.04 * thicket + 1.01 * open));
    pigment[3 * i + 2] = byte(tint * (0.82 * thicket + 0.9 * open));
  }
  for (let i = 0; i < n; i++) {
    const row = i - (i % side);
    const x =
      (height[row + ((i + side - 1) % side)] - height[row + ((i + 1) % side)]) *
      4;
    const y = (height[(i + side) % n] - height[(i + n - side) % n]) * 4;
    const w = 0.5 / Math.hypot(x, y, 1);
    normals[i * 3] = byte(0.5 + x * w);
    normals[i * 3 + 1] = byte(0.5 + y * w);
    normals[i * 3 + 2] = byte(0.5 + w);
  }
  await write("ridge", pigment, side, 93);
  await write("ridge-normal", normals, side, 92);
}
await coverMap();
await relief();
for (const [name, asset, source = "color"] of [
  ["bark", "station-materials/redwood-bark"],
  ["granite", "materials/dirt-trail"],
  ["granite-normal", "materials/dirt-trail", "normal"],
]) {
  const result = await sharp(root + asset + "/" + source + ".webp")
    .resize(768, 768)
    .webp({ quality: 89, effort: 6 })
    .toFile(output + name + ".webp");
  console.log(name, result.size, "bytes");
}

// Four wind exposures in the original 4:1 sedge unwrap. Each curved blade
// tapers on both sides of a raised midrib. The overhead panicles lean with
// the prevailing wind. Vertex colours supply the local weathering and season.
let state = 21275;
const range = (a, b) => {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return a + ((b - a) * state) / 4294967296;
};
function tussock(cell) {
  const pieces = [];
  const tint = (t) => `rgb(${byte(t)},${byte(t * 0.99)},${byte(t * 0.85)})`;
  const lean = [-12, 24, 8, -5][cell];
  for (let i = 0; i < 105; i++) {
    const side = range(-1, 1),
      x = 128 + side * 16 + range(-6, 6);
    const spread = side * 82 + lean * 0.35,
      h = range(92, 204) - Math.abs(spread) * 0.42;
    const midX = x + spread * 0.47,
      midY = 254 - h;
    const tipX = x + spread,
      tipY = midY + Math.abs(spread) * range(0.12, 1.12);
    const w = range(1.2, 2.95),
      light = range(0.57, 0.98);
    for (const edge of [-w, w]) {
      pieces.push(
        `<path fill="${tint(edge > 0 ? light : light * 0.79)}" d="M${x} 254 Q${midX} ${midY} ${tipX} ${tipY} Q${midX + edge} ${midY - 1.2} ${x + edge} 254 Z"/>`,
      );
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = range(115, 141),
      tip = range(65, 191) + lean,
      y = range(30, 92);
    pieces.push(
      `<path d="M${x} 254 Q${x} 154 ${tip} ${y}" fill="none" stroke="#e6dfbc" stroke-width="1.55"/>`,
    );
    const angle = (Math.atan2(tip - x, 154 - y) * 180) / Math.PI;
    for (let j = 0; j < 18; j++) {
      const sign = j % 2 ? 1 : -1;
      pieces.push(
        `<ellipse cx="${sign * range(0.8, 2.6)}" cy="${-j * 1.08}" rx="1.2" ry="${range(3, 6)}" transform="translate(${tip} ${y}) rotate(${angle}) rotate(${sign * 23} 0 ${-j * 1.08})" fill="${tint(range(0.85, 1.13))}"/>`,
      );
    }
  }
  return `<g transform="translate(${cell * 256} 0)">${pieces.join("")}</g>`;
}
const sedge = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="256">${[0, 1, 2, 3].map(tussock).join("")}</svg>`;
const grass = await sharp(Buffer.from(sedge), { density: 144 })
  .resize(1024, 256)
  .webp({ quality: 92, effort: 6 })
  .toFile(output + "sedge.webp");
console.log("sedge", grass.size, "bytes");
