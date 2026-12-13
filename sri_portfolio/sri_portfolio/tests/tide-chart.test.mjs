import { test } from "node:test";
import assert from "node:assert/strict";
import {
  destinations,
  initialChoice,
  chartSize,
  chartRoute,
  decks,
  shores,
} from "../app/lib/tide-chart.mjs";
import { tour, walkingRoute, locationOf } from "../app/lib/tide-tour.mjs";
import { arrival, onDeck, paving } from "../app/lib/tide-plan.mjs";
import { islands } from "../app/lib/tide-survey.mjs";

function inside([x, y], padding = 0) {
  assert.ok(
    x >= padding &&
      x <= chartSize[0] - padding &&
      y >= padding &&
      y <= chartSize[1] - padding,
    "Off page: " + [x, y],
  );
}
const pairs = (points) =>
  points.split(" ").map((xy) => xy.split(",").map(Number));
test("All surveyed decks and every distinct tour pin fit on the chart", () => {
  assert.equal(decks.length, paving.length);
  assert.deepEqual(
    shores.map((s) => s.id),
    islands.map((i) => i.id),
  );
  for (const p of [
    ...decks,
    ...shores.flatMap((s) => [s.main, s.wing, s.grove, ...s.beds]),
  ]) {
    for (const pair of pairs(p)) inside(pair);
  }
  assert.deepEqual(
    destinations.map((s) => s.key),
    tour.map((s) => s.place + "/" + s.id),
  );
  for (const [i, stop] of destinations.entries()) {
    inside(stop.point);
    inside(stop.pin, 23);
    for (const other of destinations.slice(i + 1))
      assert.ok(
        Math.hypot(other.pin[0] - stop.pin[0], other.pin[1] - stop.pin[1]) > 46,
        "overlapping markers",
      );
  }
});
// Project every point independently, including the unrounded first step
// between a walker in free motion and the nearest quarter-metre cell.
function verifyLeg(origin, start, j) {
  const stop = destinations[j];
  const route = chartRoute(origin, stop.key);
  const path = [start, ...walkingRoute(start, locationOf(stop.place, tour[j]))];
  const vertices = pairs(route.points);
  assert.deepEqual(route.origin, vertices[0]);
  assert.deepEqual(vertices.at(-1), stop.point);
  assert.equal(vertices.length, path.length);
  for (const [k, v] of vertices.entries()) {
    inside(v);
    const { x, z } = path[k];
    assert.ok(Math.abs(v[0] - (202 + x * 1.72)) < 0.00051);
    assert.ok(Math.abs(v[1] - (157 + z * 1.72)) < 0.00051);
  }
  // Replay the first frame of the walker against the unsnapped origin.
  const remaining = path.slice(1);
  while (
    remaining.length &&
    Math.hypot(remaining[0].x - start.x, remaining[0].z - start.z) < 0.225
  )
    remaining.shift();
  const metres = remaining.reduce((sum, p, i) => {
    const q = remaining[i - 1] ?? start;
    return sum + Math.hypot(p.x - q.x, p.z - q.z);
  }, 0);
  assert.equal(route.length, Math.ceil(metres));
  return route;
}

test("Route previews include every bend taken by the walker and give its distance", () => {
  for (const [i, a] of destinations.entries()) {
    const start = locationOf(a.place, tour[i]);
    for (const j of destinations.keys()) {
      if (i !== j) assert.deepEqual(verifyLeg(a.key, start, j).origin, a.point);
    }
  }
});

test("The same live walker can reopen the chart from every landing and span without stale legs", () => {
  // TideScene mutates a single ctl.walker each frame. Reuse that very same
  // object across destinations as well as different points on the same span.
  const walker = {};
  const origins = islands.map(arrival);
  for (const [a, b, c, d] of paving) {
    // Two interior samples well away from joints, off the routing raster.
    for (const t of [0.327, 0.683]) {
      const sample = (axis) =>
        ((1 - t) * (a[axis] + b[axis]) + t * (d[axis] + c[axis])) / 2;
      origins.push({ x: sample(0), z: sample(1) });
    }
  }
  const homeToLab = chartRoute("home/desk", "foundry/systems");
  for (const { x, z } of origins) {
    assert.ok(onDeck(x, z));
    Object.assign(walker, { x, z });
    for (const j of destinations.keys()) verifyLeg(walker, { x, z }, j);
  }
  assert.deepEqual(chartRoute("home/desk", "foundry/systems"), homeToLab);
});

test("A missing or incomplete walker or unknown stop has no preview", () => {
  for (const origin of [
    null,
    undefined,
    {},
    { x: 0 },
    { x: NaN, z: 0 },
    { x: 0, z: Infinity },
    { x: "0", z: 0 },
    "missing/desk",
  ])
    assert.equal(chartRoute(origin, destinations[0].key), null);
  assert.equal(chartRoute(arrival(islands[0]), "home/missing"), null);
});

test("Resuming from a detour prioritises the interrupted leg, arriving suggests the next stop", () => {
  assert.equal(initialChoice(-1, -1, -1), 0);
  assert.equal(initialChoice(-1, -1, 3), 3);
  assert.equal(initialChoice(6, -1, 3), 3);
  assert.equal(initialChoice(4, 4, 4), 5);
  assert.equal(initialChoice(4, -1, -1), 5);
  assert.equal(initialChoice(9, 9, 9), 9);
});

test("The first walking counter agrees with arrival previews, even near the destination", () => {
  assert.equal(chartRoute(arrival(islands[1]), "home/desk").length, 91);
  assert.equal(chartRoute("home/desk", "home/desk").length, 0);
  assert.equal(chartRoute({ x: 5000, z: 5000 }, "home/desk"), null);
});
