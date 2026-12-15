import { test } from "node:test";
import assert from "node:assert/strict";
import { channels, channelIndex, compareSearch } from "../app/lib/receiver.mjs";
import { tideRoute } from "../app/lib/tide-route.mjs";
import { itemIds } from "../app/lib/tide-items.mjs";
import { stops } from "../app/lib/tide-stops.mjs";
test("The four station presets correspond to the actual places and exhibits", () => {
  assert.deepEqual(
    channels.map((c) => c.id),
    Object.keys(stops),
  );
  for (const { destination } of channels) {
    const { pathname, searchParams: params } = new URL(
      destination,
      "https://portfolio.invalid",
    );
    assert.equal(pathname, "/explore");
    const { place, mode, stop, item } = tideRoute(params, true);
    assert.equal(place, params.get("place"));
    if (mode === "walk") {
      assert.equal(params.get("tour"), "hands-on");
      continue;
    }
    assert.equal(stop, params.get("stop"));
    assert.ok(stops[place].some((s) => s.id === stop));
    if (params.has("item")) {
      assert.equal(item, params.get("item"));
      assert.ok(itemIds(place, stop).includes(item));
    }
  }
});
test("A clean query cannot prove the fix, spaces expose the bug", () => {
  assert.deepEqual(compareSearch(false), {
    query: "Bay",
    before: "bay",
    after: "bay",
    caught: false,
  });
  assert.deepEqual(compareSearch(true), {
    query: " Bay ",
    before: " bay ",
    after: "bay",
    caught: true,
  });
});
test("Scrolling forward and back always lands on a channel, even on overscroll", () => {
  assert.deepEqual(
    [-1, 0, 0.48, 0.52, 1.3, 1.6, 3, 4, 2.3, 0.2].map(channelIndex),
    [0, 0, 0, 1, 1, 2, 3, 3, 2, 0],
  );
});
