import assert from "node:assert/strict";
import test from "node:test";
import { DoubleSide, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { buildProofCase, paperTravel, proofRoll, proofRollAngle } from "../app/lib/bookstall-proof.mjs";
import { fieldnotesCoastGroundY, fieldnotesCoastSource } from "../app/lib/fieldnotes-coast-site.mjs";
import { buildFieldnotesGeometry } from "../app/lib/fieldnotes-geometry.mjs";
import { fieldnotesDeckHeight, fieldnotesRoute } from "../app/lib/fieldnotes-layout.mjs";
import { broadsideView, newsstand } from "../app/lib/fieldnotes-quarter.mjs";
import { destinationFramePainted } from "../app/lib/scene-startup.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const garden = buildFieldnotesGeometry();
const material = new MeshBasicMaterial({ side: DoubleSide });
const architecture = Object.entries(garden).map(([name, geometry]) => {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.updateMatrixWorld();
  return mesh;
});
const casework = new Group();
casework.position.set(newsstand.x + newsstand.size[1] / 2, fieldnotesCoastGroundY, newsstand.z);
casework.rotation.y = newsstand.yaw + Math.PI;
const { lower, upper, radius, shaftZ, width, x } = proofRoll;
const parts = Object.fromEntries(
  Object.entries(buildProofCase()).map(([name, geometry]) => {
    const mesh = new Mesh(geometry, material);
    casework.add(mesh);
    return [name, mesh];
  }),
);
parts.idle.position.set(x, upper, shaftZ);
parts.driving.position.set(x, lower, shaftZ);
parts.paper.position.set(x, (lower + upper) / 2, shaftZ + radius);
casework.updateMatrixWorld(true);
const cast = new Raycaster();
const { scene: coast } = await shippedModel(fieldnotesCoastSource.split("?")[0]);

test("the full bookstall path and its end cap clear the cabinet, public seating and planted headland", () => {
  const half = fieldnotesRoute.loopWidth / 2;
  const top = fieldnotesDeckHeight();
  const meshes = [...architecture, casework, coast];
  const down = new Vector3(0, -1, 0);
  const start = fieldnotesRoute.south;
  const end = fieldnotesRoute.bookstallEnd - half + 0.002;
  for (let row = 0; row <= 36; row++) {
    for (let col = 0; col <= 18; col++) {
      const x = fieldnotesRoute.east + ((2 * col) / 18 - 1) * (half - 0.002);
      const z = start + ((end - start) * row) / 36;
      cast.set(new Vector3(x, top + 1.98, z), down);
      const hit = cast.intersectObjects(meshes, true)[0];
      assert.equal(hit?.object.name, "paving", `blocked at ${x},${z} by ${hit?.object.name}`);
      assert.ok(Math.abs(hit.point.y - top) < 0.002);
    }
  }
});

test("both player eyes can see the whole printed area while the crank moves", () => {
  for (const view of [broadsideView, broadsideView.portrait]) {
    const eye = new Vector3(...view.position);
    for (let step = 0; step <= 12; step++) {
      parts.driving.rotation.x = proofRollAngle(step / 12);
      casework.updateMatrixWorld(true);
      for (const u of [-0.49, 0, 0.49])
        for (const v of [-0.49, 0, 0.49]) {
          const target = parts.paper.localToWorld(new Vector3(width * u, paperTravel * v, 0.0009));
          cast.set(eye, target.sub(eye).normalize());
          const hit = cast.intersectObjects([casework, ...architecture], true)[0];
          assert.equal(hit?.object, parts.paper, `blocked ink at ${u},${v} for ${view.position}`);
        }
    }
  }
});

test("paper meets both curved rollers and the lower crank feeds one actual printed extent", () => {
  const g = parts.paper.geometry;
  const vertices = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  const skin = radius + 0.0009;
  for (let i = 0; i < vertices.count; i += 2) {
    const y = vertices.getY(i),
      dz = vertices.getZ(i) + radius;
    const dy = Math.abs(y) - paperTravel / 2;
    assert.ok(Math.abs(Math.hypot(dy, dz) - skin) < 0.00001);
    const length = skin * Math.atan2(dy, dz);
    const v = y < 0 ? -length / paperTravel : 1 + length / paperTravel;
    assert.ok(Math.abs(uv.getY(i) - v) < 0.00001);
    assert.ok(Math.abs(vertices.getX(i + 1) - vertices.getX(i) - width) < 0.00001);
  }
  assert.equal(proofRollAngle(0), -0);
  assert.ok(Math.abs(-proofRollAngle(1) * radius - paperTravel) < 1e-7);
  assert.ok(uv.getY(0) < 0 && uv.getY(uv.count - 1) > 1);
});

test("a cold bookstall visit waits for the printed surface and crank on the same frame", () => {
  const ink = new Mesh(),
    crank = new Mesh();
  ink.name = "Fieldnotes_PrintedBroadside";
  ink.material.map = { userData: { printReady: false } };
  crank.name = "Fieldnotes_ProofCrank";
  function painted(...objects) {
    return destinationFramePainted(
      "future",
      "broadside",
      {
        opaque: objects.map((object) => ({ object })),
        transmissive: [],
        transparent: [],
      },
      { future: casework },
    );
  }
  assert.equal(painted(ink, crank), false);
  ink.material.map.userData.printReady = true;
  assert.equal(painted(crank), false);
  assert.equal(painted(ink), false);
  assert.equal(painted(ink, crank), true);
});
