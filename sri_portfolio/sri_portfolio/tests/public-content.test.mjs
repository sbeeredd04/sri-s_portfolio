import test from "node:test";
import assert from "node:assert/strict";
import {
  portfolioProjects,
  portfolioRepositories,
} from "../app/lib/portfolio-projects.js";
import {
  getFieldnote,
  isPublishedFieldnote,
  writingArchive,
} from "../app/lib/fieldnotes.mjs";
import sitemap from "../app/sitemap.js";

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
  for (const { owner, repo, url } of portfolioRepositories) {
    assert.equal(url.replace(/\/$/, ""), `https://github.com/${owner}/${repo}`);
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
