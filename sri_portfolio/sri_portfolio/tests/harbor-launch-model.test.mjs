import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { Color, DoubleSide, Raycaster, Triangle, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import {
  harborLaunchSource,
  launchCompass,
  launchEye,
  launchSeat,
  launchBoardingStep,
  launchHarborLook,
} from "../app/lib/bay-craft-source.mjs";

const [path, revision] = harborLaunchSource.split("?v=");
const { scene, bytes } = await shippedModel(path, { geometryOnly: true });
const document = await new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder })
  .readBinary(bytes);
const tree = document.getRoot();
const byName = new Map(tree.listNodes().map((node) => [node.getName(), node]));
const meshes = [];
scene.traverse((node) => {
  if (node.isMesh) {
    node.material.side = DoubleSide;
    meshes.push(node);
  }
});

const ray = (point, direction, length, subset = meshes) =>
  new Raycaster(
    new Vector3(...point),
    new Vector3(...direction).normalize(),
    0,
    length,
  ).intersectObjects(subset, false);
const eyeTo = (eye, target) =>
  new Vector3(...target).sub(new Vector3(...eye)).toArray();
const surfaceAt = (x, y, z) => ray([x, y + 0.04, z], [0, -1, 0], 0.08)[0];
const nearestSurface = (name, position) => {
  const hit = new Vector3(...position),
    triangle = new Triangle(),
    closest = new Vector3();
  const mesh = meshes.find((n) => n.name === name);
  const geom = mesh.geometry;
  let min = Infinity;
  for (let i = 0; i < geom.index.count; i += 3) {
    for (const [j, v] of [triangle.a, triangle.b, triangle.c].entries())
      v.fromBufferAttribute(
        geom.getAttribute("position"),
        geom.index.getX(i + j),
      ).applyMatrix4(mesh.matrixWorld);
    min = Math.min(
      min,
      triangle.closestPointToPoint(hit, closest).distanceTo(hit),
    );
  }
  return min;
};

test("only the detailed launch carries its locally embedded timber and woven cloth sheet", () => {
  assert.equal(
    createHash("sha256").update(bytes).digest("hex").slice(0, 16),
    revision,
  );
  assert(bytes.length <= 180000);
  assert.equal(meshes.length, 7);
  assert.equal(tree.listTextures().length, 1);
  assert(!tree.listTextures()[0].getURI());
  assert(tree.listTextures()[0].getImage().length <= 24000);
  assert.deepEqual(tree.listTextures()[0].getSize(), [384, 192]);
  assert(meshes.reduce((n, m) => n + m.geometry.index.count / 3, 0) <= 8000);
});

test("the crew works the controls and the rider has an open, reachable cockpit and port sight line", () => {
  assert(Math.abs(surfaceAt(...launchSeat).point.y - launchSeat[1]) < 0.002);
  assert(
    Math.abs(surfaceAt(...launchBoardingStep).point.y - launchBoardingStep[1]) <
      0.002,
  );
  for (const x of [-0.54, -0.36]) {
    for (const z of [-1.53, -1.43]) {
      assert(Math.abs(surfaceAt(x, 0.111, z).point.y - 0.111) < 0.002);
      assert.equal(ray([x, 0.12, z], [0, 1, 0], 1.35).length, 0);
    }
    assert.equal(
      ray([x, launchSeat[1] + 0.02, launchEye[2]], [0, 1, 0], 1.15).length,
      0,
    );
  }
  assert(launchHarborLook[0] > launchEye[0] + 2);
  const helm = byName.get("Launch_WheelHub").getWorldTranslation();
  const hands = [
    [helm[0] - 0.195, 0.999, 0.561],
    [0.549, 0.799, 0.459],
  ];
  for (const hand of hands) {
    assert(nearestSurface("HarborLaunch_WorkingDeck", hand) < 0.026);
    assert(nearestSurface("HarborLaunch_PilotAtWheel", hand) < 0.05);
  }
  // Both shoes and the seated thighs touch a real, independently decoded surface.
  const pilot=meshes.find(m=>m.name==="HarborLaunch_PilotAtWheel");
  const gear=meshes.find(m=>m.name==="HarborLaunch_WorkingDeck");
  const hull=meshes.find(m=>m.name==="HarborLaunch_HullAndCockpit");
  const soles=new Set(),seatSides=new Set();
  for(let i=0;i<pilot.geometry.attributes.position.count;i++) {
    const p=new Vector3().fromBufferAttribute(pilot.geometry.attributes.position,i).applyMatrix4(pilot.matrixWorld);
    assert(p.y>.109,"work boots clear the floorboards");
    if (p.y<.114 && ray([p.x,p.y+.02,p.z],[0,-1,0],.026,[hull,gear]).length) soles.add(p.x>.30);
    if (p.z>-.23 && p.z<.106 && Math.abs(p.y-.485)<.006 && ray([p.x,p.y+.013,p.z],[0,-1,0],.020,[gear]).length) seatSides.add(p.x>.30);
  }
  assert.equal(soles.size,2);
  assert.equal(seatSides.size,2);
  const cabin = meshes.filter((m) => m.name === "HarborLaunch_Pilothouse");
  for (const x of [-0.45, -0.18, 0.18, 0.45]) {
    assert.equal(ray([x, 1.25, -0.5], [0, 0, 1], 1.95, cabin).length, 0);
  }
});

test("the passenger can see the moving compass paper, and the bow lubber mark remains fixed", () => {
  const pivot = byName.get("Launch_CompassCard");
  assert.deepEqual(
    pivot.getWorldTranslation().map((n) => +n.toFixed(3)),
    launchCompass,
  );
  const paper = byName.get("Launch_DialPaper");
  assert(pivot.listChildren().includes(paper));
  const paperCenter = [
    launchCompass[0],
    launchCompass[1] + 0.003,
    launchCompass[2],
  ];
  for (const eye of [
    launchEye,
    [launchEye[0], launchEye[1] - 0.03, launchEye[2] + 0.3],
  ]) {
    assert.equal(
      ray(eye, eyeTo(eye, paperCenter), 2)[0]?.object.name,
      "Launch_DialPaper",
    );
  }
  const face = meshes.find((m) => m.name === "Launch_DialPaper");
  const uv = paper.getMesh().listPrimitives()[0].getAttribute("TEXCOORD_0");
  const coords = face.geometry.attributes.position;
  let north,
    radius = 0;
  for (let i = 0; i < coords.count; i++) {
    const v = new Vector3()
      .fromBufferAttribute(coords, i)
      .applyMatrix4(face.matrixWorld)
      .sub(new Vector3(...launchCompass));
    assert(Math.abs(v.y - 0.003) < 0.001);
    radius = Math.max(radius, Math.hypot(v.x, v.z));
    if (!north || v.z > north.z) north = { z: v.z, uv: uv.getElement(i, []) };
  }
  assert(Math.abs(radius - 0.13) < 0.001);
  assert(north.uv[1] < 0.002 && Math.abs(north.uv[0] - 0.5) < 0.002);
  assert.equal(
    surfaceAt(launchCompass[0], 1.012, launchCompass[2] + 0.145).object.name,
    "HarborLaunch_WorkingDeck",
  );
});

test("the clinker courses and bootstripe conceal all interior carpentry when sighted from either beam", () => {
  const coatings = ["#345759", "#213E43", "#363F44", "#AE6253"].map(
    (code) => new Color(code),
  );
  const shade = new Color();
  for (const side of [-1, 1])
    for (let z = -2.29; z <= 2.3; z += 0.119)
      for (const y of [0.081, 0.105, 0.147, 0.196, 0.272, 0.345]) {
        const first = ray([side * 1.5, y, z], [-side, 0, 0], 1.5)[0];
        if (!first) continue; // The bow rises above this waterline near the stem.
        assert.equal(
          first.object.name,
          "HarborLaunch_HullAndCockpit",
          `equipment pierces ${side}/${y}/${z}`,
        );
        shade.fromBufferAttribute(
          first.object.geometry.getAttribute("color"),
          first.face.a,
        );
        assert(
          coatings.some(
            (c) =>
              Math.abs(c.r - shade.r) +
                Math.abs(c.g - shade.g) +
                Math.abs(c.b - shade.b) <
              0.014,
          ),
          `exposed carpentry at ${side}/${y}/${z}: ${shade.getHexString()}`,
        );
      }
});
