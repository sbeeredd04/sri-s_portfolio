import assert from "node:assert/strict";
import test from "node:test";
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { acceleratedRaycast, MeshBVH } from "three-mesh-bvh";
import { fieldnotesCoastSource } from "../app/lib/fieldnotes-coast-site.mjs";
import { buildFieldnotesGeometry } from "../app/lib/fieldnotes-geometry.mjs";
import { fieldnotesBlocks, fieldnotesFolioPoint, fieldnotesRoute, fieldnotesStudio } from "../app/lib/fieldnotes-layout.mjs";
import { buildFieldnotesLounge } from "../app/lib/fieldnotes-lounge.mjs";
import { outThereBoardwalkLanding } from "../app/lib/out-there-site.mjs";
import { shoreWalks } from "../app/lib/shore-walks.mjs";
import { worldPoint } from "../app/lib/world-layout.mjs";
import { worldPavingGeometry } from "../app/lib/world-paths.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const walk = shoreWalks.future;
const origin = worldPoint("future", [0, 0, 0]);
const material = new MeshBasicMaterial({ side: DoubleSide });
const ground = (await shippedModel(fieldnotesCoastSource.split("?")[0])).scene;
const deck = new Mesh(worldPavingGeometry([outThereBoardwalkLanding("future").crossing]), material);
deck.name = "boarding deck";
deck.position.copy(origin).negate();
deck.updateMatrixWorld();
const meshes = [deck];
ground.traverse(mesh => {
  if (mesh.isMesh) {
    mesh.material = material;
    meshes.push(mesh);
  }
});
for (const [name, geometry] of Object.entries({ ...buildFieldnotesGeometry(), ...buildFieldnotesLounge() })) {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  meshes.push(mesh);
}
for (const mesh of meshes) {
  mesh.geometry.boundsTree ??= new MeshBVH(mesh.geometry);
  mesh.raycast = acceleratedRaycast;
}
const up = new Vector3(0, 1, 0), down = new Vector3(0, -1, 0);
const ray = new Raycaster();
ray.firstHitOnly = true;
function headToFoot(foot) {
  ray.set(foot.clone().addScaledVector(up, 2.05), down);
  ray.far = 2.12;
  return ray.intersectObjects(meshes, false)[0];
}
function assertSupported(foot) {
  const hit = headToFoot(foot);
  const location = foot.toArray().map(n => n.toFixed(3)).join(", ");
  assert.ok(hit && ["boarding deck", "paving"].includes(hit.object.name), location + " " + hit?.object.name);
  assert.ok(Math.abs(hit.point.y - foot.y) < .045, location + " height " + hit.point.y);
  assert.ok(!fieldnotesBlocks(foot.x, foot.z, 0), location + " hits furniture or architecture");
}

test("the garden shore walk clears the entire rendered path width from the last board through the garden to the studio door", () => {
  const samples = Math.ceil(walk.length / .10);
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const point = walk.sample(t).position.sub(origin);
    const before = walk.sample(Math.max(0, t - .001)).position;
    const after = walk.sample(Math.min(1, t + .001)).position;
    const across = new Vector3().crossVectors(up, after.sub(before)).normalize();
    const width = point.z > fieldnotesRoute.south + .1 && point.x > fieldnotesRoute.west + .1
      ? fieldnotesRoute.spurWidth : fieldnotesRoute.loopWidth;
    for (let lane = -5; lane <= 5; lane++)
      assertSupported(point.clone().addScaledVector(across, (width / 2 - .004) * lane / 5));
  }
});

test("the widened shoulder and the original paving at the skew landing both have clear standing height", () => {
  const paving = meshes.find(mesh => mesh.name === "paving");
  let extraShoulder = 0;
  for (let z = -8.60; z < -5.60; z += .045) {
    for (let x = -1.28; x < 1.28; x += .045) {
      ray.set(new Vector3(x, 1, z), down);
      ray.far = 2;
      const surface = ray.intersectObject(paving, false)[0];
      if (!surface) continue;
      assertSupported(surface.point);
      if (x > fieldnotesRoute.loopWidth / 2) extraShoulder++;
    }
  }
  assert.ok(extraShoulder > 100, "include the outer curve between the timber and garden alignments");
});

test("the west studio door has a clear turning area and a view past the chair to the bound folio", () => {
  const stop = walk.stops.at(-1);
  const foot = new Vector3(...stop.worldPosition).sub(origin);
  assert.ok(foot.x < fieldnotesStudio.xWest && Math.abs(foot.z - fieldnotesRoute.spurZ) < .01);
  for (let i = 0; i < 48; i++) {
    const angle = 2 * Math.PI * i / 48;
    assertSupported(foot.clone().add(new Vector3(.75 * Math.cos(angle), 0, .75 * Math.sin(angle))));
  }
  const eye = foot.clone().addScaledVector(up, 1.68);
  const target = new Vector3(...fieldnotesFolioPoint(1, .5, .5));
  const aim = new Vector3(...stop.worldLook).sub(origin).addScaledVector(up, 1.68).sub(eye);
  assert.ok(aim.angleTo(target.clone().sub(eye)) < Math.PI / 6, "a visitor can see their next action from the door");
  ray.set(eye, target.clone().sub(eye).normalize());
  ray.far = eye.distanceTo(target) + .05;
  assert.equal(ray.intersectObjects(meshes, false)[0]?.object.name, "pages");
});
