import test from "node:test";
import assert from "node:assert/strict";
import { agentWars, xPosts, xProfile } from "../app/lib/social-posts.mjs";
import {
  publishedFieldnotes,
  externalFieldnotes,
} from "../app/lib/fieldnotes.mjs";
import { itemIds } from "../app/lib/tide-items.mjs";
import { tideRoute } from "../app/lib/tide-route.mjs";
import { exploreRoomHref } from "../app/lib/website-pages.mjs";

test("The public X selection has one source per note and one copy of Agent Wars", () => {
  assert.equal(xProfile, "https://x.com/srisubspace");
  assert.equal(new Set(xPosts.map((post) => post.href)).size, xPosts.length);
  assert.deepEqual(
    xPosts.filter((post) => /Agent Wars/i.test(post.title)),
    [agentWars],
  );
  assert.equal(agentWars.href, xProfile + "/status/2132533483105071588");
  for (const post of xPosts) {
    assert.equal(post.platform, "X");
    const status = post.href.split("/").at(-1);
    assert.match(status, /^\d{19}$/);
    assert.equal(post.href, xProfile + "/status/" + status);
    assert.match(post.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(post.dateLabel.includes(post.date.slice(0, 4)));
    assert.ok(post.summary && post.title);
  }
});

test("Social posts enters the reading desk at Agent Wars and preserves published links", () => {
  const route = tideRoute(
    new URL(exploreRoomHref("socials"), "https://bay.test").searchParams,
    true,
  );
  assert.equal(route.place, "fieldnotes");
  assert.equal(route.item, agentWars.id);
  const items = itemIds("fieldnotes");
  assert.deepEqual(items, [
    ...publishedFieldnotes.map(({ slug }) => slug),
    ...[...externalFieldnotes, ...xPosts].map((post) => post.id),
  ]);
  assert.ok(items.includes("agentic-software-factory"));
  assert.ok(items.includes("proof-of-a-fix"));
  assert.deepEqual(
    itemIds("fieldnotes", "reading-grove"),
    xPosts.map(({ id }) => id),
  );
  for (const item of items) {
    assert.equal(
      tideRoute({ place: "fieldnotes", camera: "desk", item }, true).item,
      item,
    );
  }
  assert.equal(new Set(items).size, items.length);
});
