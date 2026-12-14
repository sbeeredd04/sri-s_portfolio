import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Box3, Raycaster, Texture, Triangle, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import {
  quarters,
  quarterLights,
  displayPoint,
  quarterScreens,
  harnessModules,
} from "../app/lib/tide-quarters.mjs";

const loader = new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "geometry" };
  });
const v = (...p) => new Vector3(...p);
for (const [slug, { bounds, stops, blockers }] of Object.entries(quarters)) {
  const data = await readFile(
    new URL(`../public/tide/${slug}-quarter.glb`, import.meta.url),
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
  for (const stop of stops.filter((s) => Object.hasOwn(quarterScreens, s.id))) {
    test(`${stop.id}: overlay corners and centre land on the visible display`, () => {
      const face = quarterScreens[stop.id];
      const displays = Array.isArray(face) ? face : [face];
      const eye = v(...stop.eye);
      for (const screen of displays) {
        const { width, height } = screen;
        for (const u of [-0.493, 0, 0.493])
          for (const w of [-0.493, 0, 0.493]) {
            const p = v(...displayPoint(screen, u * width, w * height));
            const hit = new Raycaster(
              eye,
              p.clone().sub(eye).normalize(),
            ).intersectObjects(meshes)[0];
            assert.equal(hit.object.material.name, "Instrument scales");
            assert.ok(hit.point.distanceTo(p) < 0.002);
          }
      }
    });
  }
  if (slug === "fieldnotes")
    test("The folio, lamp, vase, journals and pen tray rest on the stone worktop", () => {
      const [left, right, back, front] = blockers[11];
      const x = (left + right) / 2;
      const z = (back + front) / 2;
      const stone = meshes.filter((m) => m.material.name === "Mineral");
      for (const [label, dx, dz, material] of [
        ["folio", 0, -0.065, "Black oxide"],
        ["lamp", 1.105, -0.33, "Black oxide"],
        ["vase", -0.973, -0.11, "Celadon"],
        ["journals", 1.139, 0.234, "Soft goods"],
        ["pen tray", 0, 0.475, "Soft goods"],
      ]) {
        const [surface] = new Raycaster(
          v(x + dx, 1, z + dz),
          v(0, -1, 0),
        ).intersectObjects(stone);
        assert.ok(surface && Math.abs(surface.point.y - 0.8) < 0.002, label);
        const [base] = new Raycaster(
          v(x + dx, 0.76, z + dz),
          v(0, 1, 0),
        ).intersectObjects(meshes.filter((m) => m.material.name === material));
        assert.ok(
          base && Math.abs(base.point.y - surface.point.y) < 0.002,
          label,
        );
      }
    });
  if (slug === "foundry")
    test("Harness lab indicator lights align with five separate channel lenses", () => {
      const stop = stops.find((s) => s.id === "workshop");
      assert.equal(stop.title, "Harness lab");
      const eye = v(...stop.eye);
      assert.equal(harnessModules.length, 5);
      for (const [
        i,
        {
          center: [x, y, z],
          width,
          height,
        },
      ] of harnessModules.entries()) {
        if (i) assert.ok(x - harnessModules[i - 1].center[0] > width);
        for (const u of [-0.47, 0, 0.47])
          for (const w of [-0.44, 0.44]) {
            const p = v(x + u * width, y + w * height, z);
            const hit = new Raycaster(
              eye,
              p.clone().sub(eye).normalize(),
            ).intersectObjects(meshes)[0];
            assert.equal(hit.object.material.name, "Black oxide");
            assert.ok(hit.point.distanceTo(p) < 0.003);
          }
      }
    });
  test(`${slug}: each local light has an opal fixture at its centre`, () => {
    assert.equal(quarterLights[slug].length, 4);
    for (const [[x, y, z], , power, reach] of quarterLights[slug]) {
      const opals = meshes.filter((m) => m.material.name === "Warm opal");
      const hit = new Raycaster(
        v(x, y - 0.31, z),
        v(0, 1, 0),
        0,
        0.39,
      ).intersectObjects(opals)[0];
      assert.ok(hit && power > 0 && reach > 0, String([x, y, z]));
    }
  });
  if (slug === "after-hours")
    test("Grand piano keys and stool are within seated reach", () => {
      const x = stops[1].stand[0];
      for (const [u, z, height] of [
        [0.014, -2.89, 0.776],
        [0, -2.276, 0.426],
      ]) {
        const hit = new Raycaster(
          v(x + u, 1.06, z),
          v(0, -1, 0),
        ).intersectObjects(meshes)[0];
        assert.ok(
          Math.abs(hit.point.y - height) < 0.007,
          hit.point.toArray().join(","),
        );
      }
    });
  const floor = meshes.find((m) => m.material.name === "Floor");
  test(`${slug}: continuous quarter floor meets the entire terrace edge`, () => {
    const box = new Box3().setFromObject(floor, true);
    for (const [i, n] of [box.min.x, box.max.x, box.min.z, box.max.z].entries())
      assert.ok(Math.abs(bounds[i] - n) < 0.001);
    for (let x = bounds[0] + 0.002; x < bounds[1]; x += 0.29) {
      const hit = new Raycaster(
        v(x, 0.11, bounds[3] - 0.002),
        v(0, -1, 0),
        0,
        0.12,
      ).intersectObject(floor)[0];
      assert.ok(hit && Math.abs(hit.point.y) < 0.001);
    }
  });
  for (const { id, stand, eye, target } of stops)
    test(`${id}: the entire approach is clear and camera sees a real exhibit`, () => {
      const route = new Box3(
        v(stand[0] - 1.31, 0.009, stand[1] - 0.35),
        v(stand[0] + 1.31, 2.16, 8),
      );
      const ray = new Raycaster(
        v(...eye),
        v(...target)
          .sub(v(...eye))
          .normalize(),
      );
      const hit = ray.intersectObjects(meshes)[0];
      assert.ok(
        hit && hit.point.distanceTo(v(...target)) < 1.5,
        hit?.point.toArray().join(","),
      );
      for (const mesh of meshes) {
        const triangle = new Triangle();
        const geo = mesh.geometry;
        for (let i = 0; i < geo.index.count; i += 3) {
          mesh
            .getVertexPosition(geo.index.getX(i), triangle.a)
            .applyMatrix4(mesh.matrixWorld);
          mesh
            .getVertexPosition(geo.index.getX(i + 1), triangle.b)
            .applyMatrix4(mesh.matrixWorld);
          mesh
            .getVertexPosition(geo.index.getX(i + 2), triangle.c)
            .applyMatrix4(mesh.matrixWorld);
          assert.ok(!route.intersectsTriangle(triangle), mesh.name);
        }
      }
    });
  test(`${slug}: all solid furnishings fit the authored blockers`, () => {
    const bad = new Map();
    for (const mesh of meshes) {
      for (let j = 0; j < mesh.geometry.attributes.position.count; j++) {
        const p = mesh.localToWorld(mesh.getVertexPosition(j, v()));
        if (p.y < 0.008 || p.y > 2.16) continue;
        if (
          !blockers.some(
            ([a, b, c, d]) =>
              p.x >= a - 0.002 &&
              p.x <= b + 0.002 &&
              p.z >= c - 0.002 &&
              p.z <= d + 0.002,
          )
        )
          bad.set(mesh.name, p.toArray());
      }
    }
    assert.deepEqual([...bad.entries()], []);
  });
}
