import test from "node:test";
import assert from "node:assert/strict";
import { sceneGesture, stationShortcut } from "../app/lib/tide-gesture.mjs";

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

test("A missed mouse release cannot turn a later hover into a camera drag or a tap", () => {
  const g = sceneGesture(),
    changes = [];
  const ctl = { look: (x) => changes.push(x), tap: () => changes.push("tap") };
  const event = (clientX, buttons) => ({
    pointerType: "mouse",
    pointerId: 1,
    buttons,
    clientX,
    clientY: 33,
  });
  g.start(event(0, 1));
  assert.equal(g.move(event(92, 0), ctl), false);
  g.end(event(92, 0), ctl);
  assert.deepEqual(changes, []);
  g.start(event(92, 1));
  assert.equal(g.move(event(104, 1), ctl), true);
  assert.deepEqual(changes, [12]);
});

test("Steering releases survive modifiers, composition, prevented events and focus changes", () => {
  for (const key of ["a", "D", "ArrowLeft", "ArrowRight", "Shift"]) {
    for (const guard of [
      { ctrlKey: true },
      { altKey: true },
      { metaKey: true },
      { isComposing: true },
      { defaultPrevented: true },
      { target: { closest: () => true } },
    ]) {
      const held = new Set();
      assert.equal(
        stationShortcut({ type: "keydown", key, ...guard }, held),
        "",
      );
      held.add(stationShortcut({ type: "keydown", key }, held));
      assert.ok(held.has(key.toLowerCase()));
      assert.equal(stationShortcut({ type: "keyup", key, ...guard }, held), "");
      assert.equal(held.size, 0);
    }
  }
});
