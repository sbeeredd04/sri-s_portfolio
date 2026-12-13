import test from "node:test";
import assert from "node:assert/strict";
import { seaHeight } from "../app/lib/sea-motion.mjs";
import {
  advanceBayWaterState,
  createBayWaterState,
  wakeSurfaceHeight,
} from "../app/lib/bay-water-state.mjs";

test("late vessel subscribers share the surface phase and live uniform objects", () => {
  const surface = createBayWaterState({ wind: 4, cloud: .2 }, .8);
  const uniforms = { ...surface };
  for (let frame = 0; frame < 180; frame++)
    advanceBayWaterState(surface, 1 / 60, true, { wind: 8, cloud: .9 }, .3);
  const lateVessel = { ...surface };
  assert.ok(lateVessel.time.value > 2.9);
  for (const key of Object.keys(surface)) assert.equal(lateVessel[key], uniforms[key]);
  advanceBayWaterState(surface, 1 / 60, true, { wind: 8, cloud: .9 }, .3);
  const sample = (state) => seaHeight(48, -72, state.time.value, state.wind.value * 15);
  assert.equal(sample(lateVessel), sample(uniforms));
});

test("pause freezes wave phase and resume caps background-tab elapsed time", () => {
  const state = createBayWaterState();
  advanceBayWaterState(state, .02, true);
  const before = seaHeight(8, 19, state.time.value);
  for (const dt of [.016, 5, 120]) advanceBayWaterState(state, dt, false);
  assert.equal(state.time.value, .02);
  assert.equal(seaHeight(8, 19, state.time.value), before);
  advanceBayWaterState(state, 120, true);
  assert.ok(Math.abs(state.time.value - .07) < 1e-12);
  for (const dt of [-1, NaN, Infinity]) advanceBayWaterState(state, dt, true);
  assert.ok(Math.abs(state.time.value - .07) < 1e-12);
});

test("weather uses clamped metre-per-second wind and continuous shared transitions", () => {
  assert.deepEqual(createBayWaterState({ wind: 30, cloud: -1 }, 2), {
    time: { value: 0 }, wind: { value: 1 }, cloud: { value: 0 }, daylight: { value: 1 },
  });
  const invalid = createBayWaterState({ wind: NaN, cloud: Infinity }, NaN);
  assert.equal(invalid.wind.value, 4 / 15);
  assert.equal(invalid.cloud.value, .45);
  assert.equal(invalid.daylight.value, 1);
  const a = createBayWaterState({ wind: 0, cloud: 0 }, 0);
  const b = createBayWaterState({ wind: 0, cloud: 0 }, 0);
  const weather = { wind: 15, cloud: 1 };
  advanceBayWaterState(a, .04, true, weather, 1);
  for (let i = 0; i < 4; i++) advanceBayWaterState(b, .01, true, weather, 1);
  for (const key of ["wind", "cloud", "daylight"]) {
    assert.ok(a[key].value > 0 && a[key].value < .1);
    assert.ok(Math.abs(a[key].value - b[key].value) < 1e-12);
  }
});

test("hull wave samples remain shallow, continuous and bounded across the inhabited bay", () => {
  let peak = 0;
  for (let x = -240; x <= 240; x += 17)
    for (let z = -190; z <= 190; z += 19)
      for (let t = 0; t <= 30; t += 3) {
        const h = seaHeight(x, z, t, 15);
        assert.ok(Number.isFinite(h) && Math.abs(h) < .21);
        peak = Math.max(peak, Math.abs(h));
        // Local hull tilt and frame-to-frame buoyancy cannot jump or flip.
        for (const [dx, dz] of [[.01, 0], [0, .01]])
          assert.ok(Math.abs(seaHeight(x + dx, z + dz, t, 15) - h) < .0025);
        assert.ok(Math.abs(seaHeight(x, z, t + 1 / 60, 15) - h) < .004);
        assert.equal(seaHeight(x, z, t, 40), h);
        assert.equal(seaHeight(x, z, t, -5), seaHeight(x, z, t, 0));
      }
  assert.ok(peak > .1, "windy water still provides visible hull buoyancy");
});

test("wake foam stays above the rendered mean plane even during windy troughs", () => {
  let deepest = 0;
  for (let x = -200; x <= 200; x += 10)
    for (let z = -150; z <= 150; z += 10) {
      deepest = Math.min(deepest, seaHeight(x, z, 7, 15));
      assert.ok(wakeSurfaceHeight > 0 && wakeSurfaceHeight < .05);
    }
  assert.ok(deepest < -.1);
  assert.ok(deepest + wakeSurfaceHeight < 0, "adding physical trough height would hide the foam");
});


test('paused water still applies a newly selected night environment immediately', () => {
  const state = createBayWaterState({ wind: 4, cloud: .05 }, 1);
  state.time.value = 12;
  advanceBayWaterState(state, .016, false, { wind: 8, cloud: .92 }, 0);
  assert.equal(state.time.value, 12);
  assert.equal(state.daylight.value, 0);
  assert.equal(state.cloud.value, .92);
  assert.equal(state.wind.value, 8 / 15);
});
