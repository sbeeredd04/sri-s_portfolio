import assert from "node:assert/strict";
import test from "node:test";
import { DoubleSide, Raycaster, Vector3 } from "three";
import { bayCraftSource, gondolaEye } from "../app/lib/bay-craft-source.mjs";
import { cableWindowView, homeCableLanes, newCablePose, sampleCableCar, summitLaneIndex } from "../app/lib/home-cables.mjs";
import { homeSite } from "../app/lib/home-site.mjs";
import { regions, WORLD_RADIUS } from "../app/lib/world-layout.mjs";
import { authoredModel, shippedModel } from "./helpers/authored-model.mjs";

const { scene } = await shippedModel(bayCraftSource.split("?")[0]);
const shell = scene.getObjectByName("Gondola_RedShellAndHanger");
shell.material.side = DoubleSide;
const eye = scene.getObjectByName("Gondola_PassengerEye").getWorldPosition(new Vector3());
const seat = scene.getObjectByName("Gondola_PassengerSeat").getWorldPosition(new Vector3());
const ray = new Raycaster();
const down = new Vector3(0, -1, 0);

test("the passenger sits on wooden slats above a hollow footwell and below the headliner", () => {
  assert.ok(eye.distanceTo(new Vector3(...gondolaEye)) < .001);
  assert.ok(Math.abs(eye.y - seat.y - .7755) < .002);
  for (const across of [-.045, .045]) {
    ray.set(eye.clone().add(new Vector3(across, 0, 0)), down);
    const [support] = ray.intersectObject(shell);
    assert.ok(Math.abs(support.point.y - seat.y) < .003);
  }
  ray.set(new Vector3(0, eye.y, -.28), down);
  assert.ok(Math.abs(ray.intersectObject(shell)[0].point.y - .18) < .003);
  ray.set(eye, down.clone().negate());
  assert.ok(ray.intersectObject(shell)[0].distance > .47);
  const pane = scene.getObjectByName("Gondola_GlazedPanels").material;
  assert.ok(pane.transparent && pane.opacity <= .12);
});

test("both views follow the rendered seat throughout a complete summit round trip", () => {
  const { period } = homeCableLanes[summitLaneIndex];
  const pose = newCablePose(), position = new Vector3(), target = new Vector3();
  for (let seconds = 0; seconds <= period; seconds += .25) {
    sampleCableCar(summitLaneIndex, seconds, 16, pose);
    const realEye = eye.clone().applyQuaternion(pose.rotation).add(pose.position);
    realEye.y += WORLD_RADIUS;
    for (const view of ["city", "line"]) {
      cableWindowView(pose, view, position, target);
      assert.ok(realEye.distanceTo(position) < .001);
      const direction = target.clone().sub(position).normalize().applyQuaternion(pose.rotation.clone().invert());
      ray.set(eye, direction);
      const [hit] = ray.intersectObject(shell);
      assert.ok(!hit || hit.distance > .22, `solid in near field of ${view} window at ${seconds}s`);
    }
  }
});

test("the first City window has an open sightline to the actual exchange lantern", async () => {
  const home = regions.find(region => region.id === "studio");
  const pose = sampleCableCar(summitLaneIndex, 0, 3, newCablePose());
  const position = new Vector3(), target = new Vector3();
  cableWindowView(pose, "city", position, target);
  position.sub(home.center).applyQuaternion(home.rotation.clone().invert());
  const lantern = new Vector3(...homeSite.anchors.Home_ExchangeLanternAnchor);
  const { scene: waterfront } = await authoredModel("home-architecture");
  const { scene: hillside } = await authoredModel("home-landform");
  ray.set(position, lantern.clone().sub(position).normalize());
  const [first] = ray.intersectObjects([waterfront, hillside]);
  assert.equal(first.object.name, "Rowhouse_13_Glazing");
  assert.ok(first.point.distanceTo(lantern) < 3);
});
