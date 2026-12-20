import { flightLength } from "../app/lib/tide-arrival.mjs";
import { before, test } from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { readFile } from "node:fs/promises";
import {
  AnimationClip,
  Box3,
  Frustum,
  Group,
  Matrix4,
  PerspectiveCamera,
  Raycaster,
  ShaderLib,
  Texture,
  Triangle,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { wayfinding } from "../app/lib/tide-trail.mjs";
import { tideDriver } from "../app/lib/tide-driver.mjs";
import { coastalLeaves, sedgeClearance } from "../app/lib/tide-lighting.mjs";
import {
  bridges,
  islands,
  globalPoint,
  localPoint,
} from "../app/lib/tide-survey.mjs";
import { deskReader, writingPoint } from "../app/lib/tide-places.mjs";
import { stops } from "../app/lib/tide-stops.mjs";
import { plans, rails, walls } from "../app/lib/tide-plan.mjs";
import { BODY_RADIUS } from "../app/lib/night-walk.mjs";
import {
  displayPoint,
  printDepth,
  quarterScreens,
} from "../app/lib/tide-quarters.mjs";

before(async () => R.init());

function rig(t, width, height, studioDisplay) {
  const camera = new PerspectiveCamera(58, width / height, 0.045, 720);
  const stick = { current: { x: 0, d: 0 } };
  const avatar = new Group();
  avatar.name = "NightWalker";
  const head = new Group();
  head.name = "Human_HeadAndNeck";
  head.morphTargetDictionary = { Blink: 0 };
  head.morphTargetInfluences = [0];
  avatar.add(head);
  avatar.userData.metresPerSecond = 1.44;
  const ctl = {
    sequence: 0,
    place: "home",
    id: "home",
    mode: "walk",
    view: "walk",
    progress: 0,
    pins: {},
    held: new Set(),
    taps: new Map(),
    location(id, zone) {
      this.place = id;
      this.zone = zone;
    },
    nearby(stop) {
      this.near = stop;
    },
  };
  const driver = tideDriver({
    studioDisplay,
    R,
    camera,
    avatar,
    ctl,
    shadow: new Group(),
    assets: {
      animations: ["Idle", "Walk"].map(
        (name) => new AnimationClip(name, 1, []),
      ),
    },
    stick,
    gl: {
      domElement: {
        clientWidth: width,
        getBoundingClientRect: () => ({ left: 0, top: 0, width, height }),
      },
    },
  });
  t.after(() => driver.dispose());
  const thresholds = new Set();
  function frame(explore = true, paused = false, still = false, dt = 1 / 60) {
    const { body, place, elapsed } = driver.frame(dt, {
      active: true,
      explore,
      paused,
      still,
    });
    const eye = camera.position.toArray();
    assert.ok(
      [
        ...eye,
        ...camera.matrixWorld.elements,
        ...camera.projectionMatrix.elements,
        ...camera.projectionMatrixInverse.elements,
        camera.fov,
        body.x,
        body.z,
        body.yaw,
        body.speed,
        elapsed,
      ].every(Number.isFinite),
    );
    // Check the lens centre with 8 cm to spare inside the four-metre opening.
    // Each entrance faces its island's own +Z direction.
    for (const site of islands) {
      const [x, y, z] = localPoint(site, eye);
      if (y > 3.3 || z < 7.38 || z > 8.05 || Math.abs(x) > 12) continue;
      assert.ok(
        Math.abs(x) < 1.92,
        `${site.id}: camera enters jamb at ${[x, y, z]}`,
      );
      thresholds.add(site.id);
    }
    return { body, place };
  }
  function setView(id, view, stop, reset = false) {
    ctl.held.clear();
    Object.assign(ctl, {
      id,
      place: id,
      view,
      mode: view,
      stop,
      reset,
      sequence: ctl.sequence + 1,
    });
  }
  return { camera, avatar, ctl, stick, frame, setView, thresholds, driver };
}

for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  test(`driver ${width}px: Rapier walk, pause, entry and reverse through all four doors`, (t) => {
    const { ctl, frame, setView, thresholds } = rig(t, width, height);
    for (const site of islands) {
      setView(site.id, "walk", undefined, true);
      const point = (paused) => {
        const { body } = frame(true, paused);
        const [x, , z] = localPoint(site, [body.x, 0, body.z]);
        assert.ok(Math.abs(x) < 0.015);
        for (const [l, r, b, f] of walls) {
          const gap = Math.hypot(
            Math.max(0, l - body.x, body.x - r),
            Math.max(0, b - body.z, body.z - f),
          );
          assert.ok(
            gap >= BODY_RADIUS - 0.001,
            `${site.id} capsule clips ${[l, r, b, f]}`,
          );
        }
        return z;
      };
      let z = point(false);
      assert.ok(z > 10);
      ctl.held.add("w");
      ctl.held.add("shift");
      for (let i = 0; i < 300 && z > 1.55; i++) z = point(false);
      assert.ok(z < 1.6);
      assert.equal(ctl.zone, "inside");
      assert.equal(point(true), z);
      ctl.held.delete("w");
      ctl.held.add("s");
      for (let i = 0; i < 180 && z < 10; i++) z = point(false);
      assert.ok(z >= 10);
      assert.equal(ctl.zone, "landing");
    }
    assert.deepEqual(thresholds, new Set(islands.map((i) => i.id)));
  });
  test(`driver ${width}px: a lateral approach hits the jamb and the boom retracts`, (t) => {
    const { camera, avatar, ctl, frame, setView } = rig(t, width, height);
    for (const site of islands) {
      setView(site.id, "walk", undefined, true);
      const step = () => {
        const { body } = frame();
        return localPoint(site, [body.x, 0, body.z]);
      };
      ctl.held.add("w");
      ctl.held.add("shift");
      // Reach the terrace before strafing off the narrow approach bridge.
      for (let i = 0; i < 140; i++) {
        if (step()[2] <= 11.55) break;
      }
      ctl.held.delete("w");
      ctl.held.add("arrowright");
      for (let i = 0; i < 38; i++) step();
      ctl.held.delete("arrowright");
      ctl.held.add("w");
      for (let i = 0; i < 67; i++) step();
      const [x, , z] = step();
      assert.ok(x > 2 + BODY_RADIUS && x < 3.6);
      const jamb = plans[site.id].blockers.find(
        ([a, b, , f]) => x >= a && x <= b && f >= 8,
      );
      assert.ok(jamb);
      assert.ok(Math.abs(z - jamb[3] - BODY_RADIUS) < 0.03);
      ctl.held.clear();
      ctl.look(Math.PI / 0.004, 0);
      step();
      assert.equal(avatar.visible, false);
      assert.ok(localPoint(site, camera.position.toArray())[2] > jamb[3]);
    }
  });
  test(`driver ${width}px: every exhibit returns to its stand and restores the walking lens`, (t) => {
    const { camera, avatar, ctl, frame, setView } = rig(t, width, height);
    for (const site of islands)
      for (const stop of stops[site.id]) {
        setView(site.id, "desk", stop.id);
        for (let i = 0; i < 66; i++) frame();
        assert.equal(avatar.visible, false);
        assert.equal(camera.view.enabled, true);
        ctl.look(100, -20);
        ctl.zoom(135);
        frame();
        setView(site.id, "walk");
        const { body, place } = frame();
        const [x, , z] = globalPoint(site, [stop.stand[0], 0, stop.stand[1]]);
        assert.equal(place.id, site.id);
        assert.equal(ctl.near, stop.id);
        assert.equal(body.speed, 0);
        assert.ok(Math.hypot(body.x - x, body.z - z) < 0.001);
        assert.equal(camera.view.enabled, false);
        assert.ok(avatar.visible);
      }
  });
  test(`driver ${width}px: continuous scroll clears every glazed threshold in both directions`, (t) => {
    const { ctl, frame, thresholds } = rig(t, width, height);
    for (const forward of [true, false]) {
      thresholds.clear();
      for (let i = 0; i <= 720; i++) {
        ctl.progress = forward ? i / 240 : 3 - i / 240;
        frame(false);
      }
      for (let i = 0; i < 60; i++) frame(false);
      assert.deepEqual(thresholds, new Set(islands.map((i) => i.id)));
      assert.equal(ctl.place, forward ? "fieldnotes" : "home");
    }
  });
}

import { nextHighlight, tour } from "../app/lib/tide-tour.mjs";
for (const [width, height, fps] of [
  [1280, 800, 60],
  [390, 844, 20],
]) {
  test(`Guided crossings at ${fps} fps keep the walker in view through doorways and bends`, (t) => {
    const { ctl, frame, setView, camera, avatar } = rig(t, width, height);
    let arrived;
    ctl.arrived = (stop) => {
      arrived = stop;
      ctl.guide = null;
    };
    const previous = new Vector3();
    let stop = tour[0];
    for (let leg = 0; leg < islands.length; leg++) {
      setView(stop.place, "desk", stop.id);
      frame();
      setView(stop.place, "walk");
      stop = nextHighlight(stop.place, stop.id);
      ctl.guide = stop;
      if (width === 390) ctl.held.add("shift");
      let fov;
      for (let i = 0; i < 40 * fps && arrived !== stop; i++) {
        frame(true, false, false, 1 / fps);
        assert.ok(
          avatar.visible,
          `walker lost approaching ${stop.place}/${stop.id}`,
        );
        if (i) {
          // A jamb used to throw the eye nearly five metres and widen the
          // lens 15 degrees in a single frame, then reverse on the next.
          assert.ok(camera.position.distanceTo(previous) < 34 / fps);
          assert.ok(Math.abs(camera.fov - fov) < 190 / fps);
        }
        previous.copy(camera.position);
        fov = camera.fov;
      }
      assert.equal(arrived, stop);
    }
  });
}

test("Automatic walk reaches each stop, halts when paused and yields to manual input", (t) => {
  const { ctl, frame, setView } = rig(t, 1280, 800);
  let at, detour;
  ctl.arrived = (s) => {
    at = s;
    ctl.guide = null;
  };
  ctl.detour = () => {
    detour = true;
    ctl.guide = null;
  };
  for (const stop of tour) {
    setView(ctl.place, "walk");
    ctl.guide = stop;
    const start = frame().body;
    const pos = [start.x, start.z];
    for (let j = 0; j < 4; j++) frame(true, true);
    assert.deepEqual([start.x, start.z], pos);
    for (let i = 0; i < 4200 && at !== stop && !detour; i++) frame();
    assert.equal(at, stop, stop.id + " " + JSON.stringify([start.x, start.z]));
    setView(stop.place, "desk", stop.id);
    frame();
  }
  setView(ctl.place, "walk");
  ctl.guide = tour[0];
  frame();
  ctl.held.add("d");
  frame();
  assert.equal(detour, true);
});

test("The city inspector keeps both decoded skyline crowns clear of the header and reading sheet", async (t) => {
  const { readFile } = await import("node:fs/promises");
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const { MeshoptDecoder } = await import("meshoptimizer");
  const { Texture, Vector3 } = await import("three");
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "geometry_only" };
  });
  const bytes = await readFile(
    new URL("../public/tide/bay.glb", import.meta.url),
  );
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  scene.updateMatrixWorld(true);
  const crowns = [[], []];
  for (const name of ["Downtown_glass", "Beacon_red", "Crown_lights"]) {
    const mesh = scene.getObjectByName(name);
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const p = new Vector3()
        .fromBufferAttribute(position, i)
        .applyMatrix4(mesh.matrixWorld);
      if (p.y > 36 && Math.hypot(p.x - 30, p.z + 72) < 6) crowns[0].push(p);
      if (p.y > 42 && Math.hypot(p.x - 61, p.z + 64) < 6) crowns[1].push(p);
    }
  }
  assert.ok(crowns.every((c) => c.length > 8));
  for (const [width, height] of [
    [1166, 766],
    [1440, 900],
    [768, 1024],
    [390, 844],
    [375, 667],
    [834, 390],
  ]) {
    const { ctl, camera, setView, frame } = rig(t, width, height);
    setView("home", "desk", "vista");
    ctl.item = 1;
    frame();
    for (const group of crowns)
      for (const p of group) {
        const pt = p.clone().project(camera);
        const x = width * (pt.x + 1) * 0.5,
          y = height * (1 - pt.y) * 0.5;
        const left = width > 760 ? 315 : width * 0.07;
        const top =
          height < 500
            ? 94
            : width > 760
              ? Math.min(106, height * 0.12) + 58
              : 130;
        assert.ok(
          x > left &&
            x < width * 0.94 &&
            y > top &&
            y < height * (width > 760 ? 0.68 : 0.57) &&
            Math.abs(pt.z) < 1,
          `${width}×${height} skyline near (${x.toFixed(1)}, ${y.toFixed(1)})`,
        );
      }
  }
});

test("Forward from each desk leaves the exhibit through its aisle, with deliberate looks retained", (t) => {
  const { ctl, frame, setView } = rig(t, 1280, 800);
  for (const site of islands) {
    setView(site.id, "desk", "desk");
    const { body } = frame();
    const { x, z, yaw } = body;
    setView(site.id, "walk");
    ctl.held.add("w");
    // Cover the same aisle distance at the new walking pace.
    for (let i = 0; i < 45; i++) frame();
    assert.ok(
      (body.x - x) * Math.sin(yaw) + (body.z - z) * Math.cos(yaw) > 0.7,
      site.id,
    );
    setView(site.id, "desk", "desk");
    frame();
    ctl.look(112, 0);
    setView(site.id, "walk");
    ctl.held.add("w");
    frame();
    assert.ok(Math.abs(body.yaw - yaw + 112 * 0.0052) < 1e-6);
  }
});

test("Guided turns are rate limited and a drag or quick key tap retakes control", (t) => {
  const { ctl, frame, setView } = rig(t, 1280, 800);
  let detours = 0;
  ctl.detour = () => {
    detours++;
    ctl.guide = null;
  };
  setView("home", "desk", "desk");
  frame();
  setView("home", "walk");
  ctl.guide = tour[1];
  const { body } = frame();
  let previous = body.yaw;
  for (let i = 0; i < 180; i++) {
    frame();
    assert.ok(Math.abs(previous - body.yaw) < 0.053);
    previous = body.yaw;
  }
  assert.ok(ctl.trail?.length);
  ctl.look(30, -11);
  const { yaw, pitch } = body;
  for (let i = 0; i < 90; i++) frame();
  assert.equal(detours, 1);
  assert.equal(ctl.trail, null);
  assert.equal(body.target, null);
  assert.equal(body.pitch, pitch);
  assert.equal(body.yaw, yaw);
  ctl.guide = tour[1];
  frame();
  ctl.taps.set("s", 0.1);
  frame();
  assert.equal(detours, 2);
  assert.equal(ctl.trail, null);
});

test("The shoulder boom clears the actual doorway and stays between rails and transoms at maximum zoom out", (t) => {
  const { camera, ctl, frame, setView, avatar } = rig(t, 1280, 800);
  setView("home", "walk", undefined, true);
  const { body } = frame();
  Object.assign(body, { x: 0, z: 4.2 });
  frame();
  assert.ok(camera.position.z < 7.38, camera.position.toArray().join(","));
  ctl.zoom(900);
  for (const pitch of [-0.206, 0.78]) {
    ctl.look(0, (pitch - body.pitch) / 0.0038);
    for (let i = 0; i < 90; i++) {
      frame();
      assert.ok(camera.position.y > 1.3 && camera.position.y < 3);
    }
    assert.ok(avatar.visible);
  }
  ctl.look(0, 200);
  frame();
  assert.ok(!avatar.visible);
  assert.ok(body.pitch > 1.2);
});

test("Coffee opens on the street, clears a previous drag at the counter and returns to its stand", (t) => {
  const coffee = stops.home.find((s) => s.id === "coffee");
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ]) {
    const { ctl, camera, frame, setView } = rig(t, w, h);
    ctl.item = 0;
    setView("home", "desk", coffee.id);
    for (let k = 0; k < 90; k++) frame();
    const street = camera.position.clone();
    assert.ok(
      street.distanceTo(street.clone().fromArray(coffee.promenade.eye)) < 0.002,
    );
    for (const sign of [
      [17.45, 2.657, 7.196],
      [34, 3.436, 6.786],
    ]) {
      const p = street.clone().fromArray(sign).project(camera);
      assert.ok(
        Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.55,
        JSON.stringify({ w, h, sign, p }),
      );
    }
    ctl.look(310, 45);
    frame();
    ctl.item = 1;
    frame();
    const forward = camera.getWorldDirection(street.clone());
    assert.ok(forward.z < -0.98 && Math.abs(forward.x) < 0.01);
    setView("home", "walk");
    const { body } = frame();
    assert.ok(
      Math.hypot(body.x - coffee.stand[0], body.z - coffee.stand[1]) < 0.01,
    );
  }
});

test("Zoom from a normal walk frames the head without entering first person, then resets", (t) => {
  for (const [w, h] of [
    [1280, 800],
    [390, 844],
  ]) {
    const { avatar, camera, setView, ctl, frame } = rig(t, w, h);
    setView("home", "walk", undefined, true);
    for (let i = 0; i < 90; i++) frame();
    ctl.center();
    ctl.zoom(-2000);
    for (let i = 0; i < 90; i++) frame();
    assert.ok(avatar.visible);
    const screenY = (y) => {
      const p = avatar.position.clone();
      p.y = y;
      return (1 - p.project(camera).y) * 0.5;
    };
    assert.ok(screenY(1.83) > 0.16 && screenY(1.42) < 0.8);
    assert.ok(screenY(1.42) - screenY(1.83) > 0.24);
    ctl.center();
    for (let i = 0; i < 90; i++) frame();
    assert.ok(screenY(1.42) - screenY(1.83) < 0.1);
  }
});

test("The eyelid clock freezes with the world, rests open with reduced motion and completes a blink", (t) => {
  const { avatar, frame, setView } = rig(t, 1280, 800);
  const value = () =>
    avatar.getObjectByName("Human_HeadAndNeck").morphTargetInfluences[0];
  setView("home", "walk", undefined, true);
  for (let i = 0; i < 300 && value() < 0.99; i++) frame();
  const closed = value();
  assert.ok(closed >= 0.99);
  for (let i = 0; i < 40; i++) frame(true, true);
  assert.equal(value(), closed);
  frame(true, false, true);
  assert.equal(value(), 0);
  for (let i = 0; i < 9; i++) frame();
  assert.equal(value(), 0);
});

test("The actual trail stays clear of the walker and the tour controls on the Foundry bridge", (t) => {
  const trail = wayfinding();
  t.after(() => trail.dispose());
  for (const [w, h] of [
    [960, 620],
    [390, 844],
  ])
    for (const first of [false, true]) {
      const { ctl, camera, avatar, frame, setView } = rig(t, w, h);
      setView("foundry", "desk", "systems");
      frame();
      setView("foundry", "walk");
      ctl.firstPerson = first;
      ctl.guide = tour.find(
        (stop) => stop.place === "after-hours" && stop.id === "desk",
      );
      let samples = 0;
      for (let i = 0; i < 4100; i++) {
        const { body } = frame();
        if (body.z > 25) break;
        if (i % 20 || body.z < -12 || Math.abs(body.x + 66) > 1) continue;
        trail.update(body, ctl.trail);
        const { position, route } = trail.group.geometry.attributes;
        // Midline of the first rendered strip, four metres ahead.
        const a = new Vector3()
          .fromBufferAttribute(position, 0)
          .lerp(new Vector3().fromBufferAttribute(position, 1), 0.5);
        const b = new Vector3()
          .fromBufferAttribute(position, 2)
          .lerp(new Vector3().fromBufferAttribute(position, 3), 0.5);
        assert.ok(route.getW(2) > 4);
        const lane = a.lerp(b, 4 / route.getW(2)).project(camera);
        const x = ((1 + lane.x) * w) / 2;
        const y = ((1 - lane.y) * h) / 2;
        assert.ok(
          lane.z < 1 &&
            lane.z > 0 &&
            x > w * 0.2 &&
            x < w * 0.8 &&
            y > h * 0.38 &&
            y < h * 0.85,
          "offscreen at " + [x, y, w, h],
        );
        assert.equal(avatar.visible, !first);
        if (!first) {
          // Project the 74 cm envelope of the swinging coat across the
          // walker’s height. The sightline must clear it with room to spare.
          const extent = [];
          for (const dx of [-0.37, 0.37])
            for (const dz of [-0.33, 0.33])
              for (const height of [0, 1.85]) {
                const p = new Vector3(body.x + dx, height, body.z + dz).project(
                  camera,
                );
                extent.push(((1 + p.x) * w) / 2);
              }
          assert.ok(
            x > Math.max(...extent) + 3 || x < Math.min(...extent) - 3,
            "hidden at " +
              [x, y, w, h, Math.min(...extent), Math.max(...extent)],
          );
        }
        samples++;
      }
      assert.ok(samples > 24);
    }
});

test("A ground tap around the Foundry jamb lights the surveyed path and a new input cancels it", (t) => {
  const { camera, ctl, frame, setView } = rig(t, 1280, 800);
  const states = [];
  ctl.tapWalking = (active) => states.push(active);
  const site = islands.find((i) => i.id === "foundry");
  setView(site.id, "walk", undefined, true);
  frame();
  ctl.center();
  for (let i = 0; i < 100; i++) frame();
  const goal = new Vector3(...globalPoint(site, [6, 0, 2]));
  const screen = goal.clone().project(camera);
  assert.ok(Math.abs(screen.x) < 1 && Math.abs(screen.y) < 1);
  const click = () => ctl.tap((1 + screen.x) * 640, (1 - screen.y) * 400);
  click();
  click();
  assert.deepEqual(states, [true]);
  ctl.cancelWalk();
  ctl.cancelWalk();
  assert.deepEqual(states, [true, false]);
  click();
  frame();
  assert.ok(ctl.trail?.length > 1);
  frame(true, true);
  assert.deepEqual(states, [true, false, true]);
  ctl.taps.set("d", 0.1);
  frame();
  assert.equal(ctl.trail, null);
  assert.deepEqual(states, [true, false, true, false]);
  ctl.taps.clear();
  setView(site.id, "walk", undefined, true);
  const walker = frame().body;
  ctl.center();
  for (let i = 0; i < 100; i++) frame();
  click();
  frame();
  assert.ok(ctl.trail?.length > 1);
  for (let i = 0; i < 520 && ctl.trail; i++) {
    frame();
    const [x, , z] = localPoint(site, [walker.x, 0, walker.z]);
    if (z > 7.38 && z < 8) assert.ok(Math.abs(x) < 2 - BODY_RADIUS);
  }
  assert.equal(ctl.trail, null);
  assert.ok(Math.hypot(walker.x - goal.x, walker.z - goal.z) < 0.29);
  assert.deepEqual(states, [true, false, true, false, true, false]);
});

test("Stopping a tap walk or replacing it with a tour clears only the active route", (t) => {
  const { camera, ctl, frame, setView } = rig(t, 390, 844);
  const states = [];
  let detours = 0;
  ctl.tapWalking = (active) => states.push(active);
  ctl.detour = () => {
    detours++;
    ctl.guide = null;
  };
  setView("home", "walk", undefined, true);
  const { body } = frame();
  ctl.center();
  const walk = () => {
    const pt = new Vector3(0, 0, 11).project(camera);
    ctl.tap((1 + pt.x) * 195, (1 - pt.y) * 422);
    frame();
  };
  walk();
  assert.ok(ctl.trail?.length);
  ctl.cancelWalk();
  assert.equal(body.target, null);
  assert.equal(ctl.trail, null);
  assert.equal(ctl.place, "home");
  assert.equal(detours, 0);
  walk();
  ctl.guide = tour[1];
  frame();
  assert.ok(ctl.trail?.length);
  assert.deepEqual(states, [true, false, true, false]);
  ctl.cancelWalk();
  assert.equal(detours, 1);
  assert.equal(ctl.trail, null);
  walk();
  setView("home", "world");
  frame();
  assert.equal(ctl.trail, null);
  assert.deepEqual(states, [true, false, true, false, true, false]);
});

test("The sprint lens holds the walker clear of the dock on wide, square and tall screens", (t) => {
  for (const [w, h, minimumHeight] of [
    [1440, 900, 0.29],
    [1024, 1024, 0.25],
    [390, 844, 0.32],
  ]) {
    const { camera, ctl, frame, setView, avatar } = rig(t, w, h);
    setView("home", "walk", undefined, true);
    frame();
    ctl.center();
    for (let i = 0; i < 90; i++) frame();
    const screen = (y) =>
      (1 - avatar.position.clone().setY(y).project(camera).y) * 0.5;
    const check = () => {
      assert.ok(avatar.visible);
      const feet = screen(0);
      assert.ok(feet < 0.81, `controls cover the boots at ${w}px`);
      assert.ok(
        feet - screen(1.83) > minimumHeight,
        `walker too small at ${w}px`,
      );
    };
    check();
    const initial = camera.fov;
    ctl.held.add("w");
    ctl.held.add("shift");
    for (let i = 0; i < 90; i++) {
      const last = camera.fov;
      frame();
      assert.ok(Math.abs(camera.fov - last) < 0.3, "sprint zoom pulse");
      check();
    }
    assert.ok(camera.fov > initial + 2);
    ctl.held.clear();
    for (let i = 0; i < 90; i++) frame();
    assert.ok(Math.abs(camera.fov - initial) < 0.01);
    check();
  }
});

test("Turning at a sprint inside the Home door compresses and recovers the lens without a jump", (t) => {
  for (const fps of [20, 60, 120]) {
    const { camera, avatar, ctl, frame, setView } = rig(t, 1280, 800);
    setView("home", "walk", undefined, true);
    const step = () => frame(true, false, false, 1 / fps).body;
    const body = step();
    ctl.center();
    for (let i = 0; i < fps; i++) step();
    ctl.held.add("shift");
    ctl.held.add("w");
    // The boom should travel straight through a clear doorway. Previously
    // the front and back corners of each jamb gave it two sharp kicks.
    for (let i = 0; i < 4 * fps && body.z > 7.25; i++) {
      const range = body.range;
      step();
      if (body.z < 9) assert.ok(Math.abs(body.range - range) < 0.1 / fps);
    }
    assert.ok(body.z <= 7.25);
    ctl.held.delete("w");
    ctl.held.add("d");
    const eye = camera.position.clone();
    const rotation = camera.quaternion.clone();
    let changes = 0;
    for (let i = 0; i < fps * 2; i++) {
      const visible = avatar.visible;
      const fov = camera.fov;
      step();
      if (visible !== avatar.visible) changes++;
      assert.ok(eye.distanceTo(camera.position) < 24 / fps, "eye jumps");
      assert.ok(rotation.angleTo(camera.quaternion) < 3.7 / fps, "pitch jumps");
      assert.ok(Math.abs(camera.fov - fov) < 115 / fps, "lens pulses");
      eye.copy(camera.position);
      rotation.copy(camera.quaternion);
    }
    assert.equal(changes, 2, "one tuck and one release");
    assert.ok(avatar.visible);
  }
});

test("Reversing a held sprint turn brakes before the lens follows the opposite key", (t) => {
  const { camera, ctl, frame, setView } = rig(t, 1280, 800);
  setView("home", "walk", undefined, true);
  frame();
  ctl.center();
  const axis = new Vector3();
  const yaw = () => {
    camera.getWorldDirection(axis);
    return Math.atan2(-axis.x, -axis.z);
  };
  ctl.held.add("shift");
  ctl.held.add("w");
  ctl.held.add("d");
  for (let i = 0; i < 98; i++) frame();
  let angle = yaw();
  frame();
  let speed = (yaw() - angle) * 60;
  assert.ok(speed < -1.6);
  ctl.held.delete("d");
  ctl.held.add("a");
  for (let i = 0; i < 36; i++) {
    angle = yaw();
    frame();
    const delta = yaw() - angle;
    const next = Math.atan2(Math.sin(delta), Math.cos(delta)) * 60;
    assert.ok(Math.abs(next - speed) < 0.5, "discontinuous steering");
    speed = next;
  }
  assert.ok(speed > 1.4);
});

test("Running leads a strafe without steering the input axes, and free look takes priority", (t) => {
  for (const still of [false, true]) {
    const { camera, ctl, frame, setView, avatar } = rig(t, 1280, 800);
    setView("foundry", "walk", undefined, true);
    const walk = () => frame(true, false, still).body;
    const body = walk();
    ctl.center();
    for (let i = 0; i < 80; i++) walk();
    const origin = body.x,
      baseFov = camera.fov,
      anchor = body.yaw;
    const angle = () => {
      const axis = camera.getWorldDirection(new Vector3());
      return Math.atan2(-axis.x, -axis.z);
    };
    ctl.held.add("shift");
    ctl.held.add("arrowright");
    let lean = 0;
    for (let i = 0; i < 65; i++) {
      walk();
      lean = Math.max(lean, Math.abs(avatar.rotation.z));
    }
    assert.ok(Math.abs(body.x - origin) < 0.01);
    assert.equal(body.yaw, anchor);
    assert.ok(body.speed > 4.8);
    if (still) {
      assert.ok(Math.abs(angle() - anchor) < 1e-6);
      assert.equal(lean, 0);
      assert.ok(Math.abs(camera.fov - baseFov) < 0.01);
    } else {
      assert.ok(angle() < anchor - 0.3);
      assert.ok(camera.fov > baseFov + 2.5);
      assert.ok(lean > 0.003 && lean < 0.04);
    }
    const before = angle();
    ctl.look(40, 0);
    for (let i = 0; i < 15; i++) walk();
    assert.ok(Math.abs(angle() - before + 0.16) < 1e-6);
    const pose = avatar.rotation.clone(),
      position = camera.position.clone(),
      fov = camera.fov;
    for (let i = 0; i < 12; i++) frame(true, true, true);
    assert.ok(position.distanceTo(camera.position) < 1e-6);
    assert.equal(camera.fov, fov);
    assert.ok(pose.equals(avatar.rotation));
  }
});

test("A straight stick or arrow strafe settles the lens without orbiting the path", (t) => {
  for (const touch of [false, true]) {
    const { camera, ctl, stick, frame, setView } = rig(
      t,
      touch ? 390 : 1280,
      touch ? 844 : 800,
    );
    setView("foundry", "walk", undefined, true);
    const body = frame().body;
    ctl.center();
    for (let j = 0; j < 40; j++) frame();
    const startX = body.x,
      startZ = body.z;
    const forward = () =>
      camera.getWorldDirection(new Vector3()).setY(0).normalize();
    let previous = forward();
    if (touch) stick.current.x = 1;
    else {
      ctl.held.add("shift");
      ctl.held.add("arrowright");
    }
    for (let i = 0; i < 125; i++) {
      frame();
      const look = forward();
      assert.ok(previous.angleTo(look) < 2.51 / 60, "bounded turn rate");
      if (i < 7) assert.ok(look.x < -0.9999, "brief taps leave the lens alone");
      if (i === 35) {
        assert.ok(look.z < -0.28 && look.x < -0.5, "partial follow");
        for (let k = 0; k < 8; k++) frame(true, true);
        assert.ok(look.distanceTo(forward()) < 1e-6, "no yaw during pause");
      }
      if (i > 100) assert.ok(look.z < -0.999, "camera settles");
      assert.ok(Math.abs(body.x - startX) < 0.01, "no curved path");
      previous = look;
    }
    assert.ok(body.z < startZ - 4);
    const z = body.z;
    if (touch) {
      stick.current.x = 0;
      for (let i = 0; i < 24; i++) frame();
      stick.current.d = 1;
    } else {
      ctl.held.delete("arrowright");
      ctl.held.add("w");
    }
    for (let i = 0; i < 20; i++) frame();
    assert.ok(body.z < z - 0.45, "forward now continues down the visible path");
    assert.ok(Math.abs(body.x - startX) < 0.015);
  }
});

test("Held A/D steers feet and chase lens beyond a full turn, then releases cleanly", (t) => {
  for (const fps of [20, 60, 120]) {
    for (const key of ["a", "d"]) {
      const { camera, ctl, frame, setView } = rig(t, 1280, 800);
      setView("foundry", "walk", undefined, true);
      const step = () => frame(true, false, false, 1 / fps).body;
      const body = step();
      ctl.center();
      for (let i = 0; i < fps; i++) step();
      const direction = key === "a" ? 1 : -1;
      const run = key === "d";
      const yaw = () => {
        const axis = camera.getWorldDirection(new Vector3());
        return Math.atan2(-axis.x, -axis.z);
      };
      const diff = (a, b) =>
        direction * Math.atan2(Math.sin(b - a), Math.cos(b - a));
      let lens = yaw(),
        feet = body.angle,
        total = 0;
      const start = new Vector3(body.x, 0, body.z);
      ctl.held.add(key);
      if (run) {
        ctl.held.add("w");
        ctl.held.add("shift");
      }
      for (let i = 0; i < 5 * fps; i++) {
        if (i === fps * 2) {
          const paused = camera.position.clone();
          for (let j = 0; j < 8; j++) frame(true, true);
          assert.ok(paused.distanceTo(camera.position) < 1e-6);
          assert.equal(body.angle, feet);
          if (run) ctl.held.delete("w");
          else ctl.held.add("w");
        }
        step();
        const next = yaw();
        const change = diff(lens, next);
        assert.ok(change >= -1e-6 && change < 2.66 / fps, "bounded chase");
        if (i === 0)
          assert.ok(start.distanceTo(new Vector3(body.x, 0, body.z)) > 0);
        if (i >= fps * 2) {
          const rate = run ? 1.7 : 1.44;
          assert.ok(Math.abs(change * fps - rate) < 0.05, "lens keeps turning");
          assert.ok(
            Math.abs(diff(feet, body.angle) * fps - rate) < 0.05,
            "feet keep turning",
          );
        }
        total += change;
        lens = next;
        feet = body.angle;
      }
      assert.ok(total > Math.PI * 2, "no cap at the original side heading");
      ctl.held.delete(key);
      for (let i = 0; i < fps; i++) step();
      assert.ok(Math.abs(diff(lens, yaw())) < 0.035, "no spin on release");
      // Reverse the same run. Switching hands must not reuse the old
      // direction or its angular velocity, even without a reset.
      ctl.held.add(key === "a" ? "d" : "a");
      for (let i = 0; i < fps; i++) step();
      assert.ok(diff(lens, yaw()) < -0.8, "opposite key reverses the turn");
      ctl.look(20, 0);
      step();
      const manual = yaw();
      for (let i = 0; i < fps; i++) step();
      assert.ok(
        Math.abs(diff(manual, yaw())) < 1e-6,
        "drag overrides a held turn",
      );
    }
  }
});

test("Quick lateral taps, first person, reduced motion and free look never steer the lens", (t) => {
  for (const mode of ["tap", "first", "still", "look"]) {
    const { camera, ctl, frame, setView } = rig(t, 1280, 800);
    setView("foundry", "walk", undefined, true);
    const body = frame().body;
    ctl.center();
    ctl.firstPerson = mode === "first";
    if (mode === "look") ctl.look(30, 0);
    const walk = () => frame(true, false, mode === "still");
    walk();
    const lens = camera.getWorldDirection(new Vector3());
    const origin = body.z;
    if (mode === "tap") ctl.taps.set("d", 0.1);
    else ctl.held.add("d");
    for (let i = 0; i < 60; i++) walk();
    assert.ok(body.z < origin - 0.1, mode + " immediate strafe");
    assert.ok(
      lens.angleTo(camera.getWorldDirection(new Vector3())) < 1e-6,
      mode,
    );
  }
});

test("Sprint, braking and a buffered tap cover the same distance through a frame hitch", (t) => {
  const { ctl, frame, setView } = rig(t, 1280, 800);
  // Each schedule covers one second. The last alternates between a fast
  // frame, an 83 ms hitch, and a fast frame.
  const schedules = [12, 30, 60, 120].map((fps) => Array(fps).fill(1 / fps));
  schedules.push(
    Array.from({ length: 10 }, () => [1 / 120, 1 / 12, 1 / 120]).flat(),
  );
  let baseline;
  for (const steps of schedules) {
    setView("home", "walk", undefined, true);
    const body = frame().body;
    ctl.center();
    function distance() {
      const z = body.z;
      for (const dt of steps) frame(true, false, false, dt);
      return z - body.z;
    }
    ctl.held.add("shift");
    ctl.held.add("w");
    const sprint = distance();
    ctl.held.clear();
    const brake = distance();
    ctl.taps.set("w", 0.12);
    const tap = distance();
    assert.ok(sprint > 4.4 && brake > 0.25);
    assert.ok(Math.abs(sprint + brake - 4.85) < 0.001);
    assert.ok(Math.abs(tap - 1.48 * 0.12) < 0.001);
    baseline ??= { sprint, brake };
    assert.ok(Math.abs(sprint - baseline.sprint) < 0.001);
    assert.ok(Math.abs(brake - baseline.brake) < 0.001);
  }
});

test("A running about-face brakes before the walker pushes off in the opposite direction", (t) => {
  const { ctl, frame, setView } = rig(t, 1280, 800);
  for (const fps of [12, 30, 60, 120]) {
    setView("home", "walk", undefined, true);
    const body = frame().body;
    ctl.center();
    const step = () => frame(true, false, false, 1 / fps);
    ctl.held.add("shift");
    ctl.held.add("w");
    for (let i = 0; i < fps; i++) step();
    ctl.held.delete("w");
    ctl.held.add("s");
    const start = body.z;
    let slide = 0;
    for (let i = 0; i < fps; i++) {
      const z = body.z;
      step();
      if (Math.cos(body.angle) < 0) slide += Math.max(0, body.z - z);
    }
    assert.ok(slide < 0.06, `${fps} fps reversed ${slide} m before turning`);
    assert.ok(body.z - start > 3.7 && Math.cos(body.angle) > 0.99);
  }
});

test("Rail contact removes inward speed and preserves travel along the bridge", (t) => {
  const { ctl, frame, setView } = rig(t, 1280, 800);
  for (const fps of [12, 60, 120]) {
    setView("home", "walk", undefined, true);
    const body = frame().body;
    ctl.center();
    const step = () => frame(true, false, false, 1 / fps);
    ctl.held.add("shift");
    ctl.held.add("arrowleft");
    for (let i = 0; i < 2 * fps; i++) step();
    const { x, z } = body;
    assert.ok(x < -1 && Math.abs(body.vx) < 0.01);
    for (let i = 0; i < fps / 2; i++) {
      step();
      assert.equal(body.speed, 0);
    }
    ctl.held.add("w");
    for (let i = 0; i < fps / 2; i++) step();
    assert.ok(Math.abs(body.x - x) < 0.01 && z - body.z > 1.4);
    assert.ok(Math.abs(body.vx) < 0.05 && body.vz < -3);
  }
});

test("Reversing on a bridge turns the chase lens but leaves first person under manual control", (t) => {
  for (const first of [false, true]) {
    const { camera, ctl, frame } = rig(t, 1100, 720);
    const body = frame().body;
    ctl.center();
    ctl.firstPerson = first;
    ctl.held.add("s");
    ctl.held.add("shift");
    const previous = camera.getWorldDirection(new Vector3());
    for (let i = 0; i < 145; i++) {
      frame();
      const look = camera.getWorldDirection(new Vector3());
      if (i > 0) assert.ok(look.angleTo(previous) < 0.044);
      previous.copy(look);
    }
    assert.ok(body.z > 29 && Math.abs(body.x) < 0.01);
    assert.ok(first ? previous.z < -0.98 : previous.z > 0.98);
  }
});

test("Shift accelerates the guide, which eases to a walk at its destination", (t) => {
  const { ctl, frame, setView } = rig(t, 1280, 800);
  setView("foundry", "walk", undefined, true);
  let arrived;
  ctl.arrived = (s) => {
    arrived = s;
    ctl.guide = null;
  };
  ctl.guide = tour[1];
  ctl.held.add("shift");
  ctl.taps.set("shift", 0.1);
  const { body } = frame();
  let peak = 0;
  for (let i = 0; i < 1300 && !arrived; i++) {
    frame();
    peak = Math.max(peak, body.speed);
  }
  assert.equal(arrived, tour[1]);
  assert.ok(peak > 4.8);
  assert.ok(body.speed < 1.5);
});

test("The direct mobile lab lens centres the physical display on arrival and after a return from Scroll", (t) => {
  const lab = islands.find((i) => i.id === "foundry");
  for (const [width, height] of [
    [390, 844],
    [355, 824],
    [430, 932],
  ]) {
    const { ctl, frame, setView, camera } = rig(t, width, height);
    const display = quarterScreens.workshop;
    const [x, y, z] = display.center;
    const project = (dx, dy) =>
      new Vector3(
        ...globalPoint(lab, [
          x + dx * display.width,
          y + dy * display.height,
          z,
        ]),
      ).project(camera);
    let projected;
    ctl.projectExhibit = (lens, place, stop, mode) => {
      if (mode !== "desk") return;
      assert.equal(lens, camera);
      assert.equal(place, lab);
      assert.equal(stop.id, "workshop");
      projected = project(0, 0);
    };
    for (let pass = 0; pass < 2; pass++) {
      setView("foundry", "desk", "workshop");
      for (let i = 0; i < 75; i++) {
        frame();
        assert.ok(Math.abs(projected.x) < 0.05, projected.toArray().join(","));
        for (const dx of [-0.5, 0.5])
          for (const dy of [-0.5, 0.5]) {
            const pt = project(dx, dy);
            assert.ok(
              Math.abs(pt.x) < 0.95 && pt.y > -0.14 && pt.y < 0.63,
              [width, height, pt.x, pt.y].join(","),
            );
          }
      }
      const centre = projected.clone();
      ctl.look(90, 0);
      frame();
      assert.ok(Math.abs(projected.x) > 0.4);
      ctl.center();
      frame();
      assert.ok(projected.distanceTo(centre) < 0.001);
      ctl.look(-90, 13);
      ctl.zoom(-410);
      setView("home", "scroll");
      frame(false);
    }
  }
});

test("Fieldnotes inspection fits the lens, body, vase and film and retraces the desk and scroll framing", (t) => {
  const site = islands.find((i) => i.id === "fieldnotes");
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [760, 900],
  ]) {
    for (const explore of [true, false]) {
      const { ctl, frame, setView, camera } = rig(t, w, h);
      setView(site.id, explore ? "desk" : "scroll", "desk");
      ctl.progress = 3;
      const step = (n) => {
        for (let i = 0; i < n; i++) frame(explore);
      };
      step(200);
      const project = (local) =>
        new Vector3(...globalPoint(site, local)).project(camera);
      const tap = (local, actionable = true) => {
        const p = project(local);
        assert.ok(
          Math.max(Math.abs(p.x), Math.abs(p.y)) < 1,
          w + "px tap " + p.toArray(),
        );
        const coords = [((1 + p.x) * w) / 2, ((1 - p.y) * h) / 2];
        const before = ctl.cameraDetail;
        assert.equal(ctl.hasTarget(...coords), actionable);
        assert.equal(ctl.cameraDetail, before);
        ctl.tap(...coords);
      };
      const lens = writingPoint("camera", -0.779, 0.992, -2.701);
      const pose = () => [
        ...camera.matrixWorld.elements,
        ...camera.projectionMatrix.elements,
      ];
      const before = pose(),
        initial = camera.fov;
      ctl.toggleCameraDetail = () => {
        ctl.cameraDetail = !ctl.cameraDetail;
        ctl.hidden = explore && ctl.cameraDetail;
      };
      tap(lens);
      assert.equal(ctl.cameraDetail, true);
      step(15);
      const partial = pose();
      assert.ok(camera.fov < initial);
      frame(explore, true);
      assert.deepEqual(pose(), partial);
      step(30);
      assert.ok(!camera.view?.enabled);
      for (const point of [
        lens,
        writingPoint("camera", -1.105, 1.2, -3.25),
        writingPoint("camera", -0.55, 1.2, -3.25),
        writingPoint("vase", -1.57, 1.1, -3.36),
        writingPoint("camera", -1.21, 0.98, -3.04),
        writingPoint("camera", -1.012, 0.837, -2.493),
        writingPoint("camera", -0.532, 0.837, -2.493),
      ]) {
        const p = project(point);
        assert.ok(
          Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.65 && Math.abs(p.z) < 1,
          w + "px " + point + " projected " + p.toArray(),
        );
      }
      const width =
        project(writingPoint("camera", -0.638, 0.992, -2.701)).x -
        project(writingPoint("camera", -0.92, 0.992, -2.701)).x;
      assert.ok(width * Math.max(1, camera.aspect) > 0.51);
      const focused = pose();
      if (explore) {
        ctl.look(85, 20);
        ctl.zoom(200);
        tap(writingPoint("vase", -1.57, 1.1, -3.36), false); // Vase beside the lens
        step(1);
        assert.deepEqual(pose(), focused);
      }
      tap(writingPoint("camera", -0.6, 1.06, -2.97));
      assert.equal(ctl.cameraDetail, false);
      step(15);
      assert.ok(camera.fov < initial);
      step(30);
      assert.ok(before.every((v, i) => Math.abs(v - pose()[i]) < 1e-4));
      ctl.toggleCameraDetail();
      frame(explore, false, true);
      assert.ok(focused.every((v, i) => Math.abs(v - pose()[i]) < 1e-4));
    }
  }
});

test("The reading desk turns the page from the visible e-paper corners on desktop and phone", (t) => {
  const site = islands.find((i) => i.id === "fieldnotes");
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [568, 320],
  ]) {
    const { ctl, frame, setView, camera } = rig(t, w, h);
    setView(site.id, "desk", "desk");
    if (h < 400) ctl.readingInset = w < 760 ? 212 / w : 315 / w;
    frame(true, false, true);
    const selections = [];
    ctl.select = (index) => selections.push(index);
    for (const x of [-0.46, 0.46]) {
      for (const y of [-0.46, 0.46]) {
        const corner = displayPoint(
          deskReader,
          deskReader.width * x,
          deskReader.height * y,
        );
        const p = new Vector3(...globalPoint(site, corner)).project(camera);
        assert.ok(
          Math.max(Math.abs(p.x), Math.abs(p.y)) < 1,
          w + "px " + p.toArray(),
        );
        const px = ((1 + p.x) * w) / 2;
        const py = ((1 - p.y) * h) / 2;
        if (h < 400) {
          assert.ok(py > 94, `toolbar at ${w}×${h}: ${py}`);
          assert.ok(px < w - 62, `shortcut at ${w}×${h}: ${px}`);
        }
        assert.ok(ctl.hasTarget(px, py));
        ctl.tap(px, py);
      }
    }
    assert.deepEqual(selections, [1, 1, 1, 1]);
  }
});

test("Inspection after looking behind you pans without flipping and leaves walking free", (t) => {
  const { ctl, frame, setView, camera, avatar } = rig(t, 1440, 900);
  setView("fieldnotes", "desk", "desk");
  frame(true, false, true);
  ctl.look(-Math.PI / 0.0052, -84);
  ctl.zoom(-300);
  frame();
  const direction = () => camera.getWorldDirection(new Vector3());
  const facing = direction(),
    fov = camera.fov;
  for (const detail of [true, false]) {
    ctl.cameraDetail = ctl.hidden = detail;
    for (let i = 0; i < 45; i++) {
      const last = direction();
      frame();
      assert.ok(last.angleTo(direction()) < 0.15);
    }
  }
  assert.ok(direction().angleTo(facing) < 0.0001);
  assert.ok(Math.abs(camera.fov - fov) < 0.001);
  ctl.cameraDetail = true;
  setView("fieldnotes", "walk", undefined, true);
  frame();
  assert.ok(avatar.visible);
  const initial = direction();
  ctl.look(160, 0);
  frame();
  assert.ok(direction().angleTo(initial) > 0.4);
});

test("The open reading card leaves the lens, shutter and film reachable", (t) => {
  const site = islands.find((i) => i.id === "fieldnotes");
  for (const [w, h, right] of [
    [667, 375, 251],
    [844, 390, 316],
    [768, 930, 262],
    [900, 610, 266],
    [1280, 800, 315],
    [1440, 900, 355],
  ]) {
    const { ctl, camera, setView, frame } = rig(t, w, h);
    ctl.readingInset = right / w;
    setView(site.id, "desk", "desk");
    frame(true, false, true);
    const left = (point) =>
      ((new Vector3(...globalPoint(site, point)).project(camera).x + 1) * w) /
      2;
    for (const point of [
      writingPoint("camera", -0.92, 0.992, -2.701),
      writingPoint("camera", -1.058, 1.158, -3.004),
      writingPoint("camera", -1.012, 0.837, -2.493),
    ]) {
      const x = left(point);
      assert.ok(x > right + 8, w + "px left edge " + x + " card " + right);
    }
    const lens = writingPoint("camera", -0.779, 0.992, -2.701);
    const before = left(lens);
    ctl.cameraDetail = ctl.hidden = true;
    frame(true, false, true);
    ctl.cameraDetail = ctl.hidden = false;
    frame(true, false, true);
    assert.ok(Math.abs(left(lens) - before) < 0.01);
  }
});

test("The short approach holds at the sound choice and lands exactly at each walking camera", async (t) => {
  const lanes = [];
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ]) {
    const { ctl, camera, setView, driver } = rig(t, w, h);
    const step = (arrival, active = true, still = false) =>
      driver.frame(1 / 60, { explore: true, active, still, arrival });
    const pose = () => [...camera.matrixWorld.elements, camera.fov];
    for (const site of islands) {
      const label = site.id + " " + w;
      setView(site.id, "walk", undefined, true);
      const { body, elapsed } = step("waiting", false);
      const { x, z } = body;
      const opening = pose();
      const start = camera.position.clone();
      assert.ok(start.y > 2.3 && start.y < 3, label);
      ctl.held.add("w");
      ctl.look(60, 30);
      ctl.zoom(360);
      ctl.tap(w / 2, h / 2);
      assert.equal(step("waiting", false).elapsed, elapsed);
      assert.deepEqual(pose(), opening);

      // Keep a conservative swept box, including the full near plane.
      const bounds = new Box3();
      lanes.push({ label, bounds });
      const previous = camera.position.clone();
      const direction = camera.quaternion.clone();
      const frames = Math.ceil((flightLength * 60) / 1000);
      for (let f = 0; f <= frames; f++) {
        ctl.arrivalProgress = f / frames;
        step("entering");
        if (f === 0) assert.deepEqual(pose(), opening);
        if (f === Math.floor(frames / 2)) {
          const halfway = pose();
          step("entering", false);
          assert.deepEqual(pose(), halfway);
        }
        assert.deepEqual([body.x, body.z, body.speed], [x, z, 0]);
        for (const point of [
          [x, 0, z],
          [x, 1.75, z],
          globalPoint(site, [0, 1.5, 8]),
        ]) {
          const aim = new Vector3(...point).project(camera);
          assert.ok(
            Math.abs(aim.x) < 0.8 &&
              Math.abs(aim.y) < 0.8 &&
              Math.abs(aim.z) < 1,
            label,
          );
        }
        bounds.expandByPoint(camera.position);
        assert.ok(camera.position.distanceTo(previous) < 0.04, label);
        assert.ok(camera.quaternion.angleTo(direction) < 0.012, label);
        previous.copy(camera.position);
        direction.copy(camera.quaternion);
      }
      bounds.expandByScalar(0.18);
      ctl.held.clear();
      const landed = pose();
      assert.ok(start.distanceTo(camera.position) < 1.1, label);
      assert.ok(camera.position.y < 2.3);
      step(null);
      assert.ok(
        pose().every((n, j) => Math.abs(n - landed[j]) < 1e-9),
        label,
      );
      ctl.held.add("w");
      assert.ok(step(null).body.speed > 0);
      setView(site.id, "walk", undefined, true);
      step("waiting", false, true);
      assert.ok(
        pose().every((n, j) => Math.abs(n - landed[j]) < 1e-9),
        label,
      );
      step("entering", true, true);
      assert.ok(
        pose().every((n, j) => Math.abs(n - landed[j]) < 1e-9),
        label,
      );
    }
  }
  await clearApproaches(lanes);
});

function geometryLoader() {
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register((parser) => {
      parser.loadTextureImage = () => Promise.resolve(new Texture());
      return { name: "geometry_only" };
    });
}

test("A held right turn at the Foundry rail keeps foreground sedge off the walker", async (t) => {
  const bytes = await readFile(
    new URL("../public/tide/bay.glb", import.meta.url),
  );
  const { scene } = await geometryLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    "",
  );
  scene.updateMatrixWorld(true);
  const grass = [];
  scene.traverse((mesh) => {
    if (mesh.isMesh && mesh.material.name === "Silky shore sedge")
      grass.push(mesh);
  });
  assert.ok(grass.length);
  const material = grass[0].material;
  coastalLeaves(material);
  const shader = { fragmentShader: ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader);
  assert.ok(
    shader.fragmentShader.includes(
      `smoothstep(${sedgeClearance}, 3.45, vViewPosition.z)`,
    ),
  );

  const rock = scene.getObjectByName("Salt_fractured_granite");
  assert.ok(rock);
  const ray = new Raycaster();
  let crossings = 0;
  // Exercise the long boom as well as the closer phone chase lens.
  for (const [width, height, zoomOut] of [
    [1120, 780, false],
    [390, 844, false],
    [390, 844, true],
  ]) {
    const { camera, ctl, frame, setView } = rig(t, width, height);
    setView("foundry", "walk", undefined, true);
    frame();
    if (zoomOut) ctl.zoom(1000);
    for (let i = 1; i < 150; i++) frame();
    ctl.held.add("d");
    for (let i = 1; i <= 230; i++) {
      const { body } = frame();
      if (i < 150 || i % 2) continue;
      for (const y of [0.04, 1.44]) {
        const direction = new Vector3(body.x, y, body.z).sub(camera.position);
        ray.far = direction.length();
        ray.set(camera.position, direction.normalize());
        assert.equal(
          ray.intersectObject(rock, false).length,
          0,
          `granite at ${width}px, frame ${i}, y=${y}`,
        );
        for (const hit of ray.intersectObjects(grass, false)) {
          crossings++;
          const depth = -hit.point.applyMatrix4(camera.matrixWorldInverse).z;
          assert.ok(depth <= sedgeClearance, `sedge at ${depth} m, frame ${i}`);
        }
      }
    }
  }
  assert.ok(crossings, "the path must exercise the grass crossing");
});

// Test the delivered coastal rock, foliage, rooftops and furniture, including
// their transforms. Foliage and rock beyond a rail have no collision bodies.
async function clearApproaches(lanes) {
  const loader = geometryLoader();
  const tri = new Triangle(),
    box = new Box3();
  const names = [
    "bay",
    "gardens",
    ...islands.flatMap((i) => [i.id, i.id + "-quarter"]),
  ];
  for (const name of names) {
    const bytes = await readFile(
      new URL("../public/tide/" + name + ".glb", import.meta.url),
    );
    const { scene } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      "",
    );
    const site = islands.find((i) => name.startsWith(i.id));
    if (site) {
      scene.position.set(site.x, 0, site.z);
      scene.rotation.y = site.yaw;
    }
    scene.updateMatrixWorld(true);
    scene.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const {
        index,
        attributes: { position },
      } = mesh.geometry;
      const corner = (v, j) =>
        v
          .fromBufferAttribute(position, index ? index.getX(j) : j)
          .applyMatrix4(mesh.matrixWorld);
      for (let j = 0; j < (index?.count ?? position.count); j += 3) {
        corner(tri.a, j);
        corner(tri.b, j + 1);
        corner(tri.c, j + 2);
        box
          .makeEmpty()
          .expandByPoint(tri.a)
          .expandByPoint(tri.b)
          .expandByPoint(tri.c);
        for (const { label, bounds } of lanes) {
          if (box.intersectsBox(bounds))
            assert.ok(
              !bounds.intersectsTriangle(tri),
              label + " clips " + mesh.name,
            );
        }
      }
    });
  }
}

test("The AI review screen stays between the note card and the resizable page previews", (t) => {
  const lab = islands.find((i) => i.id === "foundry");
  const { ctl, frame, camera, setView } = rig(t, 1050, 710);
  const {
    center: [x, y, z],
    width,
    height,
  } = quarterScreens.workshop;
  setView("foundry", "desk", "workshop");
  for (const right of [0.21, 0.33, 0.39]) {
    const left = 0.26;
    ctl.deskMargins = { left, right };
    for (let i = 0; i < 95; i++) frame();
    for (const dx of [-0.5, 0.5])
      for (const dy of [-0.5, 0.5]) {
        const pt = new Vector3(
          ...globalPoint(lab, [x + dx * width, y + dy * height, z]),
        ).project(camera);
        const edge = (pt.x + 1) / 2;
        assert.ok(
          edge > left && edge < 1 - right,
          [edge, left, right].join(","),
        );
      }
  }
  setView("foundry", "walk");
  frame();
  assert.ok(!camera.view?.enabled);
});

test("The entire cinema projection clears the exported pendants and both seat rows", async (t) => {
  const bytes = await readFile(
    new URL("../public/tide/after-hours-quarter.glb", import.meta.url),
  );
  const { scene } = await geometryLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    "",
  );
  scene.updateMatrixWorld(true);
  const site = islands.find((i) => i.id === "after-hours");
  const { camera, frame, setView } = rig(t, 1280, 800);
  setView(site.id, "desk", "cinema");
  frame(true, true);
  // The first frame is furthest back. Its pyramid to the four print
  // corners contains every later sightline as we move along the axis.
  const [x, y, z] = localPoint(site, camera.position.toArray());
  const face = quarterScreens.cinema;
  assert.ok(Math.abs(x - face.center[0]) < 1e-6 && y === face.center[1]);
  const far = z - face.center[2] - printDepth;
  const w = (face.width * camera.near) / (2 * far);
  const h = (face.height * camera.near) / (2 * far);
  const matrix = new Matrix4()
    .makePerspective(-w, w, h, -h, camera.near, far)
    .multiply(new Matrix4().makeTranslation(-x, -y, -z));
  const { planes } = new Frustum().setFromProjectionMatrix(matrix);
  const vertices = [new Vector3(), new Vector3(), new Vector3()];
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const { index } = mesh.geometry;
    for (let i = 0; i < index.count; i += 3) {
      for (let j = 0; j < 3; j++)
        mesh
          .getVertexPosition(index.getX(i + j), vertices[j])
          .applyMatrix4(mesh.matrixWorld);
      assert.ok(
        planes.some((p) => vertices.every((v) => p.distanceToPoint(v) < 0)),
        mesh.material.name + " crosses the projected picture",
      );
    }
  });
});

test("The cinema player and its tap target stay on the glass above the seats", (t) => {
  const site = islands.find((i) => i.id === "after-hours");
  const face = quarterScreens.cinema;
  for (const [w, h, left, bottom] of [
    [1440, 900, 345, 0],
    [1110, 710, 294, 0],
    [844, 390, 303, 0],
    [390, 844, 0, 291],
    [320, 568, 0, 264],
  ]) {
    const { ctl, frame, camera, setView } = rig(t, w, h);
    ctl.deskMargins = { left: left / w, right: 0, bottom: bottom / h };
    setView(site.id, "desk", "cinema");
    const project = (u, v) => {
      const p = displayPoint(face, u * face.width, v * face.height, printDepth);
      const { x, y } = new Vector3(...globalPoint(site, p)).project(camera);
      return [((x + 1) * w) / 2, ((1 - y) * h) / 2];
    };
    let plays = 0;
    ctl.watchClip = () => plays++;
    ctl.select = () => {};
    const verify = () => {
      const [l, top] = project(-0.5, 0.5);
      const [r, base] = project(0.5, -0.5);
      assert.ok(Math.abs(project(0.5, 0.5)[1] - top) < 1e-6);
      assert.ok(Math.abs(project(-0.5, -0.5)[1] - base) < 1e-6);
      assert.ok(l > left && r < w && top > 92);
      assert.ok(base < h - Math.max(60, bottom));
      assert.ok(r - l >= (w - left) * 0.6, [w, r - l].join(" "));
      return r - l;
    };
    frame();
    const arriving = verify();
    frame(true, false, true);
    const width = verify();
    assert.ok(width > arriving);
    for (const u of [-0.49, 0, 0.49])
      for (const v of [-0.49, 0, 0.49]) {
        const hit = project(u, v);
        assert.ok(ctl.hasTarget(...hit));
        ctl.tap(...hit);
      }
    for (const edge of [-0.51, 0.51]) {
      assert.ok(!ctl.hasTarget(...project(edge, 0)));
      ctl.tap(...project(0, edge));
    }
    assert.equal(plays, 9);
    ctl.look(51, 26);
    ctl.zoom(480);
    frame();
    ctl.center();
    ctl.projectExhibit = () => {};
    frame();
    assert.ok(verify() > width);
    delete ctl.projectExhibit;
    frame();
    assert.ok(Math.abs(verify() - width) < 1e-6);
    setView(site.id, "walk");
    frame();
    assert.ok(!camera.view?.enabled);
  }
});

test("Tapping the Bindery page opens the reader, tapping the wall turns the guide", (t) => {
  const site = islands.find(({ id }) => id === "fieldnotes");
  const face = quarterScreens.bindery;
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [844, 390],
  ]) {
    const { ctl, setView, frame, camera } = rig(t, w, h);
    const taps = [];
    ctl.readProof = () => taps.push("read");
    ctl.select = () => taps.push("turn");
    setView(site.id, "desk", "bindery");
    for (let i = 0; i < 200; i++) frame();
    const tap = (u, v) => {
      const point = displayPoint(face, u * face.width, v * face.height);
      const p = new Vector3(...globalPoint(site, point)).project(camera);
      assert.ok(
        Math.max(Math.abs(p.x), Math.abs(p.y)) < 1,
        [w, h, u, v, p.x, p.y].join(","),
      );
      const coords = [((p.x + 1) * w) / 2, ((1 - p.y) * h) / 2];
      assert.equal(
        ctl.hasTarget(...coords),
        Math.max(Math.abs(u), Math.abs(v)) < 0.5,
      );
      ctl.tap(...coords);
    };
    tap(0, 0);
    tap(-0.48, 0.48);
    tap(0.48, -0.48);
    tap(0.52, 0);
    tap(0, -0.52);
    ctl.tap(1, 1);
    assert.deepEqual(taps, ["read", "read", "read", "turn", "turn", "turn"]);
  }
});

test("The monitors, prints, reading desk and stereo fit between the panels", (t) => {
  for (const [width, height] of [
    [375, 830],
    [390, 844],
    [1050, 710],
    [1210, 760],
    [1512, 880],
  ]) {
    const { ctl, frame, camera, setView } = rig(t, width, height);
    for (const [id, stop, corners] of [
      [
        "home",
        "desk",
        [
          [-11.01, 1.45, 0.7],
          [-11.01, 0.87, 0.7],
          [-10.89, 1.58, -1.191],
          [-10.89, 0.83, -1.191],
        ],
      ],
      [
        "fieldnotes",
        "desk",
        [
          writingPoint("camera", -1.084, 1.1, -2.91),
          writingPoint("camera", -1.084, 0.84, -2.91),
          writingPoint("reader", 1.49, 1.493, -3.438),
          writingPoint("reader", 1.49, 1.075, -3.438),
        ],
      ],
      [
        "after-hours",
        "desk",
        [
          [-1.386, 1.062, -3.217],
          [-1.386, 0.78, -3.217],
          [1.55, 1.405, -3.421],
          [1.55, 0.78, -3.421],
        ],
      ],
      ...["experience", "college", "photos"].map((key) => {
        const {
          target: [x, y, z],
        } = stops.home.find((s) => s.id === key);
        return [
          "home",
          key,
          [-1, 1].flatMap((d) =>
            [-1, 1].map((v) =>
              key === "photos"
                ? [x + d * 0.944, y + v * 0.629, z]
                : [x, y + v * 0.629, z + d * 1.01],
            ),
          ),
        ];
      }),
    ]) {
      setView(id, "desk", stop);
      for (const right of width < height ? [0] : [0.19, 0.29, 0.33]) {
        const left = width < height ? 0 : Math.min(0.27, 298 / width);
        ctl.deskMargins = { left, right };
        ctl.readingInset = left;
        for (let i = 0; i < 95; i++) frame();
        for (const local of corners) {
          const { x, y } = new Vector3(
            ...globalPoint(
              islands.find((i) => i.id === id),
              local,
            ),
          ).project(camera);
          const u = (x + 1) / 2;
          assert.ok(
            u > left && u < 1 - right && Math.abs(y) < 1,
            [id, stop, width, local, u, y, left, right].join(" "),
          );
        }
      }
    }
  }
});

test("Only taps on the shipped studio glass run the test, without paging or interrupting a tour on hover", async (t) => {
  const bytes = await readFile(
    new URL("../public/tide/home.glb", import.meta.url),
  );
  const { scene } = await geometryLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    "",
  );
  scene.updateMatrixWorld(true);
  const screen = scene.getObjectByName("Night_console");
  assert.ok(screen?.isMesh);
  for (const [w, h, left, right, bottom] of [
    [1440, 900, 0.24, 0.22, 0],
    [1050, 710, 0.27, 0.33, 0],
    [390, 844, 0, 0, 0.45],
    [320, 688, 0, 0, 0.49],
  ]) {
    const { ctl, setView, frame, camera } = rig(t, w, h, screen);
    ctl.deskMargins = { left, right, bottom };
    const runs = [];
    ctl.runStudioTest = () => runs.push("test");
    setView("home", "desk", "desk");
    for (let i = 0; i < 180; i++) frame();
    const events = [];
    ctl.select = (index) => events.push(index);
    ctl.detour = () => events.push("detour");
    ctl.guide = {};
    const project = (coords) => {
      const p = new Vector3(...coords).project(camera);
      return [((p.x + 1) * w) / 2, ((1 - p.y) * h) / 2];
    };
    const pos = screen.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vertex = new Vector3()
        .fromBufferAttribute(pos, i)
        .applyMatrix4(screen.matrixWorld);
      const [u, v] = project(vertex.toArray());
      assert.ok(
        u > w * left &&
          u < w * (1 - right) &&
          v > h * 0.15 &&
          v < h * (1 - bottom),
        [w, u, v].join(" "),
      );
    }
    const coords = plans.home.screens.map(project);
    for (const pt of coords) assert.ok(ctl.hasTarget(...pt));
    const [x, y, z] = plans.home.screens[0];
    // Inside an upper outside corner, then just above the actual bezel.
    const edge = z + 0.304;
    assert.ok(
      ctl.hasTarget(
        ...project([x + 0.211 * (edge ** 2 - z ** 2), y + 0.26, edge]),
      ),
    );
    const above = project([x, y + 0.32, z]);
    assert.equal(ctl.hasTarget(...above), false);
    assert.equal(ctl.hasTarget(12, 12), false);
    assert.deepEqual(events, []);
    ctl.guide = null;
    ctl.tap(...above);
    coords.forEach((pt) => ctl.tap(...pt));
    assert.deepEqual(events, []);
    assert.deepEqual(runs, ["test", "test", "test"]);
  }
});

test("Scroll frames the studio displays below the introduction and returns to them", (t) => {
  const site = islands.find((island) => island.id === "home");
  for (const [width, height] of [
    [1526, 837],
    [1280, 652],
    [1920, 630],
    [768, 895],
  ]) {
    const { ctl, frame, setView, camera } = rig(t, width, height);
    Object.assign(ctl, { column: 0.52, wideHome: true, progress: 0 });
    setView("home", "scroll");
    function displays() {
      for (let i = 0; i < 100; i++) frame(false);
      return plans.home.screens.map((screen) => {
        const p = new Vector3(...globalPoint(site, screen)).project(camera);
        assert.ok(
          Math.abs(p.x) < 0.95 &&
            p.y < 0.18 &&
            p.y > -0.85 &&
            Math.abs(p.z) < 1,
          width + "px display " + p.toArray(),
        );
        return p;
      });
    }
    const first = displays();
    for (let i = 0; i <= 240; i++) {
      ctl.progress = 1 - Math.abs(1 - i / 120);
      frame(false);
    }
    displays().forEach((p, i) => assert.ok(p.distanceTo(first[i]) < 0.001));
  }
});

test("Scroll keeps the Fieldnotes camera in the visible crop and retraces the approach", (t) => {
  const site = islands.find((island) => island.id === "fieldnotes");
  const lens = writingPoint("camera", -0.779, 0.992, -2.701);
  for (const [width, height, column, wideHome] of [
    [1192, 635, 0.52, true],
    [1508, 1204, 0.52, true],
    [728, 650, 0.52, true],
    [708, 815, 0.52, true],
    [845, 1212, 0.52, true],
    [390, 439, 0.9, false],
    [801, 289, 0.51, false],
  ]) {
    const { ctl, frame, setView, camera, thresholds } = rig(t, width, height);
    Object.assign(ctl, { column, wideHome });
    setView("home", "scroll");
    for (let i = 0; i <= 720; i++) {
      ctl.progress = i / 240;
      frame(false);
    }
    const settle = () => {
      for (let i = 0; i < 100; i++) frame(false);
    };
    settle();
    assert.deepEqual(thresholds, new Set(islands.map((island) => island.id)));
    function project(point) {
      const p = new Vector3(...globalPoint(site, point)).project(camera);
      assert.ok(
        Math.abs(p.x) < column && Math.abs(p.y) < 1 && Math.abs(p.z) < 1,
        width + "px " + point + " projected " + p.toArray(),
      );
      return p;
    }
    const before = project(lens);
    ctl.cameraDetail = true;
    settle();
    project(lens);
    project(writingPoint("vase", -1.57, 1.1, -3.36)); // vase
    project(writingPoint("camera", -0.532, 0.837, -2.493)); // contact sheet
    ctl.cameraDetail = false;
    settle();
    assert.ok(before.distanceTo(project(lens)) < 1e-4);
  }
});

test("Scroll crossings retain the walkway and horizon and smoothly retrace the route", (t) => {
  for (const [width, height] of [
    [1192, 635],
    [390, 412],
    [728, 815],
    [801, 289],
  ]) {
    const { ctl, camera, frame } = rig(t, width, height);
    for (const [j, site] of islands.slice(0, -1).entries()) {
      const { path } = bridges.find((b) => b.from === site.id);
      const samples = [];
      const direction = new Vector3();
      for (const reverse of [false, true]) {
        for (let k = 0; k <= 120; k++) {
          const n = reverse ? 120 - k : k;
          ctl.progress = j + 0.25 + n / 240;
          // Compare the same scroll position after the camera damping settles.
          for (let i = 0; i < 8; i++) frame(false, false, false, 0.095);
          if (k > 0)
            assert.ok(
              direction.angleTo(camera.getWorldDirection(new Vector3())) < 0.12,
              site.id + " changed heading abruptly",
            );
          camera.getWorldDirection(direction);
          if (!reverse) samples.push(direction.clone());
          else
            assert.ok(
              direction.distanceTo(samples[n]) < 1e-4,
              site.id + " return",
            );
          if (n === 60) {
            const [x, z] = path[path.length / 2 - 1],
              [u, v] = path[path.length / 2];
            const deck = new Vector3((x + u) / 2, 0, (z + v) / 2).project(
              camera,
            );
            assert.ok(
              Math.abs(deck.x) < 0.14 && Math.abs(deck.y) < 0.56,
              site.id + " deck " + deck.toArray(),
            );
            const horizon = camera.position
              .clone()
              .addScaledVector(direction.clone().setY(0), 500)
              .project(camera);
            assert.ok(
              horizon.y > 0 && horizon.y < 0.92,
              site.id + " horizon " + horizon.toArray(),
            );
          }
        }
      }
    }
  }
});

test("Leaving a desk keeps both boots above the route controls when the boom retracts", (t) => {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    const { setView, avatar, camera, frame } = rig(t, width, height);
    for (const site of islands) {
      setView(site.id, "desk", "desk", true);
      frame();
      setView(site.id, "walk");
      for (let i = 0; i < 65; i++) frame();
      const screen = (h) =>
        (1 - avatar.position.clone().setY(h).project(camera).y) * 0.5;
      const clearance = width > 760 ? 0.8 : 0.84;
      assert.ok(screen(0) < clearance, site.id + " obscures the boots");
      assert.ok(screen(1.8) > 0.19, site.id + " clips the head");
      assert.ok(avatar.visible);
    }
  }
});

for (const [width, height] of [
  [320, 688],
  [390, 844],
  [1280, 800],
]) {
  test(`The world map keeps four distinct landings visible at ${width}px and returns to the walking lens`, (t) => {
    const { camera, ctl, frame, setView } = rig(t, width, height);
    const near = camera.near,
      far = camera.far;
    for (const site of islands) ctl.pins[site.id] = { style: {} };
    setView("home", "world");
    frame(true, false, true);
    assert.ok(camera.far > far);
    const pins = [];
    for (const { id, x, z } of islands) {
      const p = new Vector3(x, 6, z).project(camera);
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1, id);
      const { left, top } = ctl.pins[id].style;
      const [, margin, percent] = left
        .match(/clamp\(([\d.]+)px,([\d.]+)%/)
        .map(Number);
      const cx = Math.max(
        margin,
        Math.min(width - margin, (percent * width) / 100),
      );
      const cy = (height * parseFloat(top)) / 100;
      assert.ok(cy > 135 && cy < height - 90, id);
      for (const [a, b] of pins)
        assert.ok(Math.abs(a - cx) >= 2 * margin || Math.abs(b - cy) > 55, id);
      pins.push([cx, cy]);
    }
    setView("home", "walk");
    frame(true, false, true);
    assert.equal(camera.near, near);
    assert.equal(camera.far, far);
  });
}

test("Bridge orbit keeps the nearest brass cap below the boots on either side", (t) => {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    const { ctl, camera, frame, setView, avatar } = rig(t, width, height);
    setView("home", "walk", undefined, true);
    for (let i = 0; i < 80; i++) frame();
    for (const sign of [-1, 1]) {
      ctl.center();
      ctl.look((sign * Math.PI) / 0.008, 0);
      for (let i = 0; i < 90; i++) frame();
      // Intersect the actual sight line, independent of the spring solver.
      const { x, z } = avatar.position;
      const dx = camera.position.x - x,
        dz = camera.position.z - z;
      let seen = false;
      for (const [[ax, az], [bx, bz], span] of rails) {
        if (!span) continue;
        const rx = bx - ax,
          rz = bz - az;
        const cross = dx * rz - dz * rx;
        const k = ((ax - x) * rz - (az - z) * rx) / cross;
        const u = ((ax - x) * dz - (az - z) * dx) / cross;
        if (!(k > 0 && k < 1 && u >= 0 && u <= 1)) continue;
        seen = true;
        const cap = new Vector3(ax + u * rx, 1.034, az + u * rz).project(
          camera,
        );
        const feet = avatar.position.clone().project(camera);
        assert.ok(
          cap.y < feet.y - 0.018,
          width + " rail " + cap.y + " feet " + feet.y,
        );
        assert.ok(feet.y > -0.66);
      }
      assert.ok(seen && avatar.visible);
    }
  }
});
