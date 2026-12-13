import test from "node:test";
import assert from "node:assert/strict";
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import {
  createTerrainGeometry,
  renderedSurfaceHeight,
  visibleSeaIndexCount,
} from "../app/lib/terrain-geometry.mjs";
import { pavingPlacements, pavingSize } from "../app/lib/paving-layout.mjs";
import { courtPaths } from "../app/lib/court-layout.mjs";
import { bayCapRadius, bayShoulderRadius, planetRadiusAt, worldPoint, regions, WORLD_RADIUS } from "../app/lib/world-layout.mjs";

test("the bay skips only back-facing globe triangles for every direction of travel", () => {
  const geometry = createTerrainGeometry();
  const points = geometry.attributes.position;
  const indices = geometry.index;
  const a = new Vector3(), ab = new Vector3(), ac = new Vector3(), toEye = new Vector3();
  const eyes = [
    worldPoint("trail", [-55, 95, 190]), worldPoint("studio", [0, 1.68, 24]),
    new Vector3(0, WORLD_RADIUS * 3, 0), new Vector3(900, 0, -200),
    new Vector3(-600, -90, 660), new Vector3(0, -WORLD_RADIUS * 2, 0),
  ];
  assert.ok(visibleSeaIndexCount(eyes[0]) < indices.count * .56);
  assert.equal(visibleSeaIndexCount(eyes.at(-1)), indices.count);
  for (const eye of eyes) {
    const count = visibleSeaIndexCount(eye);
    assert.equal(count % 3, 0);
    for (let i = count; i < indices.count; i += 3) {
      a.fromBufferAttribute(points, indices.getX(i));
      ab.fromBufferAttribute(points, indices.getX(i + 1)).sub(a);
      ac.fromBufferAttribute(points, indices.getX(i + 2)).sub(a);
      assert.ok(ab.cross(ac).dot(toEye.copy(eye).sub(a)) <= 0,
        `triangle ${i / 3} faces eye at ${eye.toArray()}`);
    }
  }
  geometry.dispose();
});

test("local terrain sampler agrees with raycasts against the complete rendered mesh", () => {
  const geometry = createTerrainGeometry(),
    material = new MeshBasicMaterial();
  const mesh = new Mesh(geometry, material);
  for (const [id, x, z] of [
    ["court", 22, 13],
    ["court", -20, 13],
    ["studio", 4, 7],
    ["trail", 7, 8],
    ["future", 0, -8],
    ["entertainment", 24, 7],
  ]) {
    const region = regions.find((r) => r.id === id);
    const hits = new Raycaster(
      worldPoint(id, [x, 40, z]),
      region.normal.clone().negate(),
    ).intersectObject(mesh);
    assert.ok(hits.length > 0);
    const expected = hits[0].point.sub(region.center).dot(region.normal);
    assert.ok(
      Math.abs(renderedSurfaceHeight(id, x, z) - expected) < 1e-5,
      `${id}: terrain mismatch`,
    );
  }
  geometry.dispose();
  material.dispose();
});

test("the bay and globe remain continuous with a bounded rendered surface error", () => {
  const geometry = createTerrainGeometry();
  const material = new MeshBasicMaterial();
  const mesh = new Mesh(geometry, material);
  const cap = Math.atan(bayCapRadius / WORLD_RADIUS);
  const shoulder = Math.atan(bayShoulderRadius / WORLD_RADIUS);
  const ray = new Raycaster();

  assert.ok(geometry.index.count / 3 <= 36000, "one economical bay draw");
  for (const angle of [0, cap - 0.002, cap + 0.002, (cap + shoulder) / 2,
    shoulder - 0.001, shoulder + 0.01, Math.PI / 2, Math.PI - 0.001]) {
    for (const azimuth of [-0.00001, 0, 0.00001, 0.020, 0.74, 2.21]) {
      const direction = new Vector3(
        Math.cos(azimuth) * Math.sin(angle),
        Math.cos(angle),
        Math.sin(azimuth) * Math.sin(angle),
      );
      ray.set(direction.clone().multiplyScalar(WORLD_RADIUS * 2), direction.clone().negate());
      const [hit] = ray.intersectObject(mesh);
      assert.ok(hit, `crack or reversed face at ${angle}, ${azimuth}`);
      assert.ok(Math.abs(hit.point.length() - planetRadiusAt(direction)) < 0.2);
      if (angle < cap) assert.ok(Math.abs(hit.point.y - WORLD_RADIUS) < 1e-6);
    }
  }

  const positions = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  for (let row = 0; row < positions.count; row += 161) {
    assert.deepEqual(
      new Vector3().fromBufferAttribute(positions, row),
      new Vector3().fromBufferAttribute(positions, row + 160),
      "duplicated UV seam shares identical vertex positions",
    );
    assert.deepEqual(
      new Vector3().fromBufferAttribute(normals, row),
      new Vector3().fromBufferAttribute(normals, row + 160),
      "duplicated UV seam shares identical vertex normals",
    );
  }

  const region = regions.find(({ id }) => id === "projects");
  for (const radius of [245, 254.94, 255, 257, 295, 340, 420, 448]) {
    for (const azimuth of [-0.017, -0.00001, 0.00001, 0.013, 1.7]) {
      const origin = new Vector3(radius * Math.cos(azimuth), WORLD_RADIUS + 1, radius * Math.sin(azimuth));
      ray.set(origin, new Vector3(0, -1, 0));
      const [hit] = ray.intersectObject(mesh);
      assert.ok(hit, `vertical ray misses water at ${radius}, ${azimuth}`);
      const sampled = renderedSurfaceHeight(region.id, origin.x - region.center.x, origin.z - region.center.z);
      assert.ok(Math.abs(sampled - (hit.point.y - region.center.y)) < 1e-5);
    }
  }
  geometry.dispose();
  material.dispose();
});

test("the full playground paving face clears rendered terrain while its foundation remains buried", () => {
  for (const stone of pavingPlacements("court", courtPaths)) {
    const top = stone.y + stone.height / 2,
      bottom = stone.y - stone.height / 2;
    for (let i = 0; i <= 4; i++)
      for (let j = 0; j <= 4; j++) {
        const ground = renderedSurfaceHeight(
          "court",
          stone.x + (i / 4 - 0.5) * pavingSize[0],
          stone.z + (j / 4 - 0.5) * pavingSize[2],
        );
        assert.ok(
          top > ground + 0.01,
          `ground clips tread at ${stone.x},${stone.z}`,
        );
        assert.ok(
          bottom < ground,
          `foundation floats at ${stone.x},${stone.z}`,
        );
      }
  }
});

test("listening-room hills do not lift the sports promenade into stairs", () => {
  for (const stone of pavingPlacements("court", courtPaths)) {
    assert.ok(
      Math.abs(stone.y) < 0.06,
      `paving lifted by a neighboring hill at ${stone.x},${stone.z}`,
    );
    assert.ok(
      Math.abs(stone.y + stone.height / 2) < 0.06,
      `unexpected step at ${stone.x},${stone.z}`,
    );
  }
});
