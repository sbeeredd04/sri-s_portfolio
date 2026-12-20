import { before, test } from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { AnimationClip, Group, PerspectiveCamera, Vector3 } from "three";
import { tideDriver } from "../app/lib/tide-driver.mjs";
import { places as landmarks, stopCue } from "../app/lib/tide-landmarks.mjs";
import { places, createMarkers } from "../app/lib/tide-waypoints.mjs";
import {
  islands,
  survey,
  globalPoint,
  localPoint,
} from "../app/lib/tide-survey.mjs";
import { entrance } from "../app/lib/tide-places.mjs";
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

test("The compact prompt identifies a distinct activity at every stop", () => {
  for (const { id: place } of islands) {
    const prompts = new Set();
    for (const stop of stops[place]) {
      const cue = stopCue(place, stop.id);
      assert.ok(cue?.trim(), place + "/" + stop.id);
      assert.notEqual(cue, stop.title);
      prompts.add(cue);
    }
    assert.equal(prompts.size, stops[place].length, place);
  }
});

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
  const camera = new PerspectiveCamera(58, width / height, 0.045, 720);
  const driver = tideDriver({
    R,
    ctl,
    avatar,
    shadow: new Group(),
    camera,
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
  return { ctl, frame, camera };
}

test("Walk to reaches every Places destination on foot, including detours between districts", (t) => {
  const { ctl, frame } = walkRig(t, 1280, 800);
  assert.equal(places.length, 18);
  assert.deepEqual(
    places.map((p) => p.key),
    islands.flatMap(({ id }) => stops[id].map((stop) => id + "/" + stop.id)),
  );
  // Places and the website menu send plain landmarks before the scene loads.
  for (const dest of landmarks) {
    const marker = places.find((place) => place.key === dest.key);
    assert.ok(marker, dest.key);
    ctl.guide = dest;
    let result;
    for (let step = 0; step < 2400 && ctl.guide; step++) result = frame();
    assert.equal(ctl.arrival, dest, dest.key);
    assert.equal(result.place.id, dest.place, dest.key);
    const { x, z } = result.body;
    assert.ok(
      Math.hypot(x - marker.standWorld.x, z - marker.standWorld.z) < 0.25,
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
    const { ctl, frame, camera } = walkRig(t, width, height);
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
      if (site.id in entrance.heights) {
        const tag = ctl.marks[site.id + "/desk"];
        const y = Number(tag.style.transform.match(/,(-?\d+)px,/)[1]);
        const edge = entrance.heights[site.id] - entrance.signDrop - 0.32;
        for (const side of [-1.8, 1.8]) {
          const sign = new Vector3(
            ...globalPoint(site, [side, edge, entrance.signDepth]),
          ).project(camera);
          const clearance =
            y - (width <= 760 ? 59 : 64) - ((1 - sign.y) * height) / 2;
          assert.ok(clearance > 0, site.id + " sign clearance: " + clearance);
        }
      }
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

test("A tucked camera reserves no label space for a hidden walker", () => {
  const avatar = new Group();
  const project = createMarkers(avatar);
  const marks = elements();
  const dest = places.find((p) => p.key === "fieldnotes/desk");
  const camera = new PerspectiveCamera(70, 390 / 844, 0.045, 720);
  // Simulate the last half metre of the camera arm during retraction.
  const { x, z } = dest.standWorld;
  camera.position.set(x, 1.59, z - 0.5);
  camera.lookAt(dest.anchor.clone().add(new Vector3(0, 0.34, 0)));
  camera.updateMatrixWorld();
  const update = () =>
    project(
      marks,
      camera,
      dest.standWorld,
      survey.fieldnotes,
      ...dest.stand,
      390,
      844,
    );
  update();
  assert.ok(marks[dest.key].hidden);
  avatar.visible = false;
  update();
  assert.equal(marks[dest.key].hidden, false);
  assert.equal(marks[dest.key].dataset.near, "true");
});

for (const [width, height, guide] of [
  [390, 844, { left: 20, right: 270, top: 117, bottom: 293 }],
  [880, 613, { left: 30, right: 267, top: 196, bottom: 430 }],
]) {
  test(`Fieldnotes exits keep the control and glint off the walker and notes at ${width}px`, (t) => {
    const { ctl, frame, camera } = walkRig(t, width, height);
    ctl.place = ctl.id = "fieldnotes";
    ctl.marks.obstacles = [guide];
    for (const dest of places.filter((p) => p.place === ctl.place)) {
      ctl.stop = dest.id;
      for (const mode of ["desk", "walk"]) {
        ctl.mode = ctl.view = mode;
        ctl.sequence++;
        for (let i = 0; i < 60; i++) frame();
      }
      const { body } = frame();
      const crown = new Vector3(body.x, 1.82, body.z).project(camera);
      const headTop = ((1 - crown.y) * height) / 2;
      const el = ctl.marks[dest.key];
      assert.equal(el.hidden, false, dest.key);
      const [, x, y] = /translate3d\((\d+)px,(\d+)px/
        .exec(el.style.transform)
        .map(Number);
      assert.ok(y + 20 < headTop, dest.key + " protects head");
      const phone = width <= 760;
      assert.ok(
        y - (phone ? 53 : 58) > guide.bottom ||
          x - (phone ? 68 : 86) > guide.right,
        dest.key + " clears notes",
      );
      // A tall expanded card leaves no room. The tag should disappear
      // without invalidating the stop, then return when the card folds.
      ctl.marks.obstacles = [
        { left: 0, top: 0, right: width, bottom: headTop },
      ];
      frame();
      assert.equal(el.hidden, true, dest.key);
      ctl.marks.obstacles = [guide];
      frame();
      assert.equal(el.hidden, false, dest.key);
      assert.equal(el.dataset.near, "true", dest.key);
    }
  });
}

test("An active reading prompt replaces only its own marker at the stand", () => {
  const dest = places.find((p) => p.key === "fieldnotes/desk");
  const camera = new PerspectiveCamera(58, 1.6, 0.045, 720);
  const site = survey[dest.place];
  camera.position.fromArray(
    globalPoint(site, [dest.stand[0], 1.65, dest.stand[1]]),
  );
  camera.lookAt(dest.anchor.clone().add(new Vector3(0, 0.34, 0)));
  camera.updateMatrixWorld();
  const marks = elements(),
    project = createMarkers();
  const mark = marks[dest.key];
  const frame = () =>
    project(marks, camera, camera.position, site, ...dest.stand, 1280, 800);
  marks.prompt = "fieldnotes/bindery";
  frame();
  assert.equal(mark.hidden, false);
  marks.prompt = dest.key;
  mark.ownerDocument = { activeElement: mark };
  frame();
  assert.equal(mark.hidden, false);
  mark.ownerDocument.activeElement = null;
  frame();
  assert.equal(mark.hidden, true);
  marks.prompt = null;
  frame();
  assert.equal(mark.hidden, false);
});
