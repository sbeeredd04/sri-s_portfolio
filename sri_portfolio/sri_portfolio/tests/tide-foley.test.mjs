import test from "node:test";
import assert from "node:assert/strict";
import { playLocalAccent, playLocalTouch } from "../app/lib/tide-foley.mjs";
import { SoundEngine } from "../app/lib/sound-engine.mjs";
import { sensoryDefaults } from "../app/lib/sensory-design.mjs";

const textures = [
  "harbor",
  "studio",
  "coffee",
  "gallery",
  "lab",
  "vinyl",
  "piano",
  "cinema",
  "paper",
  "grove",
  "lookout",
];

function parameter() {
  const events = [];
  const schedule = (value, time) => {
    assert.ok(Number.isFinite(value) && time >= (events.at(-1)?.time ?? 0));
    events.push({ value, time });
  };
  return {
    events,
    setValueAtTime: schedule,
    linearRampToValueAtTime: schedule,
    exponentialRampToValueAtTime(value, time) {
      assert.ok(value > 0 && events.at(-1).value > 0);
      schedule(value, time);
    },
  };
}

// Record audio-clock automation without playing anything through a device.
function fixture() {
  const graph = [];
  function create() {
    const node = {
      gain: parameter(),
      frequency: parameter(),
      Q: {},
      connect(next) {
        this.out = next;
        return next;
      },
      disconnect() {
        this.out = null;
      },
      start(time, offset) {
        this.startAt = time;
        this.offset = offset;
      },
      stop(time) {
        this.stopAt = time;
      },
    };
    graph.push(node);
    return node;
  }
  const engine = {
    context: {
      currentTime: 3.7,
      state: "running",
      createOscillator: create,
      createBufferSource: create,
      createGain: create,
      createBiquadFilter: create,
    },
    noise: { duration: 1 },
    focus: { music: false },
    preferences: { ...sensoryDefaults },
    nodes: new Set(),
    track: SoundEngine.prototype.track,
  };
  return { engine, output: {}, graph };
}

function render(play, texture, seed) {
  const { engine, output, graph } = fixture();
  const count = play(engine, output, texture, { random: () => seed });
  assert.equal(count, engine.nodes.size);
  assert.ok(count >= 1 && count <= 5, texture);
  assert.ok(graph.length <= 15);
  const shape = [];
  for (const source of engine.nodes) {
    const { startAt, stopAt } = source;
    const length = stopAt - engine.context.currentTime;
    assert.ok(startAt >= engine.context.currentTime && stopAt > startAt);
    assert.ok(length < (play === playLocalTouch ? 0.65 : 1.37));
    const spectral = source.buffer ? source.out : source;
    if (source.buffer) {
      assert.equal(source.buffer, engine.noise);
      assert.ok(!source.loop);
      assert.ok(source.offset >= 0 && source.offset + stopAt - startAt < 1);
    }
    assert.ok(
      spectral.frequency.events.every(
        ({ value }) => value > 60 && value < 3000,
      ),
    );
    const envelope = spectral.out;
    assert.equal(envelope.out, output);
    const { events } = envelope.gain;
    assert.deepEqual(events[0], { value: 0, time: startAt });
    assert.equal(events.at(-1).value, 0);
    assert.ok(events.at(-1).time < stopAt);
    const peak = Math.max(...events.map((e) => e.value));
    assert.ok(peak > 0 && peak <= (source.buffer ? 0.18 : 0.06));
    shape.push([spectral.frequency.events, events]);
    source.onended();
  }
  assert.equal(engine.nodes.size, 0);
  assert.ok(graph.every((node) => node.out === null));
  return JSON.stringify(shape);
}

test("Eleven waterfront textures have distinct bounded sounds on both mixer buses", () => {
  const fingerprints = new Set();
  for (const play of [playLocalTouch, playLocalAccent]) {
    for (const texture of textures) {
      const first = render(play, texture, 0);
      assert.notEqual(first, render(play, texture, 0.9999));
      fingerprints.add(first);
    }
  }
  assert.equal(fingerprints.size, 2 * textures.length);
});

test("Muted buses, foreground media, hidden pages and suspension prevent source creation", () => {
  for (const play of [playLocalTouch, playLocalAccent]) {
    const { engine, output, graph } = fixture();
    for (const [obj, key, value] of [
      [engine, "disposed", true],
      [engine, "hidden", true],
      [engine.context, "state", "suspended"],
      [engine.focus, "music", true],
      [engine.preferences, "volume", 0],
      [engine.preferences, "enabled", false],
      [
        engine.preferences,
        play === playLocalTouch ? "effectsLevel" : "environmentLevel",
        0,
      ],
    ]) {
      const original = obj[key];
      obj[key] = value;
      assert.equal(play(engine, output, "coffee"), 0);
      obj[key] = original;
    }
    for (const level of [0, -1, NaN, Infinity])
      assert.equal(play(engine, output, "coffee", { level }), 0);
    assert.equal(play(engine, output, "other"), 0);
    assert.equal(graph.length, 0);
    engine.preferences.effects = false;
    assert.equal(
      play(engine, output, "paper"),
      play === playLocalTouch ? 0 : 3,
    );
  }
});

test("Felt key mechanics remain when music is off and the grove quietens at night or in storms", () => {
  const { engine, output } = fixture();
  engine.preferences.music = false;
  assert.equal(playLocalTouch(engine, output, "piano"), 1);
  engine.preferences.music = true;
  engine.preferences.musicLevel = 0;
  assert.equal(playLocalAccent(engine, output, "piano"), 1);
  const random = () => 0;
  assert.equal(
    playLocalAccent(engine, output, "grove", { random, night: true }),
    2,
  );
  engine.weatherState = { kind: "storm" };
  assert.equal(playLocalAccent(engine, output, "grove", { random }), 2);
  assert.ok([...engine.nodes].every((n) => n.buffer === engine.noise));
  engine.weatherState = { kind: "clear" };
  assert.equal(playLocalAccent(engine, output, "grove", { random }), 4);
});
