import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DoubleSide, Raycaster, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { listeningJoinerySource } from "../app/lib/after-hours-listening-source.mjs";
import { afterHoursCoastSource, legacyContentLift } from "../app/lib/authored-island-sites.mjs";
import { placeStops } from "../app/lib/place-stops.mjs";
import { regions } from "../app/lib/world-layout.mjs";

const stats = JSON.parse(await readFile(new URL("../asset-src/stats/after-hours-coast.json",import.meta.url)));
const { archive } = stats.pavilion;
const [coast, interior] = await Promise.all([afterHoursCoastSource,listeningJoinerySource].map(source =>
  shippedModel(source.split("?")[0],{geometryOnly:true})));
const shell = coast.scene.getObjectByName("AfterHours_Pavilion_Archive");
const furniture = interior.scene.getObjectByName("Listening_ArchiveStairAndCabinetry");
for (const object of [shell,furniture]) {
  assert.ok(object);
  object.traverse(child => {
    if (child.isMesh) for (const material of [child.material].flat()) material.side=DoubleSide;
  });
}

test("every archive tread supports both sides of the climbing lane and clears a standing visitor", () => {
  const [x0,y0,z0] = archive.stairStart;
  for (let i=0; i<archive.stairs; i++) {
    const x=x0+archive.stairRun*(i+.5)/archive.stairs;
    const y=y0+archive.stairRise*(i+1)/archive.stairs;
    for (const across of [-.47,-.24,0,.24,.47]) {
      const foot=new Vector3(x,y+.08,z0+across);
      const down=new Raycaster(foot,new Vector3(0,-1,0),0,.12);
      const tread=down.intersectObject(furniture,true)[0];
      assert.ok(tread && Math.abs(tread.point.y-y)<.005,`tread ${i} at ${across}`);
      const up=new Raycaster(foot,new Vector3(0,1,0),0,2.01);
      assert.equal(up.intersectObjects([shell,furniture],true).length,0,`headroom at tread ${i}, offset ${across}`);
    }
  }
});

test("both archive cameras stand on the upper slab and see the face of the framed v4 proof", () => {
  const camera = placeStops.entertainment.find(s=>s.id==="record-archive");
  const offset=regions.find(r=>r.id==="entertainment").center.clone().sub(regions.find(r=>r.id==="court").center);
  offset.y+=legacyContentLift.entertainment;
  const proof = interior.scene.getObjectByName("Listening_V4PrintedSleeves");
  assert.ok(proof?.material.map,"the real printed front is textured");
  const [cx,deck,cz] = stats.pavilion.center;
  for (const view of [camera,camera.portrait]) {
    const eye=new Vector3(...view.position).add(offset);
    const down=new Raycaster(eye,new Vector3(0,-1,0),0,1.75);
    const floor=down.intersectObjects([shell,furniture],true)[0];
    assert.ok(floor && Math.abs(floor.point.y-archive.floor)<.005 && floor.distance>1.60);
    for (const dx of [-.32,0,.32]) for (const dy of [-.32,0,.32]) {
      const point=new Vector3(cx-.37+dx,deck+archive.stairRise+1.32+dy,cz-.604);
      const ray=new Raycaster(eye,point.clone().sub(eye).normalize(),0,eye.distanceTo(point)+.016);
      assert.equal(ray.intersectObjects([proof,shell,furniture],true)[0]?.object,proof,"jacket artwork visible through the shelf opening");
    }
  }
});
