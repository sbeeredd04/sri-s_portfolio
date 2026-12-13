import { test } from "node:test";
import assert from "node:assert/strict";
import {
  projectSite,
  projectSites,
  separateDemo,
} from "../app/lib/project-sites.mjs";
import {
  portfolioProjects,
  portfolioProject,
  portfolioRepositories,
} from "../app/lib/portfolio-projects.js";

test("Direct project links retain the four reviewed custom domains and their deep links", () => {
  const expected = {
    aether: "https://aether.sriujjwalreddy.com/workspace",
    gitcue: "https://gitcue.sriujjwalreddy.com/",
    agentex: "https://agentex.sriujjwalreddy.com/",
    "zsh-autocomplete": "https://zshplugin.sriujjwalreddy.com/#demo",
  };
  assert.deepEqual(
    Object.fromEntries(
      projectSites.filter((s) => s.embeddable).map((s) => [s.slug, s.href]),
    ),
    expected,
  );
  for (const [slug, href] of Object.entries(expected)) {
    const repo = portfolioRepositories.find((project) => project.slug === slug);
    assert.equal(projectSite(repo).href, href);
    assert.equal(new URL(repo.url).hostname, "github.com");
    assert.equal(projectSite(repo), projectSite(slug));
  }
});

test("Only reviewed websites appear as project links, never a store, editor or recording", () => {
  assert.equal(
    new Set(projectSites.map((s) => s.href)).size,
    projectSites.length,
  );
  for (const site of projectSites) {
    const url = new URL(site.href);
    assert.equal(url.protocol, "https:");
    assert.equal(site.domain, url.hostname);
    assert.equal(projectSite(portfolioProject(site.slug)), site);
    assert.ok(site.name && site.hint);
  }
  for (const slug of ["prom10", "psych", "headbobbergames", "octodoc-doced"])
    assert.equal(projectSite(slug).embeddable, false);
  for (const value of [
    null,
    {},
    "constructor",
    "__proto__",
    "safeside",
    "mine-alliance",
    "avisol",
    "aatram",
    { url: "https://example.org" },
  ])
    assert.equal(projectSite(value), null);
});

test("An independent demonstration survives, while a repeated site URL is omitted", () => {
  assert.equal(separateDemo(portfolioProject("agentex")).video, "OKv4dPgsCkM");
  assert.equal(separateDemo(portfolioProject("avisol")).kind, "simulation");
  assert.equal(separateDemo(portfolioProject("gitcue")), null);
  for (const item of portfolioProjects) {
    const links = [
      projectSite(item)?.href,
      separateDemo(item)?.url,
      item.url,
      item.sourceUrl,
    ].filter(Boolean);
    assert.equal(new Set(links).size, links.length, item.name);
    if (item.demo) assert.ok(links.includes(item.demo.url));
  }
});
