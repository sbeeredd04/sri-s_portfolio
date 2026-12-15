import test from "node:test";
import assert from "node:assert/strict";
import { appliedSkills } from "../app/components/personal/portfolio-catalog.mjs";
import { matchesProject } from "../app/lib/project-library.mjs";
import {
  portfolioCollections,
  portfolioProject,
  portfolioProjects,
  portfolioRepositories,
} from "../app/lib/portfolio-projects.js";
import { itemIds } from "../app/lib/tide-items.mjs";
import { projectFollowups } from "../app/lib/work-history.mjs";

test("Handy credits the submitted contribution and links to the upstream pull request", () => {
  const project = portfolioProject("handy");
  assert.match(project.category, /CONTRIBUTION/);
  assert.match(project.description, /submitted a patch/);
  assert.equal(
    projectFollowups.handy[1],
    "https://github.com/cjpais/Handy/pull/2596",
  );
  assert.ok(matchesProject(project, "Rust"));
});

test("the same recent public work leads the reading index, GitHub and both Foundry stops", () => {
  const recent = ["software-factory", "stacks", "codegraph"];
  for (const items of [portfolioProjects, portfolioRepositories])
    assert.deepEqual(
      items.slice(0, 3).map(({ slug }) => slug),
      recent,
    );
  for (const stop of ["desk", "systems"]) {
    const ids = itemIds("foundry", stop);
    assert.deepEqual(ids.slice(0, 3), recent);
    for (const slug of ["aether", "agentex", "gitcue"])
      assert.ok(ids.includes(slug));
  }
  assert.doesNotMatch(JSON.stringify(portfolioProjects), /off[ -]?season/i);
  const ledger = portfolioProject("stacks");
  assert.equal(ledger.url, "https://github.com/sbeeredd04/stacks");
  assert.ok(ledger.story.some(({ body }) => body.includes("unranked")));
  const graph = portfolioProject("codegraph");
  assert.equal(
    graph.url,
    "https://github.com/sbeeredd04/codegraph/tree/feat/epic1-foundation",
  );
  assert.match(graph.category, /PROTOTYPE/);
  assert.ok(graph.story.some(({ body }) => body.includes("find_path")));
});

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
