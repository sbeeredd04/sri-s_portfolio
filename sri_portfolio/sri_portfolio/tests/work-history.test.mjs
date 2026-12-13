import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import {
  workHistory,
  siteCaptures,
  projectFollowups,
  firstHome,
  starfield,
  waterfront,
} from "../app/lib/work-history.mjs";
import { portfolioProject } from "../app/lib/portfolio-projects.js";
import { projectDemos } from "../app/json/project-demos.mjs";

test("Work history orders its evidence and preserves the three live project demos", () => {
  const dates = workHistory.map(({ date }) => date);
  assert.deepEqual(dates, [...new Set(dates)].sort().reverse());
  const links = workHistory.flatMap(({ links }) =>
    links.map(([, href]) => href),
  );
  for (const slug of ["aether", "gitcue", "zsh-autocomplete"])
    assert.ok(links.includes(projectDemos[slug].url));
  for (const href of [
    firstHome,
    starfield,
    waterfront,
    projectFollowups.gitcue[1],
  ])
    assert.match(
      href,
      /^https:\/\/github\.com\/sbeeredd04\/sri-s_portfolio\/commit\/[a-f0-9]{40}$/,
    );
  assert.ok(links.includes(projectFollowups.gitcue[1]));
  assert.equal(
    projectFollowups.prom10[1],
    "https://github.com/cjpais/Handy/pull/2596",
  );
});

test("Project follow-ups keep both versions of the recommendation project reachable", () => {
  for (const [slug, [label, href]] of Object.entries(projectFollowups)) {
    assert.ok(portfolioProject(slug)?.story?.length, slug);
    assert.ok(label);
    if (href.startsWith("/projects/")) {
      const other = href.slice("/projects/".length);
      assert.equal(portfolioProject(other).href, href);
      assert.equal(projectFollowups[other][1], "/projects/" + slug);
    }
  }
  assert.equal(projectFollowups.amano[1], "/projects/song-rec");
});

test("The archived portfolio views are separate, correctly sized, small captures", async () => {
  let size = 0;
  const files = new Set();
  for (const shot of siteCaptures) {
    const bytes = readFileSync(
      new URL(`../public/portfolio/history/${shot.file}`, import.meta.url),
    );
    const { width, height } = await sharp(bytes).metadata();
    assert.deepEqual([width, height], [shot.width, shot.height]);
    assert.ok(shot.alt && shot.caption);
    files.add(shot.file);
    size += bytes.length;
  }
  assert.equal(files.size, 3);
  assert.ok(size < 350000);
});
