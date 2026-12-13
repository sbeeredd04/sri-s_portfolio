// Compress generated woodland assemblies and emit their content-addressed runtime paths.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { createHash, randomUUID } from "node:crypto";
import { readFile, writeFile, rename, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const app = new URL("../",import.meta.url);
const [name,source] = process.argv.slice(2);
if(!["canopy","fieldworks","redwood-hollow","stone-overlook","granite-shore"].includes(name)||!source)throw Error("Pass an assembly name (canopy, fieldworks, redwood-hollow, stone-overlook or granite-shore) and an uncompressed Blender GLB");
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.encoder":MeshoptEncoder,"meshopt.decoder":MeshoptDecoder});
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const doc=await io.read(source);
// Soften each surveyed duff patch into the surrounding terrain with its authored vertex alpha.
for(const mat of doc.getRoot().listMaterials()){
  if(mat.getName().startsWith("Grove floor") || mat.getName()==="Hollow · litter and bracken") mat.setAlphaMode("BLEND");
}
// The alpha-tested needles use the original atlas as the resampling source.
// Eight hundred texels retain the individual sprigs without a lossless alpha payload.
const needles=name==="canopy" ? doc.getRoot().listMaterials().find(m=>m.getAlphaMode()==="MASK")?.getBaseColorTexture() : null;
const atlas=needles?.getImage();
await doc.transform(weld(), dedup(), prune({ keepLeaves:true, keepExtras:true }),
  textureCompress({encoder:sharp,targetFormat:"webp",quality:86,resize:[1024,1024]}),
  meshopt({encoder:MeshoptEncoder,level:"high",quantizePosition:name==="canopy"?15:16,
    ...(name==="canopy"?{quantizeNormal:8,quantizeTexcoord:11}:{})}));
if(atlas) needles.setImage(await sharp(atlas).resize(800,800).webp({quality:78,alphaQuality:66,effort:6}).toBuffer());
const path="/models/islands/out-there-"+name+".glb";
const destination=new URL("public"+path,app);
// Serve readers either complete assembly while a native build refreshes localhost.
const tempPath=fileURLToPath(destination)+"."+randomUUID()+".glb";
try {
  await io.write(tempPath,doc);
  await rename(tempPath,fileURLToPath(destination));
} finally {
  await rm(tempPath,{force:true});
}
const bytes=await readFile(destination);
const hash=createHash("sha256").update(bytes).digest("hex").slice(0,16);
let receipt='// Generated from the packed Blender assembly.\nexport const source = "'+path+'?v='+hash+'";\n';
if(name==="fieldworks"){
  const prints=doc.getRoot().listNodes().filter(node => node.getExtras().fieldProofPage);
  receipt+="export const hasFieldProofs = "+(prints.length===4)+";\n";
}
await writeFile(new URL("app/lib/out-there-"+name+"-source.mjs",app),receipt);
console.log(name,bytes.length,hash,doc.getRoot().listMaterials().map(m=>[m.getName(),m.getAlphaMode()]));
