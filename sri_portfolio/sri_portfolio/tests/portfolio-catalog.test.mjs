import test from "node:test";
import assert from "node:assert/strict";
import {
  appliedSkills,
  draftFor,
  lab,
  sampleChanges,
} from "../app/components/personal/portfolio-catalog.mjs";
import { matchesProject } from "../app/lib/project-library.mjs";
import { portfolioProject } from "../app/lib/portfolio-projects.js";
import { tideRoute } from "../app/lib/tide-route.mjs";
import { stopAt } from "../app/lib/tide-stops.mjs";

test("Work opens GitCue's harness example and preserves a separate product walkthrough", () => {
  const url = new URL(lab, "https://portfolio.test");
  assert.equal(url.pathname, "/explore");
  const route = tideRoute(url.searchParams, true);
  assert.equal(route.mode, "desk");
  assert.equal(route.place, "foundry");
  assert.equal(stopAt(route.place, route.stop).title, "Harness lab");
  const project = portfolioProject("gitcue");
  assert.equal(project.demo.kind, "product");
  assert.equal(new URL(project.demo.url).hostname, "gitcue.sriujjwalreddy.com");
  assert.ok(
    project.story.some((chapter) =>
      chapter.body.includes("cancel a pending commit"),
    ),
  );
});
test("the example includes only the selected change and test", () => {
  assert.deepEqual(
    sampleChanges.map((c) => c.file),
    ["search.js", "search.test.js"],
  );
  assert.equal(draftFor([false, false]), null);
  assert.match(draftFor([true, false]), /^Restore search filters/);
  assert.doesNotMatch(draftFor([true, false]), /test/i);
  assert.match(draftFor([false, true]), /^Test search filters/);
  assert.match(draftFor([true, true]), /^Restore search filters.*test/);
});
test("applied skills return the featured project and match the recorded stack or discipline", () => {
  for (const { query, project } of appliedSkills) {
    const entry = portfolioProject(project);
    assert.ok(
      entry.stack.includes(query) ||
        entry.category.toLowerCase().includes(query.toLowerCase()),
      query,
    );
    assert.ok(matchesProject(entry, query), query);
  }
});

test("Software Factory and Zsh have a readable case tied to their actual code", () => {
  const factory = portfolioProject("software-factory");
  assert.equal(factory.href, "/projects/software-factory");
  assert.equal(factory.url, "https://github.com/sbeeredd04/software-factory");
  assert.ok(factory.story.some(({ body }) => body.includes("factory verify")));
  const zsh = portfolioProject("zsh-autocomplete");
  assert.equal(zsh.url, "https://github.com/sbeeredd04/zsh_plugin");
  assert.equal(zsh.demo.kind, "simulation");
  assert.ok(zsh.story.some(({ body }) => body.includes("prefix tree")));
});
