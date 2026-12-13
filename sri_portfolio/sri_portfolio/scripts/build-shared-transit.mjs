import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {dedup,meshopt,prune,textureCompress,weld} from "@gltf-transform/functions";
import {MeshoptDecoder,MeshoptEncoder} from "meshoptimizer";
import sharp from "sharp";

const app=fileURLToPath(new URL("../",import.meta.url)),work=mkdtempSync(join(tmpdir(),"field-station-transit-"));
const plate=join(work,"transfer.png"),raw=join(work,"transit.glb");
const editable=fileURLToPath(new URL("../../../research/field-station-2026-11-24/blender/Shared Bay Transit.blend",import.meta.url));
execFileSync("python3",[join(app,"scripts/blender/build_transfer_map.py"),plate]);
execFileSync(process.env.BLENDER || "/Applications/Blender.app/Contents/MacOS/Blender",
  ["-b","--python-exit-code","1","--python",join(app,"scripts/blender/build_shared_transit.py"),"--",raw,editable,plate],{stdio:"inherit"});
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.encoder":MeshoptEncoder,"meshopt.decoder":MeshoptDecoder});
const doc=await io.read(raw);
await doc.transform(weld(),dedup(),prune({keepLeaves:true,keepExtras:true}),
  textureCompress({encoder:sharp,targetFormat:"webp",quality:88,resize:[1024,1024]}),
  meshopt({encoder:MeshoptEncoder,level:"high",quantizePosition:16}));
const path="/models/islands/shared-transit.glb",dist=join(app,"public"+path);
await io.write(dist,doc);
const hash=createHash("sha256").update(readFileSync(dist)).digest("hex").slice(0,16);
writeFileSync(join(app,"app/lib/shared-transit-source.mjs"),'// Packed Blender source.\nexport const sharedTransitSource="'+path+'?v='+hash+'";\n');
