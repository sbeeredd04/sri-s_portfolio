// Run from the application root: node asset-src/authored/bay-surfaces/bake.mjs
// Build offline. Inputs are the original CC0 scans catalogued in public/models/CATALOG.md.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const output = "public/tide/study/surfaces";
await mkdir(output + "/mobile", { recursive: true });

// Rebalance each scan around its intended colour under the baked vertex lighting.
// [name, scan, px, sRGB midpoint, contrast, relief gain, roughness, roughness gain]
const finishes = [
  ["boards", "wood-floor", 1024, [158, 127, 95], 1.5, 2.4, 0.34, 1.3],
  ["walnut", "wood-table", 768, [122, 87, 64], 1.47, 2.45, 0.44, 1.15],
  ["concrete", "concrete", 1024, [162, 160, 154], 0.48, 1.08, 0.51, 1.65],
  ["porcelain", "concrete", 1024, [186, 186, 182], 0.17, 0.36, 0.36, 1.1],
  ["granite", "granite", 512, [151, 150, 144], 0.68, 0.94, 0.64, 0.93],
  ["lime", "plaster", 512, [201, 194, 177], 1.34, 1.5, 0.76, 1.75],
  ["linen", "fabric-linen", 512, [218, 213, 203], 1.65, 1.25, 0.84, 0.84],
];

async function write(name, size, albedo, normal, rough) {
  const inputs = [
    ["normal", normal, 3, 86],
    ["roughness", rough, 1, 82],
  ];
  if (albedo) inputs.push(["color", albedo, 3, 86]);
  for (const [suffix, data, channels, quality] of inputs) {
    const full = channels === 1 ? size / 2 : size;
    // Resize from the uncompressed bake so each variant is encoded only once.
    // Smaller roughness maps are already compact enough to share.
    for (const mobile of full >= 512 ? [false, true] : [false]) {
      const image = sharp(data, {
        raw: { width: size, height: size, channels },
      });
      const width = mobile ? full / 2 : full;
      if (width !== size) image.resize(width, width);
      const path =
        output + (mobile ? "/mobile/" : "/") + name + "-" + suffix + ".webp";
      // The scan's fine concrete noise compresses poorly. Spend that bandwidth
      // on wood pore relief instead, while keeping every normal at full quality.
      const q =
        name === "concrete" && suffix === "color" && !mobile ? 79 : quality;
      const result = await image.webp({ quality: q, effort: 5 }).toFile(path);
      console.log(path, result.size);
    }
  }
}

// The actual end grain cuts in the Poly Haven wood_floor scan, measured on
// its 1024 px source. Register relief to these existing joints, never emboss
// an independent board pattern across them.
const endGrain = [935, 722, 379, 938, 709, 381, 138, 988, 404];
const boardTone = [-3, 6, -5, 4, 1, -4, 3, 5, -2];
const clayTone = [-3, 2, 4, -1, 1, -4, 2, -1];
let seed = 41327;
const random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5;

// Shallow, tapered tool marks disturb only the gloss. Wrap their raster
// footprints through the tile edges, including marks crossing a corner.
function polishMarks(rough, size, passes, grainAngle, length, spread) {
  for (let i = 0; i < passes; i++) {
    const angle = grainAngle + random() * spread;
    const stepX = Math.cos(angle),
      stepY = Math.sin(angle);
    const x0 = (0.5 + random()) * size,
      y0 = (0.5 + random()) * size;
    const span = Math.ceil(length * (0.58 + random()));
    const strength = random() * 160;
    for (let j = 0; j < span; j++) {
      const x = x0 + j * stepX,
        y = y0 + j * stepY;
      const a = Math.floor(x),
        b = Math.floor(y);
      const pressure = strength * Math.sin((Math.PI * j) / span);
      for (let dx = 0; dx < 2; dx++)
        for (let dy = 0; dy < 2; dy++) {
          const index =
            ((b + dy + size) % size) * size + ((a + dx + size) % size);
          rough[index] +=
            pressure * (1 - Math.abs(x - a - dx)) * (1 - Math.abs(y - b - dy));
        }
    }
  }
}

// Signed distance in pixels to the nearest closed joint in a periodic tile.
const nearest = (p, period) => ((p + 0.5 + period / 2) % period) - period / 2;
function tangent(dst, index, x, y) {
  const length = 127.5 / Math.hypot(x, y, 1);
  dst[index] = 127.5 + x * length;
  dst[index + 1] = 127.5 + y * length;
  dst[index + 2] = 127.5 + length;
}
for (const [
  name,
  scan,
  size,
  tint,
  gain,
  relief,
  roughness,
  wear,
] of finishes) {
  const [albedo, normal, arm] = await Promise.all(
    ["color", "normal", "arm"].map(async (key) => {
      const src = sharp("public/materials/" + scan + "/" + key + ".webp")
        .resize(size, size)
        .removeAlpha();
      return new Uint8ClampedArray(await src.raw().toBuffer());
    }),
  );
  const count = size * size,
    rough = new Uint8ClampedArray(count);
  const means = [0, 0, 0];
  let polish = 0;
  for (let j = 0; j < albedo.length; j += 3) {
    for (let k = 0; k < 3; k++) means[k] += albedo[j + k] / count;
    polish += arm[j + 1] / count;
  }

  // Keep the original pores, knots and saw cuts. Add relief at the plank
  // edges, expansion cuts in the pour, and the polished press-room tiles.
  const timber = name === "boards" || name === "walnut";
  const luminance = timber
    ? Uint8Array.from({ length: count }, (_, i) => albedo[i * 3 + 1])
    : null;
  const spacing =
    name === "boards"
      ? [size / 9, 0]
      : name === "concrete"
        ? [size, size]
        : name === "porcelain"
          ? [size / 2, size / 4]
          : null;
  for (let p = 0; p < count; p++) {
    const x = p % size,
      y = Math.floor(p / size),
      j = p * 3;
    let du = ((normal[j] - 127.5) * relief) / 127.5,
      dv = ((normal[j + 1] - 127.5) * relief) / 127.5;
    let joint = 0;
    const board = Math.floor((9 * x) / size);
    const tile = Math.floor((4 * y) / size) * 2 + Math.floor((2 * x) / size);
    const tone =
      name === "boards"
        ? boardTone[board]
        : name === "porcelain"
          ? clayTone[tile]
          : 0;
    // Subtle open pores follow the observed fibre direction rather than
    // a fixed sine wave. Centre differences wrap through the wood scan.
    if (timber) {
      const across =
        luminance[y * size + ((x + size - 1) % size)] -
        luminance[y * size + ((x + 1) % size)];
      const along =
        luminance[(p + size) % count] - luminance[(p + count - size) % count];
      du += across * 0.0033;
      dv += along * 0.00125;
    }
    if (spacing) {
      const dx = nearest(x, spacing[0]),
        dy = name === "boards" ? y - endGrain[board] : nearest(y, spacing[1]);
      const width = name === "concrete" ? 1.6 : 1;
      joint = Math.exp(-Math.min(dx ** 2, dy ** 2) / (width * width));
      const bevel = (d) => 0.19 * d * Math.exp(-0.4 * (d / width) ** 2);
      du -= bevel(dx);
      dv += bevel(dy);
    }
    const grain = albedo[j + 1] - means[1];
    rough[p] =
      -tone * 1.5 +
      255 * roughness +
      (arm[j + 1] - polish) * wear -
      grain * gain * 0.64 +
      joint * 74;
    for (let k = 0; k < 3; k++) {
      albedo[j + k] =
        tint[k] +
        tone +
        (albedo[j + k] - means[k]) * gain -
        joint * (name === "boards" ? 26 : 52);
    }
    tangent(normal, j, du, dv);
  }
  if (timber) polishMarks(rough, size, 880, Math.PI / 2, 86, 0.18);
  if (name === "concrete") polishMarks(rough, size, 460, 0, 75, Math.PI);
  if (name === "porcelain") polishMarks(rough, size, 220, 0, 110, 0.58);
  await write(name, size, albedo, normal, rough);
}

// Stretched directional microgrooves on metal hardware. The fine lines change
// the highlight, never the brass, titanium or oxide colour of the substrate.
const size = 512;
const normal = new Uint8ClampedArray(size * size * 3),
  rough = new Uint8ClampedArray(size * size);
for (let y = 0; y < size; y++) {
  const row = random(),
    streak = random(),
    phase = random();
  for (let x = 0; x < size; x++) {
    const n = row + 0.72 * streak * Math.sin(2 * Math.PI * (x / size + phase));
    const i = y * size + x;
    rough[i] = 180 + n * 67 + random() * 17;
    tangent(normal, i * 3, random() * 0.032, n * 0.18);
  }
}
polishMarks(rough, size, 770, 0, 144, 0.09);
polishMarks(rough, size, 74, 0.49, 46, 1.6);
await write("brush", size, null, normal, rough);
