// Plain glTF copies for Blender's importer. The browser keeps its meshopt assets.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../public/models/islands/",import.meta.url));
const output = process.argv[2];
if (!output) throw new Error("Pass an output directory for the unpacked GLBs");
await mkdir(output,{recursive:true});
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder});
for (const name of ["home-summit-house","foundry-project-exchange","scenic-print-shop","fieldnotes-paper-mill","out-there-survey-lodge","bay-craft"]) {
  const doc=await io.read(path.join(root,name+".glb"));
  for(const ext of doc.getRoot().listExtensionsUsed()) if(ext.extensionName==="EXT_meshopt_compression") ext.dispose();
  await io.write(path.join(output,name+".glb"),doc);
}
