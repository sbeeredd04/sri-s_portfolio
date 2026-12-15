import assert from "node:assert/strict";
import { test } from "node:test";
import { InteractionSounds, glyphBeat } from "../app/lib/interaction-sound.mjs";
import { channels } from "../app/lib/receiver.mjs";

function radio(sampleRate = 48000) {
  const output = {};
  const context = {
    state: "running",
    currentTime: 1,
    sampleRate,
    createBuffer(channels, size, rate) {
      assert.equal(channels, 1);
      assert.equal(rate, sampleRate);
      const data = new Float32Array(size);
      return { getChannelData: () => data };
    },
    createBufferSource() {
      return {
        playbackRate: { value: 1 },
        start(when) {
          assert.equal(when, context.currentTime);
          assert.ok(this.buffer);
        },
        connect(to) {
          assert.equal(to, output);
        },
        disconnect() {
          this.disconnected = true;
        },
      };
    },
  };
  return new InteractionSounds(context, output);
}

test("Radio cues render once, have quiet edges and fit on a small audio graph", () => {
  for (const rate of [44100, 48000, 96000]) {
    const sound = radio(rate);
    const levels = {};
    let bytes = 0;
    for (const kind of ["press", "type", "confirm", "tune"]) {
      const source = sound.play(kind);
      const data = source.buffer.getChannelData(0);
      bytes += data.byteLength;
      assert.ok(data.length < rate * 0.16);
      assert.equal(Math.abs(data[0]), 0);
      assert.ok(Math.abs(data.at(-1)) < 1e-5);
      const peak = Math.max(...data.map(Math.abs));
      assert.ok(peak > 0.01 && peak < 0.13);
      levels[kind] = peak;
      source.onended();
      assert.ok(source.disconnected);
      sound.context.currentTime++;
      assert.equal(sound.play(kind).buffer, source.buffer);
      sound.context.currentTime++;
    }
    assert.ok(levels.type < levels.press * 0.5);
    assert.ok(bytes < 150000);
  }
});

test("Only the visible first, middle and final letters tick, even on long titles", () => {
  for (const { screen } of [...channels, { screen: "a".repeat(100) }]) {
    const selected = [...screen].filter(
      (c, i) => c !== " " && glyphBeat(i, screen.length),
    );
    assert.equal(selected.length, 3);
    assert.equal(selected[0], screen[0]);
    assert.equal(selected.at(-1), screen.at(-1));
  }
});

test("Rapid clocks and button transitions coalesce without masking a deliberate press", () => {
  const sound = radio();
  sound.context.state = "suspended";
  assert.equal(sound.play("tune"), undefined);
  assert.equal(sound.buffers.size, 0);
  sound.context.state = "running";
  const first = sound.play("type");
  for (let i = 0; i < 25; i++) {
    sound.context.currentTime += 0.002;
    assert.equal(sound.play("type"), undefined);
  }
  sound.context.currentTime += 0.02;
  const second = sound.play("type");
  assert.notEqual(first.playbackRate.value, second.playbackRate.value);
  assert.ok(sound.play("press"));
  assert.equal(sound.play("tune"), undefined);
  assert.equal(sound.play("type"), undefined);
  sound.context.currentTime += 0.11;
  assert.ok(sound.play("tune"));
});
