import test from "node:test";
import assert from "node:assert/strict";
import index from "../app/lib/command-stops.json" with { type: "json" };
import { placeStops, visiblePlaceStops } from "../app/lib/place-stops.mjs";

test("the lightweight console follows every archived view and its display order", () => {
  const rebuild = "Refresh the index with node scripts/build-command-stops.mjs";
  assert.deepEqual(Object.keys(index.stops), Object.keys(placeStops), rebuild);
  for (const [biome, entries] of Object.entries(placeStops)) {
    assert.deepEqual(
      index.stops[biome],
      entries.map(({ id, label }) => [id, label]),
      rebuild,
    );
  }
  assert.deepEqual(
    index.suggestions,
    Object.keys(placeStops)
      .flatMap(visiblePlaceStops)
      .map(({ label }) => label)
      .filter(Boolean),
    rebuild,
  );
});
