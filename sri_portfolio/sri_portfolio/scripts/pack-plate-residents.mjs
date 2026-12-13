// Compress the individualized residents without changing their 1 m coordinate convention.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../", import.meta.url));
const source = process.argv[2];
if (!source) throw new Error("Pass the Blender GLB output folder.");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder,
});
const manifestPath = path.join(app, "app/lib/plate-resident-sources.json");
const manifest = process.argv.includes("--partial") ? JSON.parse(await readFile(manifestPath,"utf8")) : {};
const foundryFittings = {};
for (const file of (await readdir(source)).filter(name => name.endsWith(".glb")).sort()) {
  const [, district, number] = /^(.*)-(\d{2})\.glb$/.exec(file);
  const doc = await io.read(path.join(source, file));
  if (district === "foundry") {
    const extras = doc.getRoot().listNodes().find(node=>node.getName()==="Resident_foundry-"+number)?.getExtras() || {};
    for (const [key,anchor] of Object.entries(extras)) if (/^fitting[5-8]$/.test(key)) foundryFittings[key.slice(-1)] = anchor;
  }
  await doc.transform(weld(), dedup(), prune({ keepLeaves: true, keepExtras: true }),
    meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 14, quantizeTexcoord: 13 }));
  const href = `/models/residents/${district}/${number}.glb`;
  const output = path.join(app, "public", href);
  await mkdir(path.dirname(output), { recursive: true });
  await io.write(output, doc);
  const distant = await io.read(path.join(source, file));
  for (const texture of distant.getRoot().listTextures()) {
    texture.setImage(await sharp(texture.getImage()).resize({width:240,height:160,fit:"fill"}).jpeg({quality:75}).toBuffer()).setMimeType("image/jpeg");
  }
  await distant.transform(weld(), simplify({simplifier:MeshoptSimplifier, ratio:.145, error:.033}),
    dedup(), prune({keepLeaves:true, keepExtras:true}),
    meshopt({encoder:MeshoptEncoder, level:"high", quantizePosition:12, quantizeTexcoord:11}));
  await io.write(output.replace(".glb", "-far.glb"), distant);
  const bytes = await readFile(output);
  const version = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
  manifest[`${district}/${number}`] = href + "?v=" + version;
}
if (Object.keys(foundryFittings).length===4) await writeFile(path.join(app,"app/lib/foundry-fitting-anchors.json"),JSON.stringify(foundryFittings,null,2)+"\n");
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log("Packed", Object.keys(manifest).length, "residents");
