import { test } from "node:test";
import assert from "node:assert/strict";
import { tideRoute, tideAddress } from "../app/lib/tide-route.mjs";
import { islands } from "../app/lib/tide-survey.mjs";
import { projectFromFoundry, foundryReturn } from "../app/lib/night-line.mjs";

test("All thirty-two chapter and exhibit link forms round-trip with no accidental activation of a walk on Scroll", () => {
  for (const { id: place } of islands)
    for (const mode of ["scroll", "walk", "desk", "world"]) {
      for (const panel of ["", "fieldnotes"]) {
        const route = { mode, place, panel, tab: "projects" };
        const url = new URL(tideAddress(route), "https://bay.test");
        const walking = mode !== "scroll";
        assert.equal(url.pathname, walking ? "/explore" : "/");
        assert.equal(url.hash, walking ? "" : "#" + place);
        assert.deepEqual(tideRoute(url.searchParams, walking), route);
      }
    }
});
test("Project returns keep the correct island, tab, camera and site", () => {
  for (const mode of ["scroll", "desk", "walk", "world"])
    for (const tab of ["projects", "skills", "repos"]) {
      const route = { mode, place: "after-hours", panel: "foundry", tab };
      const project = new URL(
        projectFromFoundry("/projects/aether", route),
        "https://bay.test",
      );
      const result = new URL(
        foundryReturn(Object.fromEntries(project.searchParams)),
        "https://bay.test",
      );
      assert.equal(result.pathname, mode === "scroll" ? "/" : "/explore");
      assert.deepEqual(
        tideRoute(result.searchParams, mode !== "scroll"),
        route,
      );
    }
});
test("Unknown places and cameras are never used as model paths", () => {
  assert.deepEqual(
    tideRoute(
      { place: "constructor", camera: "//", tab: "remote", panel: "unknown" },
      true,
    ),
    { mode: "walk", place: "home", panel: "", tab: "projects" },
  );
});

import { stops } from "../app/lib/tide-stops.mjs";
test("Each waterfront stop survives visits to projects and rejects stops from another island", () => {
  for (const { id: place } of islands)
    for (const { id: stop } of stops[place].slice(1)) {
      const route = {
        place,
        stop,
        mode: "desk",
        panel: "foundry",
        tab: "skills",
      };
      const project = new URL(
        projectFromFoundry("/projects/mesa", route),
        "https://test.invalid",
      );
      const ret = new URL(
        foundryReturn(Object.fromEntries(project.searchParams)),
        project,
      );
      assert.deepEqual(tideRoute(ret.searchParams, true), route);
      const query = new URL(tideAddress(route), ret).searchParams;
      assert.deepEqual(tideRoute(query, true), route);
      query.set("place", place === "home" ? "foundry" : "home");
      assert.equal(tideRoute(query, true).stop, undefined);
    }
});
