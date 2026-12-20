import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Raycaster, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { MeshBVH, acceleratedRaycast } from "three-mesh-bvh";
import { islands } from "../app/lib/tide-survey.mjs";
import {
  groundFloor,
  tileWidth,
  tileHeight,
  isFloor,
} from "../app/lib/tide-floor.mjs";

test("All eight room floors register the contact bake under actual furniture and leave the aisle lit", async () => {
  const asset = await readFile(
    new URL("../public/tide/interiors.webp", import.meta.url),
  );
  assert.ok(asset.length < 65536);
  const { data, info } = await sharp(asset)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.width, tileWidth * islands.length);
  assert.equal(info.height, tileHeight * 2);
  const atlas = new Texture();
  const loader = new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register((parser) => {
      parser.loadTextureImage = () => Promise.resolve(new Texture());
      return { name: "geometry" };
    });
  for (let i = 0; i < islands.length * 2; i++) {
    const area = islands[i % islands.length];
    const wing = i >= islands.length;
    const name = area.id + (wing ? "-quarter" : "");
    const bytes = await readFile(
      new URL("../public/tide/" + name + ".glb", import.meta.url),
    );
    const { scene } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    );
    const meshes = [];
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (o.isMesh) meshes.push(o);
    });
    const floors = meshes.filter((o) => isFloor(o.material.name));
    assert.equal(floors.length, 1, name);
    const floor = floors[0];
    const original = floor.geometry.attributes.uv;
    groundFloor(floor, i, atlas);
    assert.equal(floor.geometry.attributes.uv, original);
    assert.equal(floor.material.aoMap, atlas);
    assert.equal(atlas.channel, 1);
    assert.equal(atlas.flipY, false);
    const pos = floor.geometry.attributes.position,
      uv = floor.geometry.attributes.uv1;
    for (let j = 0; j < pos.count; j++) {
      assert.equal(Math.floor(uv.getX(j) * islands.length), i % islands.length);
      assert.equal(Math.floor(uv.getY(j) * 2), Number(wing));
    }
    // Sample low furniture using the GLB itself, independently of the
    // projection used by the bake. Compare with unobstructed samples.
    const objects = meshes.filter(
      (o) =>
        o !== floor &&
        !o.material.transparent &&
        !o.material.emissive?.getHex(),
    );
    for (const mesh of [floor, ...objects]) {
      mesh.geometry.boundsTree = new MeshBVH(mesh.geometry);
      mesh.raycast = acceleratedRaycast;
    }
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 0.91);
    const covered = [],
      clear = [];
    for (let x = -10.7; x < 11; x += 0.5)
      for (let z = -7; z <= 7; z += 0.5) {
        ray.ray.origin.set(x + (wing ? area.wing * 25.5 : 0), 0.9, z);
        const hit = ray.intersectObject(floor, false)[0];
        if (!hit) continue;
        const under = ray
          .intersectObjects(objects, false)
          .some((h) => h.point.y > 0.01);
        const sample =
          data[
            Math.floor(hit.uv1.x * info.width) +
              Math.floor(hit.uv1.y * info.height) * info.width
          ];
        (under ? covered : clear).push(sample);
      }
    if (name === "fieldnotes") {
      // The old plinths were 3.62 m apart. A stale atlas still passes
      // the room-wide average but leaves two dark marks on bare tile.
      for (const side of [-1, 1]) {
        for (const [x, z, supported] of [
          [1.81, -3.16, false],
          [0.72, -2.895, true],
          [6.97, 2.17, true],
        ]) {
          ray.ray.origin.set(side * x, 0.9, z);
          const [hit] = ray.intersectObject(floor, false);
          const feet = ray
            .intersectObjects(objects, false)
            .some((h) => h.point.y >= 0 && h.point.y <= 0.08);
          assert.equal(feet, supported);
          const light =
            data[
              Math.floor(hit.uv1.x * info.width) +
                Math.floor(hit.uv1.y * info.height) * info.width
            ];
          assert.ok(
            supported ? light < 90 : light > 235,
            `unexpected contact shading ${light} at ${side * x}, ${z}`,
          );
        }
      }
    }
    const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
    assert.ok(clear.length > 400 && covered.length > 5, name);
    assert.ok(
      avg(clear) > 215 && avg(covered) < avg(clear) - 35,
      name + " " + [avg(covered), avg(clear)],
    );
  }
});
