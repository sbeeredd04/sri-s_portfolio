import test from "node:test";
import assert from "node:assert/strict";
import { DoubleSide, Matrix4, Raycaster, Vector3 } from "three";
import { authoredModel, shippedModel } from "./helpers/authored-model.mjs";
import { bayTraffic } from "../app/lib/bay-traffic.mjs";
import { harborLaunchSource } from "../app/lib/bay-craft-source.mjs";
import {
  makeBerthStowage,
  makeBerthLeads,
  berthLines,
  mooredLaunch,
  mooredLaunchRestWorld,
} from "../app/lib/moored-launch.mjs";
import { newVesselPose, sampleVesselPose } from "../app/lib/launch-ride.mjs";
import { WORLD_RADIUS } from "../app/lib/world-layout.mjs";

const { scene: land } = await authoredModel("home-landform");
const { scene: boat } = await shippedModel(harborLaunchSource.split("?")[0], {
  geometryOnly: true,
});
const dockMesh = land.getObjectByName("Home_HarborPierAndStairs");
const shoreBits = land.getObjectByName("Home_HarborShelterAndMoorings");
const gear = boat.getObjectByName("HarborLaunch_WorkingDeck");
for (const mesh of [dockMesh, shoreBits, gear]) mesh.material.side = DoubleSide;
const down = (mesh, x, y, z) =>
  new Raycaster(
    new Vector3(x, y, z),
    new Vector3(0, -1, 0),
    0,
    1,
  ).intersectObject(mesh, false)[0];

function centreLines(positions) {
  // Two rounds of the tube vertices at each end of the long lead.
  const endPoints = [[], []];
  const inverse = mooredLaunchRestWorld.clone().invert();
  for (const [i, line] of berthLines.entries()) {
    const dock = new Vector3(...line.chock)
      .add(new Vector3(0, WORLD_RADIUS, 0))
      .applyMatrix4(inverse);
    for (const [k, origin] of [new Vector3(...line.boat), dock].entries()) {
      for (const [index, point] of positions.entries()) {
        if (point.distanceTo(origin) < 0.032)
          endPoints[i].push({ k, point, index });
      }
    }
  }
  return endPoints;
}

test("the mooring lines reach surveyed fittings and the berth leaves the full walking corridor supported", () => {
  for (const line of berthLines) {
    const [x, y, z] = line.cleat;
    const shoreContact = down(shoreBits, x, y + 0.08, z + 88);
    assert(Math.abs(shoreContact.point.y - y) < 0.05);
    const [bx, by, bz] = line.boat;
    assert(Math.abs(down(gear, bx, by + 0.08, bz).point.y - by) < 0.04);
  }
  for (let z = 67.78; z < 70.67; z += 0.2)
    for (let x = 1.55; x < 8.36; x += 0.16) {
      const p = down(dockMesh, x, 1.8, z);
      // Board joints are deliberately open, and at most .009 m wide.
      const deck = p ?? down(dockMesh, x + 0.012, 1.8, z);
      assert(
        deck && Math.abs(deck.point.y - 1.36) < 0.02,
        `walking surface at ${x}/${z}`,
      );
    }
  const box = makeBerthStowage();
  box.computeBoundingBox();
  assert(box.boundingBox.max.x < 1.1 && box.boundingBox.min.x > -1.1);
  assert(box.index.count / 3 < 1900);
});

test("floating bitts follow the hull while the two dock bights stay fixed above the pier edge", () => {
  const { geometry, deform } = makeBerthLeads();
  const attribute = geometry.attributes.position;
  const atRest = Array.from({ length: attribute.count }, (_, i) =>
    new Vector3().fromBufferAttribute(attribute, i),
  );
  const contacts = centreLines(atRest);
  for (const list of contacts)
    for (const k of [0, 1]) assert(list.some((p) => p.k === k));
  const q = new Vector3();
  const unit = new Vector3(1, 1, 1),
    pose = newVesselPose(),
    matrix = new Matrix4(),
    inverse = new Matrix4();
  for (const wind of [0, 15])
    for (let t = 0; t < 135; t += 2.21) {
      sampleVesselPose(mooredLaunch, t, wind, pose);
      matrix.compose(pose.position, pose.rotation, unit);
      const relative = inverse
        .copy(matrix)
        .invert()
        .multiply(
          mooredLaunchRestWorld.clone().setPosition(...mooredLaunch.at),
        );
      deform(relative);
      for (const list of contacts)
        for (const k of [0, 1]) {
          const { point: p, index } = list.find((p) => p.k === k);
          const current = new Vector3()
            .fromBufferAttribute(attribute, index)
            .applyMatrix4(matrix);
          const expected = p
            .clone()
            .applyMatrix4(k ? mooredLaunchRestWorld : matrix);
          if (k) expected.y -= WORLD_RADIUS;
          assert(current.distanceTo(expected) < 0.006);
        }
      for (let i = 0; i < attribute.count; i++) {
        q.fromBufferAttribute(attribute, i).applyMatrix4(matrix);
        // At the wharf the berth gear occupies only the outer 45 cm.
        assert(q.z > -17.16);
        if (q.z < -16.701)
          assert(q.y > 1.333, `lead crosses deck at ${q.toArray()}`);
      }
    }
  assert(geometry.index.count / 3 < 2000);
});

test("every moving hull clears the tied boat around its complete route", () => {
  const [beam, length] = mooredLaunch.envelope,
    center = new Vector3(...mooredLaunch.at);
  for (const other of bayTraffic.filter((v) => v.line)) {
    const n = Math.ceil(other.line.getLength() / 0.11);
    const [w, l] = other.envelope;
    let min = Infinity;
    for (let i = 0; i < n; i++) {
      const p = other.line.getPointAt(i / n),
        d = other.line.getTangentAt(i / n);
      const dx = p.x - center.x,
        dz = p.z - center.z;
      const gap = Math.max(
        Math.abs(dx) - length - Math.abs(d.x) * l - Math.abs(d.z) * w,
        Math.abs(dz) - beam - Math.abs(d.z) * l - Math.abs(d.x) * w,
        Math.abs(dx * d.x + dz * d.z) -
          l -
          Math.abs(d.x) * length -
          Math.abs(d.z) * beam,
        Math.abs(dx * d.z - dz * d.x) -
          w -
          Math.abs(d.z) * length -
          Math.abs(d.x) * beam,
      );
      min = Math.min(min, gap);
    }
    assert(
      min > 0.32,
      `${other.id} has ${min.toFixed(2)} m to the surveyed berth`,
    );
  }
});
