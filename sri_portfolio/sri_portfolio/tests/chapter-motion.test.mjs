import { test } from "node:test";
import assert from "node:assert/strict";
import { chapterMotion } from "../app/lib/chapter-motion.mjs";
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
