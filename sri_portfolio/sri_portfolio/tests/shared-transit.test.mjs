import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder,MeshoptEncoder } from "meshoptimizer";
import { Vector3,Raycaster,DoubleSide,Box3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { sharedTransitSource } from "../app/lib/shared-transit-source.mjs";
import { sharedImprovementVisits,sharedRideViews,transferQuayViews } from "../app/lib/shared-improvement-visits.mjs";
import { studyWorldLink } from "../app/lib/improvement-guide.mjs";
import { placeStops } from "../app/lib/place-stops.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
const bytes=await readFile(new URL("../public"+sharedTransitSource.split("?")[0],import.meta.url));
const doc=await io.readBinary(bytes);
const material=doc.getRoot().listMaterials().find(m=>m.getName().includes("printed marine enamel"));
const textureBytes=material.getBaseColorTexture()?.getImage()?.byteLength;
for(const m of doc.getRoot().listMaterials())m.setBaseColorTexture(null);
const renderCopy=await io.writeBinary(doc);
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(renderCopy.buffer,"");
scene.updateMatrixWorld(true);
const comp=scene.getObjectByName("FoundryTransferQuay");
const quay=(await shippedModel(madeCampus.source.split("?")[0])).scene;
function extent(name){return new Box3().setFromObject(scene.getObjectByName(name));}
function cast(origin,target,objects){
 const a=new Vector3(...origin),direction=new Vector3(...target).sub(a).normalize();
 return new Raycaster(a,direction,0,10).intersectObjects(objects,true)[0];
}
test("shared plates 03–17 lead from paper to reachable island stops and embedded source renderings",()=>{
 assert.equal(createHash("sha256").update(bytes).digest("hex").slice(0,16),sharedTransitSource.split("=")[1]);
 assert.ok(textureBytes>15000,"actual transfer artwork");
 const geometryStudies=new Set(doc.getRoot().listNodes().map(node=>node.getExtras().sharedStationStudy));
 for(let n=3;n<=17;n++){
   const entry=sharedImprovementVisits[n],q=new URL(studyWorldLink("shared",n,"fern"),"http://localhost").searchParams;
   assert.equal(q.get("stop"),entry.stop);assert.equal(q.get("island"),entry.island);assert.equal(q.get("book"),"shared");assert.equal(q.get("q"),"fern");
   const world=({home:"studio",foundry:"projects","out-there":"trail"})[entry.island];
   assert.ok(placeStops[world].some(s=>s.id===entry.stop),entry.stop);
   if(n!==15)assert.ok(geometryStudies.has(n),String(n));
 }
});
test("quay equipment clears the whole boarding path, and map artwork is visible from the passenger side",()=>{
 const clear=[-5.1,-2.9];
 for(const child of comp.children){
  const b=extent(child.name);
  if(child.name==="FerryRampTwinPinsAndReturns"){
    // Check decoded vertex clearance; the two individual pins span the joint in X,
    // so the bounds of both banks together are not a valid obstruction measure.
    const a=child.geometry.attributes.position,p=new Vector3();
    for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(child.matrixWorld);
      if(p.y>1.95 && p.y<2.66)assert.ok(p.x<clear[0] || p.x>clear[1],"outboard handrail returns");}
  } else if(b.min.z<42.3 && b.max.z>40){
    assert.ok(b.max.x<clear[0]||b.min.x>clear[1],child.name);
  }
 }
 for(const root of [quay,comp])root.traverse(n=>{if(n.isMesh)n.material.side=DoubleSide;});
 const board=extent("FiveIslandTransferPrint"),eye=transferQuayViews["ferry-transfer"].position;
 for(const dx of [.14,.5,.86])for(const dy of [.14,.5,.86]){
   const t=[board.min.x+(board.max.x-board.min.x)*dx,board.min.y+(board.max.y-board.min.y)*dy,board.min.z];
   assert.equal(cast(eye,t,[comp,quay])?.object.name,"FiveIslandTransferPrint","clear sightline to printed surface");
 }
});
test("vehicle close geometry stays in its own moving frame and clears both cabin door sweeps",()=>{
 for(const [name,part] of [["SummitGripPawlAndBell","SummitCabinFittings"],["LaunchOpenSternPropellerGuard","PilotLaunchFittings"],["FerryRubbingBandAndBraidedFender","PassengerFerryFittings"]]){
  assert.equal(scene.getObjectByName(name).parent.name,part);
 }
 assert.ok(extent("SummitGripPawlAndBell").max.y<2.64,"grip below cable running face");
 assert.ok(extent("CabinFlushThresholdPlate").max.y<.201,"boarding tread below moving door leaf");
 const loop=extent("StrapPivotFerrules");
 assert.ok(loop.min.z>-.60 && loop.max.z<.60 && loop.min.y>1.70);
 assert.ok(extent("LaunchOpenSternPropellerGuard").min.z< -2.8,"guard projects beyond transom");
 for(const view of Object.values(sharedRideViews))assert.ok(new Vector3(...view.position).distanceTo(new Vector3(...view.target))>.4);
});

test("original shared library bench, mooring, fenders, footlight, and seat have distinct authored geometry",()=>{
 const names={11:"AdjustableFenderPair",13:"DressedFigureEightSpringLine",
   14:"HomeShelterBentKneesAndBackrest",17:"FerrySeatFoldingLeaf",18:"SaltPierCutoffBollards"};
 for(const [key,name] of Object.entries(names)){
  assert.equal(scene.getObjectByName(name).userData.originalSharedPlate,Number(key));
 }
 const seat=scene.getObjectByName("FerrySeatFoldingLeaf");
 const stored=extent(seat.name);
 seat.parent.rotation.x=-Math.PI/2;scene.updateMatrixWorld(true);
 const lowered=extent(seat.name);
 assert.ok(lowered.min.z<stored.min.z-.30,"sweeps away from the aft wheelhouse wall");
 assert.ok(lowered.min.y>.82+.35 && lowered.max.y<1.35,"working seat positioned above the aft deck");
 assert.ok(lowered.max.x<-.25,"separate from existing ferry officer");
 const attrs=seat.geometry.attributes,p=new Vector3(),colors=attrs.color;
 // The decoded, linear-color dark steel straps under the blade project below
 // the slats at the occupant's thigh. No steel ridge crosses this sitting area.
 let below=0;
 for(let i=0;i<attrs.position.count;i++){
   p.fromBufferAttribute(attrs.position,i).applyMatrix4(seat.matrixWorld);
   if(p.z> -3.86 || p.z< -4.20 || colors.getX(i)>.09 || colors.getY(i)>.12)continue;
   assert.ok(p.y<=1.221,"steel support below the top of the deployed leaf");below++;
 }
 assert.ok(below>3,"inspect decoded supporting steel");
 seat.parent.rotation.x=0;scene.updateMatrixWorld(true);
 const fenders=extent("AdjustableFenderPair");
 assert.ok(fenders.min.z>71.20 && fenders.max.z<71.62,"outside the public landing");
 assert.ok(extent("HomeShelterBentKneesAndBackrest").min.x>8.5,"clear of the main ferry aisle");
});
