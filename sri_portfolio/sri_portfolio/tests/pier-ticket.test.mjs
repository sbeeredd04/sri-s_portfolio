import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import {
  Box3,
  Color,
  DoubleSide,
  Group,
  Raycaster,
  Triangle,
  Vector3,
} from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { ticketCarriage, ticketView } from "../app/lib/pier-ticket-site.mjs";
import { pierTicketSource } from "../app/lib/pier-ticket-source.mjs";
import {
  cinemaOrigin,
  entertainmentPaths,
} from "../app/lib/entertainment-layout.mjs";
import { pavingCells, pavingSize } from "../app/lib/paving-layout.mjs";
import { walkingJoins } from "../app/lib/walk-network.mjs";
import { afterHoursCoastSource } from "../app/lib/authored-island-sites.mjs";

const [path, hash] = pierTicketSource.split("?v="),
  { scene, bytes } = await shippedModel(path,{geometryOnly:true});
const model = scene.getObjectByName("PierTicket_Root");
const objects = [];
model.traverse((o) => {
  if (o.isMesh) {
    o.material.side = DoubleSide;
    objects.push(o);
  }
});
const body = model.getObjectByName("Ticket_CarriageAndApron"),
  strip = model.getObjectByName("Ticket_IssuedStrip"),
  arm = model.getObjectByName("Ticket_PunchLever"),
  worker = model.getObjectByName("Ticket_Seller");
const group = new Group();
group.position
  .fromArray(cinemaOrigin)
  .add(new Vector3(...ticketCarriage.position));
group.rotation.y = ticketCarriage.yaw;
group.updateMatrixWorld(true);
const cartToDistrict = (q) => q.clone().applyMatrix4(group.matrixWorld);
const cells = pavingCells([
  ...entertainmentPaths,
  ...walkingJoins.entertainment,
]);
function ray(p, dir, limit, meshes = objects) {
  return new Raycaster(
    new Vector3(...p),
    new Vector3(...dir).normalize(),
    0,
    limit,
  ).intersectObjects(meshes, false);
}
function distanceToSurface(mesh, p) {
  const g = mesh.geometry,
    triangle = new Triangle(),
    nearest = new Vector3();
  let minimum = Infinity;
  for (let i = 0; i < g.index.count; i += 3) {
    for (const [j, v] of [triangle.a, triangle.b, triangle.c].entries())
      mesh.getVertexPosition(g.index.getX(i+j),v).applyMatrix4(mesh.matrixWorld);
    minimum = Math.min(
      minimum,
      triangle.closestPointToPoint(p, nearest).distanceTo(p),
    );
  }
  return minimum;
}
test("the carriage is original compact indexed geometry with a separately posed seller and punch", () => {
  assert.equal(
    createHash("sha256").update(bytes).digest("hex").slice(0, 16),
    hash,
  );
  assert(bytes.length < 165000);
  assert.equal(objects.length, 4);
  assert(objects.reduce((n, m) => n + m.geometry.index.count / 3, 0) < 10100);
  const height = new Box3().setFromObject(worker, true);
  assert(height.max.y > 1.88 && height.min.y > 0.51);
  assert(distanceToSurface(arm, new Vector3(0.091, 1.387, 0.493)) < 0.023);
  assert.equal(worker.userData.study,"after-hours-16");
  for (const phase of [0, 0.25, 0.5, 0.75, 1]) {
    const pivot = arm.parent;
    worker.morphTargetInfluences[0]=Math.sin(Math.PI*phase)**2;
    pivot.rotation.x = 0.31*worker.morphTargetInfluences[0];
    pivot.updateMatrixWorld(true);
    const grip = new Vector3(0.091, 1.387, 0.493)
      .sub(pivot.position)
      .applyMatrix4(pivot.matrixWorld);
    assert(distanceToSurface(arm, grip) < 0.023);
    assert(distanceToSurface(worker,grip)<.026,"the closing hand touches the grip at every sampled angle");
    assert(distanceToSurface(worker,new Vector3(-.155,1.261,.416))<.025,"off hand steadies ticket stock");

  }
  assert(ray([0.28, 1.4, 0.717], [0, -1, 0], 0.22, [strip])[0]);
});
test("all four running wheels land on the carriage stand, which meets the real coastal plateau", async () => {
  const { scene: land } = await shippedModel(
    afterHoursCoastSource.split("?")[0],
  );
  const surface = land.getObjectByName("AfterHours_ContinuousCoast");
  const palette = body.geometry.getAttribute("color"),
    coords = body.geometry.getAttribute("position");
  const rubber = new Color("#302F31"),
    shade = new Color(),
    tyre = [];
  for (let i = 0; i < coords.count; i++) {
    shade.fromBufferAttribute(palette, i);
    if (
      Math.abs(rubber.r - shade.r) +
        Math.abs(rubber.g - shade.g) +
        Math.abs(rubber.b - shade.b) <
      0.003
    )
      tyre.push(
        new Vector3()
          .fromBufferAttribute(coords, i)
          .applyMatrix4(body.matrixWorld),
      );
  }
  for (const x of [-0.77, 0.77])
    for (const z of [-0.63, 0.63]) {
      const wheel = tyre.filter(
        (p) => Math.abs(p.x - x) < 0.35 && Math.abs(p.z - z) < 0.05,
      );
      assert(wheel.length > 40);
      assert(Math.abs(Math.min(...wheel.map((p) => p.y)) - 0.005) < 0.003);
      const contacts = ray([x, 0.003, z], [0, 1, 0], 0.012, [body]);
      assert(contacts.some((h) => h.point.y < 0.0065));
      assert(
        ray([x + 0.14, 0.1, z], [0, -1, 0], 0.15, [body]).some(
          (h) => Math.abs(h.point.y - 0.005) < 0.002,
        ),
      );
      const local = cartToDistrict(new Vector3(x, 0, z));
      const y =
        ray([local.x, 6, local.z + 43], [0, -1, 0], 5, [surface])[0].point.y -
        2.8;
      assert(Math.abs(y + 0.018) < 0.003);
    }
});
test("the entire 3D booth stays beyond the full public lane, with camera eyes on connected paving", () => {
  const occupied = new Box3();
  for (const mesh of objects) {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const local = new Vector3()
        .fromBufferAttribute(p, i)
        .applyMatrix4(mesh.matrixWorld);
      if (local.y > 0.1) occupied.expandByPoint(cartToDistrict(local));
    }
  }
  for (const cell of cells)
    assert(
      occupied.min.x > cell.x + pavingSize[0] / 2 ||
        occupied.max.x < cell.x - pavingSize[0] / 2 ||
        occupied.min.z > cell.z + pavingSize[2] / 2 ||
        occupied.max.z < cell.z - pavingSize[2] / 2,
      `ticket carriage blocks paving at ${cell.x},${cell.z}`,
    );
  for (const view of [ticketView, ticketView.portrait]) {
    const [x, y, z] = view.position;
    assert(
      cells.some((c) => Math.abs(c.x - x) < 0.31 && Math.abs(c.z - z) < 0.32),
    );
    assert(y > 1.53);
  }
  // Follow a 1.2-m wide landing between the paver shoulders and the counter.
  for (let z = 3.28; z <= 4.6; z += 0.06)
    for (let x = 13.2; x < 15.16; x += 0.08) {
      if (
        cells.some(
          (c) => Math.abs(c.x - x) <= 0.321 && Math.abs(c.z - z) <= 0.321,
        )
      )
        continue;
      const q = group.worldToLocal(new Vector3(x, 0.2, z));
      const h = ray(q.toArray(), [0, -1, 0], 0.25, [body])[0];
      assert(
        h && Math.abs(h.point.y - 0.005) < 0.002,
        `unsupported ticket approach at ${x},${z}`,
      );
      assert.equal(ray([q.x, 0.12, q.z], [0, 1, 0], 1.9).length, 0);
    }
});

test("the existing lanterns are clear of the public path to the counter and of the cutter sightline", async () => {
  const { scene: land } = await shippedModel(
    afterHoursCoastSource.split("?")[0],
  );
  const nearby = [
    land.getObjectByName("AfterHours_Garden_LanternFrames"),
    land.getObjectByName("AfterHours_Garden_LanternGlow_2"),
  ];
  for (const n of nearby) n.material.side = DoubleSide;
  const districtToCoast = (p) => p.clone().add(new Vector3(0, 2.8, 43));
  for (const view of [ticketView, ticketView.portrait]) {
    const eye = districtToCoast(new Vector3(...view.position)),
      grip = districtToCoast(cartToDistrict(new Vector3(0.091, 1.387, 0.493)));
    const line = grip.clone().sub(eye);
    assert(!ray(eye.toArray(), line.toArray(), line.length(), nearby).length);
  }
  const fixture = new Box3().setFromObject(nearby[1], true);
  assert(
    fixture.max.z < 43 + 3.28 ||
      fixture.min.z > 43 + 4.6 ||
      fixture.max.x < 13.2 ||
      fixture.min.x > 15.16,
  );
});
