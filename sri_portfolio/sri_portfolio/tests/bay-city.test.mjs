import test from "node:test";
import assert from "node:assert/strict";
import { stat } from "node:fs/promises";
import { Mesh, ShaderLib, Vector3 } from "three";
import { createCity } from "../app/lib/bay-city.mjs";
import { islands } from "../app/lib/tide-survey.mjs";
import { floorMesh } from "../app/lib/tide-paths.mjs";
import {
  points,
  readScene,
  sample,
} from "../asset-src/authored/bay-city/survey.mjs";

const [bay, city] = await Promise.all([
  readScene("bay.glb"),
  readScene("study/city.glb"),
]);
const district = city.getObjectByName("Telegraph_Hill");

function eachTriangle(mesh, callback) {
  const {
    attributes: { position },
    index,
  } = mesh.geometry;
  const vertices = Array.from({ length: position.count }, (_, i) =>
    new Vector3()
      .fromBufferAttribute(position, i)
      .applyMatrix4(mesh.matrixWorld),
  );
  for (let i = 0; i < index.count; i += 3)
    callback(
      vertices[index.getX(i)],
      vertices[index.getX(i + 1)],
      vertices[index.getX(i + 2)],
    );
}
test("The full built footprint stays across the water from all walkable surfaces", async () => {
  // Establish disjoint horizontal envelopes from the decoded triangles.
  // This covers full spans and their miters, the terraces, all eight
  // buildings, garden paving and even props along the building edges.
  const deck = new Mesh(floorMesh());
  const gardens = await readScene("gardens.glb");
  const buildings = await Promise.all(
    islands.flatMap((site) =>
      ["", "-quarter"].map(async (suffix) => {
        const model = await readScene(site.id + suffix + ".glb");
        model.position.set(site.x, 0, site.z);
        model.rotation.y = site.yaw;
        model.updateMatrixWorld(true);
        return model;
      }),
    ),
  );
  for (const group of [deck, gardens, ...buildings]) {
    group.traverse((mesh) => {
      if (!mesh.isMesh) return;
      eachTriangle(mesh, (a, b, c) => {
        const right = Math.max(a.x, b.x, c.x),
          back = Math.min(a.z, b.z, c.z);
        assert.ok(
          right < 0 || (right < 58 && back > -14),
          mesh.name + " outside player envelope",
        );
      });
    });
  }
  deck.geometry.dispose();
  deck.material.dispose();
  eachTriangle(district, (a, b, c) => {
    const left = Math.min(a.x, b.x, c.x),
      front = Math.max(a.z, b.z, c.z);
    assert.ok(
      (left > 4 && front < -17) || left > 60,
      "mainland crosses player envelope",
    );
  });
});
test("Streets follow the survey, clear the earth, and climb toward the belvedere", () => {
  const { lots, level } = sample(bay);
  const roads = [];
  eachTriangle(district, (a, b, c) => {
    const width = Math.max(a.x, b.x, c.x) - Math.min(a.x, b.x, c.x);
    const length = Math.max(a.z, b.z, c.z) - Math.min(a.z, b.z, c.z);
    if (Math.abs(width - 8.62) > 0.01 || Math.abs(length - 8.91) > 0.01) return;
    roads.push([a, b, c]);
    for (let u = 0; u <= 12; u++)
      for (let v = 0; v <= 12 - u; v++) {
        const p = a
          .clone()
          .multiplyScalar(1 - (u + v) / 12)
          .addScaledVector(b, u / 12)
          .addScaledVector(c, v / 12);
        assert.ok(p.y > level(p.x, p.z), "buried street at " + p.toArray());
      }
  });
  for (const { x, z, occupied } of lots)
    if (occupied) {
      assert.ok(
        roads.some((road) =>
          road.every(
            (v) => Math.abs(v.x - x) < 4.32 && Math.abs(v.z - z) < 4.47,
          ),
        ),
        "missing tower plinth " + [x, z],
      );
    }
  assert.ok(roads.length >= 200);
  const grades = roads.flat().map((p) => p.y);
  assert.ok(Math.max(...grades) - Math.min(...grades) > 12);
  assert.ok(
    points(city, district.name).some((p) => p.x > 84 && p.z > 0 && p.y > 31),
  );
});
test("One opaque draw, shared dusk clock, whole conifers masked only in Studio", async () => {
  const size = (
    await stat(new URL("../public/tide/study/city.glb", import.meta.url))
  ).size;
  assert.ok(size < 425000);
  const wooded = bay.getObjectByName("Wooded_ridgelines"),
    base = wooded.material;
  const original = district.material;
  const water = { u: { dark: { value: 0.5 } } };
  for (const small of [true, false]) {
    const { group, dispose } = createCity(water, small, city, bay);
    const models = [];
    group.traverse((o) => {
      if (o.isMesh) models.push(o);
    });
    assert.equal(models.length, 1);
    const { geometry, material } = models[0];
    assert.equal(geometry, district.geometry);
    assert.equal(geometry.attributes.color.itemSize, 4);
    assert.ok(geometry.index.count < 30000 * 3);
    assert.equal(material.transparent, false);
    const shader = { ...ShaderLib.lambert, uniforms: {} };
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.bayDark, water.u.dark);
    assert.match(shader.fragmentShader, /totalEmissiveRadiance\+=vColor\.a/);
    const wood = wooded.geometry;
    const mask = wood.attributes.occupiedLot.array;
    const indices = wood.index.array;
    assert.ok(mask.some((v) => v) && mask.some((v) => !v));
    for (let k = 0; k < indices.length; k += 3) {
      assert.equal(mask[indices[k]], mask[indices[k + 1]]);
      assert.equal(mask[indices[k]], mask[indices[k + 2]]);
    }
    assert.notEqual(wooded.material, base);
    dispose();
    assert.equal(wooded.material, base);
    assert.equal(wood.attributes.occupiedLot, undefined);
    assert.equal(district.material, original);
  }
});
