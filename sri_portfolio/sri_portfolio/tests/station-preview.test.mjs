import test from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { stationThumbnail, nightRoute } from "../app/lib/night-line.mjs";
import {
  previewReturnHref,
  simulationPreviewHref,
  stationIsland,
  stationIslands,
  stationPreviewReturn,
} from "../app/lib/station-preview.mjs";

const site = "https://station.test";

test("the four preview images use the matching Night Line browser captures", async () => {
  const images = {
    arrival: "home",
    street: "walk",
    studio: "studio",
    map: "world",
  };
  for (const [preview, image] of Object.entries(images)) {
    const src = stationThumbnail(nightRoute({ preview }).view);
    assert.equal(src, `/night-line/preview/${image}.jpg`);
    await access(new URL(`../public${src}`, import.meta.url));
  }
});

test("map links preserve the search, open the matching destination, and return to its link", () => {
  const query = "AI & C++";
  const biomes = new Set();
  for (const island of stationIslands) {
    const launch = new URL(simulationPreviewHref("map", query, island), site);
    assert.equal(launch.pathname, "/simulation");
    assert.equal(launch.searchParams.get("q"), query);
    const matched = stationIsland(launch.searchParams.get("island"));
    biomes.add(matched.biome);
    const params = Object.fromEntries(launch.searchParams);
    const route = nightRoute(params);
    assert.equal(route.panel || route.view, island.slug);
    const back = new URL(stationPreviewReturn(params), launch);
    assert.equal(back.searchParams.get("q"), query);
    assert.equal(back.searchParams.get("preview"), "map");
    assert.equal(back.hash, `#station-island-${island.slug}`);
  }
  assert.deepEqual(
    biomes,
    new Set(["studio", "projects", "court", "trail", "future"]),
  );
  assert.equal(stationIsland("unlisted"), undefined);
});

test("Home, Street, Studio and Map open the 3D views, separate from Agentex", () => {
  for (const [preview, view, base, back] of [
    ["arrival", "home", "/simulation?from=preview", "/#station-preview"],
    [
      "street",
      "walk",
      "/simulation?from=preview&preview=street",
      "/?preview=street#station-preview",
    ],
    [
      "studio",
      "studio",
      "/simulation?from=preview&preview=studio",
      "/?preview=studio#station-preview",
    ],
    [
      "map",
      "world",
      "/simulation?from=preview&preview=map",
      "/?preview=map#station-preview",
    ],
    [
      "agentex",
      null,
      "/simulation?project=agentex&from=preview",
      "/?preview=studio#station-agentex",
    ],
  ]) {
    assert.equal(simulationPreviewHref(preview, ""), base);
    assert.equal(previewReturnHref(preview, ""), back);
    for (const query of ["", "résumé +", "AI & C++"]) {
      const launch = new URL(simulationPreviewHref(preview, query), site);
      const params = Object.fromEntries(launch.searchParams);
      if (view) {
        assert.equal(params.project, undefined);
        assert.equal(nightRoute(params).view, view);
      } else {
        assert.equal(params.project, "agentex");
      }
      assert.equal(params.q ?? "", query);
      assert.equal(
        stationPreviewReturn(params),
        previewReturnHref(preview, query),
      );
    }
  }
});

test("preview exits leave Aether, the island guide, and other project returns intact", () => {
  for (const params of [
    {},
    { from: "sample", project: "aether" },
    { from: "preview", project: "aether" },
    { from: "island-guide", island: "home" },
  ]) {
    assert.equal(stationPreviewReturn(params), null);
  }
  assert.equal(
    stationPreviewReturn({ from: "preview", preview: "invalid" }),
    "/#station-preview",
  );
});
