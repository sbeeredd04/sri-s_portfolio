import { test } from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { AnimationClip, Group, PerspectiveCamera, Vector3 } from "three";
import { tideDriver } from "../app/lib/tide-driver.mjs";
import {
  listenerPosition,
  waterfrontListener,
} from "../app/lib/tide-listener.mjs";
import { globalPoint, islands, survey } from "../app/lib/tide-survey.mjs";
import { stops } from "../app/lib/tide-stops.mjs";
import { districts, nearest, paving } from "../app/lib/tide-plan.mjs";
import { tour } from "../app/lib/tide-tour.mjs";

const point = (site, coords) => new Vector3(...globalPoint(site, coords));
function walk(site, x, z, yaw = 0) {
  const eye = point(site, [x, 1.59, z]);
  const target = point(site, [x - Math.sin(yaw), 1.59, z - Math.cos(yaw)]);
  return waterfrontListener(
    site,
    "walk",
    listenerPosition(site, eye),
    eye,
    target,
  );
}

test("Every stand is at full proximity, including open-air stops viewed in close-up", () => {
  let count = 0;
  for (const site of islands) {
    for (const stop of stops[site.id]) {
      const [x, z] = stop.stand;
      const body = point(site, [x, 0, z]);
      const closeUp = waterfrontListener(
        site,
        "desk",
        listenerPosition(site, body),
        point(site, stop.eye),
        point(site, stop.target),
      );
      const outdoor =
        Math.abs(x) >= 38 || ["coffee", "lookout"].includes(stop.id);
      for (const sample of [walk(site, x, z), closeUp]) {
        assert.equal(sample.place, site.id);
        assert.equal(sample.stop, stop.id);
        assert.ok(sample.distance < 1e-8);
        assert.equal(sample.presence, 1, stop.id);
        assert.equal(sample.indoor, outdoor ? 0 : 1, stop.id);
      }
      assert.ok(Math.abs(closeUp.pan) < 1e-8, stop.id);
      const yaw = Math.atan2(x - stop.target[0], z - stop.target[2]);
      assert.ok(walk(site, x, z, yaw + Math.PI / 2).pan > 0.7, stop.id);
      assert.ok(walk(site, x, z, yaw - Math.PI / 2).pan < -0.7, stop.id);
      count++;
    }
  }
  assert.equal(count, 18);
});

test("Shelter follows open thresholds and walls occlude the gallery", () => {
  for (const site of islands) {
    const aisle = [5.8, 6.8, 7.8, 8.8, 9.8].map((z) => walk(site, 0, z).indoor);
    assert.equal(aisle[0], 1);
    assert.equal(aisle.at(-1), 0);
    for (let i = 1; i < aisle.length; i++) assert.ok(aisle[i] < aisle[i - 1]);
    assert.equal(walk(site, 4, 8.6).indoor, 0);
    const near = walk(site, 4, 12, Math.PI / 2);
    assert.ok(near.waterPan < -0.85);
    assert.ok(walk(site, 4, 12, -Math.PI / 2).waterPan > 0.85);
    if (site.id !== "home") {
      const [x] = districts[site.id].stops[0].stand;
      assert.ok(walk(site, x, 2).indoor > walk(site, x, 3.4).indoor);
      assert.equal(walk(site, x, 5.4).indoor, 0);
    }
  }
  const gallery = districts.home.stops.find((s) => s.id === "experience");
  const throughDoor = walk(survey.home, gallery.stand[0], 7.2);
  const behindWall = walk(survey.home, 30.9, 6.6);
  assert.ok(throughDoor.presence > 0.3);
  assert.equal(behindWall.stop, throughDoor.stop);
  assert.equal(behindWall.presence, 0);
  assert.equal(behindWall.indoor, 0);
  assert.equal(walk(survey.home, 26.2, 7.4).surface, "stone");
});

test("Water surrounds the full width of every span, with no bleed from rooms", () => {
  for (const [a, b, c, d] of paving.slice(0, -islands.length)) {
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const mid = (j) => ((1 - t) * (a[j] + d[j]) + t * (b[j] + c[j])) / 2;
      const eye = new Vector3(mid(0), 1.59, mid(1));
      const site = nearest(eye);
      const sample = waterfrontListener(
        site,
        "walk",
        listenerPosition(site, eye),
        eye,
        new Vector3(),
      );
      assert.equal(sample.surface, "timber");
      assert.equal(sample.indoor, 0);
      assert.equal(sample.shore, 1);
      assert.equal(Math.abs(sample.waterPan), 0);
      assert.equal(sample.presence, 0);
    }
  }
});

test("The garden changes footfall off both tangents and the bend of the oak path", () => {
  for (const site of islands) {
    const at = (x, z) => walk(site, site.wing * x, z).surface;
    assert.equal(at(40, 10.8), "timber");
    assert.equal(at(40, 8.9), "gravel");
    assert.equal(at(43 + Math.sqrt(8), 6.8 + Math.sqrt(8)), "timber");
    assert.equal(at(44, 7.9), "gravel");
    assert.equal(at(47, 4.1), "timber");
    assert.equal(at(48.9, 4.1), "gravel");
  }
});

test("The driver follows the guided walker, turned lens, map and Scroll chapter instead of a stale avatar", async (t) => {
  await R.init();
  const avatar = new Group();
  avatar.name = "NightWalker";
  avatar.userData.metresPerSecond = 1.44;
  const camera = new PerspectiveCamera(58, 1.6, 0.045, 720);
  const ctl = {
    sequence: 0,
    place: "home",
    id: "home",
    mode: "walk",
    view: "walk",
    progress: 0,
    held: new Set(),
    taps: new Map(),
    pins: {},
    location(id) {
      this.place = id;
    },
    arrived() {
      this.guide = null;
    },
  };
  const driver = tideDriver({
    R,
    camera,
    avatar,
    ctl,
    assets: {
      animations: ["Idle", "Walk"].map(
        (name) => new AnimationClip(name, 1, []),
      ),
    },
    shadow: new Group(),
    stick: { current: { x: 0, d: 0 } },
    gl: { domElement: { clientWidth: 1280 } },
  });
  t.after(() => driver.dispose());
  let frame;
  function tick(explore = true, paused = false) {
    driver.frame(1 / 30, {
      active: true,
      explore,
      paused,
      drive(data) {
        frame = data;
      },
    });
    const axis = camera.getWorldDirection(new Vector3());
    const yaw = Math.atan2(-axis.x, -axis.z);
    assert.ok(Math.abs(frame.waterfront.yaw - yaw) < 1e-8);
    return frame.waterfront;
  }
  ctl.guide = tour[0];
  assert.equal(tick().shore, 1);
  for (let f = 0; f < 800 && ctl.guide; f++) tick();
  assert.equal(ctl.guide, null);
  assert.equal(tick().presence, 1);
  assert.equal(tick(true, true).indoor, 1);
  assert.equal(frame.paused, true);

  ctl.view = "desk";
  ctl.sequence++;
  assert.equal(tick().stop, "desk");
  ctl.look(-200, 0);
  assert.ok(tick().pan > 0.7);

  ctl.stop = "coffee";
  ctl.item = 0;
  ctl.sequence++;
  const street = tick();
  assert.equal(street.stop, "coffee");
  assert.equal(street.presence, 0);
  assert.equal(street.shore, 1);
  ctl.item = 1;
  assert.equal(tick().presence, 1);
  assert.equal(frame.waterfront.indoor, 0);
  for (const [id, stop] of [
    ["home", "vista"],
    ["fieldnotes", "lookout"],
  ]) {
    Object.assign(ctl, { id, stop, item: 1, sequence: ctl.sequence + 1 });
    const lens = tick();
    assert.ok(camera.position.y > 5);
    assert.equal(lens.place, id);
    assert.equal(lens.stop, stop);
    assert.equal(lens.presence, 1);
    assert.equal(lens.indoor, 0);
    const site = survey[id];
    const { stand } = stops[id].find((s) => s.id === stop);
    const observer = walk(site, ...stand, lens.yaw - site.yaw);
    assert.ok(Math.abs(observer.pan - lens.pan) < 1e-8);
  }
  ctl.view = "world";
  ctl.sequence++;
  assert.equal(tick().indoor, 0);
  assert.equal(frame.waterfront.presence, 0);
  for (const [index, site] of islands.entries()) {
    ctl.progress = index;
    for (let j = 0; j < 28; j++) tick(false);
    assert.equal(frame.waterfront.place, site.id);
    assert.equal(frame.waterfront.stop, "desk");
    assert.ok(frame.waterfront.presence > 0.9);
    if (index < 3) {
      ctl.progress = index + 0.5;
      for (let j = 0; j < 28; j++) tick(false);
      assert.equal(frame.waterfront.indoor, 0);
      assert.equal(frame.waterfront.presence, 0);
      assert.equal(Math.abs(frame.waterfront.waterPan), 0);
    }
  }
});
