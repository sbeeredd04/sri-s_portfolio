import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  liveSites,
  pageForMenu,
  roomHints,
} from "../app/lib/site-directory.mjs";
import { roomPages } from "../app/lib/website-pages.mjs";
test("The four product previews belong to their first-party sites", () => {
  assert.deepEqual(
    liveSites.map((site) => site.domain),
    ["aether", "gitcue", "agentex", "zshplugin"].map(
      (id) => id + ".sriujjwalreddy.com",
    ),
  );
  for (const site of liveSites) {
    assert.equal(new URL(site.href).origin, "https://" + site.domain);
    assert.equal(pageForMenu({ site: site.slug }), site);
    const image = readFileSync(
      new URL(
        "../public/project-previews/" + site.slug + ".webp",
        import.meta.url,
      ),
    );
    assert.equal(image.toString("ascii", 8, 12), "WEBP");
    assert.ok(image.length < 48000);
  }
});
test("Local reading stays available with a separate opener for the project site", () => {
  for (const page of roomPages) {
    assert.equal(pageForMenu({ preferred: page.id }), page);
    assert.ok(roomHints[page.id]);
  }
  assert.equal(
    pageForMenu({ project: "agentex" }).href,
    "/rooms/work#project-agentex",
  );
  assert.equal(
    pageForMenu({ site: "agentex", project: "agentex" }).domain,
    "agentex.sriujjwalreddy.com",
  );
  for (const site of [
    "https://other.invalid/",
    "constructor",
    "prom10",
    "__proto__",
  ])
    assert.equal(
      pageForMenu({ site, preferred: "skills" }).href,
      "/rooms/skills",
    );
});
