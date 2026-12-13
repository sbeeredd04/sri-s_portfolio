import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { DoubleSide, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshBVH, acceleratedRaycast } from "three-mesh-bvh";
import { shippedModel } from "./helpers/authored-model.mjs";
import { source } from "../app/lib/out-there-redwood-hollow-source.mjs";
import { outThereFrame } from "../app/lib/out-there-p11.mjs";
import { outThereLiveSource } from "../app/lib/out-there-site.mjs";
import { walkingRoutes, worldPavingGeometry } from "../app/lib/world-paths.mjs";
import { worldPoint } from "../app/lib/world-layout.mjs";

await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const rootUrl=new URL("../public"+source.split("?")[0],import.meta.url);
const bytes=await readFile(rootUrl);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
const doc=await io.readBinary(bytes);
const exportMaterials=doc.getRoot().listMaterials().map(m=>({name:m.getName(),mode:m.getAlphaMode(),color:!!m.getBaseColorTexture(),normal:!!m.getNormalTexture()}));
for(const mat of doc.getRoot().listMaterials())mat.setBaseColorTexture(null).setNormalTexture(null);
const geometry=await io.writeBinary(doc);
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(geometry.buffer,"");
scene.updateMatrixWorld(true);
const base=await shippedModel(outThereLiveSource.split("?")[0]);
const frame=new Group();frame.position.y=-outThereFrame.seaLevel/outThereFrame.unitsPerMetre;frame.scale.setScalar(1/outThereFrame.unitsPerMetre);
frame.add(base.scene);frame.updateMatrixWorld(true);
const road=new Mesh(worldPavingGeometry(walkingRoutes.filter(route=>route.from==="trail")),new MeshBasicMaterial({side:DoubleSide}));
road.position.copy(worldPoint("trail",[0,0,0])).negate();road.updateMatrixWorld(true);
const treads=[...["trail_continuous","bridges_paths_p8","dock_boats"].map(name=>base.scene.getObjectByName(name)).filter(Boolean),road];
const ground=[base.scene.getObjectByName("terrain"),base.scene.getObjectByName("rock")].filter(Boolean);
for(const mesh of [...treads,...ground]){
 mesh.geometry.boundsTree=new MeshBVH(mesh.geometry);mesh.raycast=acceleratedRaycast;mesh.material.side=DoubleSide;
}
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));ray.firstHitOnly=true;
const hit=(x,z,meshes)=>{ray.ray.origin.set(x,100,z);return ray.intersectObjects(meshes,false)[0]?.point.y??-99;};
test("the near grove has retained reference-derived materials, editable meshes and the matching compressed export",()=>{
 assert.equal(createHash("sha256").update(bytes).digest("hex").slice(0,16),source.split("?v=")[1]);
 assert.ok(bytes.length<5_250_000);
 assert.ok(exportMaterials.filter(m=>m.color&&m.normal).length>=4);
 assert.ok(exportMaterials.filter(m=>m.color&&m.mode==="MASK").length>=3);
 for(const name of ["Hollow_Redwood_BolesAndButtresses","Hollow_HighCanopyFineNeedles","Hollow_ForegroundPolystichum","Hollow_GradedEarthShoulders","Hollow_MossAndLiverwortHummocks","Hollow_SalalAndHuckleberry"])
   assert.ok(scene.getObjectByName(name),name);
});
test("the litter meets the actual bank without clipping the spring or drawing an opaque fringe",()=>{
 const soil=base.scene.getObjectByName("terrain");
 let faces=0,feathered=0;
 scene.traverse(mesh=>{
   if(!mesh.isMesh||!mesh.name.startsWith("Hollow_ContinuousNeedleLitter"))return;
   assert.equal(mesh.material.transparent,true);
   const pos=mesh.geometry.attributes.position,colors=mesh.geometry.attributes.color;
   for(let i=0;i<pos.count;i++){
     const p=mesh.localToWorld(new Vector3().fromBufferAttribute(pos,i));
     if(Math.hypot(p.x+2.2,p.z-31.5)>6)continue;
     const delta=p.y-hit(p.x,p.z,[soil]);
     assert.ok(delta>.007 && delta<.017,"printed litter must follow the native terrain plane");
     if(Math.hypot(p.x+2.2,p.z-31.5)<2)assert.ok(colors.getW(i)<.015,"clear the spring");
     if(colors.getW(i)>.02&&colors.getW(i)<.95)feathered++;
     faces++;
   }
 });
 assert.ok(faces>20&&feathered>15,"audited the authored transition");
});
test("grove wood, rooted plants and boulders clear the complete trail, lodge, porch and approach below head height",()=>{
 const p=new Vector3(),seen=new Set(),trouble=[],counts={};
 scene.traverse(node=>{
   if(!node.isMesh||/Hollow_(Compacted|Continuous|GradedEarth|MossAndLiverwort)/.test(node.name))return;
   const a=node.geometry.attributes.position;
   for(let j=0;j<a.count;j++){
     node.localToWorld(p.fromBufferAttribute(a,j));
     const key=[p.x,p.y,p.z].map(n=>Math.round(n*16)).join(",");
     if(seen.has(key)||p.y>7.35)continue;
     seen.add(key);
     const onTread=hit(p.x,p.z,treads);
     const inLodge=p.x>3.38&&p.x<6.82&&p.z>36.35&&p.z<42.25;
     const onApron=p.x>6.82&&p.x<7.76&&p.z>38.82&&p.z<40.18;
     if((p.y>onTread+.045&&p.y<onTread+2.13)||(inLodge||onApron)&&p.y>4.52)
       {counts[node.name]=(counts[node.name]??0)+1;if(counts[node.name]===1)console.error(node.name,p.toArray(),onTread);if(trouble.length<15)trouble.push([node.name,p.toArray().map(n=>n.toFixed(2)),onTread]);}
   }
 });
 assert.ok(seen.size>5000);
 if(trouble.length)console.error(counts);
 assert.deepEqual(trouble,[]);
});
test("the hero bole has a bearing on the native terrain and a separate recessed fire scar",()=>{
 const [x,z]=[16.3005,41.6698],terrain=hit(x,z,ground);
 let grounded=0,sculpted=0;
 scene.getObjectByName("Hollow_Redwood_BolesAndButtresses").traverse(node=>{
   if(!node.isMesh)return;
   const a=node.geometry.attributes.position,pt=new Vector3();
   for(let j=0;j<a.count;j++){
     node.localToWorld(pt.fromBufferAttribute(a,j));
     const r=Math.hypot(pt.x-x,pt.z-z),relative=pt.y-terrain;
     if(r<2.0 && Math.abs(pt.y-hit(pt.x,pt.z,ground))<.12)grounded++;
     if(r<1.10 && relative>.45 && relative<1.37)sculpted++;
   }
 });
 assert.ok(grounded>100);assert.ok(sculpted>10);
});

test("the first full-width board at the grove boundary uses the same fir finish as the elevated walk",()=>{
 const trunk=walkingRoutes.find(route=>route.from==="trail"&&!route.joinsRoute);
 const deck=worldPavingGeometry([trunk]);
 const finish=deck.attributes.deckFinish;
 for(let row=0;row<6;row++)assert.equal(finish.getZ(row),1,"first edge, curb and walking surface have attached boards");
 assert.ok(finish.getX(6)>0,"longitudinal board coordinates continue on the next native row");
 deck.dispose();
});
