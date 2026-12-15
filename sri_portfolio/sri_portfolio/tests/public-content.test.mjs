import test from "node:test";
import assert from "node:assert/strict";
import {
  portfolioCollections,
  portfolioProjects,
  portfolioRepositories,
} from "../app/lib/portfolio-projects.js";
import {
  getFieldnote,
  isPublishedFieldnote,
  writingArchive,
} from "../app/lib/fieldnotes.mjs";
import sitemap from "../app/sitemap.js";
import { workStories } from "../app/json/work-stories.js";
import { allChapters } from "../app/lib/world-story.mjs";
import { tideRoute, tideAddress } from "../app/lib/tide-route.mjs";

test("Explore is discoverable and the published note returns to the matching example", () => {
  const paths = sitemap().map(({ url }) => new URL(url).pathname);
  assert.equal(paths.filter((path) => path === "/explore").length, 1);
  assert.ok(!paths.includes("/simulation"));
  const note = getFieldnote("proof-of-a-fix");
  const visit = (href) => {
    const url = new URL(href, "https://sri.test");
    const route = tideRoute(url.searchParams, true);
    assert.equal(tideAddress(route), href);
    return route;
  };
  const back = visit(note.worldHref);
  assert.equal(back.place, "fieldnotes");
  assert.equal(back.stop, "bindery");
  assert.equal(back.item, "evidence");
  const demo = visit(
    note.sources.find(({ publisher }) => publisher === "The Foundry").href,
  );
  assert.equal(demo.stop, "workshop");
});

test("the compact story only links locally to featured work and keeps the whole hackathon shelf accessible", () => {
  const ids = portfolioCollections
    .find((group) => group.id === "projects")
    .items.map(({ slug }) => slug);
  const asu = workStories["Arizona State University"];
  assert.equal(asu.link.href, "/rooms/work#shelf-hackathons");
  for (const { link } of Object.values(workStories)) {
    if (!link?.href.startsWith("#")) continue;
    assert.ok(ids.includes(link.href.slice("#project-".length)), link.href);
  }
  const foundry = allChapters.find(({ id }) => id === "projects");
  assert.match(foundry.description, /Software Factory/);
  assert.doesNotMatch(foundry.description, /GitCue|Agentex/i);
});

test("Foundry and Connections account for every curated repository, including team sources", () => {
  const urls = portfolioProjects
    .flatMap(({ url, sourceUrl }) => [url, sourceUrl])
    .filter((url) => url?.startsWith("https://github.com/"));
  const listed = portfolioRepositories.map(({ url }) => url);
  assert.deepEqual(new Set(listed), new Set(urls));
  assert.equal(listed.length, new Set(listed).size);
  const mine = portfolioProjects.find(({ slug }) => slug === "mine-alliance");
  assert.notEqual(mine.url, mine.sourceUrl);
  assert.ok(listed.includes(mine.sourceUrl));
  const branches = {
    codegraph: "/tree/feat/epic1-foundation",
    Handy: "/tree/codex/keep-dictation-on-paste-failure",
  };
  for (const { owner, repo, url } of portfolioRepositories) {
    const tree = branches[repo] || "";
    assert.equal(
      url.replace(/\/$/, ""),
      `https://github.com/${owner}/${repo}${tree}`,
    );
  }
});

test("October 2025 blog excerpts belong to the writing room, outside current articles", () => {
  assert.equal(writingArchive.month, "2025-10");
  assert.equal(writingArchive.dateLabel, "October 2025");
  assert.equal(writingArchive.excerpts.length, 4);
  for (const [i, tool] of ["Stoic", "Notion", "Endel", "SyncTasks"].entries()) {
    assert.ok(writingArchive.excerpts[i].includes(tool));
  }
  assert.equal(isPublishedFieldnote(writingArchive), false);
  assert.equal(getFieldnote(writingArchive.id), null);
  const paths = sitemap().map(({ url }) => new URL(url).pathname);
  assert.ok(paths.includes("/rooms/writing"));
  assert.ok(!paths.includes(`/fieldnotes/${writingArchive.id}`));
  assert.ok(!paths.includes("/fieldnotes/draft"));
});

test("each public project has a discoverable canonical address and a dedicated preview", async () => {
  const paths = sitemap().map(({ url }) => new URL(url).pathname);
  const { pageMetadata } = await import("../app/lib/page-metadata.mjs");
  for (const { href, name } of portfolioProjects) {
    assert.equal(paths.filter((p) => p === href).length, 1, href);
    const image = { url: href + "/share" };
    const metadata = pageMetadata({ title: name, path: href, image });
    assert.equal(metadata.alternates.canonical, href);
    assert.equal(metadata.openGraph.url, href);
    assert.deepEqual(metadata.openGraph.images, [image]);
    assert.deepEqual(metadata.twitter.images, [image]);
  }
  const proof = getFieldnote("proof-of-a-fix");
  assert.ok(isPublishedFieldnote(proof));
  assert.ok(paths.includes("/fieldnotes/" + proof.slug));
  assert.ok(!paths.includes("/fieldnotes/preview"));
  const sources = new Set(proof.sources.map((s) => s.id));
  for (const { blocks } of proof.sections)
    for (const block of blocks) {
      for (const citation of block.sources || [])
        assert.ok(sources.has(citation));
    }
});

test("entry points lead to current places, preserving older camera aliases explicitly", async () => {
  const { completions, runCommand } = await import("../app/lib/commands.mjs");
  const { continuations } = await import("../app/lib/reading-rooms.mjs");
  assert.ok(completions("").includes("cd foundry"));
  assert.deepEqual(
    runCommand("cd made").action,
    runCommand("cd foundry").action,
  );
  assert.match(runCommand("go keynote").text, /archived/);
  assert.equal(continuations.music.href, "/projects/amano");
});
