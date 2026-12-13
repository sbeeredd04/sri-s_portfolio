import test from "node:test";
import assert from "node:assert/strict";
import { Box3, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import { madeStop } from "../app/lib/made-campus-views.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const { scene, bytes } = await shippedModel(madeCampus.source.split("?")[0]);
const root = scene.getObjectByName("Agentex_Root");
function vertices(name) {
  const mesh = scene.getObjectByName("Agentex_" + name);
  const pos = mesh.geometry.attributes.position;
  return Array.from({ length: pos.count }, (_, i) =>
    root.worldToLocal(mesh.localToWorld(new Vector3().fromBufferAttribute(pos, i))));
}
const detail = vertices("MetalDetails"), shell = vertices("Architecture");
function inside(points, low, high) {
  const box = new Box3(new Vector3(...low), new Vector3(...high));
  return points.filter(p => box.containsPoint(p));
}

test("the shipwright fit-out stays in the existing batches and transfer allowance", () => {
  let draws = 0;
  scene.traverse(node => { if (node.isMesh) draws++; });
  // Removing the empty planting batch beneath the gauge floor saves a draw.
  assert.ok(draws <= 207, "The shipwright uses the existing campus draw allowance");
  assert.ok(bytes.length <= 4057672 + 100000);
});

test("the upper loft contains a supported hull; the winch stays outside the public aisle", () => {
  assert.ok(inside(detail, [-3.2,5.19,2.8], [3.2,6.85,5]).length > 900);
  assert.ok(inside(shell, [-3.1,5.4,2.8], [3.1,6.8,4.5]).length > 60);
  assert.ok(inside(shell, [-2.3,4.64,3.1], [2.3,4.77,4.7]).length >= 12);
  assert.ok(inside(shell, [-3.56,1.40,4.09], [-2.10,1.81,4.39]).length > 60);
  const wheel = inside(detail, [2.1,.68,4.82], [3.34,1.86,4.98]);
  assert.ok(wheel.length > 250);
  const rim = new Box3().setFromPoints(wheel);
  assert.ok(rim.max.y-rim.min.y > 1.05);
  assert.ok(rim.min.x > 2.10);
  assert.ok(inside(shell, [4.15,1.10,4.2], [5.1,2.34,4.77]).length > 30);
});

test("the arrival camera looks through the fixed-light opening to the working end", () => {
  const eye=root.worldToLocal(new Vector3(...madeStop("arrival").position));
  const wheel=new Vector3(2.72,1.25,4.90);
  const pane=eye.clone().lerp(wheel,(5.16-eye.z)/(wheel.z-eye.z));
  assert.ok(pane.x>1.17 && pane.x<3.36);
  assert.ok(pane.y>.18 && pane.y<2.5);
});

test("both working bays fit beside the portrait doorstep on a supported walking surface", () => {
  const shot = madeStop("agentex-entrance").portrait;
  const surfaces=[];
  scene.traverse(node => { if (node.isMesh) surfaces.push(node); });
  const eye=new Vector3(...shot.position);
  for (const dx of [-.23,0,.23]) for (const dz of [-.23,0,.23]) {
    const ray=new Raycaster(eye.clone().add(new Vector3(dx,0,dz)),new Vector3(0,-1,0));
    const hit=ray.intersectObjects(surfaces,false)[0];
    assert.match(hit.object.name,/NorthStudioWalk/);
    assert.ok(Math.abs(hit.distance-1.64)<.05);
  }
  const wheel=inside(detail,[2.13,.65,4.82],[3.33,1.85,4.98]);
  const halfModel=inside(shell,[-3.55,1.39,4.09],[-2.10,1.82,4.39]);
  for (const [w,h] of [[320,720],[390,844]]) {
    const camera=new PerspectiveCamera(shot.fov,w/h,.22,600);
    camera.position.copy(eye);camera.lookAt(...shot.target);camera.updateMatrixWorld();
    for(const p of [...wheel,...halfModel,new Vector3(0,2.5,5.18)]) {
      const projected=root.localToWorld(p.clone()).project(camera);
      assert.ok(Math.abs(projected.x)<.94 && Math.abs(projected.y)<.45);
    }
  }
});

test("the north quay sees the actual press rollers and paired proofs through their windows", () => {
  function behindWindow(studio, x, height) {
    const building = scene.getObjectByName(studio + "_Root");
    const origin = building.localToWorld(new Vector3(x, height, -7));
    const direction = new Vector3(0, 0, 1).transformDirection(building.matrixWorld);
    const ray = new Raycaster(origin, direction, 0, 5.1);
    const hits = ray.intersectObjects(building.children, true);
    return {
      glass: hits.find(hit => hit.object.name === studio + "_Glazing"),
      solid: hits.find(hit => /_(Architecture|MetalDetails)$/.test(hit.object.name)),
    };
  }

  for (const [studio, x, height] of [
    ["GitCue", -3.65, 5.45],
    ["Agentex", -3.70, 6.05],
    ["Agentex", -1.57, 6.05],
  ]) {
    const { glass, solid } = behindWindow(studio, x, height);
    assert.ok(glass && solid, studio + " must have a glazed opening and the working surface behind it");
    assert.ok(solid.distance - glass.distance > .48, studio + " must have an occupied recess");
    assert.ok(solid.distance - glass.distance < 1.95, studio + " must expose the fitting in the rear bay");
  }

  // Agentex's inside-facing console has a 120 mm plaster back at z = -5.13.
  // The exterior flat file must cover it when the visitor walks the quay.
  for (const x of [-2, 0, 2]) for (const y of [1.20, 1.62, 2.09, 2.93, 3.72]) {
    const { solid } = behindWindow("Agentex", x, y);
    assert.ok(solid && solid.distance < 7 - 5.13, "shore-side finish ahead of the plaster");
  }
});
