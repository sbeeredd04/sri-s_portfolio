import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import { homeSite } from "../app/lib/home-site.mjs";
import { authoredModel } from "./helpers/authored-model.mjs";

test("Summit cable view reveals the utility gallery through actual recessed glass", async () => {
  const { scene } = await authoredModel("home-architecture");
  const summit = scene.getObjectByName("Summit_Root");
  const camera = new PerspectiveCamera(74, 390 / 844, .1, 1000);
  // City window camera sampled in the portrait ride, in Home coordinates.
  camera.position.set(8.59229, 31.62214, -45.76916);
  camera.quaternion.set(-.009377, .989997, .115659, .080261);
  camera.updateMatrixWorld();
  const sight = new Raycaster();
  for (const x of [.50, .57, .63]) {
    sight.setFromCamera(new Vector2(x * 2 - 1, .04), camera);
    const [pane, equipment] = sight.intersectObject(summit, true);
    assert.equal(pane?.object.name, "Summit_Glazing");
    assert.equal(equipment?.object.name, "Summit_CraftAndInteriors");
    assert.ok(equipment.point.z - pane.point.z > .20,
      "the utility bay has a physical recess behind the pane");
  }
  const anchor = new Vector3(...homeSite.anchors.Summit_UtilityGalleryAnchor);
  assert.ok(scene.getObjectByName("Summit_UtilityGalleryAnchor")
    .getWorldPosition(new Vector3()).distanceTo(anchor) < .012);
  const lampRay = new Raycaster(new Vector3(anchor.x, 28.59, -31), new Vector3(0, 0, 1));
  assert.ok(lampRay.intersectObject(summit, true).some(({ object, point }) =>
    object.name === "Summit_BeaconAndScreens" && Math.abs(point.z + 28.423) < .015),
  "the glazed gallery contains a real amber practical in the existing emissive batch");
});

test("Summit rain hood preserves the width and headroom of the existing door", async () => {
  const { scene } = await authoredModel("home-architecture");
  const summit = scene.getObjectByName("Summit_Root");
  const walk = homeSite.walks.find(({ name }) => name === "Home_SummitDoorWalk");
  assert.equal(walk.width, 1.8);
  assert.equal(homeSite.anchors.Summit_EntryAnchor[0], 0);
  for (const x of [-.52, 0, .52]) {
    const approach = new Raycaster(new Vector3(x, 28.29, -30.5), new Vector3(0, 0, 1));
    const [door] = approach.intersectObject(summit, true);
    assert.equal(door?.object.name, "Summit_Structure");
    assert.ok(Math.abs(door.point.z + 28.31) < .018,
      "nothing hangs in the headroom at either edge of the full door opening");
  }
});

test("the last summit approach reaches the real threshold across the apron width", async () => {
  const [{ scene: land }, { scene: architecture }] = await Promise.all([
    authoredModel("home-landform"), authoredModel("home-architecture"),
  ]);
  const apron = land.getObjectByName("Home_SummitDoorWalk");
  const hill = land.getObjectByName("Home_ContinuousHill");
  const shell = architecture.getObjectByName("Summit_Structure");
  const down = new Vector3(0, -1, 0);
  for (const x of [-.86, -.45, 0, .45, .86]) {
    for (const z of [-31.46, -31.30, -30.2, -29.16, -29.03, -28.992]) {
      const ray = new Raycaster(new Vector3(x, 26.1, z), down);
      const [walk] = ray.intersectObject(apron);
      const [terrain] = ray.intersectObject(hill);
      assert.ok(walk && terrain, `solid approach and terrain at ${x}, ${z}`);
      assert.ok(walk.point.y - terrain.point.y > .02 && walk.point.y - terrain.point.y < .19);
      if (z === -28.992) {
        const [threshold] = ray.intersectObject(shell);
        assert.ok(threshold && threshold.point.y - walk.point.y < .15 &&
          threshold.point.y > walk.point.y, "the apron physically overlaps the slab edge under its riser");
      }
    }
  }

  // Preserve contact on the last several metres of the hill-side bend.
  const trail = land.getObjectByName("Home_SummitTrail");
  const points = homeSite.walks.find(({ name }) => name === "Home_SummitTrail").points;
  for (const [i, [x, y, z]] of points.slice(-8, -1).entries()) {
    const next = points.at(-7 + i);
    const right = new Vector3(next[2] - z, 0, x - next[0]).normalize();
    for (const offset of [-.83, 0, .83]) {
      const eye = new Vector3(x, y + .3, z).addScaledVector(right, offset);
      const ray = new Raycaster(eye, down);
      const [paving] = ray.intersectObject(trail);
      const [support] = ray.intersectObject(hill);
      assert.ok(paving && support &&
        paving.point.y - support.point.y >= -.01 && paving.point.y - support.point.y < .15,
      "both rendered shoulders follow the surveyed terrain");
    }
  }
});
