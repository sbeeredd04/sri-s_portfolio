import { test } from "node:test";
import assert from "node:assert/strict";
import { stops } from "../app/lib/tide-stops.mjs";
import {
  sceneFor,
  soundStops,
  mixChoices,
  localTexture,
  tideProfiles,
} from "../app/lib/tide-sound.mjs";
import { waterfrontMix } from "../app/lib/tide-acoustics.mjs";
import {
  sensoryDefaults,
  sensoryPreferences,
  soundMix,
} from "../app/lib/sensory-design.mjs";

test("Every authored stop has a local sound, a sample label and a district score", () => {
  const sounds = new Set();
  assert.deepEqual(Object.keys(stops), Object.keys(soundStops));
  for (const [place, entries] of Object.entries(stops)) {
    for (const { id: stop } of entries) {
      const scene = sceneFor(place, "desk", stop);
      assert.ok(scene.detail && scene.title && tideProfiles[scene.id]);
      assert.notEqual(scene.texture, "harbor", place + "/" + stop);
      assert.equal(localTexture({ place, stop, presence: 1 }), scene.texture);
      assert.equal(localTexture({ place, stop, presence: 0 }), "harbor");
      sounds.add(scene.texture);
      const walk = sceneFor(place, "walk", stop, 8);
      assert.equal(walk.texture, "harbor");
      assert.equal(walk.id, sceneFor(place, "scroll").id);
    }
  }
  assert.equal(sounds.size, 10);
  assert.equal(sceneFor("home", "world").id, "bay-map");
  assert.equal(sceneFor("after-hours", "desk", "cinema").id, "bay-cinema");
  assert.equal(
    new Set(Object.values(tideProfiles).map((p) => p.track)).size,
    6,
  );
});
test("The bay rolls off behind glass, follows the weather, and gets quieter at night", () => {
  const pier = {
    indoor: 0,
    shore: 1,
    yaw: 0,
    pan: 0,
    waterPan: -1,
    presence: 0,
  };
  const day = waterfrontMix(pier, { wind: 3 }, 2, false);
  const room = waterfrontMix(
    { ...pier, indoor: 1, shore: 0 },
    { wind: 3 },
    2,
    false,
  );
  assert.ok(
    day.surf > room.surf &&
      day.outside > room.outside &&
      day.cutoff > 10 * room.cutoff,
  );
  assert.ok(day.level > room.level);
  assert.ok(day.breeze > waterfrontMix(pier, { wind: 3 }, 2, true).breeze);
  const storm = waterfrontMix(
    { ...pier, yaw: Math.PI },
    { wind: 14, rain: 1 },
    2,
    false,
  );
  assert.ok(
    storm.hz > day.hz &&
      storm.breeze > day.breeze &&
      day.windPan * storm.windPan < 0,
  );
});
test("Presets respect the existing master volume and isolate sound layers", () => {
  const [all, ambient, music] = mixChoices.map((p) =>
    soundMix(
      "bay-home",
      sensoryPreferences({ ...sensoryDefaults, ...p, volume: 0.23 }),
    ),
  );
  assert.equal(ambient.score, 0);
  assert.equal(ambient.environment, all.environment);
  assert.ok(ambient.effects > 0 && ambient.effects < all.effects);
  assert.equal(music.environment + music.effects, 0);
  assert.equal(music.score, all.score);
  assert.ok([all, ambient, music].every((p) => p.master === 0.23));
});
