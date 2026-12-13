import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import {
  bridges,
  islands,
  localPoint,
  globalPoint,
  survey,
} from "../app/lib/tide-survey.mjs";
import {
  districts,
  arrival,
  nearest,
  onDeck,
  paving,
  plans,
  rails,
  walls,
  width,
} from "../app/lib/tide-plan.mjs";
import { floorMesh } from "../app/lib/tide-paths.mjs";
import { BODY_RADIUS, makeWalk, walkVector } from "../app/lib/night-walk.mjs";

const between = ([x, z], [u, v], t = 0.5) => [x + (u - x) * t, z + (v - z) * t];
const offset = ([x, z], [u, v], r) => [x + u * r, z + v * r];
const minus = ([x, z], [u, v]) => [x - u, z - v];
const dot = ([x, z], [u, v]) => x * u + z * v;
const dist = (a, b) => Math.hypot(...minus(a, b));
const cross = ([x, z], [u, v]) => x * v - z * u;
const normal = ([x, z]) => [-z, x];
const unit = (v) => v.map((n) => n / Math.hypot(...v));
const here = ({ x, z }) => [x, z];
const point = ([x, z]) => ({ x, z });
const world = (site, x, z) => {
  const [u, , v] = globalPoint(site, [x, 0, z]);
  return [u, v];
};
function near(value, goal, tolerance = 0.00001) {
  assert.ok(
    Math.abs(value - goal) < tolerance,
    `${value} differs from ${goal} by more than ${tolerance}`,
  );
}
const close = (a, b, epsilon = 0.00001) => near(dist(a, b), 0, epsilon);
const spans = bridges.reduce((total, { path }) => total + path.length - 1, 0);
let motor;
before(async () => {
  await R.init();
  motor = makeWalk(R, false, { walls, rails });
});
after(() => motor?.free());

test("Deck triangles cover every boardwalk bend and terrace, right up to the outside edges", () => {
  const floor = floorMesh();
  try {
    const { position, normal: n } = floor.attributes;
    const vertex = (i) => [position.getX(i), position.getZ(i)];
    assert.equal(paving.length, spans + islands.length);
    const area = paving.map(() => 0);
    for (let j = 0; j < floor.index.count; j += 3) {
      const [a, b, c] = [j, j + 1, j + 2].map((i) => {
        const k = floor.index.getX(i);
        near(position.getY(k), 0);
        near(n.getY(k), 1);
        return vertex(k);
      });
      const triArea = cross(minus(c, a), minus(b, a)) / 2;
      assert.ok(triArea > 0);
      // The centroid names exactly one section. All three corners must be inside it too.
      const center = between(between(a, b), c, 1 / 3);
      const inside = (poly, p, tolerance) =>
        poly.every(
          (s, k) =>
            cross(minus(poly[(k + 1) % 4], s), minus(p, s)) <= tolerance,
        );
      const index = paving.findIndex((poly) => inside(poly, center, 0));
      assert.ok(index >= 0);
      for (const p of [a, b, c]) assert.ok(inside(paving[index], p, 0.00032));
      area[index] += triArea;
    }
    for (const [j, poly] of paving.entries()) {
      const [a, b, c, d] = poly;
      const expected =
        -poly.reduce((sum, s, k) => sum + cross(s, poly[(k + 1) % 4]), 0) / 2;
      near(area[j], expected, 0.0003);
      for (let u = 0; u <= 12; u++) {
        for (let v = 0; v <= 16; v++)
          assert.ok(
            onDeck(
              ...between(between(a, b, u / 12), between(d, c, u / 12), v / 16),
            ),
          );
      }
    }
    for (const site of islands) {
      const [l, r] = site.wing > 0 ? [-12, 38] : [-38, 12];
      const [a, b, c, d] = paving[spans + islands.indexOf(site)];
      assert.deepEqual(
        [a, b, c, d],
        [
          [r, 8],
          [l, 8],
          [l, 13.5],
          [r, 13.5],
        ].map(([x, z]) => world(site, x, z)),
      );
    }
  } finally {
    floor.dispose();
  }
});

test("Full 3.8 m openings, continuous mitres and guardrails match the surveyed approaches", () => {
  near(width, 3.8);
  let j = 0;
  for (const { path, from, to } of bridges) {
    for (let i = 1; i < path.length; i++, j++) {
      const [a, b, c, d] = paving[j];
      const axis = unit(minus(path[i], path[i - 1])),
        side = normal(axis);
      for (const [p, q] of [
        [a, b],
        [d, c],
      ]) {
        near(dot(minus(q, p), side), width);
        near(dot(minus(between(p, q), path[i]), side), 0);
      }
      if (i > 1) {
        const [, , left, right] = paving[j - 1];
        assert.deepEqual([right, left], [a, b]);
        close(between(a, b), path[i - 1]);
      } else for (const p of [a, b]) checkLanding(from, p);
      if (i === path.length - 1) for (const p of [d, c]) checkLanding(to, p);
      for (const [p, q] of [
        [a, d],
        [b, c],
      ]) {
        assert.ok(
          rails.some(
            ([l, r, span]) => span && dist(p, l) < 1e-6 && dist(q, r) < 1e-6,
          ),
        );
      }
    }
  }
  function checkLanding(id, [x, z]) {
    const [u, , v] = localPoint(survey[id], [x, 0, z]);
    assert.ok(Math.abs(u) <= 12 && v >= 8 && v <= 13.5);
    assert.ok(Math.abs(u) === 12 || v === 13.5);
    assert.ok(
      rails.some(
        ([a, b, span]) =>
          !span && Math.min(dist([x, z], a), dist([x, z], b)) < 1e-6,
      ),
    );
  }
});

test("Camera-relative WASD and analog movement pass through every doorway, reach each desk and return to the landing", () => {
  for (const site of islands) {
    const p = arrival(site);
    assert.ok(onDeck(p.x, p.z));
    assert.equal(nearest(p).id, site.id);
    const start = here(p);
    for (const [x, f] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, -1],
      [0.18, 0.24],
      [0, 0],
    ]) {
      const vector = walkVector(x, f, p.yaw),
        scale = 1 / Math.max(1, Math.hypot(x, f));
      close(
        vector,
        minus(world(site, x * scale, -f * scale), world(site, 0, 0)),
      );
      near(motor.move(p, ...vector), Math.min(1, Math.hypot(x, f)));
      motor.move(p, ...walkVector(-x, -f, p.yaw));
      close(here(p), start);
    }
    const [a, b] = plans[site.id].deskStand;
    const approach = [
      start,
      world(site, 0, 8),
      world(site, 0, b),
      world(site, a, b),
    ];
    for (const target of [...approach, ...approach.slice(0, -1).reverse()]) {
      motor.move(p, ...minus(target, here(p)));
      close(here(p), target, 0.001);
      const [x, , z] = localPoint(site, [p.x, 0, p.z]);
      for (const [l, r, min, max] of plans[site.id].blockers)
        assert.ok(
          Math.hypot(
            Math.max(l - x, x - r, 0),
            Math.max(min - z, z - max, 0),
          ) >= BODY_RADIUS,
        );
    }
  }
});

test("Rapier walks both directions over every mitre and terrace threshold in three lanes", () => {
  let j = 0;
  for (const { path } of bridges) {
    const sections = paving.slice(j, j + path.length - 1);
    j += sections.length;
    for (const t of [0.18, 0.5, 0.82]) {
      const [a, b] = sections[0],
        [, , c, d] = sections.at(-1);
      const lane = [
        offset(path[0], minus(b, a), t - 0.5),
        between(a, b, t),
        ...sections.map(([, , l, r]) => between(r, l, t)),
        offset(path.at(-1), minus(c, d), t - 0.5),
      ];
      const p = point(lane[0]);
      for (const end of [...lane, ...lane.slice(0, -1).reverse()]) {
        const start = here(p),
          n = Math.ceil(dist(start, end) / 0.18);
        for (let k = 1; k <= n; k++) {
          const target = between(start, end, k / n);
          motor.move(p, ...minus(target, here(p)));
          close(here(p), target, 0.001);
          assert.ok(onDeck(...here(p)));
        }
      }
    }
  }
});

test("Sustained pressure stops against both rails on each span while diagonal input still slides", () => {
  for (const [a, b, c, d] of paving.slice(0, spans)) {
    const axis = unit(minus(d, a));
    for (const side of [-1, 1]) {
      const out = normal(axis).map((v) => v * side);
      const start = between(between(a, b), between(c, d)),
        p = point(start);
      motor.move(p, ...out.map((v) => v * 5));
      const limit = width / 2 - BODY_RADIUS - 0.072;
      near(dot(minus(here(p), start), out), limit, 0.025);
      const hit = here(p);
      motor.move(p, ...offset(axis, out, 0.8));
      near(dot(minus(here(p), hit), axis), 1, 0.025);
      near(dot(minus(here(p), start), out), limit, 0.025);
      assert.ok(onDeck(...here(p)));
    }
  }
});

import { closest } from "../app/lib/tide-stops.mjs";
test("Every waterfront stop can be reached on foot through its entrance and back", () => {
  for (const site of islands) {
    for (const {
      stand: [x, z],
      id,
    } of districts[site.id].stops) {
      const p = arrival(site);
      const lane = [
        here(p),
        world(site, 0, 11),
        world(site, x, 11),
        world(site, x, z),
      ];
      for (const end of [...lane, ...lane.slice(0, -1).reverse()]) {
        const start = here(p),
          n = Math.ceil(dist(start, end) / 0.16);
        for (let j = 1; j <= n; j++) {
          const dest = between(start, end, j / n);
          motor.move(p, ...minus(dest, here(p)));
          close(here(p), dest, 0.001);
          const [u, , v] = localPoint(site, [p.x, 0, p.z]);
          const [l, r, b, f] = districts[site.id].bounds;
          assert.ok(onDeck(p.x, p.z) || (u >= l && u <= r && v >= b && v <= f));
          assert.equal(nearest(p).id, site.id);
        }
      }
      assert.equal(closest(site.id, x, z).stop.id, id);
    }
  }
});
