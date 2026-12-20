import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Box3, Matrix4, Raycaster, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { waterfrontEvent, waterfrontEvents } from "../app/lib/tide-events.mjs";
import { walkingRise } from "../app/lib/tide-grade.mjs";
import { paths } from "../app/lib/tide-paths.mjs";
import { width } from "../app/lib/tide-plan.mjs";
import { gardens } from "../app/lib/tide-gardens.mjs";

const festive = Date.parse("2026-12-13T20:00:00Z");
const vec = (...p) => new Vector3(...p);

test("The installation follows San Francisco midnight and recurs across New Year", () => {
  for (const year of [2026, 2027, 2028]) {
    const from = Date.UTC(year, 11, 1, 8);
    const until = Date.UTC(year + 1, 0, 6, 8);
    assert.equal(waterfrontEvent(from - 1), null);
    assert.equal(waterfrontEvent(from), "christmas");
    assert.equal(waterfrontEvent(until - 1), "christmas");
    assert.equal(waterfrontEvent(until), null);
    assert.equal(waterfrontEvent(Date.UTC(year, 6, 1)), null);
  }
});

test("Warm bulbs respect reduced motion, distance and daily rollover, releasing every private buffer", () => {
  const calendar = waterfrontEvents(false);
  const { group } = calendar;
  calendar.update(0, "night", false, festive);
  const bulbs = group.getObjectByName("Warm glass");
  const colors = () => bulbs.instanceColor.array.slice();
  const start = colors();
  calendar.update(1.1, "night", false, festive);
  assert.notDeepEqual(colors(), start);
  calendar.update(1.2, "night", true, festive);
  const still = colors();
  for (let j = 0; j < start.length; j += 3) {
    assert.ok(start[j] > start[j + 1] && start[j + 1] > start[j + 2]);
    assert.ok(Math.abs(start[j] / still[j] - 1) < 0.106);
  }
  calendar.update(9, "night", true, festive);
  assert.deepEqual(colors(), still);
  const across = { position: vec(-76, 6, -26) };
  calendar.update(10, "day", false, festive, across);
  assert.equal(group.visible, false);
  assert.deepEqual(colors(), still);
  calendar.update(11, "day", true, festive, { position: vec(0, 2, 18) });
  assert.equal(group.visible, true);
  assert.ok(colors()[0] < still[0]);

  let disposed = 0;
  for (const mesh of group.children) {
    for (const asset of [
      mesh.material,
      mesh.geometry,
      ...(mesh.isInstancedMesh ? [mesh] : []),
    ])
      asset.addEventListener("dispose", () => disposed++);
  }
  const until = Date.parse("2027-01-06T08:00:00Z");
  calendar.update(12, "day", false, until - 1);
  assert.equal(group.children.length, 3);
  calendar.update(13, "day", false, until);
  assert.equal(group.children.length, 0);
  assert.equal(disposed, 7);
  calendar.dispose();
  assert.equal(disposed, 7);
});

for (const small of [false, true]) {
  test(
    "All seasonal triangles clear the doorway, full bridge and terrace at " +
      (small ? "phone" : "desktop") +
      " detail",
    (t) => {
      const calendar = waterfrontEvents(small);
      t.after(() => calendar.dispose());
      calendar.update(0, "dusk", false, festive);
      assert.equal(calendar.group.children.length, 3);
      const limit = gardens.home.bounds[3];
      let triangles = 0;
      const matrix = new Matrix4(),
        p = vec();
      for (const model of calendar.group.children) {
        assert.equal(model.castShadow, false);
        const {
          index,
          attributes: { position },
        } = model.geometry;
        for (let j = 0; j < (model.isInstancedMesh ? model.count : 1); j++) {
          if (model.isInstancedMesh) model.getMatrixAt(j, matrix);
          const section = [];
          for (let n = 0; n < position.count; n++) {
            p.fromBufferAttribute(position, n).applyMatrix4(matrix);
            if (p.z < limit) {
              // Camera height is capped at 2.94 m. Keep the entire entrance open.
              assert.ok(
                p.y > 3.01 && p.z >= 7.97 && p.z < 8.4,
                p.toArray().join(","),
              );
              section.push("lintel");
            } else {
              assert.ok(
                Math.abs(p.x) > width / 2 &&
                  Math.abs(p.x) < width / 2 + 0.32 &&
                  p.y > 0.55 &&
                  p.y < 1.1,
              );
              section.push(Math.sign(p.x));
            }
          }
          for (let k = 0; k < index.count; k += 3) {
            const zone = section[index.getX(k)];
            assert.equal(section[index.getX(k + 1)], zone);
            assert.equal(section[index.getX(k + 2)], zone);
            triangles++;
          }
        }
      }
      assert.ok(triangles < (small ? 24000 : 31000), triangles);
    },
  );
}

test("Every hanging run is fixed to the shipped Home brass or to actual deck post instances", async (t) => {
  const calendar = waterfrontEvents(false, walkingRise);
  const deck = paths(
    [new Texture(), new Texture(), new Texture()],
    true,
    walkingRise,
  );
  t.after(() => {
    calendar.dispose();
    deck.dispose();
  });
  calendar.update(0, "dusk", false, festive);
  const metal = calendar.group.getObjectByName("Fluted brass & enamel").geometry
    .attributes.position;
  const vertices = Array.from({ length: metal.count }, (_, j) =>
    vec().fromBufferAttribute(metal, j),
  );
  const posts = new Set();
  const matrix = new Matrix4();
  for (const mesh of deck.group.children) {
    if (!mesh.isInstancedMesh) continue;
    mesh.geometry.computeBoundingBox();
    for (let j = 0; j < mesh.count; j++) {
      mesh.getMatrixAt(j, matrix);
      const box = mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
      const mid = box.getCenter(vec());
      if (
        Math.abs(Math.abs(mid.x) - width / 2) > 0.001 ||
        Math.abs(mid.y - walkingRise(mid.x, mid.z) - 0.5) > 0.001
      )
        continue;
      if (vertices.some((p) => box.containsPoint(p)))
        posts.add(mid.x.toFixed(2) + "/" + mid.z.toFixed(2));
    }
  }
  assert.equal(posts.size, 10);

  const bytes = await readFile(
    new URL("../public/tide/home.glb", import.meta.url),
  );
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "home_fasteners" };
  });
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    "",
  );
  scene.updateMatrixWorld(true);
  const anchors = vertices.filter((p) => p.z < 8);
  for (const x of [-3.7, -1.85, 0, 1.85, 3.7]) {
    const base = new Box3().setFromPoints(
      anchors.filter((p) => Math.abs(p.x - x) < 0.025),
    );
    assert.ok(!base.isEmpty());
    const centre = base.getCenter(vec());
    const cast = new Raycaster(
      vec(centre.x, centre.y, 8.2),
      vec(0, 0, -1),
      0.01,
      0.3,
    );
    const hit = cast
      .intersectObject(scene)
      .find((h) => h.object.material.name === "Rubbed brass");
    assert.ok(
      hit && centre.z <= hit.point.z && centre.z > hit.point.z - 0.012,
      "clip " + x,
    );
  }
});
