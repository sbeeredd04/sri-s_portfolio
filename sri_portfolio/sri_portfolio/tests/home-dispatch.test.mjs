import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Box3, PerspectiveCamera, Raycaster, Triangle, Vector3 } from "three";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { homeDispatchSource } from "../app/lib/home-dispatch-source.mjs";
import { dispatchLayout, dispatchPosition, dispatchView } from "../app/lib/home-dispatch.mjs";
import { homeDockArrival } from "../app/lib/home-waterfront.mjs";
import { authoredModel } from "./helpers/authored-model.mjs";
const url = new URL(homeDispatchSource,"https://local.invalid");
const bytes=await readFile(new URL("../public"+url.pathname,import.meta.url));
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
const doc=await io.readBinary(bytes);
const texture = doc.getRoot().listTextures()[0];
// Keep the shipped geometry and material hierarchy. CPU ray probes need no bitmap decoder.
for(const m of doc.getRoot().listMaterials())m.setBaseColorTexture(null);
const unpacked=await io.writeBinary(doc);
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(unpacked.buffer,"");
scene.updateMatrixWorld(true);
const meshes=[];scene.traverse(m=>{if(m.isMesh)meshes.push(m)});
const node=name=>scene.getObjectByName("Dispatch_"+name);
const dock=(await authoredModel("home-landform")).scene;
const buildings=(await authoredModel("home-architecture")).scene;
const v=(x,y,z)=>new Vector3(x,y,z);
const parts = name => new Box3().setFromObject(node(name),true);
const tile = new Triangle(),ray=new Raycaster();
function intersects(mesh,volume) {
  const g=mesh.geometry, n=g.index?.count||g.attributes.position.count;
  for(let i=0;i<n;i+=3){
    for(let j=0;j<3;j++)tile[["a","b","c"][j]].fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld);
    if(volume.intersectsTriangle(tile))return true;
  }
  return false;
}
test("the original dispatch includes its legible enamel and three differently posed workers",()=>{
  assert.equal(url.searchParams.get("v"),createHash("sha256").update(bytes).digest("hex").slice(0,16));
  assert.deepEqual(texture.getSize(),[320,64]);
  assert.ok(bytes.length<185000);
  assert.equal(meshes.length,11);
  const matrix=parts("RouteMatrix");
  assert.ok(matrix.min.y > 4.0 && matrix.max.y < 5.0);
  assert.ok(matrix.max.x-matrix.min.x>1.8 && matrix.max.y-matrix.min.y>.67);
  for(const [id,poses] of [["DockAgent",1],["Courier",2],["Receiver",1]]){
    assert.equal(node(id).morphTargetInfluences.length,poses);
    const base=parts(id).min, top=parts(id).max;
    assert.ok(top.y-base.y>1.54 && top.y-base.y<1.88);
    const stand=dispatchLayout[{DockAgent:"operator",Courier:"runner",Receiver:"receiver"}[id]];
    ray.set(v(stand[0],stand[1]+.2,stand[2]),v(0,-1,0));
    const ground=ray.intersectObjects([node("DocksAndCable"),dock],true)[0];
    assert.ok(ground && Math.abs(base.y-ground.point.y)<.035,id+" shoe contact");
  }
});
test("the station clears the entire 4 m wharf and 9 m promenade at standing height",()=>{
  for(const b of [
    new Box3(v(4,1.36,55.78),v(8,3.51,67.68)),
    new Box3(v(4,1.37,52.90),v(8,4.79,55.76)),
    new Box3(v(-53.99,2.63,39.81),v(52.99,4.76,48.79)),
    new Box3(v(4.01,2.65,48.81),v(7.99,4.78,52.88)),
  ])for(const mesh of meshes)assert.equal(intersects(mesh,b),false,mesh.name+" obstructs pedestrian volume");
  for(const frame of [dispatchView,dispatchView.portrait]){
    ray.set(v(...frame.position),v(0,-1,0));
    assert.equal(ray.intersectObject(dock,true)[0].object.name,"Home_HarborPierAndStairs");
  }
  for(const frame of [homeDockArrival,homeDockArrival.portrait]){
    const eye=v(...frame.position), target=v(-3.14,12.1,34.12);
    ray.set(eye,target.clone().sub(eye).normalize());ray.far=eye.distanceTo(target);
    // Transparent portal glazing is allowed. The solid arcade must keep the roof sightline.
    const obstruction=ray.intersectObjects([node("DocksAndCable"),node("PassengerCanopy")])[0];
    assert.ok(!obstruction,"workshop roof obscured by "+obstruction?.object.name+" at "+obstruction?.point.toArray());
  }
  ray.far=Infinity;
});
test("loaded trolley follows its actual support wire and clears crossing pedestrians",()=>{
  const box=parts("PrintBag"), origin=v(...dispatchLayout.cable[0]), probe=[0,0,0];
  const [agentX,agentY,agentZ]=dispatchLayout.operator;
  const headClearance=new Box3(v(agentX-.23,agentY+1.38,agentZ-.23),
    v(agentX+.23,parts("DockAgent").max.y+.12,agentZ+.23));
  assert.deepEqual(dispatchPosition(0,probe),dispatchLayout.cable[0]);
  for(let i=0;i<=150;i++){
    const p=v(...dispatchPosition(i/150,probe)), delta=p.clone().sub(origin);
    const bag=box.clone().translate(delta);
    assert.ok(!bag.intersectsBox(headClearance),"loaded carriage clears the operator at departure");
    if(bag.max.z>=39.81 && bag.min.z<=48.79)assert.ok(bag.min.y>4.76,"pouch above the full public promenade");
    // The exported wire was sampled into nine segments per analytic span.
    ray.set(p.clone().add(v(0,.18,0)),v(0,-1,0));ray.far=.24;
    assert.ok(ray.intersectObject(node("DocksAndCable"),false).length,"carriage remains on the physical cable "+i);
  }
  ray.far=Infinity;
  assert.ok(v(...dispatchPosition(1,probe)).distanceTo(v(...dispatchLayout.cable.at(-1)))<.0001);
  assert.ok(buildings.getObjectByName("Rowhouse_04_Shell"));
});

test("both status pictograms clear the ironwork and glass from both working cameras",()=>{
  const display=parts("RouteMatrix");
  for(const eye of [dispatchView.position,dispatchView.portrait.position,homeDockArrival.position]){
    for(const pixel of [.045,.13,.19,.80,.89,.955]){
      for(const row of [.16,.52,.84]){
        const point=v(display.min.x+pixel*(display.max.x-display.min.x),display.min.y+row*(display.max.y-display.min.y),
          display.max.z-pixel*(display.max.z-display.min.z));
        const start=v(...eye);
        ray.set(start,point.clone().sub(start).normalize());
        ray.far=point.distanceTo(start)-.012;
        for(const part of ["DocksAndCable","PassengerCanopy","Rooflights"]) {
          assert.equal(ray.intersectObject(node(part),true).length,0,part+" covers diode "+pixel+" "+row);
        }
      }
    }
  }
  ray.far=Infinity;
});
