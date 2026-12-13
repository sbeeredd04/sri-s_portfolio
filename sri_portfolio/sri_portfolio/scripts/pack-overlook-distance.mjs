// Retain the four masonry piers and timber silhouette across the inlet; stream fine joints on approach.
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {dedup, meshopt, prune, simplify, weld} from "@gltf-transform/functions";
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from "meshoptimizer";
import {createHash} from "node:crypto";
import {writeFile} from "node:fs/promises";

await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.encoder":MeshoptEncoder,"meshopt.decoder":MeshoptDecoder});
const doc=await io.read(process.argv[2]);
for(const node of doc.getRoot().listNodes()) {
  if(/FallenNeedles|MossOnWindward|DrapedJointMoss|BoltsAndWashers|BankFerns|StoneChips|RecessedGuidewallJoints/.test(node.getName()))node.dispose();
}
const colors=[[.16,.153,.125],[.12,.084,.049],[.14,.132,.109],[.086,.051,.031],[.21,.125,.070],[.025,.031,.029],[.15,.17,.102]];
for(const material of doc.getRoot().listMaterials()){
  const name=material.getName();
  const index=/Compacted/.test(name)?3:/stormwood/i.test(name)?4:/iron|heads/i.test(name)?5:/Lichen/.test(name)?6:/Worn center/.test(name)?2:0;
  material.setBaseColorTexture(null).setBaseColorFactor([...colors[index],1]);
}
for(const mesh of doc.getRoot().listMeshes())for(const prim of mesh.listPrimitives()){
  for(const key of ["COLOR_0","NORMAL","TEXCOORD_0"])prim.setAttribute(key,null);
}
await doc.transform(prune(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:.20,error:.035}),
  dedup(),prune(),
  meshopt({encoder:MeshoptEncoder,level:"high",quantizePosition:14}));
const path="/models/islands/out-there-stone-overlook-far.glb";
const bytes=await io.writeBinary(doc);
const hash=createHash("sha256").update(bytes).digest("hex").slice(0,16);
await writeFile(new URL("../public"+path,import.meta.url),bytes);
await writeFile(new URL("../app/lib/out-there-overlook-distance-source.mjs",import.meta.url),
  'export const source="'+path+'?v='+hash+'";\n');
console.log(bytes.length,doc.getRoot().listMeshes().reduce((n,m)=>n+m.listPrimitives().reduce((a,p)=>a+p.getIndices().getCount()/3,0),0));
