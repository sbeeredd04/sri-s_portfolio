import { test } from "node:test";
import assert from "node:assert/strict";
import { chapterMotion, chapterFrame } from "../app/lib/chapter-motion.mjs";
import { islands } from "../app/lib/tide-survey.mjs";

const count = islands.length;
const last = count - 1;
test("chapter camera, route trace and active copy agree at the stops and in both directions", () => {
  for (let i = 0; i < count; i++) {
    assert.deepEqual(chapterMotion(i, count), {
      index: i,
      progress: i,
      journey: i,
    });
    if (i === last) break;
    for (const step of [0.49, 0.5, 0.51, 0.5, 0.49]) {
      const frame = chapterMotion(i + step, count);
      assert.equal(frame.index, step < 0.5 ? i : i + 1);
      assert.equal(frame.journey, frame.progress);
    }
  }
});
test("overscroll and the transition into work do not overrun the chapter map", () => {
  assert.deepEqual(chapterMotion(-0.1, count), chapterMotion(0, count));
  const leaving = chapterMotion(last + 0.15, count);
  assert.equal(leaving.index, last);
  assert.equal(leaving.journey, last);
  assert.equal(leaving.progress, last + 0.15);
  assert.deepEqual(chapterMotion(count + 8, count), {
    index: last,
    journey: last,
    progress: last + 0.24,
  });
});

test("the editorial frame opens on the crossing and closes identically in reverse", () => {
  for (let i = 0; i < last; i++) {
    assert.equal(chapterFrame(i), 1);
    let previous = 1;
    for (let n = 0; n <= 50; n++) {
      const leg = n / 100;
      const value = chapterFrame(i + leg);
      assert.ok(value >= 0 && value <= previous);
      assert.ok(Math.abs(value - chapterFrame(i + 1 - leg)) < 1e-10);
      if (leg <= 0.06) assert.equal(value, 1);
      if (leg >= 0.34) assert.ok(value < 1e-10);
      previous = value;
    }
  }
  assert.equal(chapterFrame(last), 1);
});
