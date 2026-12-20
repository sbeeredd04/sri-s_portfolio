import { readFile } from "node:fs/promises";
import { Vector3, Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
export async function readScene(asset) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "geometry-only" };
  });
  const bytes = await readFile(
    new URL("../../../public/tide/" + asset, import.meta.url),
  );
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  scene.updateMatrixWorld(true);
  return scene;
}
export function points(scene, name) {
  const mesh = scene.getObjectByName(name);
  const position = mesh.geometry.attributes.position;
  return Array.from({ length: position.count }, (_, i) =>
    new Vector3()
      .fromBufferAttribute(position, i)
      .applyMatrix4(mesh.matrixWorld),
  );
}
export function sample(scene) {
  const grid = new Map();
  for (const { x, y, z } of points(scene, "Mainland_waterfront")) {
    const i = Math.round(x / 3),
      j = Math.round(z / 3);
    if (Math.abs(x - 3 * i) < 0.015 && Math.abs(z - 3 * j) < 0.015)
      grid.set(i * 512 + j, y);
  }
  function level(x, z) {
    const i = Math.floor(x / 3),
      j = Math.floor(z / 3),
      u = x / 3 - i,
      v = z / 3 - j;
    const h = (a, b) => grid.get((i + a) * 512 + j + b);
    return (
      (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) +
      (h(0, 1) * (1 - u) + h(1, 1) * u) * v
    );
  }
  const towers = points(scene, "Downtown_glass");
  const lots = [];
  for (let i = 0; i < 12; i++) {
    const x = 12 + i * 8.62;
    for (let j = 0; j < 8; j++) {
      const z = -36 - j * 8.91;
      const occupied = towers.some(
        (t) => Math.abs(t.x - x) < 4.22 && Math.abs(t.z - z) < 4.33,
      );
      lots.push({ i, j, x, z, occupied });
    }
  }
  return { lots, level };
}
