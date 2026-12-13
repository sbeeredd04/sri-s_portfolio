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
  frames(70, { idleFps: 30, delta: 1 / 30 });
  assert.deepEqual(data.sample.current, {
    idleFps: 30,
    dpr: 1.5,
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

test("Sustained pressure cuts resolution before the first reading, while paced idle holds image detail", () => {
  const { frames } = meter();
  assert.equal(frames(8, { delta: 1 / 21 }), 1.5);
  const lower = frames(10);
  assert.ok(lower < 1.2 && lower >= 0.8);
  assert.equal(frames(240, { delta: 1 / 25, idleFps: 30 }), lower);
  assert.equal(frames(60, { delta: 1 / 8, idleFps: 8 }), lower);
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
