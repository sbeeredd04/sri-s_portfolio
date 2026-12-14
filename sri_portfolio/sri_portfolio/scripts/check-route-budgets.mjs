// Run after next build and next start. This inspects the distinct styles and
// scripts linked from each HTML response, including legacy script fallbacks.
// It does not count on-demand WebGL, images, fonts or browser cache hits.
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";

const origin = new URL(process.argv[2] || "http://127.0.0.1:3000");
const assets = new Map();
const routes = [
  // Path, gzip CSS limit in KiB, gzip JS limit in KiB, required style.
  ["/", 62, 335, ".room-tone["],
  ["/explore", 60, 320, ".room-tone["],
  ["/story", 72, 320, ".story-nav"],
  ["/rooms", 36, 230, ".room-directory"],
  ["/rooms/work", 72, 330, ".project-library"],
  ["/rooms/socials", 72, 330, ".pinboard"],
  ["/rooms/writing", 72, 330, ".fn-index"],
  ["/rooms/discoveries", 72, 330, ".curio-room"],
  ["/resume", 36, 230, ".site-header-inner"],
  ["/projects/software-factory", 25, 215, ".portfolio-signature"],
  ["/fieldnotes/proof-of-a-fix", 35, 240, ".fn-story-rail"],
];

async function read(url) {
  const response = await fetch(url);
  assert.equal(response.status, 200, String(url));
  return response.text();
}

console.log("Initial HTML references, gzip bytes per route");
for (const [path, cssBudget, jsBudget, selector] of routes) {
  const html = await read(new URL(path, origin));
  const urls = new Set();
  for (const [, href] of html.matchAll(
    /<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+)"/gi,
  )) {
    const url = new URL(href, origin);
    if (
      url.origin === origin.origin &&
      /^\/_next\/static\/.+\.(css|js)$/.test(url.pathname)
    )
      urls.add(url.href);
  }
  const bytes = { css: 0, js: 0 };
  let styled = false;
  let morph = false;
  for (const href of urls) {
    if (!assets.has(href)) {
      const source = await read(href);
      assets.set(href, { source, size: gzipSync(source).byteLength });
    }
    const { source, size } = assets.get(href);
    const type = new URL(href).pathname.endsWith(".css") ? "css" : "js";
    bytes[type] += size;
    if (type === "css") {
      if (source.includes(selector)) styled = true;
      if (
        source.includes(".biome-glyph-measure") &&
        source.includes(".biome-glyph-ink")
      )
        morph = true;
    }
  }
  console.log(path, bytes);
  if (path === "/" || path === "/explore")
    assert.ok(morph, path + " missing animated type styles");
  assert.ok(styled, path + " missing " + selector);
  for (const [type, limit] of [
    ["css", cssBudget],
    ["js", jsBudget],
  ]) {
    assert.ok(
      bytes[type] > 0 && bytes[type] <= limit * 1024,
      path + " " + type + " outside budget of " + limit + " KiB",
    );
  }
}
