import assert from "node:assert/strict";
import test from "node:test";
import { stat, readdir, readFile } from "node:fs/promises";
import {
  destinations,
  foundryReturn,
  nightAddress,
  nightRoute,
  projectFromFoundry,
  screens,
  skyTime,
  travelKey,
  views,
} from "../app/lib/night-line.mjs";
import { worldTime } from "../app/lib/world-time.mjs";

const home = { view: "home", panel: "", tab: "projects" };
const start =
  "https://portfolio.example/simulation?preview=street&stop=quay-studio&island=home&from=preview&q=space+flight#work";

test("All island destinations and studio screens round-trip without stale entry points", () => {
  for (const view of views) {
    for (const panel of [
      "",
      "settings",
      "search",
      "index",
      ...destinations.slice(1).map((d) => d.id),
    ]) {
      for (const tab of panel === "foundry"
        ? screens.map((s) => s.id)
        : ["projects"]) {
        const route = { view, panel, tab };
        const url = new URL(nightAddress(start, route), start);
        assert.equal(url.pathname, "/simulation");
        assert.equal(url.hash, "");
        assert.equal(url.searchParams.get("q"), "space flight");
        for (const stale of ["from", "island", "stop", "preview"])
          assert.equal(url.searchParams.has(stale), false);
        assert.deepEqual(nightRoute(url.searchParams), route);
        assert.deepEqual(
          nightRoute(Object.fromEntries(url.searchParams)),
          route,
        );
      }
    }
  }
});
test("Malformed routes recover to Home and original island slugs still resolve", () => {
  for (const value of [
    "unknown",
    "constructor",
    "__proto__",
    ["studio"],
    undefined,
    "/bad",
  ]) {
    assert.deepEqual(
      nightRoute({ view: value, panel: value, tab: value }),
      home,
    );
  }
  for (const { id } of destinations) {
    assert.deepEqual(nightRoute({ island: id }), {
      ...home,
      panel: id === "home" ? "" : id,
    });
  }
  assert.equal(nightRoute({ preview: "map" }).view, "world");
  assert.equal(nightRoute({ preview: "street" }).view, "walk");
  assert.equal(nightRoute({ preview: "studio" }).view, "studio");
});
test("Foundry return links retain the source route, view, and tab and accept no external return URL", () => {
  for (const standalone of [true, false]) {
    for (const view of views) {
      for (const { id: tab } of screens) {
        const route = { view, tab, panel: "foundry" };
        const project = new URL(
          projectFromFoundry("/projects/aether", route, standalone),
          start,
        );
        const url = new URL(
          foundryReturn(Object.fromEntries(project.searchParams)),
          start,
        );
        assert.equal(url.pathname, standalone ? "/simulation" : "/");
        assert.deepEqual(nightRoute(url.searchParams), route);
      }
    }
  }
  assert.equal(foundryReturn({ from: "https://elsewhere.example/" }), null);
  assert.equal(
    foundryReturn({ from: "foundry", view: "//elsewhere", tab: "xxx" }),
    "/?panel=foundry",
  );
});
test("Movement shortcuts preserve text editing, native dialogs and system commands", () => {
  for (const key of "wasdWASD")
    assert.equal(travelKey({ key }), key.toLowerCase());
  for (const flag of [
    "defaultPrevented",
    "metaKey",
    "ctrlKey",
    "altKey",
    "isComposing",
  ])
    assert.equal(travelKey({ key: "a", [flag]: true }), "");
  for (const tag of [
    "dialog",
    "input",
    "textarea",
    "select",
    "[role=dialog]",
    "[role=textbox]",
  ]) {
    assert.equal(
      travelKey({
        key: "w",
        target: { closest: (s) => s.split(",").includes(tag) },
      }),
      "",
    );
  }
  assert.equal(travelKey({ key: "Enter" }), "");
});
test("San Francisco solar elevation selects the same lighting through daylight saving changes", () => {
  for (const [iso, expected, time] of [
    ["2026-12-13T07:00:00Z", "night", "PST"],
    ["2026-06-12T19:00:00Z", "day", "PDT"],
    ["2026-12-13T00:50:00Z", "dusk", "PST"],
  ]) {
    const clock = worldTime(new Date(iso));
    assert.equal(skyTime(clock.altitude), expected);
    assert.ok(clock.label.endsWith(time));
  }
  assert.equal(skyTime(-6), "dusk");
  assert.equal(skyTime(12), "dusk");
});
test("The world is composed of modeled parts and contains no scene plates", async () => {
  const directory = new URL("../public/night-line/", import.meta.url);
  const files = await readdir(directory);
  assert.deepEqual(files.filter((f) => f.endsWith(".glb")).sort(), [
    "headland.glb",
    "loft.glb",
    "row.glb",
    "tram.glb",
    "walker.glb",
  ]);
  assert.equal(files.filter((f) => /\.(jpg|webp|png|avif)$/.test(f)).length, 0);
  let bytes = 0;
  for (const name of files.filter((f) => f.endsWith(".glb")))
    bytes += (await stat(new URL(name, directory))).size;
  assert.ok(bytes < 5_000_000);
  for (const name of ["NightStation", "NightWalk", "LineScene"]) {
    const src = await readFile(
      new URL("../app/components/personal/" + name + ".jsx", import.meta.url),
      "utf8",
    );
    assert.doesNotMatch(
      src,
      /stationThumbnail|nightPicture|<picture|<img|Backdrop/,
    );
  }
});
