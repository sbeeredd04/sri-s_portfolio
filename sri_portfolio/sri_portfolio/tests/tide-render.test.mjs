import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import {
  renderClock,
  renderMeter,
  renderPasses,
} from "../app/lib/tide-render.mjs";

test("Demand clock sleeps offscreen or paused, wakes immediately and keeps exactly one idle timer", () => {
  let now = 0,
    requests = 0;
  const timers = new Map();
  const clock = renderClock(() => requests++, {
    performance: { now: () => now },
    setTimeout(fn, delay) {
      timers.set(fn, now + delay);
      return fn;
    },
    clearTimeout(fn) {
      timers.delete(fn);
    },
  });
  clock.wake();
  assert.equal(requests, 1);
  assert.equal(clock.schedule(true, false, false, false), null);
  assert.equal(requests, 2);
  now += 800;
  assert.equal(clock.schedule(true, false, false, false), 30);
  assert.equal(timers.size, 1);
  const [run] = timers.keys();
  now = [...timers.values()][0] + 7;
  timers.delete(run);
  run();
  assert.equal(requests, 3);
  assert.equal(clock.schedule(true, false, false, true), 20);
  assert.equal(clock.schedule(true, false, true, false), 8);
  assert.equal(timers.size, 1);
  clock.wake();
  assert.equal(timers.size, 0);
  assert.equal(requests, 4);
  now += 1000;
  assert.equal(clock.schedule(true, true, false, true), null);
  assert.equal(requests, 5);
  now += 1000;
  clock.schedule(true, false, false, false);
  assert.equal(timers.size, 1);
  assert.equal(clock.schedule(false, false, false, false), null);
  assert.equal(timers.size, 0);
  assert.equal(requests, 5);
  clock.stop();
});

function meter() {
  const read = renderMeter();
  const data = {
    delta: 1 / 60,
    active: true,
    idleFps: null,
    view: "walk",
    economy: false,
    dpr: 1.5,
    width: 1280,
    height: 800,
    native: 2,
    desktop: true,
    render: { calls: 112, triangles: 543210 },
    sample: { current: null },
  };
  function frames(count, props = {}) {
    Object.assign(data, props);
    for (let n = 0; n < count; n++) data.dpr = read(data);
    return data.dpr;
  }
  return { data, frames };
}

test("Measurements report real idle cadence, separating input, pause and camera changes", () => {
  const { data, frames } = meter();
  frames(90, { idleFps: 30, delta: 1 / 30 });
  assert.deepEqual(data.sample.current, {
    idleFps: 30,
    dpr: 1.875,
    view: "walk",
    fps: 30,
    draws: 112,
    triangles: 543210,
  });
  frames(3, { delta: 10, active: false });
  frames(130, { delta: 1 / 60, active: true, idleFps: null, view: "desk" });
  assert.equal(data.sample.current.fps, 60);
  assert.equal(data.sample.current.idleFps, null);
  assert.equal(data.sample.current.view, "desk");
  assert.equal(data.dpr, 1.5);
});

test("Slow movement retains its own budget and a settled view recovers detail", () => {
  const { frames } = meter();
  assert.equal(frames(8, { delta: 1 / 21 }), 1.5);
  const lower = frames(10);
  assert.ok(lower < 1.2 && lower >= 0.8);
  assert.equal(frames(240, { delta: 1 / 25, idleFps: 30 }), 1.875);
  assert.equal(frames(60, { delta: 1 / 8, idleFps: 8 }), 1.875);
  assert.equal(frames(1, { delta: 1 / 60, idleFps: null }), lower);
  assert.ok(frames(130, { delta: 1 / 60, idleFps: null }) > lower);
});

test("Economy caps all canvases and restores the previous ratio when switched off", () => {
  const { frames } = meter();
  assert.equal(frames(3, { economy: true }), 1);
  assert.equal(frames(300), 1);
  assert.equal(frames(2, { economy: false }), 1.5);
  for (const economy of [false, true]) {
    const width = 3840,
      height = 2160;
    const dpr = frames(1, { width, height, economy });
    assert.equal(
      Math.round(width * height * dpr * dpr),
      economy ? 1600000 : 2600000,
    );
  }
});

function passes() {
  const refresh = renderPasses();
  const world = {
    avatar: { visible: true, position: new Vector3(0, 0, 19) },
    entrance: { leaves: [{ position: { x: 0 } }] },
    deck: { film: { visible: false, userData: { dirty: false } } },
    sun: { shadow: { needsUpdate: false } },
  };
  const camera = new PerspectiveCamera(58, 1.6, 0.045, 550);
  camera.position.set(0, 2, 22);
  camera.lookAt(0, 0, 0);
  const options = { view: "walk", explore: true, still: false, economy: false };
  const film = world.deck.film,
    shadow = world.sun.shadow;
  function draw(fps = 60) {
    camera.updateMatrixWorld();
    film.userData.dirty = shadow.needsUpdate = false;
    return refresh(world, camera, "home", options, 1 / fps);
  }
  return { camera, film, shadow, draw, world, options };
}

test("At 60 Hz the extra scene passes have independent schedules and settle after the final movement", () => {
  for (const economy of [false, true]) {
    const { camera, film, shadow, draw, options, world } = passes();
    options.economy = economy;
    draw();
    assert.ok(film.visible && film.userData.dirty && shadow.needsUpdate);
    let wet = 0,
      sun = 0;
    for (let i = 0; i < 120; i++) {
      camera.position.z -= 0.04;
      world.avatar.position.z -= 0.04;
      assert.ok(draw());
      wet += Number(film.userData.dirty);
      sun += Number(shadow.needsUpdate);
    }
    assert.ok(wet >= (economy ? 14 : 28) && wet <= (economy ? 20 : 40), wet);
    assert.equal(sun, economy ? 30 : 60);
    camera.position.z -= 0.04;
    world.avatar.position.z -= 0.04;
    draw();
    wet = Number(film.userData.dirty);
    sun = Number(shadow.needsUpdate);
    for (let i = 0; i < 24; i++) {
      draw();
      wet += Number(film.userData.dirty);
      sun += Number(shadow.needsUpdate);
    }
    assert.ok(wet >= 1 && wet <= 2);
    assert.equal(sun, 1);
  }
});

test("A sustained slow crossing reduces both auxiliary passes and recovers after normal frame times", () => {
  const { camera, world, shadow, film, draw } = passes();
  function cross(fps, count) {
    let shadows = 0,
      mirrors = 0;
    for (let i = 0; i < count; i++) {
      camera.position.z -= 0.018;
      world.avatar.position.z -= 0.018;
      draw(fps);
      if (shadow.needsUpdate) shadows++;
      if (film.userData.dirty) mirrors++;
    }
    return { shadows, mirrors };
  }
  cross(24, 10);
  const slow = cross(24, 24);
  assert.ok(slow.shadows <= 15 && slow.mirrors <= 10);
  cross(60, 140);
  const recovered = cross(60, 60);
  assert.equal(recovered.shadows, 30);
  assert.ok(recovered.mirrors > 10);
});

test("The reflector is culled when looking away from all paving and refreshes on re-entry", () => {
  const { camera, film, draw, options, world } = passes();
  draw();
  camera.lookAt(0, 120, 22);
  draw();
  assert.equal(film.visible, false);
  camera.lookAt(0, 0, 0);
  draw();
  assert.ok(film.visible && film.userData.dirty);
  options.view = "desk";
  world.avatar.visible = false;
  draw();
  assert.equal(film.visible, false);
  options.view = "world";
  draw();
  assert.equal(film.visible, false);
});

test("Stationary Fieldnotes sharpens on Retina and supersamples a standard laptop", () => {
  const { frames } = meter();
  const idle = { idleFps: 30, delta: 1 / 30 };
  const low = frames(20, {
    width: 840,
    height: 980,
    desktop: false,
    view: "scroll",
    delta: 1 / 21,
  });
  assert.ok(low < 1.1);
  assert.equal(frames(4, idle), low);
  assert.equal(frames(420), 2);
  assert.equal(frames(100, { idleFps: null, delta: 1 / 60 }), low);
  assert.equal(frames(420, idle), 2);
  assert.equal(frames(100, { width: 926, height: 900, native: 1 }), 2);
  assert.equal(frames(130, { active: false }), 2);
  assert.equal(frames(90, { active: true, economy: true }), 1);
  assert.equal(frames(90, { economy: false }), 2);
  assert.equal(frames(1, { idleFps: null }), 1);
});
test("Idle budget yields to sustained GPU pressure without continually retrying", () => {
  const { frames } = meter();
  const idle = { idleFps: 30, delta: 1 / 30 };
  assert.equal(frames(90, idle), 1.875);
  const budget = frames(160, { delta: 1 / 19 });
  assert.ok(budget >= 1 && budget < 1.875);
  assert.equal(frames(90, idle), budget);
  frames(60, { idleFps: null, delta: 1 / 60 });
  assert.equal(frames(90, idle), budget);
  assert.equal(frames(90, { width: 390, height: 844, native: 3 }), 2.5);
  const big = frames(90, { width: 3840, height: 2160 });
  assert.equal(Math.round(big * big * 3840 * 2160), 3600000);
});

test("A menu wake keeps detail until the camera or character moves", () => {
  const { frames } = meter();
  assert.equal(frames(90, { idleFps: 30, delta: 1 / 30 }), 1.875);
  assert.equal(frames(20, { active: false }), 1.875);
  assert.equal(
    frames(40, { active: true, idleFps: null, moving: false, delta: 1 / 60 }),
    1.875,
  );
  assert.equal(frames(1, { moving: true }), 1.5);
});

test("Motion timing keeps slow frames, excludes rests and expires old samples", () => {
  const { data, frames } = meter();
  frames(110, { delta: 1 / 50, moving: true });
  frames(20, { delta: 0.08 });
  frames(110, { delta: 1 / 50 });
  frames(100, { idleFps: 30, moving: false, delta: 1 / 30 });
  assert.equal(data.sample.current.motion.p95, 80);
  assert.equal(data.sample.current.motion.seconds, 6);
  frames(2, { delta: 5, active: false });
  frames(3850, { delta: 1 / 60, active: true, moving: true, idleFps: null });
  assert.deepEqual(data.sample.current.motion, {
    seconds: 60,
    fps: 60,
    p95: 17,
    p99: 17,
  });
  frames(90, { studio: true, moving: false, idleFps: 30, delta: 1 / 30 });
  assert.equal(data.sample.current.motion, undefined);
});

test("Persistent misses at 41 fps reduce motion cost without a resize loop", () => {
  const { frames } = meter();
  assert.equal(frames(70, { delta: 1 / 41 }), 1.5);
  const adjusted = frames(20);
  assert.ok(adjusted < 1.4 && adjusted > 1);
  assert.equal(frames(356, { delta: 1 / 60 }), adjusted);
  assert.ok(frames(150) > adjusted);
  assert.equal(frames(400), 1.85);
  // A boost of 0.025 at rest should not reallocate every target twice.
  assert.equal(frames(120, { idleFps: 30, delta: 1 / 30 }), 1.85);
  assert.equal(frames(1, { idleFps: null, delta: 1 / 60 }), 1.85);
});

test("Isolated hitches count toward the tail but do not drop resolution", () => {
  const { data, frames } = meter();
  frames(16);
  assert.equal(frames(1, { delta: 0.49 }), 1.5);
  frames(84, { delta: 1 / 60 });
  assert.equal(data.dpr, 1.5);
  assert.equal(data.sample.current.motion.p95, 17);
  assert.equal(data.sample.current.motion.p99, 490);
});
