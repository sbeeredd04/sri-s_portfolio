import test from "node:test";
import assert from "node:assert/strict";
import {
  sceneCursor,
  sceneGesture,
  stationShortcut,
} from "../app/lib/tide-gesture.mjs";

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

test("A lost capture cancels only that pointer and never produces a click", () => {
  const g = sceneGesture();
  const e = { pointerId: 4, clientX: 1, clientY: 3 };
  g.start(e);
  g.cancel(e);
  g.end(e, { tap: () => assert.fail("lost pointer activated an exhibit") });
  g.start(e);
  assert.equal(g.move({ ...e, clientX: 5 }, {}), false);
  assert.equal(g.move({ ...e, clientX: 6 }, {}), true);
  g.end(e, { tap: () => assert.fail("drag activated an exhibit") });
});

test("Scene hover uses the latest coordinates and cannot repaint after capture or exit", (t) => {
  const frames = new Map();
  let id = 0;
  globalThis.requestAnimationFrame = (fn) => (frames.set(++id, fn), id);
  globalThis.cancelAnimationFrame = (key) => frames.delete(key);
  t.after(() => {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  const node = { dataset: {} };
  const pointer = sceneCursor();
  const hover = (x) =>
    pointer.hover(
      { currentTarget: node, clientX: x, clientY: 1 },
      { hasTarget: (x, y) => x === 11 && y === 1 },
    );
  hover(2);
  hover(11);
  assert.equal(frames.size, 1);
  frames.get(id)();
  frames.clear();
  assert.equal(node.dataset.pointer, "target");
  hover(11);
  pointer.show(node, "press");
  assert.equal(frames.size, 0);
  pointer.show(node, "drag");
  assert.equal(node.dataset.pointer, "drag");
  pointer.clear(node);
  hover(11);
  pointer.clear(node);
  assert.equal(frames.size, 0);
  assert.equal(node.dataset.pointer, undefined);
});
