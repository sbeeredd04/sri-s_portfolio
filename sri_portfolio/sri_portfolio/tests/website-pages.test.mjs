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
