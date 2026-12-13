import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, PerspectiveCamera, Raycaster, Triangle, Vector3 } from "three";
import { authoredModel, shippedModel } from "./helpers/authored-model.mjs";
import { homeDockArrival } from "../app/lib/home-waterfront.mjs";
import { radarTracks, radarSite, radarPier, radarView, pierBearing } from "../app/lib/home-harbor-radar.mjs";
import { harborRadarSource, harborRadarScreen } from "../app/lib/harbor-radar-source.mjs";
import { vesselProgress } from "../app/lib/bay-traffic.mjs";

test("both vessel tracks fit their scope throughout their shared hull clock", () => {
  const point = new Vector3();
  for (const track of radarTracks) {
    const {vessel} = track;
    const period = vessel.line.getLength()/vessel.speed;
    for (let second = 0; second <= period; second += .5) {
      const phase = vesselProgress(vessel, second);
      vessel.line.getPointAt(phase,point);
      assert.ok(pierBearing(point).metres <= track.range);
      assert.ok(Math.abs(vesselProgress(vessel,second+period)-phase) < 1e-10);
    }
  }
  for (const [x,z,bearing] of [[0,-10,0],[10,0,90],[0,10,180],[-10,0,270]]) {
    assert.deepEqual(pierBearing(radarPier.clone().add(new Vector3(x,0,z))),{metres:10,bearing});
  }
});

test("the full pier approach clears the installed console, moorings, bench and shelter on both camera paths", async () => {
  const [{scene}, consoleModel] = await Promise.all([authoredModel("home-landform"),shippedModel(harborRadarSource.split("?")[0])]);
  const terrace = scene.getObjectByName("Home_HarborPierAndStairs");
  const shelter = scene.getObjectByName("Home_HarborShelterAndMoorings");
  assert.ok(terrace && shelter);
  consoleModel.scene.position.set(...radarSite); consoleModel.scene.updateMatrixWorld(true);
  const obstacles = [];
  for (const root of [terrace,shelter,consoleModel.scene]) root.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.material.side = DoubleSide;
    const pos = mesh.geometry.attributes.position, idx = mesh.geometry.index;
    for (let i=0; i<(idx?.count ?? pos.count); i+=3) {
      const v = [0,1,2].map(k=>new Vector3().fromBufferAttribute(pos,idx?idx.getX(i+k):i+k).applyMatrix4(mesh.matrixWorld));
      obstacles.push(new Triangle(...v));
    }
  });
  const down = new Vector3(0,-1,0), ray = new Raycaster();
  const start = new Vector3(...homeDockArrival.position);
  for (const [view,aspect] of [[radarView,1.6],[radarView.portrait,390/844],[radarView.portrait,320/720]]) {
    const eye = new Vector3(...view.position);
    const camera = new PerspectiveCamera(view.fov,aspect,.22,1200);
    camera.position.copy(eye); camera.lookAt(...view.target); camera.updateMatrixWorld();
    const ctr = new Vector3(...harborRadarScreen.position).add(new Vector3(...radarSite));
    for (const dx of [-.5,.5]) for (const dy of [-.5,.5]) {
      const pt = ctr.clone().add(new Vector3(dx*harborRadarScreen.size[0],
        dy*harborRadarScreen.size[1]*harborRadarScreen.normal[2],-dy*harborRadarScreen.size[1]*harborRadarScreen.normal[1]));
      const ndc = pt.clone().project(camera);
      assert.ok(Math.abs(ndc.x)<.95 && Math.abs(ndc.y)<.72);
      ray.set(eye,pt.clone().sub(eye).normalize()); ray.far = eye.distanceTo(pt);
      assert.equal(ray.intersectObject(shelter,true).length,0);
    }
    const direction = eye.clone().sub(start).normalize(), cross = new Vector3(direction.z,0,-direction.x);
    const length = start.distanceTo(eye);
    for (let t=0;t<=40;t++) {
      const center = start.clone().lerp(eye,t/40);
      // A horizontal box enclosing each 0.90 m strip covers its whole swept width.
      const extent = new Vector3(Math.abs(cross.x)*.45+Math.abs(direction.x)*length/80,0,Math.abs(cross.z)*.45+Math.abs(direction.z)*length/80);
      const clear = new Box3(center.clone().sub(extent),center.clone().add(extent));
      clear.min.y = radarSite[1]+.04; clear.max.y = radarSite[1]+2.05;
      assert.ok(!obstacles.some(triangle => clear.intersectsTriangle(triangle)), "furniture or architecture crosses the walking lane");
      for (const offset of [-.45,0,.45]) {
        // Plank joints are 9 mm; sample both sides of each shoe.
        const foot = center.clone().addScaledVector(cross,offset); foot.y = radarSite[1]+.05;
        const support = [-.025,.025].some(dx=>{
          ray.set(foot.clone().add(new Vector3(dx,0,0)),down); ray.far=.065;
          return ray.intersectObject(terrace,true).length>0;
        });
        assert.ok(support,"missing pier planking");
      }
    }
  }
});
