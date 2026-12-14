import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DoubleSide, Raycaster, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { places } from "../app/lib/tide-places.mjs";
import { quarters } from "../app/lib/tide-quarters.mjs";

const loader = new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "geometry_only" };
  });

async function surfaces(name) {
  const data = await readFile(
    new URL(`../public/tide/${name}.glb`, import.meta.url),
  );
  const { scene } = await loader.parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    "",
  );
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return;
    mesh.material.side = DoubleSide;
    meshes.push(mesh);
  });
  return meshes;
}

// Approach the joint from inside each part. A ray from above the entire
// assembly would see the visor and miss an unsupported foot below it.
function contact(label, meshes, [x, y, z], support, mount) {
  test(`Foundry: ${label} sits flush with its support`, () => {
    function surface(material, direction) {
      const ray = new Raycaster(
        new Vector3(x, y - direction * 0.01, z),
        new Vector3(0, direction, 0),
        0,
        0.02,
      );
      const [hit] = ray.intersectObjects(
        meshes.filter((m) => m.material.name === material),
      );
      assert.ok(hit, `Missing ${material} near ${x}, ${y}, ${z}`);
      assert.ok(
        Math.abs(hit.point.y - y) < 0.001,
        `${material} at ${hit.point.y} m, expected ${y} m`,
      );
      return hit.point.y;
    }
    const gap = surface(mount, 1) - surface(support, -1);
    // Allow for mesh quantization while detecting both gaps and penetration.
    assert.ok(
      Math.abs(gap) < 0.001,
      `Mount is ${gap * 1000} mm above the supporting face`,
    );
  });
}

const studio = await surfaces("foundry");
const wing = await surfaces("foundry-quarter");
const [project] = places.foundry.deskStand;
const center = (id) =>
  quarters.foundry.stops.find((stop) => stop.id === id).stand[0];
for (const sign of [-1, 1]) {
  const side = sign < 0 ? "left" : "right";
  contact(
    `Projects ${side} rail foot`,
    studio,
    [project + sign * 1.37, 0.921, -3.108],
    "Etched skin",
    "Black oxide",
  );
  // The right cable passes through a raised rubber mat.
  contact(
    `Projects ${side} cable grommet`,
    studio,
    [project + sign * 1.377, sign < 0 ? 0.921 : 0.969, -2.883],
    sign < 0 ? "Etched skin" : "Black oxide",
    "Spun brass",
  );
  contact(
    `Systems ${side} rail foot`,
    wing,
    [center("systems") + sign * 1.877, 0.916, -3.263],
    "Etched skin",
    "Black oxide",
  );
  contact(
    `Harness ${side} rail foot`,
    wing,
    [center("workshop") + sign * 2.16, 3.1225, -3.421],
    "Spun brass",
    "Black oxide",
  );
}
