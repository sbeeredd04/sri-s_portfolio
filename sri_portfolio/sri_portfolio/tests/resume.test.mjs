import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path, encoding = "utf8") =>
  readFileSync(new URL("../" + path, import.meta.url), encoding);
const data = JSON.parse(read("app/resume/resume.json"));
const phone = /(?:\+?1[. -]?)?\(?\d{3}\)?[. -]?\d{3}[. -]\d{4}\b/;

test("résumé offers the current download before the job history", () => {
  const page = read("app/resume/page.jsx");
  const top = page.slice(0, page.indexOf("<h2>Experience"));
  assert.match(top, /href="\/sri_resume.pdf"\s+download="[^"]+\.pdf"/);
  assert.match(top, /href="\/sri_resume.pdf"\s+target="_blank"/);
  assert.doesNotMatch(page, /earlier résumé|window\.print|earlier PDF/i);
  assert.doesNotMatch(JSON.stringify(data), phone);
  assert.equal(data.projects[0].href, "/projects/software-factory");
  assert.ok(
    data.experience[0].points.some((point) => point.includes("human approval")),
  );
});

test("one-page public PDF carries the role dates, titles and working source URLs", () => {
  // ReportLab writes uncompressed text operators. This runs without Python or Poppler in CI.
  const pdf = read("public/sri_resume.pdf", "latin1");
  assert.ok(pdf.startsWith("%PDF-"));
  assert.equal(pdf.match(/\/Type \/Page\b/g)?.length, 1);
  const text = [...pdf.matchAll(/\((.*)\) Tj /g)]
    .map((match) => match[1].replace(/\\([()])/g, "$1"))
    .join(" ");
  assert.doesNotMatch(text, phone);
  assert.doesNotMatch(pdf, /tel:/i);
  for (const job of [...data.experience, data.leadership]) {
    for (const item of [job.name, job.role, job.period])
      assert.ok(text.includes(item), item);
  }
  assert.ok(text.includes(data.education.period));
  for (const url of [
    "mailto:" + data.email,
    data.website,
    data.github,
    data.linkedin,
    ...data.projects.map((project) => project.source ?? project.href),
    data.award.source,
  ])
    assert.ok(pdf.includes("/URI (" + url + ")"), url);
});

test("PosturePro cites just its own historical heading without personal contacts", () => {
  const entry = read("app/json/more-work.js")
    .split('id: "voxelcv",')[1]
    .split("story:")[0];
  const path = entry.match(/sourceUrl: "(\/[^"]+)"/)?.[1];
  assert.equal(path, "/posturepro-record.txt");
  const excerpt = read("public" + path);
  assert.match(
    excerpt,
    /PosturePro Analysis \| Voxel51 Hackathon Project - Winner/,
  );
  assert.match(excerpt, /5ee98962/);
  assert.doesNotMatch(excerpt, /@|linkedin\.com|sri_resume\.pdf/i);
  assert.doesNotMatch(excerpt, phone);
});
