import assert from "node:assert/strict";
import test from "node:test";
import { idleAttention } from "../app/lib/tide-clothing.mjs";
import { stops } from "../app/lib/tide-stops.mjs";

test("A nearby display draws a brief glance, eyes first. Walking, pause and reduced motion take precedence", () => {
  const look = idleAttention();
  const stop = stops.foundry[0];
  const [x, z] = stop.stand;
  const bearing = Math.atan2(stop.target[0] - x, stop.target[2] - z);
  const step = (
    frames,
    angle = bearing - 0.6,
    speed = 0,
    dt = 1 / 60,
    reset = false,
  ) => {
    let p;
    for (let f = 0; f < frames; f++)
      p = look(dt, { stop, distance: 0, x, z }, angle, speed, reset);
    return { ...p };
  };
  const neutral = { yaw: 0, pitch: 0, eye: 0 };
  assert.deepEqual(step(30), neutral);
  const approach = step(24);
  assert.ok(approach.eye > approach.yaw && approach.yaw > 0);
  const reading = step(52);
  assert.ok(reading.yaw > 0.23 && reading.pitch > 0);
  assert.deepEqual(step(16, bearing, 0, 0), reading);
  assert.ok(step(18, bearing, 1.5).yaw < 0.01);
  const other = step(105, bearing + 0.6);
  assert.ok(other.yaw < -0.23);
  assert.ok(Math.abs(step(130, bearing + 0.6).yaw) < 0.01);
  assert.deepEqual(step(1, bearing, 0, 1 / 60, true), neutral);
  assert.deepEqual(step(105, bearing + Math.PI), neutral);
  assert.deepEqual(step(15, bearing, 0, 1 / 60, true), neutral);
});
