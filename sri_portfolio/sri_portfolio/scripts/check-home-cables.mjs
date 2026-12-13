// Sample the full moving cabin footprint against decoded Home terrain,
// vegetation and architecture, including the two offset hill-line cabins.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';
import { Box3, Raycaster, Vector3 } from 'three';
import { acceleratedRaycast, MeshBVH } from 'three-mesh-bvh';
import { homeCableLanes, newCablePose, sampleCableCar } from '../app/lib/home-cables.mjs';
import { homeSite } from '../app/lib/home-site.mjs';
import { APARTMENT_LEVEL } from '../app/lib/studio-layout.mjs';
import { regions, WORLD_RADIUS } from '../app/lib/world-layout.mjs';

await MeshoptDecoder.ready;
async function load(name) {
  const bytes = await readFile(new URL(`../public/models/islands/${name}.glb`, import.meta.url));
  const { scene } = await new Promise((yes, no) => new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '', yes, no));
  scene.updateMatrixWorld(true);
  return scene;
}
const [home, architecture, craft] = await Promise.all([
  load('home-landform'), load('home-architecture'), load('bay-craft'),
]);
const cabin = new Box3().setFromObject(craft.getObjectByName('Gondola_Root'), true);
const district = regions.find(region => region.id === 'studio');
const inverseRotation = district.rotation.clone().invert();
const surfaces = [home, architecture];
for (const surface of surfaces) surface.traverse(mesh => {
  if (!mesh.isMesh) return;
  mesh.geometry.boundsTree ??= new MeshBVH(mesh.geometry);
  mesh.raycast = acceleratedRaycast;
});

const ray = new Raycaster(), defects = [], pose = newCablePose();
ray.firstHitOnly = true;
const down = new Vector3(0,-1,0), sample = new Vector3(), start = new Vector3();
let minimumClearance = Infinity, samples = 0, probes = 0;
for (const [lane, { period }] of homeCableLanes.entries()) {
  for (let tick = 0; tick <= period * 10; tick++) {
    const seconds = tick / 10;
    sampleCableCar(lane, seconds, 16, pose);
    // The padded 5 × 5 grid follows the actual yaw, roll and hanger pivot.
    for (let u = 0; u <= 4; u++) for (let v = 0; v <= 4; v++) {
      sample.set(
        cabin.min.x - .1 + (cabin.max.x - cabin.min.x + .2) * u / 4,
        cabin.min.y,
        cabin.min.z - .1 + (cabin.max.z - cabin.min.z + .2) * v / 4,
      ).applyQuaternion(pose.rotation).add(pose.position);
      sample.y += WORLD_RADIUS;
      sample.sub(district.center).applyQuaternion(inverseRotation);
      ray.set(start.set(sample.x, 80, sample.z), down);
      const hit = ray.intersectObjects(surfaces, true)[0];
      probes++;
      if (!hit) continue;
      const clearance = sample.y - hit.point.y;
      minimumClearance = Math.min(minimumClearance, clearance);
      samples++;
      if (clearance < .35) defects.push({ lane, seconds, name: hit.object.name, clearance });
    }
  }
}
const summit = architecture.getObjectByName('Summit_EntryAnchor').getWorldPosition(new Vector3());
assert(Math.abs(summit.y - homeSite.anchors.Summit_EntryAnchor[1]) < .002);
assert(Math.abs(APARTMENT_LEVEL - summit.y - 3.45) < .002, 'Workspace and collision datum detached from Summit');
console.log(JSON.stringify({ probes, samples, minimumClearance, defects: defects.slice(0, 12), defectCount: defects.length }, null, 2));
assert.equal(defects.length, 0, 'Cable cabin intersects Home terrain, vegetation or architecture');
