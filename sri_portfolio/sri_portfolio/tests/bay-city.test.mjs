import { quayReturns } from "../asset-src/authored/bay-city/waterfront.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { stat } from "node:fs/promises";
import { Mesh, Raycaster, ShaderLib, Vector3 } from "three";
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
  // The near street used to overhang the inlet on an exposed shelf.
  // Keep a full planted block between the houses and the original cliff.
  const hill = roads.flat().filter((p) => p.z > -30);
  assert.ok(Math.min(...hill.map((p) => p.x)) > 76);
  const shoulder = hill.filter((p) => p.x < 77);
  assert.ok(shoulder.length);
  assert.ok(Math.max(...shoulder.map((p) => p.y)) < 11);
  assert.ok(Math.max(...hill.map((p) => p.y)) > 20);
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
    assert.equal(shader.uniforms.cypress.value, base.map);
    assert.equal(
      shader.uniforms.peninsula.value,
      bay.getObjectByName("Mainland_waterfront").material.map,
    );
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

test("Every planted city tree is seated on the actual terrain or paving", () => {
  const vertices = points(city, district.name);
  const {
    index,
    attributes: { uv },
  } = district.geometry;
  const roots = [];
  // Each of two crossed cards has two windings in the opaque batch.
  // Inspect the centre of every lower edge in the shared cypress atlas.
  for (let i = 0; i < index.count; i += 3) {
    const ids = [0, 1, 2].map((j) => index.getX(i + j));
    const u = uv.getX(ids[0]);
    if (u <= 0.24 || u >= 0.51) continue;
    const pair = ids.filter((k) => uv.getY(k) > 0.95);
    if (pair.length !== 2) continue;
    const root = vertices[pair[0]].clone().lerp(vertices[pair[1]], 0.5);
    const tree = roots.find((r) => r.root.distanceTo(root) < 0.02);
    if (tree) tree.faces++;
    else roots.push({ root, faces: 1 });
  }
  assert.ok(roots.length > 100);
  const ray = new Raycaster(),
    down = new Vector3(0, -1, 0);
  const ground = [district, bay.getObjectByName("Mainland_waterfront")];
  for (const { root, faces } of roots) {
    assert.equal(
      faces,
      4,
      "duplicate or incomplete cards at " + root.toArray(),
    );
    ray.set(root.clone().addScaledVector(down, -1), down);
    const hit = ray.intersectObjects(ground, false)[0];
    assert.ok(
      hit && hit.point.y >= root.y - 0.02,
      "exposed trunk at " + root.toArray(),
    );
  }
});

test("Studio retains low foundations and the quay, with every lit pane on its original wall", () => {
  const meshes = ["Hillside_houses", "Hillside_windows"].map((name) =>
    bay.getObjectByName(name),
  );
  const bases = meshes.map((mesh) => mesh.material);
  const cityView = createCity({ u: {} }, false, city, bay);
  for (const mesh of meshes) {
    const shader = { ...ShaderLib.standard, uniforms: {} };
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader, /attribute float occupiedLot/);
    const {
      index,
      attributes: { occupiedLot },
    } = mesh.geometry;
    const mask = occupiedLot.array;
    assert.ok(mask.some((v) => v) && mask.some((v) => !v));
    for (let i = 0; i < index.count; i += 3) {
      assert.equal(mask[index.getX(i)], mask[index.getX(i + 1)]);
      assert.equal(mask[index.getX(i)], mask[index.getX(i + 2)]);
    }
  }
  const [walls, lights] = meshes.map((mesh) => points(bay, mesh.name));
  const [removed, unlit] = meshes.map(
    (mesh) => mesh.geometry.attributes.occupiedLot.array,
  );
  // Check the original six-centimetre trim and the actual vertical drop
  // at every retained wall corner, separately from the export metadata.
  const columns = new Map();
  for (const [i, p] of walls.entries()) {
    if (p.x > 92 && Math.abs(p.z) < 48) assert.equal(removed[i], 1);
    if (Math.hypot(p.x + 35, p.z - 10) < 125) assert.equal(removed[i], 0);
    if (removed[i]) continue;
    const key = [p.x, p.z].join();
    if (!columns.has(key)) columns.set(key, new Set());
    columns.get(key).add(p.y);
  }
  let corners = 0;
  for (const stack of columns.values()) {
    const [base, sill, trim] = [...stack].sort((a, b) => a - b);
    if (stack.size !== 4 || Math.abs(trim - sill - 0.06) > 0.014) continue;
    assert.ok(sill - base <= 2.25);
    corners++;
  }
  assert.ok(corners >= 100);
  // The glazing sits 18mm proud of its dark backplate. Check both the
  // lit and hidden sets against the full geometry, including every corner.
  for (const [i, p] of lights.entries()) {
    assert.ok(
      walls.some(
        (q, k) =>
          removed[k] === unlit[i] && q.distanceToSquared(p) < 0.126 ** 2,
      ),
      "unpaired light at " + p.toArray(),
    );
  }
  cityView.dispose();
  for (const [i, mesh] of meshes.entries()) {
    assert.equal(mesh.material, bases[i]);
    assert.equal(mesh.geometry.attributes.occupiedLot, undefined);
  }
});

test("Both quay ends continue from the surveyed stone into buried returns", () => {
  const ray = new Raycaster();
  const ground = bay.getObjectByName("Mainland_waterfront");
  function level(x, z) {
    ray.set(new Vector3(x, 50, z), new Vector3(0, -1, 0));
    return ray.intersectObject(ground)[0]?.point.y;
  }
  const quay = points(bay, "Embarcadero_stone");
  const wings = points(city, district.name);
  const near = (p, q) => p.distanceTo(q) < 0.006;
  for (const path of quayReturns(bay)) {
    // Test every exported cross-section at each abutment, not merely
    // a point on the centreline. The original meets the new stonework
    // across its submerged toe, coping, recess, paving and back wall.
    const x = path[0](0)[0];
    const joint = quay.filter((p) => Math.abs(p.x - x) < 0.005);
    assert.ok(joint.length >= 12);
    for (const p of joint)
      assert.ok(
        wings.some((q) => near(p, q)),
        p.toArray().join(),
      );
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      // The narrow western return must not fold back over itself at
      // the inside corner. Check all four turns across the full width.
      const corners = [a(0.76), b(0.76), b(-1.56), a(-1.56)].map(
        (p) => new Vector3(...p),
      );
      const turn = corners.map(
        (p, k) =>
          corners[(k + 1) % 4]
            .clone()
            .sub(p)
            .cross(corners[(k + 3) % 4].clone().sub(p)).y,
      );
      assert.ok(
        turn.every((n) => n * turn[0] > 0),
        "inverted paving " + turn,
      );
      for (const d of [-1.56, 0.76]) {
        const p = new Vector3(...a(d)),
          q = new Vector3(...b(d));
        let joined = false;
        eachTriangle(district, (u, v, w) => {
          const tri = [u, v, w];
          if (tri.some((t) => near(p, t)) && tri.some((t) => near(q, t)))
            joined = true;
        });
        assert.ok(joined, "open promenade at " + q.toArray().join());
      }
    }
    const end = path.at(-1);
    for (let i = 0; i <= 32; i++) {
      const [x, h, z] = end(-1.56 + (i * 2.41) / 32);
      assert.ok(level(x, z) > h + 0.12, "exposed abutment at " + x + "," + z);
    }
    const [u, h, v] = end(0.43);
    assert.ok(level(u, v) > h + 1.04, "exposed guardrail");
  }
});

test("The quay carries the same mortar beds and stone map through both turns", () => {
  const wall = bay.getObjectByName("Embarcadero_stone");
  const base = points(bay, wall.name);
  const wing = points(city, district.name);
  const uv = district.geometry.attributes.uv;
  const source = wall.geometry.attributes.uv;
  for (const path of quayReturns(bay)) {
    const edge = new Vector3(...path[0](0.75, path[0](0)[1] - 0.57));
    const i = base.findIndex((p) => p.distanceTo(edge) < 0.005);
    const j = wing.findIndex((p) => p.distanceTo(edge) < 0.005);
    assert.ok(i >= 0 && j >= 0);
    assert.ok(Math.abs(uv.getX(j) - source.getX(i)) < 0.0001);
    assert.ok(Math.abs(uv.getY(j) - source.getY(i)) < 0.0001);
    for (const section of path.slice(1)) {
      const top = new Vector3(...section(0.75, section(0)[1] - 0.57));
      const k = wing.findIndex((p) => p.distanceTo(top) < 0.005);
      assert.ok(k >= 0);
      assert.ok(uv.getX(k) > 0 && uv.getX(k) < 1);
      assert.ok(Math.abs((1 - uv.getY(k)) * 16 - 8.3 - top.y) < 0.003);
    }
  }
  const districtView = createCity({ u: {} }, false, city, bay);
  const material = districtView.group.getObjectByName(district.name).material;
  assert.ok(wall.material.map);
  assert.equal(material.map, wall.material.map);
  districtView.dispose();
});
