import { test } from "node:test";
import assert from "node:assert/strict";
import {
  tideRoute,
  tideAddress,
  shouldRestoreStage,
} from "../app/lib/tide-route.mjs";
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

import {
  foundryReturnLabel,
  projectFromExhibit,
} from "../app/lib/night-line.mjs";
import { itemIds, itemIndex } from "../app/lib/tide-items.mjs";
import { exploreRoomHref } from "../app/lib/website-pages.mjs";

test("Every selection is shareable, controls and copied links agree, other rooms cannot supply an item", () => {
  for (const [place, points] of Object.entries(stops)) {
    for (const { id } of points) {
      const stop = id === "desk" ? undefined : id;
      const items = itemIds(place, stop);
      assert.ok(items.length >= 2, place + "/" + id);
      assert.equal(new Set(items).size, items.length);
      for (const [i, item] of items.entries()) {
        const source = { place, stop, item, mode: "desk" };
        const parsed = tideRoute(
          new URL(tideAddress(source), "https://bay.test").searchParams,
          true,
        );
        assert.equal(parsed.item, item);
        assert.equal(itemIndex(parsed), i);
        assert.equal(
          tideRoute({ ...source, camera: "walk" }, true).item,
          undefined,
        );
      }
    }
  }
  assert.equal(
    tideRoute({ place: "foundry", camera: "desk", item: "amano" }, true).item,
    undefined,
  );
  for (const id of ["contact", "socials"]) {
    const url = new URL(exploreRoomHref(id), "https://bay.test");
    const point = tideRoute(url.searchParams, true);
    assert.equal(point.item, id === "contact" ? "contact" : "agent-wars");
    assert.equal(
      itemIndex(point),
      id === "contact" ? 2 : itemIds("fieldnotes").indexOf("agent-wars"),
    );
  }
});

test("Amano and the project bench restore the actual exhibit, lighting and focus, not a work panel", () => {
  for (const [place, stop, item, title] of [
    ["after-hours", "stage", "amano", "Music stage"],
    ["foundry", undefined, "software-factory", "Project bench"],
    ["foundry", "systems", "stacks", "Systems lab"],
    ["foundry", "systems", "codegraph", "Systems lab"],
    ["foundry", undefined, "aether", "Project bench"],
    ["foundry", "systems", "agentex", "Systems lab"],
    ["foundry", "workshop", "review", "Harness lab"],
  ]) {
    const route = {
      place,
      stop,
      item,
      mode: "desk",
      panel: "",
      tab: "projects",
      light: "dusk",
      weather: "rain",
    };
    const href = "/projects/" + (item === "review" ? "software-factory" : item);
    for (const fn of [projectFromExhibit, projectFromFoundry]) {
      const link = new URL(fn(href, route), "https://bay.test");
      const query = Object.fromEntries(link.searchParams);
      const back = new URL(foundryReturn(query), link);
      const result = tideRoute(back.searchParams, true);
      assert.equal(result.item, item);
      assert.equal(result.place, place);
      assert.equal(result.stop, stop);
      assert.equal(back.searchParams.get("light"), "dusk");
      assert.equal(back.searchParams.get("weather"), "rain");
      const direct = fn === projectFromExhibit;
      assert.equal(result.panel, direct ? "" : "foundry");
      assert.equal(
        foundryReturnLabel(query),
        direct ? "Back to " + title : "Back to Foundry",
      );
      assert.equal(back.hash, direct ? "#exhibit-details" : "");
    }
  }
  assert.equal(
    foundryReturn({
      from: "exhibit",
      camera: "desk",
      place: "foundry",
      item: "../bad",
    }),
    null,
  );
});

test("Chapter and work links keep native focus while panel exits return to the world", () => {
  const page = tideRoute();
  const settings = tideRoute({ panel: "settings" });
  const walk = tideRoute({}, true);
  const desk = tideRoute({ camera: "desk" }, true);
  assert.equal(
    shouldRestoreStage(page, tideRoute({ place: "fieldnotes" })),
    false,
  );
  assert.equal(shouldRestoreStage(page, page), false);
  assert.equal(shouldRestoreStage(page, settings), false);
  assert.equal(shouldRestoreStage(settings, page), true);
  assert.equal(shouldRestoreStage(desk, walk), true);
  assert.equal(
    shouldRestoreStage(walk, tideRoute({ panel: "settings" }, true)),
    false,
  );
});
