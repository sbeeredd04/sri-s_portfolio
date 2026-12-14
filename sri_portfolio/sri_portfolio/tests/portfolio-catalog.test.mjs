import test from "node:test";
import assert from "node:assert/strict";
import { appliedSkills } from "../app/components/personal/portfolio-catalog.mjs";
import { matchesProject } from "../app/lib/project-library.mjs";
import { portfolioProject } from "../app/lib/portfolio-projects.js";

test("the work shortcuts do not promote archived extensions as harness projects", () => {
  const featured = appliedSkills.map(({ project }) => project);
  assert.ok(featured.includes("software-factory"));
  for (const slug of ["gitcue", "agentex"]) {
    assert.equal(featured.includes(slug), false);
    assert.ok(portfolioProject(slug).demo.url);
    assert.equal(
      matchesProject(portfolioProject(slug), "harness engineering"),
      false,
    );
  }
  const { detail } = appliedSkills.find(
    ({ query }) => query === "Harness engineering",
  );
  assert.doesNotMatch(detail, /gitcue|agentex/i);
  assert.match(detail, /Software Factory/);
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

import { portfolioCollections } from "../app/lib/portfolio-projects.js";
import {
  indexDescriptions,
  collectionTitle,
} from "../app/components/personal/portfolio-catalog.mjs";

test("the project index gives each real entry a concise purpose and distinct jump targets", () => {
  const slugs = portfolioCollections.flatMap(({ items }) =>
    items.map(({ slug }) => slug),
  );
  assert.deepEqual(Object.keys(indexDescriptions).sort(), slugs.sort());
  for (const line of Object.values(indexDescriptions))
    assert.ok(line.length > 0 && line.length <= 60);
  for (const key of ["id", "caption"]) {
    const labels = portfolioCollections.map(({ id, label }) =>
      key === "id" ? id : collectionTitle(id, label),
    );
    assert.equal(new Set(labels).size, labels.length);
    assert.ok(labels.every(Boolean));
  }
});

test("people can search words in the short index line without weakening exact skill filters", () => {
  const aether = portfolioProject("aether");
  assert.ok(matchesProject(aether, "single canvas", indexDescriptions.aether));
  assert.equal(
    matchesProject(aether, "Canvas", indexDescriptions.aether),
    false,
  );
  assert.equal(
    matchesProject(aether, "Harness engineering", "Harness engineering"),
    false,
  );
});
