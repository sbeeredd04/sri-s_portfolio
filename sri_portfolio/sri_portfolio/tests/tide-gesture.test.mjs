import test from "node:test";
import assert from "node:assert/strict";
import { sceneGesture } from "../app/lib/tide-gesture.mjs";

test("Lifting either finger after a pinch never activates an exhibit or sends the walker away", () => {
  for (const first of [1, 2]) {
    const g = sceneGesture(),
      events = [];
    const ctl = {
      zoom: (v) => events.push(Math.exp(v * 0.0008)),
      tap: () => events.push("tap"),
      look: (x, y) => events.push([x, y]),
    };
    const touch = (pointerId, clientX) => ({ pointerId, clientX, clientY: 20 });
    g.start(touch(1, 0));
    g.start(touch(2, 100));
    assert.equal(g.start(touch(3, 15)), false);
    g.move(touch(2, 200), ctl);
    g.end(touch(first, 20), ctl);
    g.move(touch(3 - first, first === 1 ? 215 : 15), ctl);
    g.end(touch(3 - first, 15), ctl);
    assert.deepEqual(events, [0.5, [15, 0]]);
    g.start(touch(1, 0));
    g.reset();
    g.end(touch(1, 0), ctl);
    g.start(touch(2, 11));
    g.end(touch(2, 11), ctl);
    assert.deepEqual(events, [0.5, [15, 0], "tap"]);
  }
});
