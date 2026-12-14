import test from "node:test";
import assert from "node:assert/strict";
import { stagedDiff, traceDelay, decision } from "../app/lib/tide-review.mjs";

test("the AI review example plays only as far as the manual decision", () => {
  let i = 0;
  while (traceDelay(i, false) !== null) {
    assert.ok(traceDelay(i, false) >= 3500 && i < 3);
    assert.equal(traceDelay(i, true), null);
    i++;
  }
  assert.equal(i, decision);
  assert.equal(traceDelay(4, false), null);
  assert.equal(
    stagedDiff[0].slice(2),
    stagedDiff[1].slice(2).replace("trim().", ""),
  );
});
