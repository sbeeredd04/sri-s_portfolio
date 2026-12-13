import test from "node:test";
import assert from "node:assert/strict";
import { Box3, Group, PerspectiveCamera, Raycaster, Vector3 } from "three";
import {
  cinemaGarden, cinemaPromenade, projectorLens, projectorYaw, projectionistStation, setProjectionistPose,
  cinemaOrigin,
  cinemaScreen,
  cinemaScreenSize,
  cinemaSeats,
  entertainmentPaths,
  listeningSeat,
  facingYaw,
} from "../app/lib/entertainment-layout.mjs";
import { pavingCells, pavingSize } from "../app/lib/paving-layout.mjs";
import { walkingJoins } from "../app/lib/walk-network.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";
import { afterHoursCoastSource, legacyContentLift } from "../app/lib/authored-island-sites.mjs";
import { projectorSource } from "../app/lib/cinema-projector-source.mjs";
import { cutoffLampSource } from "../app/lib/cinema-stage-source.mjs";
import { regions } from "../app/lib/world-layout.mjs";
import { placeStops } from "../app/lib/place-stops.mjs";
import { applyAdultPose, createAdultModel } from "../app/lib/soft-human-rig.mjs";
import { buildProjectionistPortrait } from "../app/lib/bridge-resident-detail.mjs";

test("the portrait cinema camera leaves room for the title and keeps the marquee and screen inside the frame", () => {
  const { position, target, fov } = placeStops.entertainment.find(({ id }) => id === "cinema").portrait;
  const { marquee } = cinemaGarden;
  for (const [width, height] of [[390, 844], [390, 896], [320, 568], [375, 812]]) {
    const camera = new PerspectiveCamera(fov, width / height, .1, 500);
    camera.position.set(...position);
    camera.lookAt(...target);
    camera.updateMatrixWorld();
    for (const [center, [w, h]] of [[marquee.position, marquee.housing], [cinemaScreen, cinemaScreenSize]]) {
      for (const dx of [-w / 2, w / 2]) for (const dy of [-h / 2, h / 2]) {
        const corner = new Vector3(center[0] + dx, center[1] + dy, center[2])
          .add(new Vector3(...cinemaOrigin)).project(camera);
        const x = (corner.x + 1) * width / 2;
        const y = (1 - corner.y) * height / 2;
        assert.ok(x >= 9 && x <= width - 9 && y >= 152 && y <= height - 180,
          `${width}×${height}: cinema corner falls outside the clear area at (${x}, ${y})`);
      }
    }
  }
});

test("cinema chairs and the listening chair face the thing they are there for", () => {
  for (const seat of cinemaSeats) {
    const dx = cinemaScreen[0] - seat.position[0],
      dz = cinemaScreen[2] - seat.position[2];
    assert.ok(
      (Math.sin(seat.yaw) * dx + Math.cos(seat.yaw) * dz) / Math.hypot(dx, dz) >
        0.999,
    );
  }
  const yaw = facingYaw(listeningSeat.position, listeningSeat.target);
  assert.ok(
    Math.cos(yaw) < -0.9,
    "the listening chair should face the turntable and lake",
  );
});
test("the entire cinema entrance paving clears every rotated chair footprint", () => {
  for (const stone of pavingCells(entertainmentPaths))
    for (const seat of cinemaSeats) {
      const dx = stone.x - cinemaOrigin[0] - seat.position[0];
      const dz = stone.z - cinemaOrigin[2] - seat.position[2];
      const x = Math.cos(seat.yaw) * dx - Math.sin(seat.yaw) * dz;
      const z = Math.sin(seat.yaw) * dx + Math.cos(seat.yaw) * dz;
      // A circumscribed radius covers all four corners of each paving stone.
      assert.ok(
        Math.abs(x) > 0.56 + 0.45 || Math.abs(z) > 0.62 + 0.45,
        `paving intersects a chair at ${stone.x},${stone.z}`,
      );
    }
});

test("the cart's awning and wheels clear the cinema paving and its promenade join", () => {
  const { position, halfSize, yaw } = cinemaGarden.cart;
  const halfX = Math.abs(Math.cos(yaw)) * halfSize[0] + Math.abs(Math.sin(yaw)) * halfSize[1];
  const halfZ = Math.abs(Math.sin(yaw)) * halfSize[0] + Math.abs(Math.cos(yaw)) * halfSize[1];
  for (const cell of pavingCells([...entertainmentPaths, ...walkingJoins.entertainment])) {
    const dx = Math.abs(cell.x - cinemaOrigin[0] - position[0]);
    const dz = Math.abs(cell.z - cinemaOrigin[2] - position[2]);
    assert.ok(dx >= halfX + pavingSize[0] / 2 || dz >= halfZ + pavingSize[2] / 2,
      `Cart intersects paving at (${cell.x}, ${cell.z})`);
  }
});

test("the real promenade furniture leaves the full width of every paving cell free and stands on the coast", async () => {
  const {scene: coast} = await shippedModel(afterHoursCoastSource.split("?")[0]);
  const surface = coast.getObjectByName("AfterHours_ContinuousCoast");
  assert.ok(surface);
  const shift = regions.find(r => r.id === "entertainment").center.clone()
    .sub(regions.find(r => r.id === "court").center);
  const cells = pavingCells([...entertainmentPaths, ...walkingJoins.entertainment]);
  const items = [
    ["/models/bench-wooden.glb", [cinemaPromenade.bench], [1.5,1,1.1],
      facingYaw(cinemaPromenade.bench,cinemaPromenade.viewingTarget)],
    [cutoffLampSource.split("?")[0], cinemaPromenade.lamps, [1,1,1], 0],
  ];
  for (const [src, positions, scale, yaw] of items) {
    const {scene} = await shippedModel(src);
    scene.scale.set(...scale); scene.rotation.y = yaw;
    for (const position of positions) {
      scene.position.set(...position); scene.updateMatrixWorld(true);
      const box = new Box3().setFromObject(scene,true);
      for (const cell of cells) {
        assert.ok(cell.x + pavingSize[0]/2 < box.min.x || cell.x - pavingSize[0]/2 > box.max.x ||
          cell.z + pavingSize[2]/2 < box.min.z || cell.z - pavingSize[2]/2 > box.max.z,
          src + " intrudes onto paving at " + [cell.x,cell.z]);
      }
      for (const x of [box.min.x,box.max.x]) for (const z of [box.min.z,box.max.z]) {
        const ray = new Raycaster(new Vector3(x + shift.x, 8, z + shift.z), new Vector3(0,-1,0));
        const hit = ray.intersectObject(surface,true)[0];
        assert.ok(hit && Math.abs(hit.point.y - legacyContentLift.entertainment - box.min.y) < .012,
          src+" unsupported at "+[x,z,hit?.point.y,box.min.y]);
      }
    }
  }
});

test("projector reel axes remain at their spindles and its optical axis reaches the screen", async () => {
  const {scene, bytes} = await shippedModel(projectorSource.split("?")[0]);
  assert.ok(bytes.length < 55000);
  let draws = 0;
  scene.traverse(n => { if (n.isMesh) draws++; });
  assert.equal(draws,4);
  for (const reel of ["Supply","Takeup"]) {
    const node = scene.getObjectByName("Cinema_Reel_"+reel);
    const rest = new Box3().setFromObject(node,true).getCenter(new Vector3());
    node.rotation.x += Math.PI / 2; scene.updateMatrixWorld(true);
    assert.ok(new Box3().setFromObject(node,true).getCenter(new Vector3()).distanceTo(rest) < .002);
  }
  const ray = new Vector3(-Math.sin(projectorYaw),0,-Math.cos(projectorYaw));
  const lens = new Vector3(...projectorLens);
  const hit = lens.addScaledVector(ray, (cinemaScreen[2] - lens.z)/ray.z);
  assert.ok(Math.abs(hit.x - cinemaScreen[0]) < .01);
  assert.ok(Math.abs(hit.y - cinemaScreen[1]) < cinemaScreenSize[1]/2);
});

test("the projectionist stands on the coastal verge and keeps both hands on the actual projector through a full turn", async () => {
  const [{ scene: rig }, { scene: machine }, { scene: coast }] = await Promise.all([
    shippedModel("/models/characters/soft-human.glb"),
    shippedModel(projectorSource.split("?")[0]),
    shippedModel(afterHoursCoastSource.split("?")[0]),
  ]);
  const actor = createAdultModel(rig, 3);
  actor.body.geometry = buildProjectionistPortrait(actor.body,3);
  const station = new Group();
  station.position.set(...cinemaGarden.booth.position).add(new Vector3(...cinemaOrigin));
  station.rotation.y = projectorYaw;
  station.add(machine, actor.root);
  actor.root.position.set(projectionistStation.x, 0, projectionistStation.z);
  actor.root.rotation.y = projectionistStation.yaw;
  const crank = machine.getObjectByName("Cinema_FeedCrank");
  const pose = { left: [0,0,0], right: [0,0,0] };
  const surface = coast.getObjectByName("AfterHours_ContinuousCoast");
  const shift = regions.find(r => r.id === "entertainment").center.clone()
    .sub(regions.find(r => r.id === "court").center);
  const cells = pavingCells([...entertainmentPaths, ...walkingJoins.entertainment]);
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8;
    crank.rotation.x = angle;
    setProjectionistPose(pose, angle);
    applyAdultPose(actor.root, actor.bones, { pose });
    station.updateMatrixWorld(true);
    const peg = crank.localToWorld(new Vector3(.127,.084,0));
    const focus = machine.localToWorld(new Vector3(.278,1.48,-.19));
    for (const [joint, contact] of [["Hand_L",peg], ["Hand_R",focus]]) {
      const miss = actor.bones[joint].getWorldPosition(new Vector3()).distanceTo(contact);
      assert.ok(miss < .01, `${joint} misses the control by ${miss} m at ${angle}`);
    }
    const bounds = new Box3().setFromObject(actor.body,true);
    for (const cell of cells) assert.ok(
      cell.x + pavingSize[0]/2 < bounds.min.x || cell.x - pavingSize[0]/2 > bounds.max.x ||
      cell.z + pavingSize[2]/2 < bounds.min.z || cell.z - pavingSize[2]/2 > bounds.max.z,
      `projectionist overlaps paving at ${cell.x},${cell.z}`,
    );
    for (const x of [bounds.min.x,bounds.max.x]) for (const z of [bounds.min.z,bounds.max.z]) {
      const ray = new Raycaster(new Vector3(x+shift.x,8,z+shift.z),new Vector3(0,-1,0));
      const hit = ray.intersectObject(surface,true)[0];
      assert.ok(hit && Math.abs(hit.point.y-legacyContentLift.entertainment-bounds.min.y) < .016);
    }
  }
  actor.dispose();
  actor.body.geometry.dispose();
});

test("the cinema shell leaves the picture, chairs and entrance clear, and the projector sits on the coastal plateau", async () => {
  const {stageSource} = await import("../app/lib/cinema-stage-source.mjs");
  const {scene,bytes} = await shippedModel(stageSource.split("?")[0]);
  assert.ok(bytes.length < 55000);
  const bounds = new Box3().setFromObject(scene,true);
  assert.ok(Math.abs(bounds.min.y-.12)<.002 && Math.abs(bounds.max.y-8.84)<.002);
  assert.ok(bounds.min.z > -1.5 && bounds.max.z < 1.10 && bounds.max.x <= 3.1);
  let calls=0;
  scene.traverse(o=>{ if(o.isMesh)calls++; });
  assert.equal(calls,4);
  const windows=scene.getObjectByName("Cinema_ProjectionGlass");
  assert.ok(windows.material.transparent);
  const upperRoom=new Box3().setFromObject(windows,true);
  assert.ok(upperRoom.min.y>4 && upperRoom.max.y-upperRoom.min.y>2.3 && upperRoom.max.z-upperRoom.min.z>1.4);
  const curtain = scene.getObjectByName("Cinema_VelvetCurtain");
  assert.equal(curtain.morphTargetInfluences.length,1);
  assert.ok(scene.getObjectByName("Cinema_Fanlight"));
  for (const seat of cinemaSeats) {
    for (const u of [-.49,0,.49]) for (const v of [-.49,0,.49]) {
      const eye = new Vector3(...seat.position).add(new Vector3(0,1.12,0));
      const pixel = new Vector3(...cinemaScreen).add(new Vector3(u*cinemaScreenSize[0],v*cinemaScreenSize[1],0));
      const ray = new Raycaster(eye,pixel.clone().sub(eye).normalize(),0,eye.distanceTo(pixel)-.005);
      const blockers = ray.intersectObject(scene, true);
      assert.equal(blockers.length, 0, JSON.stringify({
        eye: eye.toArray(), pixel: pixel.toArray(), blockedBy: blockers.map(h => [h.object.name, h.point.toArray()])
      }));
    }
  }
  const {scene: coast} = await shippedModel(afterHoursCoastSource.split("?")[0]);
  const {scene: booth} = await shippedModel(projectorSource.split("?")[0]);
  booth.position.set(...cinemaGarden.booth.position).add(new Vector3(...cinemaOrigin));
  booth.rotation.y=projectorYaw; booth.updateMatrixWorld(true);
  const floor=new Box3().setFromObject(booth,true);
  const offset=regions.find(r=>r.id==="entertainment").center.clone().sub(regions.find(r=>r.id==="court").center);
  for(const x of [floor.min.x,floor.max.x]) for(const z of [floor.min.z,floor.max.z]){
    const ray=new Raycaster(new Vector3(x+offset.x,8,z+offset.z),new Vector3(0,-1,0));
    const hit=ray.intersectObject(coast.getObjectByName("AfterHours_ContinuousCoast"),true)[0];
    assert.ok(hit && Math.abs(hit.point.y - legacyContentLift.entertainment-floor.min.y)<.005);
  }
});
