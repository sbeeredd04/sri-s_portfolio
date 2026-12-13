import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Box3, Ray, Mesh, Object3D, Raycaster, Triangle, Vector3 } from "three";
import { foundryResidents, foundryQuayStops, quaySubjects, sampleQuay } from "../app/lib/foundry-sample-quay.mjs";
import { sampleQuaySource, sampleQuayPanorama } from "../app/lib/foundry-sample-quay-source.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

import {worldPavingGeometry} from "../app/lib/world-paths.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";

const load = url => shippedModel(url.split("?")[0],{geometryOnly:true});
const [{ scene: north },{ scene: campus },{ scene: distant }] = await Promise.all(
  [sampleQuaySource,madeCampus.source,sampleQuayPanorama].map(load)
);
const source = JSON.parse(await readFile(new URL("../app/lib/plate-resident-sources.json",import.meta.url)));
const root = new Object3D();
root.add(north,campus);
for(const [n,point,yaw] of foundryResidents){
  const {scene}=await load(source["foundry/"+n]);
  scene.position.set(...point);scene.rotation.y=yaw;root.add(scene);
}
root.updateMatrixWorld(true);
const nodes=[];
root.traverse(mesh=>{if(mesh.isMesh)nodes.push({mesh,box:new Box3().setFromObject(mesh,true)});});
const floorY=sampleQuay.center[1];
const up=new Vector3(0,1,0),down=up.clone().negate();
function hits(x,z,y0,y1) {
  const meshes=nodes.filter(({box})=>x>=box.min.x-.0001&&x<=box.max.x+.0001&&z>=box.min.z-.0001&&z<=box.max.z+.0001&&box.min.y<=y1&&box.max.y>=y0).map(n=>n.mesh);
  return new Raycaster(new Vector3(x,y1,z),down,0,y1-y0).intersectObjects(meshes,false);
}
test("the decoded working quay joins the campus and supports both edges of every approach",()=>{
  for (const [a,b,width] of sampleQuay.routes) {
    const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
    const steps=Math.ceil(length/.22);
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      for(let j=-4;j<=4;j++) {
        const r=width*.5*j/4;
        const x=a[0]+t*dx-r*dz/length,z=a[1]+t*dz+r*dx/length;
        const supports=hits(x,z,floorY-.07,floorY+.052);
        assert.ok(supports.length,"Unsupported pavement at "+[x,z]);
        const intrusions=hits(x,z,floorY+.074,floorY+2.06);
        assert.ok(!intrusions.length,`Full width at [${x.toFixed(2)}, ${z.toFixed(2)}] clips ${intrusions[0]?.object.name}`);
      }
    }
  }
});
test("seated and standing cameras look through the public opening to the same indexed rim",()=>{
  const ring=north.getObjectByName("FS39_IndexedBrassAlignmentRing");
  const fixture=new Box3().setFromObject(ring,true);
  const target=fixture.getCenter(new Vector3());
  for(const stop of ["optics-counter","optics-seated"]) {
    for(const camera of [foundryQuayStops[stop],foundryQuayStops[stop].portrait]){
      const eye=new Vector3(...camera.position);
      const toward=target.clone().sub(eye).normalize();
      const ray=new Raycaster(eye,toward,.01,eye.distanceTo(target)-.34);
      const block=ray.intersectObjects(nodes.map(n=>n.mesh),false).filter(h=>!h.object.material.transparent);
      assert.equal(block.length,0,stop+" obstructed by "+block[0]?.object.name);
    }
  }
  const [cx,,cz]=sampleQuay.center;
  // A 900 mm-wide kneehole extends 680 mm in from the counter lip.
  for(const xx of [1.03,1.45,1.87]){
    for(const zz of [-.28,-.51,-.75,-.91]){
      assert.equal(hits(cx+xx,cz+zz,floorY+.11,floorY+.69).length,0,"Obstructed knee bay "+[xx,zz]);
    }
  }
  const top=hits(cx+1.44,cz-.78,floorY+.72,floorY+.87).find(hit=>hit.object.name==="FS40_SeatedHeightInspectionCounter");
  assert.ok(top && Math.abs(top.point.y-floorY-.83)<.009,"Physical tabletop height: "+(top?.point.y-floorY));
});
test("the slotted drain has an open catchpit and outlet through the seaward slab",()=>{
  const [cx,,cz]=sampleQuay.center;
  const surface=x=>hits(cx+x,cz-.76,floorY-.45,floorY+.12)[0]?.point.y-floorY;
  assert.ok(Math.abs(surface(-6.63+.073)-.045)<.006,"seated drain grate");
  assert.ok(Math.abs(surface(-6.63+.106)+.345)<.006,"slot exposes the actual sump");
  function outlet(x) {
    const ray=new Raycaster(new Vector3(cx+x,floorY-.22,cz-5.55),new Vector3(0,0,1),0,.42);
    return ray.intersectObjects(nodes.map(n=>n.mesh),false);
  }
  assert.equal(outlet(-6.03).length,0,"clear scupper through the wall");
  assert.ok(outlet(-6.53).length,"solid apron beside the outlet");
});
test("the moving carrier stays beneath the hoist and the berth is off the original island footprint",()=>{
  const pos=object=>object.getWorldPosition(new Vector3());
  const boat=new Box3().setFromObject(north.getObjectByName("FS18_SpecimenLaunchHull"),true);
  const apron=new Box3().setFromObject(north.getObjectByName("FS09_ReceivingWarehouseAndNorthApron"),true);
  assert.ok(boat.max.z<apron.min.z-.70);
  assert.ok(boat.min.y<0 && boat.max.y>.3,"Hull crosses the bay water plane");
  const rig=north.getObjectByName("Foundry_SampleRopes");
  const carrier=north.getObjectByName("Foundry_SampleLift");
  const rope=new Box3().setFromObject(rig,true);
  const load=new Box3().setFromObject(carrier,true);
  assert.ok(Math.abs(rope.min.y-(pos(carrier).y+1.76))<.03);
  assert.ok(rope.max.y>load.max.y+sampleQuay.sampleLiftTravel[1]+.75);
  const travel=north.getObjectByName("Foundry_SampleTravel");
  const rails=new Box3().setFromObject(north.getObjectByName("FS23_TwinRailSamplingGantry"),true);
  const carriage=north.getObjectByName("FS23_RailCarriageAndCableDrum");
  assert.deepEqual([rig.parent,carrier.parent,carriage.parent].map(p=>p.name),Array(3).fill(travel.name));
  const start=pos(carrier);
  travel.position.x=sampleQuay.gantryRailTravel;north.updateMatrixWorld(true);
  const end=new Box3().setFromObject(carriage,true);
  assert.ok(end.max.x<rails.max.x-.30 && end.min.x>rails.min.x+.30);
  assert.ok(Math.abs(pos(carrier).x-start.x-sampleQuay.gantryRailTravel)<.001);
  travel.position.x=0;north.updateMatrixWorld(true);
  const far=new Box3().setFromObject(distant,true);
  assert.ok(far.containsPoint(boat.getCenter(new Vector3())),"Distant envelope keeps physical berth position");
});

test("the receiving house and loading hood clear every rendered campus path and connecting road", async()=>{
  const envelope=new Box3();
  for(const name of ["FS09_ArchedWarehouseSpandrels","FS09_RidgeAndSheaveHouse","FS09_SuspendedLoadingHood"])
    envelope.expandByObject(north.getObjectByName(name),true);
  envelope.min.y=floorY-.12;
  const stats=JSON.parse(await readFile(new URL("../asset-src/stats/made-campus.json",import.meta.url)));
  const triangle=new Triangle();
  function clear(mesh,offset) {
    const geometry=mesh.geometry, pos=geometry.attributes.position, ix=geometry.index;
    for(let i=0;i<(ix?.count ?? pos.count);i+=3){
      for(const [j,p] of [triangle.a,triangle.b,triangle.c].entries()){
        p.fromBufferAttribute(pos,ix?ix.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld).sub(offset);
      }
      assert.ok(!envelope.intersectsTriangle(triangle),mesh.name+" enters the warehouse envelope");
    }
  }
  for(const path of stats.renderedPaving.filter(p=>!p.reservationOnly)){
    const obj=campus.getObjectByName(path.name);
    assert.ok(obj,path.name);
    obj.traverse(node=>{if(node.isMesh)clear(node,new Vector3());});
  }
  const road=new Mesh(worldPavingGeometry());
  road.name="inter-island road";
  clear(road,worldPoint("projects",[0,0,0]));
});

test("each receiving equipment plate has its own shot aimed at the decoded object",()=>{
  for(const study of Object.values(quaySubjects)){
    const obj=north.getObjectByName(study.mesh);
    assert.ok(obj,study.mesh);
    const bounds=new Box3().setFromObject(obj,true);
    for (const shot of [study,study.portrait]){
      const aim=new Vector3(...shot.target),eye=new Vector3(...shot.position);
      if(study.setting){
        // A composition includes the people and working space below a fixture.
        const ray=new Ray(eye.clone(),aim.clone().sub(eye).normalize());
        assert.ok(ray.distanceToPoint(bounds.getCenter(new Vector3()))<bounds.getSize(new Vector3()).length()/2+1.25,study.id+" excludes its setting");
      }else assert.ok(bounds.distanceToPoint(aim)<.22,study.id+" aim misses its subject");
      assert.ok(eye.distanceTo(aim)>.45,study.id+" camera too close");
    }
  }
});
