import test from "node:test";
import assert from "node:assert/strict";
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { keynoteRack, buildKeynoteRack } from "../app/lib/keynote-rack.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";

test("the crew cabinet mounts on the actual rear face inside the existing truss feet", async () => {
  const {scene} = await shippedModel(madeCampus.source.split("?")[0]);
  const truss = scene.getObjectByName("Made_SetScreenTruss");
  assert.ok(truss);
  const origin = new Vector3(...keynoteRack.origin);
  const mountingRays = [[-2,0], [0,.18], [1.98,.51]];
  for (const [x,y] of mountingRays) {
    const p = origin.clone().add(new Vector3(x,y,-.4));
    const hit = new Raycaster(p,new Vector3(0,0,1)).intersectObject(truss)[0];
    assert.ok(hit && Math.abs(hit.point.z-origin.z)<.008, "cabinet misses the screen truss");
  }
  const g = buildKeynoteRack();g.computeBoundingBox();
  assert.ok(g.boundingBox.max.z < .7 && g.boundingBox.max.x < 3.6 && g.boundingBox.min.x > -3.6);
  assert.ok(g.boundingBox.min.y >= -2.6);
  const body = new Mesh(g, new MeshBasicMaterial());
  for (const x of [-.72,0,.72]) for (const y of [-.20,.18,.55]) {
    const probe = new Raycaster(new Vector3(x,y,2),new Vector3(0,0,-1));
    const hit=probe.intersectObject(body)[0];
    assert.ok(hit && hit.point.z < keynoteRack.monitor[2], "door or hood crosses the confidence monitor");
  }
  assert.ok(g.index.count/3 < 2500);
});

test("the audience stands on the actual stage paving ahead of the camera crane", async () => {
  const {keynoteAudience} = await import("../app/lib/keynote-rack.mjs");
  const {scene} = await shippedModel(madeCampus.source.split("?")[0]);
  for (const view of [keynoteAudience, keynoteAudience.portrait]) {
    const eye = new Vector3(...view.position);
    const floor = new Raycaster(eye,new Vector3(0,-1,0),.01,2.1).intersectObject(scene,true)[0];
    assert.ok(floor && Math.abs(floor.distance-1.68)<.12, `unsupported audience eye: ${floor?.distance}`);
    for (const x of [-2.83,0,2.83]) for (const y of [3.23,4.8,6.40]) {
      const p = new Vector3(x,y,-6.692);
      const ray = new Raycaster(eye,p.clone().sub(eye).normalize(),.01,p.distanceTo(eye)-.025);
      assert.equal(ray.intersectObject(scene,true).length,0,"equipment obstructs the projected slide");
    }
  }
});
