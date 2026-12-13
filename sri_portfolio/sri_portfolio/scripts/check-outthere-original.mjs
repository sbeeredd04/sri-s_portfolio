// Certify the actual delivered geometry, in island metres, at all public trail stations.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { Box3, Triangle, Vector3 } from "three";
import { outThereWalks } from "../app/lib/out-there-walk-runtime.mjs";
import { outThereResidents } from "../app/lib/out-there-residents.mjs";
import {
  walkingRoutes,
  pathSample,
  pathHalfWidth,
} from "../app/lib/world-paths.mjs";
import { regions, WORLD_RADIUS } from "../app/lib/world-layout.mjs";
const packageRoot = new URL("../", import.meta.url);
const design = JSON.parse(
  await readFile(
    new URL("scripts/blender/outthere_site_plan.json", packageRoot),
    "utf8",
  ),
);
const file = resolve(
  process.argv[2] || "public/models/islands/out-there-original.glb",
);
const bytes = await readFile(file);
await MeshoptDecoder.ready;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const { scene, animations } = await loader.parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
scene.updateMatrixWorld(true);
const corrections = [],
  failures = [];
const tests = {
  routeSamples: 0,
  edgeProbes: 0,
  sweptSections: 0,
  bridgeProbes: 0,
  trees: 0,
  humans: 0,
};
const objects = new Map(),
  bins = new Map();
const binKey = (x, z) => Math.floor(x / 3) + "," + Math.floor(z / 3);
scene.traverse((mesh) => {
  if (!mesh.isMesh) return;
  let owner = mesh;
  while (!owner.name && owner.parent) owner = owner.parent;
  const name = owner.name,
    p = mesh.geometry.attributes.position,
    ix = mesh.geometry.index;
  const points = Array.from({ length: p.count }, (_, i) =>
    new Vector3()
      .fromBufferAttribute(p, i)
      .applyMatrix4(mesh.matrixWorld)
      .add(new Vector3(0, 6, 0))
      .divideScalar(1.56),
  );
  const verts = (i) => points[ix ? ix.getX(i) : i];
  if (!objects.has(name)) objects.set(name, []);
  for (let i = 0; i < (ix?.count ?? p.count); i += 3) {
    const t = new Triangle(verts(i), verts(i + 1), verts(i + 2));
    const box = new Box3().setFromPoints([t.a, t.b, t.c]),
      r = { name, t, box };
    objects.get(name).push(r);
    for (let x = Math.floor(box.min.x / 3); x <= Math.floor(box.max.x / 3); x++)
      for (
        let z = Math.floor(box.min.z / 3);
        z <= Math.floor(box.max.z / 3);
        z++
      ) {
        const k = x + "," + z;
        if (!bins.has(k)) bins.set(k, []);
        bins.get(k).push(r);
      }
  }
});
function height(x, z, name, guide = Infinity) {
  let top = -Infinity;
  for (const f of bins.get(binKey(x, z)) || []) {
    if (f.name !== name) continue;
    const { a, b, c } = f.t,
      det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    if (Math.abs(det) < 1e-9) continue;
    const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / det,
      v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / det,
      w = 1 - u - v;
    if (Math.min(u, v, w) < -0.0001) continue;
    const y = a.y * u + b.y * v + c.y * w;
    if (y <= guide + 0.18) top = Math.max(y, top);
  }
  return top;
}
function clip(vertices, a, b) {
  const side = (p) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
  const out = [];
  for (let i = 0; i < vertices.length; i++) {
    const p = vertices[i],
      q = vertices[(i + 1) % vertices.length],
      sp = side(p),
      sq = side(q);
    if (sp >= -1e-8) out.push(p);
    if (sp >= 0 !== sq >= 0) out.push(p.clone().lerp(q, sp / (sp - sq)));
  }
  return out;
}
const cosmetic = /^(?:waterfall|falls_|pool|ferns|lake_shore_|grass_)/;
function obstacles(a, b, width, support) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    length = Math.hypot(dx, dz);
  if (length < 0.001) return [];
  const offset = new Vector3((-dz / length) * width, 0, (dx / length) * width);
  const polygon = [
    a.clone().add(offset),
    a.clone().sub(offset),
    b.clone().sub(offset),
    b.clone().add(offset),
  ];
  const box = new Box3().setFromPoints(polygon),
    seen = new Set(),
    hit = new Set();
  for (let x = Math.floor(box.min.x / 3); x <= Math.floor(box.max.x / 3); x++)
    for (let z = Math.floor(box.min.z / 3); z <= Math.floor(box.max.z / 3); z++)
      for (const f of bins.get(x + "," + z) || []) {
        if (seen.has(f) || f.name === support || cosmetic.test(f.name))
          continue;
        seen.add(f);
        if (
          f.box.max.y < Math.min(a.y, b.y) + 0.24 ||
          f.box.min.y > Math.max(a.y, b.y) + 2.1
        )
          continue;
        let section = [f.t.a, f.t.b, f.t.c];
        for (let j = 0; j < 4 && section.length; j++)
          section = clip(section, polygon[j], polygon[(j + 1) % 4]);
        if (!section.length) continue;
        const levels = section.map(
          (p) =>
            p.y -
            a.y -
            ((b.y - a.y) * ((p.x - a.x) * dx + (p.z - a.z) * dz)) /
              (length * length),
        );
        if (Math.max(...levels) > 0.24 && Math.min(...levels) < 2.1)
          hit.add(f.name);
      }
  tests.sweptSections++;
  return [...hit];
}
for (const route of outThereWalks) {
  const issues = new Set(),
    updated = [];
  for (let i = 0; i < route.points.length; i++) {
    const [x, y, z, half] = route.points[i];
    const a = route.points[Math.max(0, i - 1)],
      b = route.points[Math.min(route.points.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]),
      nx = -(b[2] - a[2]) / len,
      nz = (b[0] - a[0]) / len;
    const ground = height(x, z, "trail_continuous", y);
    if (!Number.isFinite(ground) || Math.abs(ground - y) > 0.12)
      issues.add("centre");
    for (let n = -6; n <= 6; n++) {
      const lateral = (n / 6) * (half + 0.275),
        p = height(x + nx * lateral, z + nz * lateral, "trail_continuous", y);
      if (!Number.isFinite(p) || Math.abs(p - y) > 0.24) issues.add("edge");
      tests.edgeProbes++;
    }
    updated.push([x, ground, z, half]);
    if (i) {
      const prev = updated[i - 1];
      for (const o of obstacles(
        new Vector3(...prev),
        new Vector3(x, ground, z),
        half + 0.3,
        "trail_continuous",
      ))
        issues.add(o);
    }
    tests.routeSamples++;
  }
  if (issues.size) failures.push([route.id, [...issues]]);
  corrections.push({ ...route, points: updated });
}
for (const [a, b] of [
  ["FB_W", "FB_E"],
  ["J3", "STAIR_TOP"],
  ["STAIR_TOP", "DOOR"],
]) {
  const from = new Vector3(...design.nodes[a]),
    to = new Vector3(...design.nodes[b]);
  const axis = to.clone().sub(from);
  const n = new Vector3(-axis.z, 0, axis.x).normalize();
  const issues = new Set();
  let prev;
  for (let i = 0; i <= 100; i++) {
    const p = from.clone().lerp(to, i / 100);
    // Use the 10 cm footprint of a shoe to bridge the narrow gaps between physical boards.
    for (const lateral of [-0.88, -0.44, 0, 0.44, 0.88]) {
      const at = p.clone().addScaledVector(n, lateral);
      const ys = [-0.035, 0, 0.035].map((off) =>
        height(
          at.x + (axis.x / axis.length()) * off,
          at.z + (axis.z / axis.length()) * off,
          "bridges_paths_p8",
          p.y + 0.08,
        ),
      );
      if (Math.min(...ys.map((y) => Math.abs(y - p.y))) > 0.22)
        issues.add("tread");
      tests.bridgeProbes++;
    }
    if (prev)
      for (const key of obstacles(prev, p, 0.88, "bridges_paths_p8"))
        issues.add(key);
    prev = p;
  }
  if (issues.size) failures.push([a + "__" + b, [...issues]]);
}
for (const resident of outThereResidents) {
  const [x, y, z] = resident.position;
  const actual = height(x, z, resident.support, y);
  if (Math.abs(actual - y) > 0.095)
    failures.push([resident.support, "resident contact", { x, z, y, actual }]);
  tests.humans++;
}
const region = regions.find((r) => r.id === "trail");
for (const link of walkingRoutes.filter(
  (r) => r.from === "trail" || r.to === "trail",
)) {
  const issues = new Set();
  let previous;
  for (let i = 0, n = Math.ceil(link.length / 0.22); i <= n; i++) {
    const t = i / n,
      p = pathSample(link, t, 0, 0.115).position;
    p.x -= region.offset[0];
    p.z -= region.offset[2];
    p.y -= WORLD_RADIUS;
    if (p.x < -55 || p.x > 75 || p.z < -55 || p.z > 72) {
      previous = undefined;
      continue;
    }
    if (previous)
      for (const key of obstacles(
        previous,
        p,
        pathHalfWidth(link, t) + 0.15,
        "trail_continuous",
      ))
        issues.add(key);
    previous = p;
  }
  if (issues.size) failures.push([link.from + "→" + link.to, [...issues]]);
}
for (const site of JSON.parse(
  await readFile(
    new URL("scripts/blender/outthere_conifer_sites.json", packageRoot),
    "utf8",
  ),
)) {
  const root = scene.getObjectByName(site.node);
  if (!root?.userData.crownCraft)
    failures.push([site.node, "missing construction contract"]);
  tests.trees++;
}
// A suspended carrier needs terrain clearance in transit as well as at
// its parked berth. The four corners span the generated timber floor.
const carTrack = animations
  .find((clip) => clip.name === "Observation_car_return")
  ?.tracks.find((track) => track.name.endsWith(".position"));
assert(carTrack, "The cable car requires a translation track");
let carClearance = Infinity;
for (let i = 0; i < carTrack.values.length; i += 3) {
  const x = carTrack.values[i] / 1.56,
    y = (carTrack.values[i + 1] + 6) / 1.56,
    z = carTrack.values[i + 2] / 1.56;
  for (const side of [-0.64, 0.64])
    for (const end of [0.46, 1.64]) {
      const elevation = height(x + side, z + end, "terrain");
      carClearance = Math.min(carClearance, y - 2.66 - elevation);
    }
}
if (carClearance < 0.15)
  failures.push(["observation car", "floor clearance", carClearance]);
const sole = objects.get("kingfisher_on_dock");
const toes = sole
  .flatMap(({ t }) => [t.a, t.b, t.c])
  .filter((v) => v.y < 4.651);
assert(toes.length, "Perched shorebird needs modeled toes");
if (
  !toes.some((p) => Math.abs(p.y - height(p.x, p.z, "dock_boats", p.y)) < 0.035)
)
  failures.push(["shorebird", "feet lack timber support"]);
const clips = animations.map((clip) => clip.name);
assert(
  clips.length > 0 &&
    clips.every((c) => !/gull_\d|rabbit_\d|bird_perched|deer_\d/.test(c)),
);
const sha256 = createHash("sha256").update(bytes).digest("hex");
const report = {
  sha256,
  triangles: [...objects.values()].reduce((s, q) => s + q.length, 0),
  clips,
  tests,
  failures,
};
console.log(JSON.stringify(report, null, 2));
if (process.argv[3] && !process.argv[3].startsWith("--"))
  await writeFile(process.argv[3], JSON.stringify({ report, corrections }));
process.exitCode = failures.length ? 1 : 0;

if (process.argv.includes("--write-certificate")) {
  assert.equal(failures.length, 0, "Cannot publish a failing clearance audit");
  const profiles = outThereWalks.map(({ id, points }) => {
    const [from, to] = id.split("__");
    return {
      id,
      from,
      to,
      usable: true,
      problems: [],
      obstacles: [],
      points: points.map(([x, y, z, halfWidth], i) => {
        const before = points[Math.max(0, i - 1)],
          after = points[Math.min(points.length - 1, i + 1)];
        const dx = after[0] - before[0],
          dz = after[2] - before[2],
          length = Math.hypot(dx, dz);
        return {
          position: [x, y, z],
          halfWidth,
          rawPavingHalfWidth: halfWidth + 0.275,
          normalXZ: [-dz / length, dx / length],
        };
      }),
    };
  });
  const certificate = {
    schema: "out-there-original-walks/v1",
    modelSha256: sha256,
    profiles,
    report,
  };
  await writeFile(
    new URL("app/lib/out-there-original-walk-profiles.json", packageRoot),
    JSON.stringify(certificate) + "\n",
  );
}
