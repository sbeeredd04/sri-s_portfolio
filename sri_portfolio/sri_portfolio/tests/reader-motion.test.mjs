import { test } from "node:test";
import assert from "node:assert/strict";
import { moveReader, readerOrigin } from "../app/lib/reader-motion.mjs";

const desktop = { left: 155, top: 54, width: 1130, height: 792 };
const phone = { left: 8, top: 21, width: 374, height: 802 };
const tile = { left: 1180, top: 270, width: 208, height: 124 };

test("thumbnail starts exactly over its image even when the reader has a different aspect ratio", () => {
  for (const [source, frame] of [
    [tile, desktop],
    [{ left: 24, top: 230, width: 342, height: 217 }, phone],
    [{ left: 290, top: 119, width: 44, height: 50 }, phone],
  ]) {
    const { transform, clipPath } = readerOrigin(source, frame, true);
    const [x, y, scale] = transform.match(/[-.\d]+/g).map(Number);
    const [, right, bottom] = clipPath
      .split("round")[0]
      .match(/[-.\d]+/g)
      .map(Number);
    assert.equal(frame.left + x, source.left);
    assert.equal(frame.top + y, source.top);
    assert.ok(Math.abs((frame.width - right) * scale - source.width) < 0.01);
    assert.ok(Math.abs((frame.height - bottom) * scale - source.height) < 0.01);
  }
});

test("text links keep the page near full size and unavailable anchors skip motion", () => {
  const state = readerOrigin(
    { ...tile, width: 30, height: 20 },
    desktop,
    false,
  );
  assert.equal(state.opacity, 0);
  assert.match(state.transform, /scale\(\.92\)/);
  assert.equal(readerOrigin(null, desktop, true), null);
  assert.equal(readerOrigin({ ...tile, width: 0 }, phone, true), null);
  assert.equal(readerOrigin(tile, { ...desktop, height: 0 }, true), null);
});

test("an enlarged preview never magnifies a resized reading window", () => {
  for (const source of [
    { ...tile, width: phone.width + 2 },
    { ...tile, height: phone.height + 2 },
  ]) {
    const origin = readerOrigin(source, phone, true);
    assert.deepEqual(origin, readerOrigin(source, phone, false));
  }
});

test("the exit retraces the image, with no work for reduced motion or detached controls", (t) => {
  let reduced = false;
  globalThis.matchMedia = () => ({ matches: reduced });
  t.after(() => {
    delete globalThis.matchMedia;
  });
  const node = {
    getBoundingClientRect: () => desktop,
    animate: (frames) => frames,
  };
  const opener = {
    isConnected: true,
    querySelector: () => ({ getBoundingClientRect: () => tile }),
  };
  const entry = moveReader(node, opener, false);
  assert.deepEqual(moveReader(node, opener, true), [...entry].reverse());
  reduced = true;
  assert.equal(moveReader(node, opener, false), undefined);
  reduced = false;
  opener.isConnected = false;
  assert.equal(moveReader(node, opener, false), undefined);
});
