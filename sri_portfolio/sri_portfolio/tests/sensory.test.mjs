import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import {
  sensoryDefaults,
  sensoryPreferences,
  soundMix,
  hapticPulse,
  soundPlaces,
} from "../app/lib/sensory-design.mjs";
import { SoundEngine as BaseSoundEngine } from "../app/lib/sound-engine.mjs";
import { FakeAudio } from "./helpers/fake-media.mjs";
class SoundEngine extends BaseSoundEngine {
  constructor(ctx, options) {
    super(ctx, { ...options, createAudio: () => new FakeAudio() });
  }
}
import { entranceNotes } from "../app/lib/entrance-sound.mjs";

test("introduction is synchronized, resumes from its offset, and follows the music bus", () => {
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "planet",
    preferences: sensoryDefaults,
  });
  engine.introduction({ playing: true, position: 0 });
  assert.equal(ctx.oscillators.length, entranceNotes.length);
  assert.ok(ctx.oscillators.some((source) => source.frequency.value < 30));
  assert.ok(entranceNotes.some(([at, , duration]) => at + duration > 8));
  engine.introduction({ playing: false, position: 2700 });
  assert.ok(ctx.oscillators.every((source) => source.stopped));
  const previous = ctx.oscillators.length;
  engine.introduction({ playing: true, position: 2700 });
  assert.equal(
    ctx.oscillators.length - previous,
    entranceNotes.filter(([at, , duration]) => at + duration > 2.7).length,
  );
  engine.preferences = { ...sensoryDefaults, music: false };
  engine.mix();
  assert.equal(engine.introBus.gain.value, 0);
  engine.destroy(true);
  assert.ok(ctx.oscillators.every((source) => source.stopped));
});

test("world score is an original compact loop with bass headroom", () => {
  const { metrics } = JSON.parse(
    readFileSync(new URL("../public/audio/world-thread.json", import.meta.url)),
  );
  assert.equal(metrics.beat_seconds, 0.9);
  assert.ok(metrics.seconds > 55);
  assert.ok(metrics.peak_dbfs < -6);
  assert.ok(metrics.loop_boundary_delta < 0.005);
  assert.ok(
    statSync(new URL("../public/audio/world-thread.mp3", import.meta.url))
      .size < 500000,
  );
});

test("saved mute survives and invalid mixer levels are bounded", () => {
  assert.deepEqual(sensoryPreferences(null), sensoryDefaults);
  const prefs = sensoryPreferences({
    enabled: true,
    volume: Infinity,
    music: "false",
    effects: false,
  });
  assert.equal(prefs.volume, 0.42);
  assert.equal(prefs.music, true);
  assert.equal(prefs.effects, false);
  assert.equal(prefs.enabled, true);
  assert.equal(sensoryPreferences({ enabled: false }).enabled, false);
  assert.equal(sensoryPreferences({ musicLevel: NaN }).musicLevel, 1);
  assert.equal(
    soundMix("studio", sensoryPreferences({ environmentLevel: 0 })).environment,
    0,
  );
  assert.equal(
    soundMix("studio", sensoryPreferences({ effectsLevel: 0 })).effects,
    0,
  );
  assert.equal(sensoryPreferences({ volume: 50 }).volume, 1);
  assert.equal(sensoryPreferences({ volume: -1 }).volume, 0);
});

test("score and effects can be muted independently while keeping atmosphere", () => {
  const dry = soundMix("studio", {
    ...sensoryDefaults,
    music: false,
    effects: false,
  });
  assert.equal(dry.score, 0);
  assert.equal(dry.effects, 0);
  assert.ok(dry.environment > 0);
  const normal = soundMix("studio", sensoryDefaults);
  const reading = soundMix("studio", sensoryDefaults, { reading: true });
  const track = soundMix("studio", sensoryDefaults, { music: true });
  assert.ok(reading.score < normal.score / 2);
  assert.ok(reading.environment < normal.environment / 2);
  assert.ok(track.score < normal.score / 20);
  assert.ok(track.environment < normal.environment / 5);
  assert.ok(
    soundMix("court", sensoryDefaults).score <
      soundMix("entertainment", sensoryDefaults).score,
  );
});

test("haptics are brief, device-aware and independent of ambient events", () => {
  const allow = {
    enabled: true,
    supported: true,
    reducedMotion: false,
    hidden: false,
    now: 1000,
    last: 0,
  };
  for (const kind of ["press", "open", "close", "travel", "object"]) {
    assert.ok(hapticPulse(kind, allow) > 0);
    assert.ok(hapticPulse(kind, allow) <= 12);
  }
  for (const kind of [
    "welcome",
    "swish",
    "volley-hit",
    "basket-bounce",
    "hover",
    "thunder",
  ])
    assert.equal(hapticPulse(kind, allow), 0);
  for (const gate of [
    { enabled: false },
    { supported: false },
    { reducedMotion: true },
    { hidden: true },
    { last: 950 },
    { now: NaN },
  ])
    assert.equal(hapticPulse("press", { ...allow, ...gate }), 0);
});

class Param {
  value = 0;
  setValueAtTime(v) {
    this.value = v;
  }
  setTargetAtTime(v) {
    this.value = v;
  }
  linearRampToValueAtTime(v) {
    this.value = v;
  }
  exponentialRampToValueAtTime(v) {
    this.value = v;
  }
  cancelAndHoldAtTime() {}
}
class Node {
  gain = new Param();
  frequency = new Param();
  Q = new Param();
  playbackRate = new Param();
  connect(destination) {
    return destination;
  }
  disconnect() {
    this.disconnected = true;
  }
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
    this.onended?.();
  }
}
function context() {
  const ctx = {
    sampleRate: 100,
    currentTime: 1,
    state: "running",
    destination: new Node(),
    sources: [],
    oscillators: [],
  };
  ctx.createMediaElementSource = () => new Node();
  ctx.createGain =
    ctx.createConvolver =
    ctx.createBiquadFilter =
      () => new Node();
  ctx.createDynamicsCompressor = () =>
    Object.assign(
      new Node(),
      Object.fromEntries(
        ["threshold", "knee", "ratio", "attack", "release"].map((k) => [
          k,
          new Param(),
        ]),
      ),
    );
  ctx.createBuffer = (channels, length) => {
    const data = Array.from(
      { length: channels },
      () => new Float32Array(length),
    );
    return { getChannelData: (i) => data[i] };
  };
  ctx.createBufferSource = () => {
    const source = new Node();
    ctx.sources.push(source);
    return source;
  };
  ctx.createOscillator = () => {
    const source = new Node();
    ctx.oscillators.push(source);
    return source;
  };
  ctx.decodeAudioData = async () => ({});
  ctx.resume = async () => {
    ctx.state = "running";
  };
  ctx.suspend = async () => {
    ctx.state = "suspended";
  };
  ctx.close = async () => {
    ctx.state = "closed";
  };
  return ctx;
}
const flush = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

test("late asset loads cannot restore the sound of a place the visitor already left", async (t) => {
  const pending = new Map(),
    requests = [];
  t.mock.method(globalThis, "fetch", (url) => {
    requests.push(url);
    return new Promise((resolve) =>
      pending.set(url, () =>
        resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }),
      ),
    );
  });
  const ctx = context(),
    engine = new SoundEngine(ctx, {
      place: "planet",
      preferences: sensoryDefaults,
      weather: { kind: "storm", rain: 0 },
    });
  t.after(() => engine.destroy(true));
  assert.equal(
    requests.length,
    0,
    "assets should not fetch in the constructor",
  );
  const loading = engine.prepare();
  engine.update({ place: "trail" });
  pending.get("/audio/lakeside.mp3")();
  assert.equal(engine.score.track, "shoreline");
  assert.equal(engine.score.audio.paused, false);
  await flush();
  pending.get("/audio/open-air.mp3")();
  await loading;
  await flush();
  assert.equal(engine.loops.has("open-air"), false);
  assert.ok(engine.loops.get("lakeside").gain.gain.value > 0);
  assert.equal(engine.weather.gain.value, sensoryDefaults.environmentLevel);
  engine.update({ preferences: { ...sensoryDefaults, environmentLevel: 1 } });
  assert.equal(engine.weather.gain.value, 1);
  engine.update({ reading: true });
  assert.ok(engine.weather.gain.value < 0.5);
  engine.update({ place: "planet", weather: { kind: "clear", rain: 0 } });
  assert.equal(engine.loops.has("lakeside"), false);
  assert.equal(
    engine.weather.gain.value,
    0,
    "thunder must fade once the storm passes",
  );
  pending.get("/audio/open-air.mp3")();
  await engine.prepare();
  assert.equal(
    requests.filter((url) => url.includes("world-thread")).length,
    0,
  );
});

test("muting during a load cannot create late audio sources", async (t) => {
  let release;
  t.mock.method(
    globalThis,
    "fetch",
    () =>
      new Promise((resolve) => {
        release = () =>
          resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
      }),
  );
  const ctx = context(),
    engine = new SoundEngine(ctx, {
      place: "studio",
      preferences: { ...sensoryDefaults, music: false },
    });
  const loading = engine.prepare();
  const beforeMute = ctx.sources.length;
  engine.destroy(true);
  release();
  await loading;
  assert.equal(ctx.sources.length, beforeMute);
  assert.ok(ctx.sources.every((source) => source.stopped));
  assert.equal(ctx.state, "closed");
  assert.equal(engine.abort.signal.aborted, true);
});

test("a semantic cue and the click fallback sound once, and effects respect mute", (t) => {
  const ctx = context(),
    engine = new SoundEngine(ctx, {
      place: "planet",
      preferences: sensoryDefaults,
    });
  t.after(() => engine.destroy(true));
  engine.cue("open");
  const count = ctx.oscillators.length;
  engine.cue("press");
  assert.equal(ctx.oscillators.length, count);
  ctx.currentTime += 0.1;
  engine.cue("press");
  assert.equal(ctx.oscillators.length, count + 2);
  engine.preferences = { ...sensoryDefaults, effects: false };
  ctx.currentTime += 0.2;
  engine.cue("travel");
  assert.equal(ctx.oscillators.length, count + 2);
});

test("hidden audio suspends and destruction closes the entire graph", async (t) => {
  const ctx = context(),
    engine = new SoundEngine(ctx, {
      place: "planet",
      preferences: sensoryDefaults,
    });
  t.after(() => engine.destroy(true));
  engine.cue("travel");
  await engine.setHidden(true);
  assert.equal(engine.master.gain.value, 0);
  await new Promise((resolve) => setTimeout(resolve, 110));
  assert.equal(ctx.state, "suspended");
  await engine.setHidden(false);
  assert.equal(ctx.state, "running");
  assert.ok(engine.master.gain.value > 0);
  engine.destroy(true);
  assert.equal(ctx.state, "closed");
  assert.ok(ctx.oscillators.every((node) => node.stopped));
  assert.ok(engine.owned.every((node) => node.disconnected));
});

test("the original ambient assets retain headroom and fit within one megabyte", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../public/audio/provenance.json", import.meta.url)),
  );
  let bytes = 0;
  for (const [name, audio] of Object.entries(manifest.metrics)) {
    assert.ok(audio.peak_dbfs < -6);
    const size = statSync(
      new URL(`../public/audio/${name}.mp3`, import.meta.url),
    ).size;
    assert.equal(size, audio.bytes);
    bytes += size;
  }
  assert.ok(bytes < 1024 * 1024);
});

test("detail rooms choose their own music, and closing returns to the biome", async () => {
  const { soundDestination, soundPlaces } =
    await import("../app/lib/sensory-design.mjs");
  for (const id of [
    "work",
    "journey",
    "about",
    "music",
    "notes",
    "writing",
    "contact",
    "socials",
    "skills",
    "discoveries",
    "index",
  ]) {
    const room = soundDestination("studio", id);
    assert.ok(soundPlaces[room].track);
    assert.ok(
      statSync(
        new URL(
          `../public/audio/${soundPlaces[room].track}.mp3`,
          import.meta.url,
        ),
      ).size > 0,
    );
  }
  assert.equal(soundDestination("studio", "music", "shows"), "room-cinema");
  assert.equal(soundDestination("trail", null, "shows"), "trail");
  assert.notEqual(
    soundPlaces["room-work"].track,
    soundPlaces["room-about"].track,
  );
  const foreground = soundMix("room-cinema", sensoryDefaults, {
    reading: true,
    music: true,
  });
  assert.equal(foreground.score, 0);
  assert.equal(foreground.environment, 0);
});

test("late room scores stay silent after leaving and independent music mute wins", async (t) => {
  const pending = new Map();
  t.mock.method(
    globalThis,
    "fetch",
    (url) =>
      new Promise((resolve) =>
        pending.set(url, () =>
          resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }),
        ),
      ),
  );
  const engine = new SoundEngine(context(), {
    place: "room-work",
    preferences: sensoryDefaults,
    reading: true,
  });
  t.after(() => engine.destroy(true));
  const load = engine.prepare();
  engine.update({ place: "room-about" });
  for (const name of ["quiet-room", "rain-window"])
    pending.get(`/audio/${name}.mp3`)();
  await flush();
  await load;
  await flush();
  assert.equal(engine.loops.has("quiet-room"), false);
  assert.equal(engine.score.track, "paper-light");
  assert.ok(engine.score.gain.gain.value > 0);
  engine.update({ preferences: { ...sensoryDefaults, music: false } });
  assert.equal(engine.score.gain.gain.value, 0);
  assert.equal(engine.score.audio.paused, true);
  assert.ok(engine.loops.get("rain-window").gain.gain.value > 0);
  engine.update({ music: true });
  assert.equal(engine.loops.get("rain-window").gain.gain.value, 0);
});

test("room arrangements are small, loopable assets with headroom", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../public/audio/room-scores.json", import.meta.url)),
  );
  let bytes = 0;
  for (const [name, track] of Object.entries(manifest.metrics)) {
    assert.ok(track.peak_dbfs < -10);
    assert.ok(track.loop_boundary_delta < 0.01);
    assert.equal(
      statSync(new URL(`../public/audio/${name}.mp3`, import.meta.url)).size,
      track.bytes,
    );
    bytes += track.bytes;
  }
  assert.ok(bytes < 450000);
});

test("home plays the city, not a permanent storm", () => {
  assert.equal(soundPlaces.studio.bed, "open-air");
  const engine = new SoundEngine(context(), {
    place: "studio",
    preferences: sensoryDefaults,
    weather: { kind: "clear", rain: 0, fog: 0 },
  });
  engine.mix();
  assert.ok(engine.city.gain.value > 0, "street layer audible at home");
  assert.equal(engine.weather.gain.value, 0, "no thunder on a clear day");
  engine.update({ place: "trail" });
  assert.equal(engine.city.gain.value, 0, "street layer stays home");
  engine.destroy(true);
});

test("the keynote hall murmurs and applauds, and only there", () => {
  const engine = new SoundEngine(context(), {
    place: "keynote",
    preferences: sensoryDefaults,
    weather: { kind: "clear", rain: 0, fog: 0 },
  });
  try {
    engine.mix();
    assert.ok(engine.hall.gain.value > 0, "room of people audible");
    assert.ok(engine.murmur?.length, "murmur started");
    assert.equal(engine.city.gain.value, 0, "no street layer indoors");
    engine.applause(0);
    engine.update({ place: "projects" });
    assert.equal(engine.hall.gain.value, 0, "the hall stays in the hall");
  } finally {
    engine.destroy(true);
  }
});

test("the camp fire crackles only at the camp", () => {
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "camp",
    preferences: sensoryDefaults,
    weather: { kind: "clear", rain: 0, fog: 0 },
  });
  try {
    engine.mix();
    assert.ok(engine.fire.gain.value > 0, "fire audible");
    assert.ok(engine.roar, "roar started");
    const before = ctx.sources.length;
    engine.cityCues();
    assert.ok(ctx.sources.length > before, "crackles scheduled");
    engine.update({ place: "trail" });
    assert.equal(engine.fire.gain.value, 0, "fire stays at the camp");
  } finally {
    engine.destroy(true);
  }
});

test("Fieldnotes chimes without the street hum following", () => {
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "studio",
    preferences: sensoryDefaults,
    weather: { kind: "clear", rain: 0, fog: 0 },
  });
  try {
    engine.mix();
    assert.ok(engine.humGain.gain.value > 0, "hum at home");
    engine.update({ place: "future" });
    assert.ok(engine.city.gain.value > 0, "garden bus open");
    assert.equal(engine.humGain.gain.value, 0, "no street hum in the garden");
    const before = ctx.oscillators.length;
    engine.nextCityCue = 0;
    engine.cityCues();
    assert.ok(ctx.oscillators.length > before, "chimes rang");
  } finally {
    engine.destroy(true);
  }
});

test("first interaction has an audible bus before background downloads finish", (t) => {
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "planet",
    preferences: sensoryDefaults,
  });
  t.after(() => engine.destroy(true));
  assert.equal(engine.master.gain.value, sensoryDefaults.volume);
  assert.ok(engine.effects.gain.value > 0);
  engine.cue("press");
  assert.equal(ctx.oscillators.length, 2);
  assert.ok(ctx.oscillators.every((source) => source.type === "sine"));
  assert.equal(engine.loaded.size, 0);
  ctx.currentTime += 1;
  engine.preferences.enabled = false;
  engine.cue("press");
  assert.equal(
    ctx.oscillators.length,
    2,
    "remembered master mute suppresses interaction sounds",
  );
});

test("micro sounds never swallow a click and rapid typing stays bounded", (t) => {
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "studio",
    preferences: sensoryDefaults,
  });
  t.after(() => engine.destroy(true));
  engine.cue("type");
  const typed = ctx.oscillators.length;
  for (let i = 0; i < 30; i++) engine.cue("type");
  assert.equal(ctx.oscillators.length, typed);
  engine.cue("press");
  assert.equal(ctx.oscillators.length, typed + 2);
});

test("travel has low body, finite sources, and follows the effects mute", (t) => {
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "planet",
    preferences: sensoryDefaults,
  });
  t.after(() => engine.destroy(true));
  engine.cue("travel");
  assert.ok(ctx.oscillators.some((node) => node.frequency.value < 100));
  assert.ok(ctx.oscillators.every((node) => node.stopped));
  const count = ctx.oscillators.length;
  engine.preferences.effects = false;
  ctx.currentTime += 2;
  engine.cue("welcome");
  assert.equal(ctx.oscillators.length, count);
});

// Unlike the basic fake, this clock keeps scheduled notes alive until onended.
function scheduledContext() {
  const ctx = context();
  for (const method of ["createOscillator", "createBufferSource"]) {
    const create = ctx[method];
    ctx[method] = () => {
      const node = create();
      node.start = (at) => {
        node.startsAt = at;
      };
      node.stop = (at = ctx.currentTime) => {
        node.stopsAt = at;
      };
      return node;
    };
  }
  return ctx;
}

test("morph sound follows the decode score, has a bass octave and a bounded voice count", () => {
  const ctx = scheduledContext();
  const engine = new SoundEngine(ctx, {
    place: "studio",
    preferences: sensoryDefaults,
  });
  engine.cue("morph", { destination: "projects" });
  assert.equal(ctx.oscillators.length, 4);
  assert.equal(ctx.sources.length, 1);
  assert.ok(ctx.oscillators[0].frequency.value < 100);
  assert.equal(
    ctx.oscillators[1].frequency.value,
    ctx.oscillators[0].frequency.value * 2,
  );
  assert.equal(ctx.oscillators[2].startsAt, ctx.currentTime + 0.72);
  assert.ok(
    [...ctx.oscillators, ...ctx.sources].every(
      (n) => n.stopsAt <= ctx.currentTime + 1.1,
    ),
  );
  const count = ctx.oscillators.length;
  engine.cue("press"); // Bubbling click must not double the score.
  assert.equal(ctx.oscillators.length, count);
  [...ctx.oscillators, ...ctx.sources].forEach((n) => n.onended());
  assert.equal(engine.nodes.size, 0);
  engine.destroy(true);
});

test("rapid biome changes cancel the old resolution; pause and effects mute cancel pending notes", async (t) => {
  const ctx = scheduledContext();
  const engine = new SoundEngine(ctx, {
    place: "studio",
    preferences: sensoryDefaults,
  });
  t.after(() => engine.destroy(true));
  engine.prepare = async () => {};
  engine.cue("morph", { destination: "projects" });
  const first = [...ctx.oscillators, ...ctx.sources];
  ctx.currentTime += 0.02; // Faster than the ordinary click rate limit.
  engine.cue("morph", { destination: "court" });
  assert.ok(first.every((n) => n.stopsAt <= ctx.currentTime + 0.085));
  assert.equal(ctx.oscillators.length, 8);
  engine.cue("cancel-morph");
  assert.ok(ctx.oscillators.every((n) => n.stopsAt <= ctx.currentTime + 0.085));
  ctx.currentTime += 1;
  engine.cue("morph", { destination: "trail" });
  engine.update({ preferences: { ...sensoryDefaults, effects: false } });
  assert.ok(ctx.oscillators.every((n) => n.stopsAt <= ctx.currentTime + 0.085));
  const mutedCount = ctx.oscillators.length;
  engine.cue("morph", { destination: "future" });
  assert.equal(ctx.oscillators.length, mutedCount);
  engine.update({ preferences: sensoryDefaults });
  engine.cue("morph", { destination: "future" });
  await engine.setHidden(true);
  assert.ok(ctx.oscillators.every((n) => n.stopsAt <= ctx.currentTime + 0.085));
  engine.destroy(true);
});

test("a failed streamed bed cannot silence working cues or a loaded score", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => ({
    ok: !url.includes(soundPlaces.planet.bed),
    arrayBuffer: async () => new ArrayBuffer(8),
  });
  let released = 0;
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "planet",
    preferences: sensoryDefaults,
    onDispose: () => released++,
  });
  try {
    await engine.prepare();
    assert.equal(engine.disposed, false);
    assert.equal(engine.score.track, soundPlaces.planet.track);
    assert.equal(engine.score.audio.paused, false);
    assert.ok(!engine.loaded.has(soundPlaces.planet.bed));
    engine.cue("press");
    assert.ok(ctx.oscillators.length > 0);
  } finally {
    engine.destroy(true);
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(released, 1);
    globalThis.fetch = original;
  }
});

test("leaving a destination stops and releases its decoded ambience", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    arrayBuffer: async () => new ArrayBuffer(8),
  }));
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "planet",
    preferences: sensoryDefaults,
  });
  t.after(() => engine.destroy(true));
  await engine.prepare();
  const previous = engine.loops.get("open-air");
  engine.update({ place: "trail" });
  await engine.prepare();
  assert.deepEqual([...engine.loops.keys()], ["lakeside"]);
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal(previous.source.stopped, true);
  assert.equal(previous.source.buffer, null);
  assert.equal(previous.warmth.disconnected, true);
  assert.equal(engine.loaded.size, 0);
});

test("rapid interaction bursts are bounded while semantic cues still win", (t) => {
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "planet",
    preferences: sensoryDefaults,
  });
  t.after(() => engine.destroy(true));
  engine.cue("open");
  const first = ctx.oscillators.length;
  for (let i = 0; i < 8; i++) {
    ctx.currentTime += 0.01;
    engine.cue("press");
  }
  assert.equal(ctx.oscillators.length, first);
  ctx.currentTime += 0.02;
  engine.cue("press");
  assert.equal(ctx.oscillators.length, first + 2);
  assert.equal(engine.effectsCompressor.threshold.value, -20);
  assert.ok(engine.effectsCompressor.knee.value > 10);
});

const streetFrame = {
  dt: 1 / 60,
  view: "walk",
  x: 1.7,
  z: 3,
  yaw: 0,
  speed: 1.5,
  distance: 0.025,
  phase: 0,
  ride: false,
  tramZ: -5,
  paused: false,
};

test("Night Line rotates the surf with the camera, responds to wind and closes the glass at the desk", (t) => {
  const ctx = context();
  ctx.sampleRate = 48000;
  ctx.createStereoPanner = () =>
    Object.assign(new Node(), { pan: new Param() });
  const engine = new SoundEngine(ctx, {
    place: "studio",
    preferences: sensoryDefaults,
    weather: { wind: 2, rain: 0 },
  });
  t.after(() => engine.destroy(true));
  assert.equal(engine.coast, undefined);
  engine.drive(streetFrame);
  const coast = engine.coast;
  assert.ok(coast.surf.pan.value < 0 && coast.breeze.pan.value < 0);
  const breeze = coast.breeze.level.value;
  assert.equal(coast.fan.level.value, 0);
  assert.equal(coast.window.frequency.value, 16500);
  ctx.currentTime += 0.2;
  engine.weatherState = { wind: 14, rain: 1 };
  engine.drive({ ...streetFrame, yaw: Math.PI });
  assert.ok(coast.surf.pan.value > 0 && coast.breeze.pan.value > 0);
  assert.ok(coast.breeze.level.value > breeze * 3);
  engine.drive({ ...streetFrame, view: "studio", x: 7.7, z: -8.5, speed: 0 });
  const desk = coast.fan.level.value;
  assert.ok(desk > 0);
  assert.equal(coast.window.frequency.value, 880);
  assert.ok(engine.exterior.gain.value < 0.4);
  ctx.currentTime += 0.2;
  engine.drive({ ...streetFrame, view: "studio", x: 14, z: -12, speed: 0 });
  assert.ok(coast.fan.level.value < desk * 0.25);
  engine.drive({ ...streetFrame, view: "home", speed: 0 });
  assert.equal(coast.fan.level.value, 0);
  assert.equal(engine.exterior.gain.value, 1);
  assert.equal(
    ctx.sources.length,
    4,
    "continuous layers are shared across rooms",
  );
  engine.destroy(true);
  assert.ok(ctx.sources.every((s) => s.stopped && s.disconnected));
  assert.ok(engine.owned.every((n) => n.disconnected));
});

test("Skinned contacts trigger damp stone, real indoor travel triggers wood, and blocked travel stays quiet", (t) => {
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "studio",
    preferences: sensoryDefaults,
    weather: { rain: 0.73 },
  });
  t.after(() => engine.destroy(true));
  engine.drive({ ...streetFrame, phase: 0.49 });
  const layers = ctx.sources.length;
  engine.drive({ ...streetFrame, phase: 0.51 });
  assert.equal(ctx.oscillators.length, 1);
  assert.equal(ctx.oscillators[0].frequency.value, 66);
  assert.equal(ctx.sources.length, layers + 2, "sole and wet grit");
  for (const phase of [0.73, 0.83, 0.95, 0.01]) {
    ctx.currentTime += 0.1;
    engine.drive({ ...streetFrame, phase, distance: 0 });
  }
  assert.equal(ctx.oscillators.length, 1);
  for (let i = 0; i < 20; i++) {
    ctx.currentTime += streetFrame.dt;
    engine.drive({ ...streetFrame, view: "studio" });
  }
  assert.equal(ctx.oscillators.length, 2);
  assert.equal(ctx.oscillators.at(-1).frequency.value, 119);
  assert.equal(
    ctx.sources.length,
    layers + 3,
    "dry floorboards even during rain",
  );
  engine.drive({ ...streetFrame, view: "studio", distance: 7 });
  assert.equal(
    ctx.oscillators.length,
    2,
    "a teleport cannot generate footsteps",
  );
});

test("The harbor bell has its own lower partials and observes the music and effects controls", (t) => {
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "planet",
    preferences: { ...sensoryDefaults },
  });
  t.after(() => engine.destroy(true));
  ctx.currentTime += 1;
  engine.cue("harbor-bell");
  assert.deepEqual(
    ctx.oscillators.map((o) => o.frequency.value),
    [294, 585, 703, 880, 1234],
  );
  ctx.currentTime += 1;
  engine.focus.music = true;
  engine.cue("harbor-bell");
  ctx.currentTime += 1;
  engine.focus.music = false;
  engine.preferences.effects = false;
  engine.cue("harbor-bell");
  assert.equal(ctx.oscillators.length, 5);
});

test("Cable sound follows rail travel with one boarding bell and no phantom replay on resume", (t) => {
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "studio",
    preferences: sensoryDefaults,
  });
  t.after(() => engine.destroy(true));
  engine.drive(streetFrame);
  const ride = { ...streetFrame, ride: true, speed: 0, distance: 0, dt: 0.05 };
  engine.drive(ride);
  assert.equal(
    ctx.oscillators.length,
    6,
    "two strikes with three bell overtones each",
  );
  const layers = ctx.sources.length;
  for (let i = 1; i <= 20; i++) {
    ctx.currentTime += ride.dt;
    engine.drive({ ...ride, tramZ: ride.tramZ - i * 0.2 });
  }
  const coast = engine.coast;
  assert.ok(coast.rails.level.value > 0);
  assert.equal(
    ctx.sources.length,
    layers + 2,
    "one pair of rail joint transients",
  );
  engine.drive({ ...ride, paused: true, tramZ: -9 });
  assert.equal(coast.motion.gain.value, 0);
  assert.equal(coast.sea.gain.value, 0);
  ctx.currentTime += 5;
  engine.drive({ ...ride, tramZ: -9 });
  assert.equal(ctx.oscillators.length, 6);
  assert.equal(coast.rails.level.value, 0);
  engine.drive(streetFrame);
  assert.equal(coast.car.gain.value, 0);
  assert.ok(coast.motion.gain.value > 0);
  engine.focus.music = true;
  engine.mix();
  assert.equal(coast.motion.gain.value, 0);
  assert.equal(coast.room.gain.value, 0);
  engine.drive(ride);
  assert.equal(
    ctx.oscillators.length,
    6,
    "the foreground track keeps priority",
  );
});

test("Spatial playback respects saved mute, separate effects and atmosphere levels, and hidden-tab suspension", async (t) => {
  const ctx = context();
  const engine = new SoundEngine(ctx, {
    place: "studio",
    preferences: { ...sensoryDefaults, enabled: false },
  });
  t.after(() => engine.destroy(true));
  engine.drive(streetFrame);
  assert.equal(engine.coast, undefined);
  engine.preferences = { ...sensoryDefaults, effects: false };
  engine.drive({ ...streetFrame, ride: true });
  assert.equal(ctx.oscillators.length, 0);
  assert.ok(engine.coast.sea.gain.value > 0);
  engine.preferences = { ...sensoryDefaults, environmentLevel: 0 };
  engine.mix();
  assert.equal(engine.coast.sea.gain.value, 0);
  assert.equal(engine.coast.room.gain.value, 0);
  assert.equal(engine.coast.motion.gain.value, 1);
  await engine.setHidden(true);
  assert.equal(engine.coast.motion.gain.value, 0);
  await engine.setHidden(false);
  assert.equal(engine.coast.motion.gain.value, 1);
});

const waterfrontFrame = {
  view: "walk",
  dt: 0.02,
  speed: 0,
  distance: 0,
  paused: false,
  night: false,
  waterfront: {
    place: "home",
    stop: "coffee",
    surface: "timber",
    yaw: 0,
    indoor: 1,
    pan: -0.5,
    shore: 0,
    presence: 1,
    waterPan: 0.5,
    distance: 0,
  },
};

function waterfrontEngine(t) {
  t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    arrayBuffer: async () => new ArrayBuffer(8),
  }));
  const ctx = context();
  ctx.sampleRate = 48000;
  ctx.createStereoPanner = () =>
    Object.assign(new Node(), { pan: new Param() });
  const engine = new SoundEngine(ctx, {
    place: "bay-home",
    preferences: sensoryDefaults,
  });
  t.after(() => engine.destroy(true));
  return { engine, ctx };
}

test("Waterfront arrivals reuse the score player and unload the previous ambience", async (t) => {
  const { engine } = waterfrontEngine(t);
  const player = engine.score.audio;
  const tracks = new Set();
  const stops = [
    "home",
    "foundry",
    "after-hours",
    "cinema",
    "fieldnotes",
    "map",
  ];
  for (const id of stops) {
    const place = `bay-${id}`;
    engine.update({ place });
    await engine.prepare();
    const { track, bed } = soundPlaces[place];
    assert.equal(engine.score.audio, player);
    assert.equal(player.src, `/audio/${track}.mp3`);
    assert.equal(player.paused, false);
    assert.deepEqual([...engine.loops.keys()], [bed]);
    assert.ok(engine.loops.get(bed).gain.gain.value > 0);
    for (const file of [track, bed])
      assert.ok(
        statSync(new URL(`../public/audio/${file}.mp3`, import.meta.url)).size,
      );
    tracks.add(track);
  }
  assert.equal(tracks.size, stops.length);

  // Once the scene is active the previous phrase fades first. Crossing the
  // Foundry on the way home should never start its score in between.
  engine.drive(waterfrontFrame);
  const prior = player.src;
  engine.update({ place: "bay-foundry" });
  engine.update({ place: "bay-home" });
  assert.equal(player.src, prior);
  await new Promise((resolve) => setTimeout(resolve, 310));
  assert.equal(player.src, `/audio/${soundPlaces["bay-home"].track}.mp3`);
  assert.equal(player.paused, false);
});

test("Turning at the café moves the cup and surf independently on a fixed audio graph", (t) => {
  const { engine, ctx } = waterfrontEngine(t);
  engine.drive(waterfrontFrame);
  const { coast } = engine;
  assert.ok(coast.local.pan.value < 0 && coast.surf.pan.value > 0);
  const graph = () => [
    engine.owned.length,
    ctx.sources.length,
    ctx.oscillators.length,
  ];
  const before = graph();
  for (let i = 0; i < 50; i++) {
    ctx.currentTime += waterfrontFrame.dt;
    engine.drive({
      ...waterfrontFrame,
      waterfront: { ...waterfrontFrame.waterfront, pan: 0.5, waterPan: -0.5 },
    });
  }
  assert.ok(coast.local.pan.value > 0 && coast.surf.pan.value < 0);
  assert.deepEqual(graph(), before);
  // Leave time for an automatic accent, then ensure it cannot retrigger
  // every frame and its one-shots have all left the registry.
  ctx.currentTime += 2;
  const active = engine.nodes.size;
  engine.drive(waterfrontFrame);
  const accent = graph();
  assert.ok(accent[1] > before[1]);
  engine.drive(waterfrontFrame);
  assert.deepEqual(graph(), accent);
  assert.equal(engine.nodes.size, active);
  engine.destroy(true);
  assert.ok(coast.local.disconnected);
  assert.ok(ctx.sources.every((s) => s.stopped && s.disconnected));
});

test("Exhibit feedback follows effects and listening previews follow ambience", (t) => {
  const { engine, ctx } = waterfrontEngine(t);
  engine.drive(waterfrontFrame);
  const plays = (kind) => {
    ctx.currentTime += 2;
    const before = ctx.sources.length;
    engine.cue(kind, { texture: "coffee" });
    return ctx.sources.length > before;
  };
  engine.update({ preferences: { ...sensoryDefaults, effects: false } });
  assert.equal(plays("exhibit"), false);
  assert.equal(plays("audition"), true);
  engine.update({ preferences: { ...sensoryDefaults, environmentLevel: 0 } });
  assert.equal(plays("exhibit"), true);
  assert.equal(plays("audition"), false);
  engine.update({ preferences: sensoryDefaults, music: true });
  assert.equal(plays("exhibit"), false);
  assert.equal(plays("audition"), false);
});

test("Quiet mode pauses the waterfront score and blocks cues until resumed", async (t) => {
  const { engine, ctx } = waterfrontEngine(t);
  await engine.prepare();
  engine.drive(waterfrontFrame);
  assert.equal(engine.score.audio.paused, false);
  const silent = () => {
    const count = ctx.sources.length + ctx.oscillators.length;
    for (const kind of ["exhibit", "audition", "press"]) {
      ctx.currentTime++;
      engine.cue(kind, { texture: "coffee" });
    }
    assert.equal(ctx.sources.length + ctx.oscillators.length, count);
  };
  engine.update({ quiet: true });
  assert.equal(engine.master.gain.value, 0);
  assert.equal(engine.score.audio.paused, true);
  silent();
  engine.update({ quiet: false });
  assert.ok(engine.master.gain.value > 0);
  assert.equal(engine.score.audio.paused, false);
  await engine.setHidden(true);
  silent();
  await engine.setHidden(false);
  const before = ctx.sources.length;
  engine.cue("exhibit", { texture: "coffee" });
  assert.ok(ctx.sources.length > before);
  engine.destroy(true);
  silent();
  assert.equal(engine.score.audio.removed, true);
  assert.equal(engine.nodes.size, 0);
});

test("A nearby cue sounds once per approach and leaves the next press available", (t) => {
  const { engine, ctx } = waterfrontEngine(t);
  const walk = (distance) =>
    engine.drive({
      ...waterfrontFrame,
      speed: 1.45,
      distance: 0.029,
      phase: 0.25,
      waterfront: { ...waterfrontFrame.waterfront, distance },
    });
  walk(7);
  const before = ctx.oscillators.length;
  const active = engine.nodes.size;
  walk(3.99);
  assert.equal(ctx.oscillators.length, before + 2);
  walk(4.2);
  walk(3.9);
  assert.equal(ctx.oscillators.length, before + 2);
  engine.cue("press");
  assert.equal(ctx.oscillators.length, before + 4);
  assert.equal(engine.nodes.size, active);
  for (const state of [
    { quiet: true },
    { quiet: false, music: true },
    { music: false, preferences: { ...sensoryDefaults, effectsLevel: 0 } },
  ]) {
    engine.update(state);
    const silent = ctx.oscillators.length;
    ctx.currentTime += 2;
    engine.cue("reveal");
    assert.equal(ctx.oscillators.length, silent);
  }
});

test("Waterfront letters share the effects channel and respect quiet, media and volume", (t) => {
  const { engine, ctx } = waterfrontEngine(t);
  const count = () => ctx.sources.length;
  const start = count();
  engine.cue("glyph");
  assert.equal(count(), start + 1);
  const key = ctx.sources.at(-1);
  assert.equal(engine.keys.output, engine.effects);
  engine.cue("type");
  assert.equal(count(), start + 1);
  key.onended();
  assert.ok(key.disconnected && !engine.nodes.has(key));
  for (const state of [
    { quiet: true },
    { quiet: false, music: true },
    { music: false, preferences: { ...sensoryDefaults, enabled: false } },
    { preferences: { ...sensoryDefaults, effects: false } },
    { preferences: { ...sensoryDefaults, effectsLevel: 0 } },
    { preferences: { ...sensoryDefaults, volume: 0 } },
  ]) {
    engine.update(state);
    ctx.currentTime++;
    engine.cue("glyph");
    engine.cue("type");
    assert.equal(count(), start + 1);
  }
  engine.update({ preferences: sensoryDefaults });
  ctx.currentTime++;
  engine.cue("type");
  assert.equal(count(), start + 2);
  assert.equal(ctx.sources.at(-1).buffer, key.buffer);
});

test("Studio gusts lift existing grove voices without another noise loop or pause burst", (t) => {
  const { engine, ctx } = waterfrontEngine(t);
  const frame = {
    ...waterfrontFrame,
    studyGust: 0.05,
    waterfront: {
      ...waterfrontFrame.waterfront,
      place: "foundry",
      stop: "agent-garden",
      indoor: 0,
    },
  };
  engine.weatherState = { wind: 8 };
  engine.drive(frame);
  const { coast } = engine;
  const loops = () => ctx.sources.filter((node) => node.loop).length;
  const originalLoops = loops();
  const sources = ctx.sources.length;
  const calm = coast.mix;
  ctx.currentTime = coast.nextAccent + 0.1;
  engine.drive(frame);
  assert.equal(ctx.sources.length, sources);
  ctx.currentTime += 0.15;
  const gust = { ...frame, studyGust: 0.88 };
  engine.drive(gust);
  assert.ok(coast.mix.breeze > calm.breeze);
  assert.ok(coast.mix.hz > calm.hz);
  assert.ok(coast.mix.level > calm.level && coast.mix.level < 1);
  assert.ok(ctx.sources.length > sources);
  assert.equal(loops(), originalLoops);
  const after = ctx.sources.length;
  ctx.currentTime = coast.nextAccent + 1;
  engine.drive({ ...gust, paused: true });
  assert.equal(coast.sea.gain.value, 0);
  assert.equal(coast.room.gain.value, 0);
  ctx.currentTime += 30;
  engine.drive(gust);
  assert.equal(ctx.sources.length, after);
  engine.preferences = { ...sensoryDefaults, enabled: false };
  engine.mix();
  ctx.currentTime += 30;
  engine.drive(gust);
  assert.equal(coast.sea.gain.value, 0);
  assert.equal(ctx.sources.length, after);
});
