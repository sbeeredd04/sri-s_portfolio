import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../",import.meta.url));
const raw = process.argv[2];
if (!raw) throw Error("Pass the directory of raw waterfront Blender exports.");
const out = join(root,"public/models/waterfront");
await mkdir(out,{recursive:true});
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.encoder":MeshoptEncoder});
const manifest = {};
for (const district of ["home","after-hours","fieldnotes"]) {
  const doc = await io.read(join(raw,district+".glb"));
  await doc.transform(weld(),dedup(),prune({keepLeaves:true,keepExtras:true}),
    meshopt({encoder:MeshoptEncoder,level:"high",quantizePosition:16}));
  const path = join(out,district+".glb");
  await io.write(path,doc);
  const bytes = await readFile(path);
  const version = createHash("sha256").update(bytes).digest("hex").slice(0,14);
  manifest[district] = "/models/waterfront/"+district+".glb?v="+version;
  console.log(district,bytes.length);
}
await writeFile(join(root,"app/lib/waterfront/sources.json"),JSON.stringify(manifest,null,2)+"\n");
