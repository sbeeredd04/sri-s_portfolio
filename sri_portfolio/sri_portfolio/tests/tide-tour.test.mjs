import { test } from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { islands } from "../app/lib/tide-survey.mjs";
import { stops } from "../app/lib/tide-stops.mjs";
import { arrival, walls, rails } from "../app/lib/tide-plan.mjs";
import { tour, walkingRoute, locationOf } from "../app/lib/tide-tour.mjs";
import { makeWalk } from "../app/lib/night-walk.mjs";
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
    for (const start of tour) {
      for (const end of tour) {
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
