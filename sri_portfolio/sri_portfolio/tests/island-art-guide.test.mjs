import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { guideVisitHref, islandVisits } from "../app/lib/island-art-guide.mjs";

const app = new URL("../", import.meta.url);
const data = new URL("asset-src/authored/district-library/", app);
const records = JSON.parse(await readFile(new URL("jobs.json", data), "utf8"));

test("each sketchbook plate has a distinct completed generation and the matching packaged image", async () => {
  assert.equal(records.length, 220);
  assert.equal(new Set(records.map(record => record.job_id)).size, 220);
  assert.equal(new Set(records.map(record => record.sha256)).size, 220);
  assert.equal(records.filter(record => record.kind === "material").length, 38);
  for (const district of Object.keys(islandVisits)) {
    const plates = records.filter(record => record.district === district);
    const count = district === "shared" ? 20 : 40;
    assert.deepEqual(plates.map(record => record.number), Array.from({ length: count }, (_, i) => i + 1));
    for (const record of plates) {
      const id = String(record.number).padStart(2, "0");
      const image = await readFile(new URL(`public/station-library/${district}/${id}.webp`, app));
      assert.equal(createHash("sha256").update(image).digest("hex"), record.sha256, record.title);
    }
  }
});

test("the last plate of every book carries its return address through a playable deep link", () => {
  for (const [district, visit] of Object.entries(islandVisits)) {
    const last = district === "shared" ? 20 : 40;
    const url = new URL(guideVisitHref(district, last, "agent & context"), "http://localhost");
    assert.equal(url.pathname, "/simulation");
    assert.equal(url.searchParams.get("from"), "island-guide");
    assert.equal(url.searchParams.get("island"), visit.island || district);
    assert.equal(url.searchParams.get("stop"), visit.stop);
    assert.equal(url.searchParams.get("book"), district);
    assert.equal(url.searchParams.get("plate"), String(last));
    assert.equal(url.searchParams.get("q"), "agent & context");
  }
});
