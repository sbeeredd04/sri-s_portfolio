import test from "node:test";
import assert from "node:assert/strict";
import {
  checks,
  compareVersions,
} from "../app/projects/[slug]/factory-example.mjs";
import { factorySkills } from "../app/projects/[slug]/factory-skills.mjs";

test("the CLI case toggles the acceptance test without changing the two example runs", () => {
  const [output, status] = checks.map(compareVersions);
  assert.equal(output.proved, true);
  assert.equal(status.proved, false);
  assert.deepEqual(
    output.runs.map((run) => run.passes),
    [false, true],
  );
  assert.deepEqual(
    status.runs.map((run) => run.passes),
    [true, true],
  );
  const fixture = (result) =>
    result.runs.map(({ label, stdout, exit }) => ({ label, stdout, exit }));
  assert.deepEqual(fixture(output), fixture(status));
  assert.equal(compareVersions({ test: () => false }).proved, false);
});

test("the Factory index links to a distinct pinned definition for each shipped skill", () => {
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(
        Object.groupBy(factorySkills, (skill) => skill.plugin),
      ).map(([key, list]) => [key, list.length]),
    ),
    {
      factory: 7,
      "factory-design": 5,
      "factory-ship": 1,
      "factory-bugs": 1,
    },
  );
  assert.equal(
    new Set(factorySkills.map((skill) => skill.href)).size,
    factorySkills.length,
  );
  for (const { href, plugin, name, description } of factorySkills) {
    assert.match(
      href,
      /^https:\/\/github\.com\/sbeeredd04\/software-factory\/blob\/[a-f0-9]{40}\/plugins\//,
    );
    assert.ok(href.endsWith(`/plugins/${plugin}/skills/${name}/SKILL.md`));
    assert.ok(description.trim());
  }
});
