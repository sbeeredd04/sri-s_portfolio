import { test } from "node:test";
import assert from "node:assert/strict";
import { Texture, Box3 } from "three";
import { paths } from "../app/lib/tide-paths.mjs";
import { wayfinding } from "../app/lib/tide-trail.mjs";
import { islands, localPoint } from "../app/lib/tide-survey.mjs";
import { stops } from "../app/lib/tide-stops.mjs";
import { gardens } from "../app/lib/tide-gardens.mjs";
import {
  districts,
  arrival,
  onDeck,
  rails,
  walls,
} from "../app/lib/tide-plan.mjs";
import { walkingRoute, locationOf } from "../app/lib/tide-tour.mjs";

function patches({ geometry }) {
  const { route, position } = geometry.attributes;
  assert.ok(geometry.drawRange.count <= geometry.index.count);
  return Array.from({ length: geometry.drawRange.count / 6 }, (_, i) => {
    const j = geometry.index.getX(i * 6);
    return {
      kind: route.getZ(j),
      distance: route.getW(j),
      corners: [0, 1, 2, 3].map((k) => [
        position.getX(j + k),
        position.getZ(j + k),
      ]),
    };
  });
}

test("Turn pins and the landing stay fixed as the visitor advances, pauses or leaves", () => {
  const trail = wayfinding();
  const { group } = trail;
  const { position } = group.geometry.attributes;
  const { uniforms } = group.material;
  const path = [
    { x: 0, z: 4 },
    { x: 4, z: 4 },
    { x: 4, z: 8.1 },
    { x: 4, z: 8 },
  ];
  trail.update({ x: 0, z: 0 }, path, 1);
  const initial = patches(group);
  assert.deepEqual(
    initial.map((p) => p.kind),
    [0, 1, 0, 1, 0, 2],
  );
  assert.equal(uniforms.remaining.value, 12);
  assert.equal(group.material.forceSinglePass, true);
  // The forward coordinate of the turn ink must point down the next leg,
  // here east and then south, without rotating the physical floor stamps.
  const ink = group.geometry.attributes.route;
  for (const [patch, axis] of [
    [1, 0],
    [3, 1],
  ]) {
    const offset = group.geometry.index.getX(patch * 6);
    const points = initial[patch].corners;
    const centre = (points[0][axis] + points[3][axis]) / 2;
    points.forEach((p, k) =>
      assert.ok(Math.abs(p[axis] - centre - ink.getY(offset + k)) < 1e-6),
    );
  }
  trail.update({ x: 0, z: 1.5 }, path, 1);
  assert.equal(uniforms.clock.value, 1);
  assert.equal(uniforms.remaining.value, 10.5);
  const after = patches(group);
  for (const j of [1, 3, 5]) {
    assert.deepEqual(initial[j].corners, after[j].corners);
    assert.equal(initial[j].distance - after[j].distance, 1.5);
  }
  trail.update({ x: 0, z: 1.5 }, path, 30, true);
  assert.equal(uniforms.motion.value, 0);
  assert.equal(uniforms.clock.value, 0);
  assert.deepEqual(patches(group), after);
  trail.update(
    { x: 0, z: 0 },
    [
      { x: 0, z: 0 },
      { x: 0, z: 35 },
    ],
    31,
  );
  assert.equal(uniforms.motion.value, 1);
  assert.equal(group.geometry.attributes.position, position);
  assert.deepEqual(
    patches(group).map((p) => p.kind),
    [0],
  );
  assert.equal(patches(group)[0].corners[2][1], 18);
  trail.update({ x: 0, z: 2 }, null);
  assert.equal(group.visible, false);
  assert.deepEqual(patches(group), []);
  trail.dispose();
});

test("The full rendered guidance ribbon fits the bridges, local paving, rooms and gardens", () => {
  const trail = wayfinding();
  const places = islands.flatMap((i) => [
    arrival(i),
    ...stops[i.id].map((stop) => locationOf(i.id, stop)),
  ]);
  const inspected = new Set();
  const handrails = rails.map(([[a, b], [c, d]]) => {
    const len = Math.hypot(c - a, d - b);
    const dx = (c - a) / len,
      dz = (d - b) / len;
    return (x, z) => {
      const along = (x - a) * dx + (z - b) * dz;
      return (
        along >= -0.026 &&
        along <= len + 0.026 &&
        Math.abs((x - a) * dz - (z - b) * dx) < 0.072
      );
    };
  });
  function safe(x, z) {
    const supported =
      onDeck(x, z) ||
      islands.some((i) => {
        const [u, , v] = localPoint(i, [x, 0, z]);
        return [
          [-12, 12, -8, 8],
          districts[i.id].bounds,
          gardens[i.id].bounds,
        ].some(([a, b, c, d]) => u >= a && u <= b && v >= c && v <= d);
      });
    if (
      !supported ||
      handrails.some((collides) => collides(x, z)) ||
      walls.some(([a, b, c, d]) => x > a && x < b && z > c && z < d)
    ) {
      assert.fail("Route overlaps fixture or water at " + x + ", " + z);
    }
  }
  function inspect(corners) {
    const key = corners.join();
    if (inspected.has(key)) return;
    inspected.add(key);
    const [a, b, c, d] = corners;
    const n = Math.ceil(
      Math.max(
        Math.hypot(c[0] - a[0], c[1] - a[1]),
        Math.hypot(d[0] - b[0], d[1] - b[1]),
      ) / 0.16,
    );
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      for (const s of [0, 0.25, 0.5, 0.75, 1]) {
        const at = (k) =>
          (1 - t) * ((1 - s) * a[k] + s * b[k]) +
          t * ((1 - s) * c[k] + s * d[k]);
        safe(at(0), at(1));
      }
    }
  }
  for (const start of places)
    for (const end of places) {
      if (start === end) continue;
      const path = walkingRoute(start, end);
      assert.ok(path.length);
      let a = start;
      for (const [index, b] of path.entries()) {
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 12);
        for (let j = 0; j < steps; j++) {
          const t = j / steps;
          trail.update(
            { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) },
            path.slice(index),
          );
          for (const { corners } of patches(trail.group)) inspect(corners);
        }
        a = b;
      }
    }
  trail.dispose();
});

test("Guide strip and stamps clear the actual wet-board reflection plane without disabling depth tests", (t) => {
  const deck = paths([new Texture(), new Texture(), new Texture()], true);
  const trail = wayfinding();
  t.after(() => {
    trail.dispose();
    deck.dispose();
  });
  const film = new Box3().setFromObject(deck.film);
  assert.ok(trail.group.renderOrder > deck.film.renderOrder);
  assert.equal(trail.group.material.depthTest, true);
  trail.update({ x: -65, z: -12 }, [
    { x: -65, z: -2 },
    { x: -64, z: -2 },
  ]);
  const { position } = trail.group.geometry.attributes;
  const { drawRange, index } = trail.group.geometry;
  assert.ok(drawRange.count > 0);
  for (let i = 0; i < drawRange.count; i++) {
    const clearance = position.getY(index.getX(i)) - film.max.y;
    assert.ok(clearance > 0.01 && clearance < 0.035);
  }
});
