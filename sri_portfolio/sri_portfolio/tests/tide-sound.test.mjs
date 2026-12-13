import { test } from "node:test";
import assert from "node:assert/strict";
import { stops } from "../app/lib/tide-stops.mjs";
import {
  sceneFor,
  ExhibitCue,
  tideCue,
  soundStops,
  mixChoices,
  localTexture,
  tideProfiles,
} from "../app/lib/tide-sound.mjs";
import { waterfrontMix } from "../app/lib/tide-acoustics.mjs";
import {
  sensoryDefaults,
  hapticPulse,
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

test("Ambience starts at half level and haptics allow saved opt-outs", () => {
  const p = sensoryPreferences(null);
  assert.equal(p.environmentLevel, 0.5);
  assert.equal(mixChoices[0].environmentLevel, p.environmentLevel);
  assert.equal(p.haptics, true);
  const saved = sensoryPreferences({ environmentLevel: 0.82, haptics: false });
  assert.equal(saved.haptics, false);
  assert.equal(saved.environmentLevel, 0.82);
  const active = { now: 1000, supported: true, enabled: true };
  for (const kind of ["step", "stride", "link"]) {
    assert.ok(hapticPulse(kind, active) > 0 && hapticPulse(kind, active) <= 8);
    for (const gate of [
      { enabled: false },
      { supported: false },
      { reducedMotion: true },
      { hidden: true },
      { last: 960 },
    ]) {
      assert.equal(hapticPulse(kind, { ...active, ...gate }), 0);
    }
  }
  assert.equal(hapticPulse("nearby", active), 0);
  assert.equal(hapticPulse("reveal", active), 0);
});

test("District accents are distinct and stay below a deliberate press", () => {
  const arrivals = new Set();
  for (const place of Object.keys(tideProfiles)) {
    const reveal = tideCue(place, "reveal"),
      nearby = tideCue(place, "nearby"),
      press = tideCue(place, "press");
    arrivals.add(reveal.notes.join(","));
    assert.deepEqual(reveal.notes.slice(0, 2), nearby.notes);
    assert.ok(nearby.gain < reveal.gain && reveal.gain < press.gain);
  }
  assert.equal(arrivals.size, Object.keys(tideProfiles).length);
  assert.equal(tideCue("studio", "press"), undefined);
});

test("An approach needs a visible path, real movement and a clear departure before replay", () => {
  const signal = new ExhibitCue();
  const walk = (distance, now, presence = 0.7, speed = 1) =>
    signal.advance(
      {
        view: "walk",
        speed,
        waterfront: { place: "home", stop: "desk", distance, presence },
      },
      now,
    );
  assert.equal(walk(3, 0, 0.1), false);
  assert.equal(walk(3, 1), true);
  assert.equal(walk(4.1, 1.1), false);
  assert.equal(walk(3.9, 1.2), false);
  assert.equal(walk(3, 7), false);
  assert.equal(walk(7, 8), false);
  assert.equal(walk(3, 9), true);
  assert.equal(walk(8, 10), false);
  assert.equal(walk(3, 10.5), false);
  assert.equal(walk(8, 12), false);
  assert.equal(walk(3, 13, 0.8, 0), false);
});
