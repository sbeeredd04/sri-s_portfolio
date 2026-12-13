// Generate original GLBs, compressed bundles, and only their catalog entries.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { EXTMeshoptCompression, ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { getBounds, NodeIO } from "@gltf-transform/core";
import { dedup, meshopt, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const app = fileURLToPath(new URL("../", import.meta.url));
const modelPath = (name) => `${app}public/models/${name}`;
const source = "scripts/blender/build_field_station_furnishings.py";
const work = spawnSync(process.env.BLENDER || "blender", ["-b","--disable-autoexec","--python-exit-code","1","--python",source],
  { cwd: app, stdio: "inherit" });
assert.equal(work.status, 0);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const names = {
  "bench-wooden": ["Oil-finished redwood bench", "Seating at gardens and courts"],
  "street-lamp": ["Twin opal promenade lamp", "Warm civic practicals along public walks"],
  "picnic-table": ["Trestle picnic table", "Shared tables outside After Hours courts"],
  "trash-can": ["Fluted enamel bin", "Waste point beside the After Hours paths"],
  "fire-hydrant": ["Cast enamel hydrant", "Street dressing on the older SF view"],
  "fern": ["Western sword fern", "Folded fronds with articulated leaflets"],
  "plant-leafy": ["Low terracotta houseplant", "Shelves and reading rooms"],
  "plant-tall": ["Tall celadon houseplant", "Office and listening-room corners"],
  "tree-broadleaf": ["Coast live oak", "Older wide shade tree positions"],
  "tree-small-broadleaf": ["Garden live oak", "Smaller planted streets and clearings"],
  "tree-fir": ["Silver fir", "Mature conifer with sculpted branch masses"],
  "tree-pine-dense": ["Dense shore pine", "Compact windswept evergreen"],
};
const assets = new Map();
for (const [name, [title, use]] of Object.entries(names)) {
  const file = modelPath(`${name}.glb`);
  const doc = await io.read(file);
  await doc.transform(weld(), dedup(), meshopt({ encoder: MeshoptEncoder, level: "medium",
    quantizePosition: 15, quantizeColor: 10 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  await io.write(file, doc);
  const exported = await io.read(file);
  const root = exported.getRoot(), scene = root.getDefaultScene() || root.listScenes()[0];
  assert.equal(root.listTextures().length, 0, "original vertex-painted models have no external maps");
  const triangles = (node) => node.getMesh().listPrimitives().reduce((count, p) =>
    count + p.getIndices().getCount() / 3, 0);
  const lods = scene.listChildren().map((node) => ({ node: node.getName(), tris: triangles(node) }));
  const b = getBounds(scene), dimensions = b.max.map((max, i) => +(max-b.min[i]).toFixed(3));
  const asset = {
    file: `models/${name}.glb`, name: title, group: name.includes("tree-") ? "vegetation" : "furnishings",
    source, author: "Sri’s Field Station original asset",
    license: "Original repository artwork",
    triangles: lods.reduce((sum, { tris }) => sum + tris, 0), lods,
    bytes: (await stat(file)).size,
    dimensions_m: { width_x: dimensions[0], depth_z: dimensions[2], height_y: dimensions[1] },
    pivot: "Historically reserved ground-centred runtime pivot; minor buried root overlap allowed",
    nodes: lods.map(({ node }) => node), materials: root.listMaterials().map((material) => ({
      name: material.getName(), alphaMode: material.getAlphaMode(), maps: ["vertex color"],
    })),
    extensionsRequired: ["EXT_meshopt_compression"], foliage: null, use,
  };
  assets.set(asset.file, asset);
  console.log(name, dimensions, asset.triangles, asset.bytes);
}
const compact = spawnSync(process.execPath, ["scripts/build-mobile-models.mjs"], { cwd: app, stdio: "inherit" });
assert.equal(compact.status, 0);

// Keep archived art entries and independently authored island catalogs intact.
const catalogPath = modelPath("CATALOG.json"), markdownPath = modelPath("CATALOG.md");
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
catalog.models = catalog.models.map((before) => {
  if (!assets.has(before.file)) return before;
  const replacement = assets.get(before.file);
  assets.delete(before.file);
  return replacement;
}).concat([...assets.values()]);
catalog.sculpted = catalog.sculpted.filter(({ file }) =>
  !Object.keys(names).some((name) => file === `models/${name}.glb`));
const mb = (bytes) => +(bytes / (1024 * 1024)).toFixed(2);
catalog.totals.models_mb = mb(catalog.models.reduce((sum, asset) => sum + asset.bytes, 0));
catalog.totals.sculpted_mb = mb(catalog.sculpted.reduce((sum, asset) => sum + asset.bytes, 0));
catalog.totals.all_mb = +Object.entries(catalog.totals)
  .filter(([key]) => key !== "all_mb").reduce((sum, [, value]) => sum + value, 0).toFixed(2);
await writeFile(catalogPath, JSON.stringify(catalog, null, 2) + "\n");
const originalRows = catalog.models.filter((asset) => asset.source === source).map((a) => {
  const d = a.dimensions_m;
  return `| ${a.file} | ${a.lods.map(({tris})=>tris).join(" / ")} | ${Math.round(a.bytes/1024)} | ${d.width_x} x ${d.height_y} x ${d.depth_z} | Authored vertex palette | Original Field Station asset | ${a.use} |`;
});
let markdown = (await readFile(markdownPath, "utf8")).split("\n")
  .filter((line) => ![...Object.keys(names)].some((name) =>
    line.startsWith(`| [models/${name}.glb]`) || line.startsWith(`| models/${name}.glb |`)))
  .join("\n").replace(
    "Every asset is CC0 (Poly Haven, plus ambientCG where noted).",
    "Archived source-pack entries are CC0. The separately authored models list their repository source."
  ).replace(/Totals: models [^\n]+/,
    `Totals: models ${catalog.totals.models_mb} MB, sculpted ${catalog.totals.sculpted_mb} MB, materials ${catalog.totals.materials_mb} MB, HDRIs ${catalog.totals.hdri_mb} MB, all ${catalog.totals.all_mb} MB.`);
const modelHeader = "| File | Tris (LODs) | KB | W x H x D (m) | Materials / maps | Author | Use |\n|---|---|---|---|---|---|---|";
markdown = markdown.replace(modelHeader, `${modelHeader}\n${originalRows.join("\n")}`);
await writeFile(markdownPath, markdown);
