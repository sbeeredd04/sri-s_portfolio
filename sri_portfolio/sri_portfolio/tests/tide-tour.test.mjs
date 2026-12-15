import { test } from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { islands } from "../app/lib/tide-survey.mjs";
import { stops } from "../app/lib/tide-stops.mjs";
import { arrival, walls, rails } from "../app/lib/tide-plan.mjs";
import { tour, walkingRoute, locationOf } from "../app/lib/tide-tour.mjs";
import { makeWalk } from "../app/lib/night-walk.mjs";
test("Successive tap and tour searches do not reuse predecessors or mutate an active route", () => {
  const start = arrival(islands[0]);
  const stand = locationOf(tour[1].place, tour[1]);
  const path = walkingRoute(start, stand);
  const reference = structuredClone(path);
  assert.ok(path.length > 2);
  for (let i = 0; i < 8; i++) {
    const other = walkingRoute(stand, start);
    other.shift();
    assert.deepEqual(walkingRoute(start, { x: 900, z: 900 }), []);
    const tap = { x: i * 0.25, z: 10 };
    const short = walkingRoute(start, tap);
    assert.deepEqual(short.at(-1), tap);
    assert.deepEqual(path, reference);
    const repeated = walkingRoute(start, stand);
    assert.deepEqual(repeated, reference);
    assert.notEqual(repeated[0], path[0]);
  }
});
test("The public tour and all optional detours reach their marked stands on the collision mesh", async () => {
  await R.init();
  const motor = makeWalk(R, false, { walls, rails });
  function follow(p, place, stop) {
    const end = locationOf(place, stop),
      path = walkingRoute(p, end);
    assert.ok(path.length, place + " " + stop.id + " has a route");
    for (const { x, z } of path) {
      motor.move(p, x - p.x, z - p.z);
      assert.ok(
        Math.hypot(x - p.x, z - p.z) < 0.045,
        place +
          " " +
          stop.id +
          " hit at " +
          JSON.stringify({ x, z, actual: [p.x, p.z] }),
      );
    }
  }
  try {
    const p = arrival(islands[0]);
    for (const stop of tour) follow(p, stop.place, stop);
    // Every stop in the itinerary is selectable from every other stop.
    // Replay both directions against the actual fixtures, including rails.
    const allStops = Object.entries(stops).flatMap(([place, list]) =>
      list.map((stop) => ({ place, ...stop })),
    );
    for (const start of allStops) {
      for (const end of allStops) {
        if (start !== end)
          follow(locationOf(start.place, start), end.place, end);
      }
    }
    for (const i of islands) {
      const p = arrival(i);
      for (const s of [...stops[i.id], ...stops[i.id].slice().reverse()])
        follow(p, i.id, s);
    }
  } finally {
    motor.free();
  }
});
