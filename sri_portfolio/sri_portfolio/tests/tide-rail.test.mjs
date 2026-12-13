import test from "node:test";
import assert from "node:assert/strict";
import { pageAtPointer, pageAtKey } from "../app/lib/tide-rail.mjs";

test("A release selects the previewed station or cancels outside the rail", () => {
  for (const width of [134.625, 203, 278]) {
    const box = { left: 24, top: 265, bottom: 303, width };
    const currentTarget = { getBoundingClientRect: () => box };
    for (const count of [2, 3, 4, 5, 6]) {
      const pick = (dx, clientY = 284) =>
        pageAtPointer(
          { clientX: box.left + dx, clientY, currentTarget },
          count,
        );
      for (let i = 0; i < count; i++) {
        assert.equal(pick(((i + 0.5) * width) / count), i);
      }
      assert.equal(pick(0), 0);
      assert.equal(pick(width - 0.01), count - 1);
      assert.equal(pick(-1), null);
      assert.equal(pick(width), null);
      assert.equal(pick(13, box.top - 1), null);
      assert.equal(pick(13, box.bottom), null);
    }
  }
});

test("Page keys wrap without consuming browser navigation, walking or dismissal", () => {
  assert.equal(pageAtKey({ key: "ArrowLeft" }, 0, 6), 5);
  assert.equal(pageAtKey({ key: "ArrowRight" }, 5, 6), 0);
  assert.equal(pageAtKey({ key: "End" }, 1, 6), 5);
  assert.equal(pageAtKey({ key: "Home" }, 3, 6), 0);
  for (const key of ["Escape", "Tab", "e", "a", "Enter", " "]) {
    assert.equal(pageAtKey({ key }, 1, 6), null);
  }
  for (const modifier of ["altKey", "metaKey", "ctrlKey"]) {
    assert.equal(pageAtKey({ key: "ArrowLeft", [modifier]: true }, 1, 6), null);
  }
});
