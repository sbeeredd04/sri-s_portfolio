import { before, test } from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { AnimationClip, Group, PerspectiveCamera } from "three";
import { tideDriver } from "../app/lib/tide-driver.mjs";
import { places, createMarkers } from "../app/lib/tide-waypoints.mjs";
import {
  islands,
  survey,
  globalPoint,
  localPoint,
} from "../app/lib/tide-survey.mjs";
import { stops } from "../app/lib/tide-stops.mjs";

function elements() {
  return Object.fromEntries(
    places.map(({ key }) => [
      key,
      {
        hidden: true,
        style: {},
        dataset: {},
        lastElementChild: { textContent: "" },
      },
    ]),
  );
}

before(async () => R.init());

function walkRig(t, width, height) {
  const avatar = new Group();
  avatar.name = "NightWalker";
  avatar.userData.metresPerSecond = 1.44;
  const ctl = {
    sequence: 0,
    place: "home",
    id: "home",
    mode: "walk",
    view: "walk",
    progress: 0,
    held: new Set(),
    taps: new Map(),
    marks: elements(),
    location(id) {
      this.place = this.id = id;
    },
    arrived(dest) {
      this.arrival = dest;
      this.guide = null;
    },
    detour() {
      assert.fail("unexpected detour to " + this.guide.key);
    },
  };
  const driver = tideDriver({
    R,
    ctl,
    avatar,
    shadow: new Group(),
    camera: new PerspectiveCamera(58, width / height, 0.045, 720),
    assets: {
      animations: ["Idle", "Walk"].map(
        (name) => new AnimationClip(name, 1, []),
      ),
    },
    stick: { current: { x: 0, d: 0 } },
    gl: { domElement: { clientWidth: width } },
  });
  t.after(() => driver.dispose());
  const frame = () =>
    driver.frame(1 / 30, {
      active: true,
      explore: true,
      paused: false,
      still: false,
    });
  return { ctl, frame };
}

test("Walk to reaches every Places destination on foot, including detours between districts", (t) => {
  const { ctl, frame } = walkRig(t, 1280, 800);
  assert.equal(places.length, 18);
  assert.deepEqual(
    places.map((p) => p.key),
    islands.flatMap(({ id }) => stops[id].map((stop) => id + "/" + stop.id)),
  );
  for (const dest of places) {
    ctl.guide = dest;
    let result;
    for (let step = 0; step < 2400 && ctl.guide; step++) result = frame();
    assert.equal(ctl.arrival, dest, dest.key);
    assert.equal(result.place.id, dest.place, dest.key);
    const { x, z } = result.body;
    assert.ok(
      Math.hypot(x - dest.standWorld.x, z - dest.standWorld.z) < 0.25,
      dest.key,
    );
    assert.equal(ctl.trail, null);
    // Mimic opening the arrived exhibit and choosing another Walk to from there.
    ctl.stop = dest.id;
    for (const mode of ["desk", "walk"]) {
      ctl.mode = ctl.view = mode;
      ctl.sequence++;
      frame();
    }
  }
});

for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  test(`Arriving in each district at ${width}px reveals its entrance and clears stale tags`, (t) => {
    const { ctl, frame } = walkRig(t, width, height);
    for (const site of islands) {
      ctl.place = ctl.id = site.id;
      ctl.sequence++;
      ctl.reset = true;
      for (let i = 0; i < 60; i++) frame();
      const visible = places.filter((dest) => !ctl.marks[dest.key].hidden);
      assert.ok(
        visible.some((dest) => dest.id === "desk" && dest.place === site.id),
        site.id,
      );
      assert.ok(visible.every((dest) => dest.place === site.id));
    }
  });

  test(`Landmarks at ${width}px switch from walking to inspection and hide when out of view`, () => {
    const marks = elements();
    const project = createMarkers();
    const camera = new PerspectiveCamera(58, width / height, 0.045, 720);
    for (const dest of places) {
      const site = survey[dest.place];
      const el = marks[dest.key];
      const [x, z] = dest.stand;
      function show(u, v, target, guide, reverse = false) {
        camera.position.fromArray(globalPoint(site, [u, 1.65, v]));
        camera.lookAt(target);
        if (reverse) camera.rotateY(Math.PI);
        camera.updateMatrixWorld();
        project(
          marks,
          camera,
          camera.position,
          site,
          u,
          v,
          width,
          height,
          guide,
          false,
        );
      }
      if (dest.outside) {
        // A public entrance can face a different direction from its desk.
        const [u, , v] = localPoint(site, dest.outside.toArray());
        show(u, v + 5, dest.outside);
        assert.equal(el.hidden, false, dest.key);
        assert.equal(el.dataset.view, "front");
        assert.equal(el.dataset.near, "false");
        assert.equal(el.lastElementChild.textContent, "Walk");
        show(
          u,
          v + 5,
          dest.outside,
          places.find((p) => p.place === dest.place && p.id !== dest.id),
        );
        assert.equal(
          el.hidden,
          true,
          dest.key + " hid unrelated guiding label",
        );
      }
      const target = dest.anchor.clone();
      target.y += 0.34;
      show(x, z, target);
      assert.equal(el.hidden, false, dest.key);
      assert.equal(el.dataset.view, "inside");
      assert.equal(el.dataset.near, "true");
      assert.equal(el.lastElementChild.textContent, "↗");
      assert.equal(
        el.style.transform,
        `translate3d(${width / 2}px,${height / 2}px,0)`,
      );
      show(x, z, target, undefined, true);
      assert.equal(el.hidden, true, dest.key);
    }
  });
}
