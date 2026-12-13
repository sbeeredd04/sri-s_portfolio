import assert from "node:assert/strict";
import test from "node:test";
import { Group, Quaternion, Raycaster, Vector3 } from "three";
import { bayBearing, bayTraffic, vesselProgress } from "../app/lib/bay-traffic.mjs";
import { harborLaunchSource, launchCompass, launchEye } from "../app/lib/bay-craft-source.mjs";
import { compassCardBearing, launchSeatView, newVesselPose, pilotLaunch, sampleVesselPose } from "../app/lib/launch-ride.mjs";
import { destinationFramePainted } from "../app/lib/scene-startup.mjs";
import { WORLD_RADIUS } from "../app/lib/world-layout.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

test("throughout the harbor loop, the actual wake, seat and compass use the boat's turning frame", () => {
  const route = pilotLaunch.line, cycle = route.getLength() / pilotLaunch.speed;
  const pose = newVesselPose(), eye = new Vector3(), target = new Vector3(), station = new Vector3();
  const up = new Vector3(0, 1, 0), north = new Vector3(0, 0, -1), localBow = new Vector3(0, 0, 1);
  const position = new Vector3(), ray = new Vector3(), rose = new Quaternion();
  const bearings = new Set();
  for (let i = 0; i <= 240; i++) {
    const time = i * cycle / 240;
    sampleVesselPose(pilotLaunch, time, 11, pose);
    route.getPointAt(vesselProgress(pilotLaunch, time), station);
    assert.ok(Math.hypot(station.x - pose.position.x, station.z - pose.position.z) < 1e-7);
    launchSeatView(pose, "helm", eye, target);
    position.fromArray(launchEye).applyQuaternion(pose.rotation).add(pose.position);
    assert.ok(position.distanceTo(eye.addScaledVector(up, -WORLD_RADIUS)) < 1e-9);
    const normal = up.clone().applyQuaternion(pose.rotation);
    rose.setFromAxisAngle(up, compassCardBearing(pose.rotation));
    ray.copy(localBow).applyQuaternion(rose).applyQuaternion(pose.rotation);
    assert.ok(ray.distanceTo(north.clone().projectOnPlane(normal).normalize()) < 1e-9);
    const bow = localBow.clone().applyQuaternion(pose.rotation);
    bearings.add(Math.floor(bayBearing(bow.x, bow.z) / 90));
  }
  assert.equal(bearings.size, 4);
  assert.ok(bayTraffic.find(v => v.id === "north-launch").line.getPointAt(0).z <
    bayTraffic.find(v => v.id === "south-launch").line.getPointAt(0).z);
  assert.equal(bayBearing(0, -1), 0);
  assert.equal(bayBearing(1, 0), 90);
});

test("the rider sees the actual printed compass from both seated and reading positions", async () => {
  const { scene } = await shippedModel(harborLaunchSource.split("?")[0], { geometryOnly: true });
  const dial = scene.getObjectByName("Launch_DialPaper");
  assert.ok(dial?.isMesh, "the commissioned disk is part of the delivered GLB");
  const pose = newVesselPose(), eye = new Vector3(), target = new Vector3();
  for (const view of ["helm", "compass"]) {
    launchSeatView(pose, view, eye, target);
    eye.y -= WORLD_RADIUS; target.y -= WORLD_RADIUS;
    if (view === "helm") target.fromArray(launchCompass);
    const ray = new Raycaster(eye, target.clone().sub(eye).normalize());
    assert.equal(ray.intersectObject(scene, true)[0]?.object, dial);
  }
});

test("a distant launch or the pier alone cannot clear the direct boarding entrance", () => {
  const district = new Group(), ground = new Group(), near = new Group(), compact = new Group();
  ground.name = "Home_LandformRoot"; district.add(ground);
  near.name = "HarborLaunch_Root"; compact.name = "Launch_Root";
  const ready = objects => destinationFramePainted("studio", "pilot-launch",
    { opaque: objects.map(object => ({object})), transparent: [], transmissive: [] }, { studio: district });
  assert.equal(ready([ground, compact]), false);
  assert.equal(ready([near]), true);
});
