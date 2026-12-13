import test from "node:test";
import assert from "node:assert/strict";
import { Group, DoubleSide, Raycaster, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { outThereLiveSource, outThereStop } from "../app/lib/out-there-site.mjs";
import { outThereFrame } from "../app/lib/out-there-p11.mjs";
import { outThereWalks } from "../app/lib/out-there-walk-runtime.mjs";
import { outThereCameraSource } from "../app/lib/out-there-field-camera-source.mjs";
import wardrobe from "../app/lib/plate-resident-sources.json" with {type:"json"};
import { shorePhotographer, surveyCameraSite as station, plateEye } from "../app/lib/out-there-photo.mjs";

const { unitsPerMetre: units, seaLevel } = outThereFrame;
const island = (await shippedModel(outThereLiveSource.split("?")[0])).scene;
const camera = (await shippedModel(outThereCameraSource.split("?")[0])).scene;
const operator = new Group();
const dressed = (await shippedModel(wardrobe["out-there/12"].split("?")[0], {geometryOnly:true})).scene;
const held = [];
dressed.traverse(mesh=>{if(mesh.name.startsWith("Implement_")) held.push(mesh);});
held.forEach(mesh=>mesh.removeFromParent());
operator.add(dressed);
operator.position.fromArray(shorePhotographer.feet);
operator.rotation.fromArray(shorePhotographer.rotation);
camera.add(operator);
camera.position.set(...station.site);
camera.rotation.y = station.yaw;
for (const scene of [island,camera]) {
  scene.updateMatrixWorld(true);
  scene.traverse(mesh => {
    if (mesh.isMesh) for (const material of [].concat(mesh.material)) material.side = DoubleSide;
  });
}
const ground = island.getObjectByName("terrain");
function groundAt(x,z) {
  const hit = new Raycaster(new Vector3(x*units,45,z*units),new Vector3(0,-1,0)).intersectObject(ground,true)[0];
  return (hit.point.y-seaLevel)/units;
}

test("three tripod toes, both boot soles and the leather case sit on the decoded sloping bank", () => {
  for (const [owner,x,z] of [
    ["BellowsTripodAndCase",-.5,-.435], ["BellowsTripodAndCase",.51,-.425], ["BellowsTripodAndCase",0,.55],
    ["BellowsTripodAndCase",.7,.1], ["BellowsTripodAndCase",.53,-.007], ["BellowsTripodAndCase",.87,.20],
  ]) {
    const foot = camera.localToWorld(new Vector3(x,0,z));
    const terrain = groundAt(foot.x,foot.z);
    const ray = new Raycaster(new Vector3(foot.x,terrain-.2,foot.z),new Vector3(0,1,0));
    const contact = ray.intersectObject(camera.getObjectByName("Survey_"+owner),true)[0];
    assert.ok(contact && Math.abs(contact.point.y-terrain)<.024, owner+" "+x+" "+z);
  }
  const garment=dressed.getObjectByName("Costume_out-there-12");
  const positions=garment.geometry.attributes.position, sides=new Set();
  for(let i=0;i<positions.count;i++){
    const point=new Vector3().fromBufferAttribute(positions,i).applyMatrix4(garment.matrixWorld);
    const local=operator.worldToLocal(point.clone());
    if(local.y>.006)continue;
    assert(Math.abs(point.y-groundAt(point.x,point.z))<.015,"boot sole follows the surveyed slope");
    sides.add(Math.sign(local.x));
  }
  assert.equal(sides.size,2);
  const bulb=camera.localToWorld(new Vector3(...station.release));
  const hand=dressed.getObjectByName("Forearms_out-there-12");
  let gap=Infinity;
  const grip=hand.geometry.attributes.position;
  for(let i=0;i<grip.count;i++)gap=Math.min(gap,bulb.distanceTo(new Vector3().fromBufferAttribute(grip,i).applyMatrix4(hand.matrixWorld)));
  assert(gap<.024,"pneumatic shutter bulb is inside the working hand: "+gap);

});

test("the viewing station stands on the original trail and the two plates expose from its actual glass", () => {
  const approach = outThereStop("field-camera");
  const [x,y,z] = approach.position;
  const hits = new Raycaster(new Vector3(x*units,(y-.1)*units+seaLevel,z*units),new Vector3(0,-1,0)).intersectObject(island,true);
  assert.match(hits[0].object.name,/trail/);
  assert.ok(Math.abs((hits[0].point.y-seaLevel)/units-(y-1.68)) < .045);
  const lens = camera.getObjectByName("Survey_OpticalCentre").getWorldPosition(new Vector3());
  assert.ok(lens.distanceTo(new Vector3(...plateEye))<.002);
  for (const id of ["plate-wide","plate-detail"]) {
    assert.deepEqual(outThereStop(id).position,plateEye);
    assert.deepEqual(outThereStop(id).portrait.position,plateEye);
  }
  assert.notDeepEqual(outThereStop("photo-wide").position,plateEye);
});

test("the west bench shoulders the trail and rises into separate headlands behind the lake", () => {
  const tread = groundAt(-32.8, 28.5), shoulder = groundAt(-35.3, 28.5);
  const crest = groundAt(-37.6, 28.5), saddle = groundAt(-33.1, -7.4);
  assert.ok(shoulder > tread + 2 && crest > shoulder + 1);
  assert.ok(groundAt(-35.8, -.2) > saddle + 2);
  assert.ok(groundAt(-30, -13.7) > saddle + 4);
  const eye = new Vector3(...plateEye).multiplyScalar(units);
  eye.y += seaLevel;
  for (const subject of [[0, 25, 0], [-.9, 11, 9.9], [-.9, 7, 10.4]]) {
    const to = new Vector3(...subject).multiplyScalar(units);
    to.y += seaLevel;
    const ray = new Raycaster(eye, to.clone().sub(eye).normalize(), .02, to.distanceTo(eye));
    assert.equal(ray.intersectObject(ground, true).length, 0, "the ridge blocks the plate subject");
  }
});

test("the visitor can see the operator's face and cap beside the camera housing", () => {
  const eye = new Vector3(...outThereStop("field-camera").position);

  const eyeHeight = operator.localToWorld(new Vector3(0,1.56,.05));
  const front = operator.localToWorld(new Vector3(0,1.56,1.05)).sub(eyeHeight).normalize();
  assert(eye.clone().sub(eyeHeight).normalize().dot(front)>.5, "the portrait camera faces the photographer");
  let sampled = 0, visible = 0;
  operator.traverse(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 3) {
      const point = new Vector3().fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      const local = camera.worldToLocal(point.clone());
      if (local.y < 1.50 || local.x < .20) continue;
      const ray = new Raycaster(eye, point.clone().sub(eye).normalize(), 0, eye.distanceTo(point) + .002);
      sampled++;
      if (ray.intersectObject(camera, true)[0]?.object === mesh) visible++;
    }
  });
  assert.ok(sampled > 100 && visible / sampled > .85, `${visible}/${sampled} samples reached the operator`);
});

test("the whole camera and operator footprint clears the full width of every connected trail", () => {
  // A disc enclosing every projected vertex also encloses the faces between them.
  const centre = camera.localToWorld(new Vector3());
  let radius=0;
  camera.traverse(part => {
    if (!part.isMesh) return;
    const vertices = part.geometry.attributes.position;
    for (let i=0; i<vertices.count; i++) {
      const p = new Vector3().fromBufferAttribute(vertices,i).applyMatrix4(part.matrixWorld);
      radius=Math.max(radius,Math.hypot(p.x-centre.x,p.z-centre.z));
    }
  });
  let minimum=Infinity;
  for (const walk of outThereWalks) {
    for (let i=1; i<walk.points.length; i++) {
      const [x,,z,w]=walk.points[i-1], [xx,,zz,ww]=walk.points[i];
      const dx=xx-x,dz=zz-z;
      const t=Math.max(0,Math.min(1,((centre.x-x)*dx+(centre.z-z)*dz)/(dx*dx+dz*dz||1)));
      const clearance=Math.hypot(centre.x-x-dx*t,centre.z-z-dz*t)-Math.max(w,ww)-radius;
      minimum=Math.min(minimum,clearance);
    }
  }
  assert.ok(minimum>.8, "minimum metres beyond full tread: "+minimum);
});
