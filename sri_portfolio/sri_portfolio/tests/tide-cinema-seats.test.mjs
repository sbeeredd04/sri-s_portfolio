import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Raycaster, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import {
  displayPoint,
  quarters,
  quarterScreens,
} from "../app/lib/tide-quarters.mjs";

const loader = new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "geometry" };
  });
const data = await readFile(
  new URL("../public/tide/after-hours-quarter.glb", import.meta.url),
);
const { scene } = await loader.parseAsync(
  data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
  "",
);
scene.updateMatrixWorld(true);
const meshes = [];
scene.traverse((m) => {
  if (m.isMesh) meshes.push(m);
});

const screen = quarterScreens.cinema;
const up = new Vector3(0, 1, 0);
// The shared survey groups two adjacent seats per blocker, behind the
// screen blocker. Exercise both near and far rows in the exported model.
const pairs = quarters["after-hours"].blockers.slice(12, 16);
assert.equal(pairs.length, 4);
for (const [pair, [left, right, back, front]] of pairs.entries()) {
  for (const [chair, u] of [0.25, 0.75].entries()) {
    test(`Cinema seat ${2 * pair + chair + 1} has a cushion, faces the screen and sees the projection`, () => {
      const eye = new Vector3(
        left + u * (right - left),
        1.32,
        (back + front) / 2,
      );
      const ray = (dir, far) =>
        new Raycaster(eye, dir, 0, far).intersectObjects(meshes)[0];
      const seat = ray(new Vector3(0, -1, 0));
      assert.equal(seat?.object.material.name, "Soft goods");
      assert.ok(Math.abs(seat.point.y - 0.518) < 0.006, "Seat height changed");

      // A fan of horizontal rays brackets both shoulders of the actual
      // curved backrest. Even a chair facing straight down the centre aisle
      // could pass the projection check alone.
      const behind = eye
        .clone()
        .sub(new Vector3(...screen.center))
        .setY(0)
        .normalize();
      for (const side of [-1, 1]) {
        const backrest = ray(
          behind.clone().applyAxisAngle(up, side * 0.63),
          0.66,
        );
        assert.equal(
          backrest?.object.material.name,
          "Soft goods",
          "Missing backrest behind a shoulder",
        );
        assert.equal(
          ray(behind.clone().applyAxisAngle(up, side * 0.92), 0.66),
          undefined,
          "Backrest turned away from the screen",
        );
      }

      // A ray must actually reach each sampled point of the cinema print,
      // with no curtain or front-row occupant's chair intervening.
      for (const dx of [-0.38, 0, 0.38])
        for (const dy of [0, 0.32]) {
          const target = new Vector3(
            ...displayPoint(screen, dx * screen.width, dy * screen.height),
          );
          const hit = ray(target.clone().sub(eye).normalize());
          assert.equal(
            hit?.object.material.name,
            "Instrument scales",
            `Obstructed at ${dx},${dy}`,
          );
          assert.ok(hit.point.distanceTo(target) < 0.003);
        }
    });
  }
}
