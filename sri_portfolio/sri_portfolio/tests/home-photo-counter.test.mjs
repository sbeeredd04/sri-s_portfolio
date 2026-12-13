import test from "node:test";
import assert from "node:assert/strict";
import { Raycaster, Vector3 } from "three";
import { homeSite } from "../app/lib/home-site.mjs";
import { authoredModel } from "./helpers/authored-model.mjs";

function anchor(name) {
  return new Vector3(...homeSite.anchors[`Home_PhotoCounter${name}`]);
}

test("the Home photo counter supports both print planes and exposes the pickup toward the pavement", async () => {
  const [{ scene }, { scene: landscape }] = await Promise.all([
    authoredModel("home-architecture"),
    authoredModel("home-landform"),
  ]);
  const shell = scene.getObjectByName("Rowhouse_04_Shell");
  const glass = scene.getObjectByName("Rowhouse_04_Glazing");
  const stance = anchor("Stance");
  const eye = stance.clone().add(new Vector3(0, 1.65, 0));
  const proof = anchor("Proof");
  const angle = 55 * Math.PI / 180;
  const towardViewer = new Vector3(0, Math.sin(angle), Math.cos(angle));
  const upPage = new Vector3(0, Math.cos(angle), -Math.sin(angle));

  for (const x of [-.1143, 0, .1143]) {
    for (const y of [-.0762, 0, .0762]) {
      const paper = proof.clone().add(new Vector3(x, 0, 0)).addScaledVector(upPage, y);
      const ray = new Raycaster(paper.clone().addScaledVector(towardViewer, .05),
        towardViewer.clone().negate(), 0, .075);
      const [board] = ray.intersectObject(shell);
      assert.ok(board && board.distance > .051 && board.distance < .061 &&
        board.face.normal.dot(towardViewer) > .995, "Each sample sits over the angled wood backing");
      const look = paper.clone().sub(eye);
      const sightline = new Raycaster(eye, look.clone().normalize(), 0, look.length() - .002);
      assert.equal(sightline.intersectObjects([shell, glass]).length, 0,
        "The full six-by-nine-inch photo stays visible from the surveyed public stance");
    }
  }

  const workspace = anchor("WorkingProof");
  const top = new Raycaster(workspace.clone().add(new Vector3(0, .05, 0)),
    new Vector3(0, -1, 0), 0, .10).intersectObject(shell)[0];
  assert.ok(top && Math.abs(top.point.y - workspace.y) < .012);
  const worker = anchor("Worker");
  const floor = new Raycaster(worker.clone().add(new Vector3(0, .04, 0)),
    new Vector3(0, -1, 0), 0, .10).intersectObject(shell)[0];
  assert.ok(floor && Math.abs(floor.point.y - worker.y) < .012);
  const apron = landscape.getObjectByName("Home_PhotoCounterApron");
  const walk = homeSite.walks.find(({ name }) => name === apron.name);
  assert.equal(walk.width, 1.60);
  assert.ok(Math.abs(walk.points.at(-1)[2] - 39.80) < .003, "Public paving meets the promenade");
  const center = walk.points[0][0];
  assert.ok(Math.abs(center - stance.x) + .30 < walk.width / 2 &&
    stance.z + .30 < walk.points.at(-1)[2], "The visitor and their footprint stand fully on the paved apron");
  for (const dx of [-.77, 0, .77]) {
    const origin = new Vector3(walk.points[0][0] + dx, stance.y + .03, stance.z);
    const down = new Raycaster(origin, new Vector3(0, -1, 0), 0, .10);
    assert.ok(down.intersectObject(apron).length, "The complete 1.6m approach has rendered support");
  }
});

test("the photo hatch has an open working field under a real raised sash", async () => {
  const { scene } = await authoredModel("home-architecture");
  const shell = scene.getObjectByName("Rowhouse_04_Shell");
  const glass = scene.getObjectByName("Rowhouse_04_Glazing");
  for (const x of [-12.70, -11.75, -10.58]) {
    const open = new Raycaster(new Vector3(x, 4.72, 38.2), new Vector3(0, 0, -1), 0, 1.21);
    assert.equal(open.intersectObjects([shell, glass]).length, 0);
    const upper = new Raycaster(new Vector3(x, 5.54, 38.2), new Vector3(0, 0, -1), 0, 1.21);
    assert.ok(upper.intersectObject(glass).length, "The tilted glazed sash is physically present above the opening");
  }
});

test("the photo counter's outer panels recess below a real brass-edged sill and overhead joists", async () => {
  const { scene } = await authoredModel("home-architecture");
  const shell = scene.getObjectByName("Rowhouse_04_Shell");
  function front(x, y) {
    return new Raycaster(new Vector3(x, y, 38), new Vector3(0, 0, -1), 0, 1)
      .intersectObject(shell)[0]?.point.z;
  }
  const stile = front(-13.565, 3.40);
  const panel = front(-13.155, 3.40);
  const sill = front(-12.55, 4.00);
  const edge = front(-12.55, 4.128);
  assert.ok(stile - panel > .026 && stile - panel < .043, "The outer panels sit behind the stiles");
  assert.ok(sill - stile > .09 && edge - sill > .015, "The brass lip projects past the timber sill");
  function ceiling(x) {
    return new Raycaster(new Vector3(x, 5.7, 36), new Vector3(0, 1, 0), 0, .40)
      .intersectObject(shell)[0]?.point.y;
  }
  const lining = ceiling(-12.81);
  const beam = ceiling(-12.38);
  assert.ok(lining - beam > .05 && lining - beam < .10, "The joists are visible relief below the soffit");
});
