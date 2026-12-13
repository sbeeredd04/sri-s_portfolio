import test from "node:test";
import assert from "node:assert/strict";
import { runCommand } from "../app/lib/commands.mjs";
import { readingSections } from "../app/lib/world-story.mjs";
import { stationIsland } from "../app/lib/station-preview.mjs";
import { tideRoute, tideAddress } from "../app/lib/tide-route.mjs";
import {
  websitePages,
  commandHref,
  exploreRoomHref,
} from "../app/lib/website-pages.mjs";

test("Website has one direct destination per room and retains non-room pages", () => {
  const hrefs = websitePages.map((p) => p.href);
  assert.deepEqual(
    hrefs.toSorted(),
    [
      ...readingSections.map((r) => "/rooms/" + r.id),
      "/rooms/music?collection=shows",
      "/rooms",
      "/#work",
      "/story",
      "/resume",
    ].toSorted(),
  );
  assert.equal(websitePages[1].id, "work");
  assert.equal(
    new Set(websitePages.map((p) => p.id)).size,
    websitePages.length,
  );
});

test("Each standalone room has a valid return to a current Explore stop", () => {
  for (const { id, href } of websitePages.filter((p) =>
    p.href.startsWith("/rooms/"),
  )) {
    const to = exploreRoomHref(id);
    const route = tideRoute(new URL(to, "https://sri.test").searchParams, true);
    assert.equal(tideAddress(route), to, href);
    assert.equal(route.mode, id === "discoveries" ? "world" : "desk");
    if (id === "shows") assert.equal(route.stop, "cinema");
    if (id === "notes") assert.equal(route.stop, "lookout");
    if (id === "work") assert.equal(route.place, "foundry");
  }
});

test("Standalone discovery console opens pages, island walks and original exhibits", () => {
  const follow = (command) => commandHref(runCommand(command).action);
  assert.equal(follow("open work"), "/rooms/work");
  assert.equal(follow("open index"), "/rooms");
  assert.equal(follow("cd made"), "/explore?place=foundry");
  assert.equal(follow("cd .."), "/explore?camera=world");
  assert.equal(follow("cd out-there"), exploreRoomHref("notes"));
  for (const input of ["go keynote", "go newsstand"]) {
    const { pathname, searchParams } = new URL(
      follow(input),
      "https://sri.test",
    );
    const action = runCommand(input).action;
    assert.equal(pathname, "/simulation");
    assert.equal(stationIsland(searchParams.get("island")).biome, action.biome);
    assert.equal(searchParams.get("stop"), action.stop);
  }
  assert.equal(follow("whoami"), null);
  assert.equal(
    commandHref({ type: "open", content: "https://outside.invalid" }),
    null,
  );
});

import { readFileSync } from "node:fs";
import { roomPages, pageByStop } from "../app/lib/website-pages.mjs";
import { places } from "../app/lib/tide-waypoints.mjs";
import { stops } from "../app/lib/tide-stops.mjs";

test("The Live menu is limited to local reading pages with real preview captures", () => {
  assert.equal(roomPages.length, readingSections.length + 1);
  for (const { id, href } of roomPages) {
    assert.match(href, /^\/rooms\/[a-z]+(?:\?collection=shows)?$/);
    const bytes = readFileSync(
      new URL("../public/room-previews/" + id + ".webp", import.meta.url),
    );
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    const route = tideRoute(
      new URL(exploreRoomHref(id), "https://sri.test").searchParams,
      true,
    );
    if (route.mode === "world") continue;
    const point = places.find(
      (p) => p.place === route.place && p.id === (route.stop || "desk"),
    );
    assert.ok(point?.stand && point.body, id);
  }
});

test("Every exhibit suggests an existing reading page and the desk follows the visitor’s selection", () => {
  for (const [place, points] of Object.entries(stops)) {
    for (const stop of points) {
      const page = pageByStop(place, stop.id);
      assert.ok(roomPages.some((p) => p.id === page));
    }
  }
  assert.equal(pageByStop("home", "desk", 1), "skills");
  assert.equal(pageByStop("home", "coffee", 2), "contact");
  assert.equal(pageByStop("home", "experience"), "journey");
  assert.equal(pageByStop("foundry", "systems"), "work");
  assert.equal(pageByStop("after-hours", "cinema"), "shows");
  assert.equal(pageByStop("fieldnotes", "desk"), "writing");
});
