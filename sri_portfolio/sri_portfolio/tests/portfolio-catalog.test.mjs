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
