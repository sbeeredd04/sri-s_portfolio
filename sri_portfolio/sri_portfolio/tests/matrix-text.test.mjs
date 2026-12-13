import test from "node:test";
import assert from "node:assert/strict";
import { matrixText } from "../app/lib/matrix-text.mjs";

test("The Foundry signs have a complete bounded dot pattern and a text fallback", () => {
  for (const label of [
    "View & sound",
    "Foundry",
    "Systems lab",
    "Agent garden",
    "A / 01:09 + 42",
    "Project - 0.8",
  ]) {
    const sign = matrixText(label);
    assert.equal(sign.path, matrixText(label.toUpperCase()).path);
    const lamps = Array.from(sign.path.matchAll(/M([\d.]+) ([\d.]+)h\.01/g));
    assert.ok(lamps.length > label.length);
    for (const [, x, y] of lamps) {
      assert.ok(+x > 0 && +x < sign.width);
      assert.ok(+y > 0 && +y < 7);
    }
  }
  assert.equal(matrixText("Café"), null);
  assert.equal(matrixText(""), null);
});
