import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { toolkit } from "../app/json/personal.js";
import { toolkitLogos } from "../app/lib/official-logos.mjs";
import {
  areaFilters,
  findSkills,
  skillAreas,
  toolGroups,
  usesTool,
} from "../app/lib/skill-evidence.mjs";
import {
  portfolioProjects,
  portfolioRepositories,
} from "../app/lib/portfolio-projects.js";
import { matchesProject } from "../app/lib/project-library.mjs";
import { projectSites } from "../app/lib/project-sites.mjs";
import { foundryReturn, projectFromFoundry } from "../app/lib/night-line.mjs";

const found = (query) =>
  [
    ...new Set(
      findSkills(query).flatMap((area) => area.projects.map((p) => p.slug)),
    ),
  ].sort();

test("Each skill filter is backed by its own projects, and cases return to the same skill tab", () => {
  const route = {
    mode: "desk",
    place: "foundry",
    stop: "workshop",
    tab: "skills",
  };
  assert.equal(new Set(skillAreas.map((area) => area.id)).size, 5);
  for (const area of skillAreas) {
    const filters = areaFilters(area.projects);
    assert.ok(filters.length > 0, area.name);
    for (const tool of filters) {
      assert.ok(
        area.projects.some((p) => usesTool(p, tool)),
        tool,
      );
      for (const src of [toolkitLogos[tool]].flat().filter(Boolean))
        assert.ok(existsSync(new URL("../public" + src, import.meta.url)), src);
    }
    for (const project of area.projects) {
      assert.ok(portfolioProjects.includes(project));
      const href = new URL(
        projectFromFoundry(project.href, route),
        "https://bay.invalid",
      );
      assert.equal(href.pathname, project.href);
      assert.match(
        foundryReturn(Object.fromEntries(href.searchParams)),
        /tab=skills/,
      );
    }
  }
});

test("Project-backed tool counts agree with Work filters, including aliases", () => {
  assert.deepEqual(toolGroups(""), toolkit);
  for (const name of toolkit.flatMap((group) => group.items)) {
    const expected = portfolioProjects
      .filter((p) => usesTool(p, name))
      .map((p) => p.slug)
      .sort();
    assert.deepEqual(found(name), expected, name);
  }
  assert.deepEqual(found("VS Code"), ["gitcue"]);
  assert.deepEqual(found("CUDA"), ["csdna"]);
  assert.deepEqual(found("Swift"), ["simsim"]);
  assert.deepEqual(found("Git"), ["gitcue", "software-factory"]);
  assert.deepEqual(found("React"), ["food-thought", "mesa", "soda"]);
  assert.equal(found("Redis").length, 0);
  assert.equal(toolGroups("Redis")[0].items[0], "Redis");
});

test("A specific project or domain never matches an unrelated example through area copy", () => {
  assert.deepEqual(found("  GitCue "), ["gitcue"]);
  assert.deepEqual(found("Aether"), ["aether"]);
  assert.ok(found("harness engineering").includes("agentex"));
  assert.deepEqual(found("doesnotexistxyz"), []);
  for (const site of projectSites) {
    assert.ok(found(site.domain).includes(site.slug), site.domain);
  }
  const mine = portfolioRepositories.find(
    (repo) => repo.slug === "mine-alliance",
  );
  assert.match(mine.url, /^https:\/\/github\.com\//);
  assert.ok(found("Mine Alliance").includes(mine.slug));
});

test("catalog, index and skills agree for technology names, engineering topics and site domains", () => {
  const search = (text) =>
    portfolioProjects
      .filter((p) => matchesProject(p, text))
      .map((p) => p.slug)
      .sort();
  for (const term of [
    "Git",
    "GitHub",
    "React",
    "Java",
    "JavaScript",
    "Software Factory",
    "harness engineering",
    "LLM",
    "AI agents",
    "evaluation",
    ...projectSites.map((site) => site.domain),
  ]) {
    assert.deepEqual(search(term), found(term), term);
  }
  assert.deepEqual(search("Java"), []);
  assert.deepEqual(search("JavaScript"), ["agentex", "headbobbergames"]);
  assert.deepEqual(
    toolGroups("Java").flatMap((group) => group.items),
    ["Java"],
  );
  assert.deepEqual(search("GitHub"), ["headbobbergames", "octodoc-doced"]);
  assert.deepEqual(search("Git Python"), ["software-factory"]);
  for (const term of [
    "harness engineering",
    "LLM",
    "AI agents",
    "evaluation",
    "Software Factory",
  ]) {
    assert.ok(search(term).includes("software-factory"), term);
  }
});
