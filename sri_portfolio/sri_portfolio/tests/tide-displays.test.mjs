import test from "node:test";
import assert from "node:assert/strict";
import { displays } from "../app/lib/tide-displays.mjs";
import { gallery, selectedObject } from "../app/lib/tide-gallery.mjs";
import { Ray, Vector3 } from "three";
import {
  quarterScreens,
  harnessModules,
  quarters,
} from "../app/lib/tide-quarters.mjs";
import { globalPoint, survey } from "../app/lib/tide-survey.mjs";
import { projects, shows } from "../app/json/personal.js";
import { showClips } from "../app/json/show-clips.mjs";

// Record the print calls. Mesh transforms, texture uploads and disposal are
// Three's actual objects, independent of browser and GPU availability.
function canvas() {
  const drawn = [];
  function noop() {}
  const context = {
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    save: noop,
    restore: noop,
    fillRect: noop,
    strokeRect: noop,
    createRadialGradient: () => ({ addColorStop: noop }),
    measureText: (text) => ({ width: text.length * 21 }),
    fillText: (text) => drawn.push(text),
  };
  return { drawn, getContext: () => context };
}

test("show, project and harness selections match their physical screen planes", (t) => {
  const previous = globalThis.document;
  globalThis.document = { createElement: canvas };
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const { group, update, dispose } = displays();
  const visible = () => group.children.filter((mesh) => mesh.visible);
  update(undefined);
  assert.equal(group.children.length, 0);
  function check(mesh, island, { center: [x, y, z], width, height }) {
    assert.deepEqual(
      mesh.position.toArray(),
      globalPoint(island, [x, y, z + 0.008]),
    );
    assert.equal(mesh.rotation.y, island.yaw);
    assert.equal(mesh.geometry.parameters.width, width);
    assert.equal(mesh.geometry.parameters.height, height);
    return mesh.material.map;
  }
  for (const [index, clip] of showClips.entries()) {
    update("cinema", index);
    assert.equal(visible().length, 1);
    const map = check(
      visible()[0],
      survey["after-hours"],
      quarterScreens.cinema,
    );
    const text = map.image.drawn.join(" ");
    assert.ok(text.includes(shows[index]) && text.includes(clip.source), text);
    map.image.drawn.length = 0;
    const version = map.version;
    update("cinema", index);
    assert.equal(map.version, version);
    assert.deepEqual(map.image.drawn, []);
  }
  for (const [index, id] of ["aether", "agentex", "gitcue"].entries()) {
    update("systems", index);
    assert.equal(visible().length, 2);
    const maps = visible().map((mesh, i) =>
      check(mesh, survey.foundry, quarterScreens.systems[i]),
    );
    const project = projects.find((p) => p.id === id);
    assert.ok(maps[0].image.drawn.includes(project.name.split(" / ")[0]));
    assert.ok(maps[1].image.drawn.includes(project.url.split("/").at(-1)));
    assert.ok(
      project.stack.every((skill) => maps[1].image.drawn.includes(skill)),
    );
    for (const map of maps) map.image.drawn.length = 0;
  }
  const stages = [
    ["Context", "READ ONLY", "Use the staged diff as evidence."],
    ["Model", "UNCHECKED DRAFT", "Improve search and ranking"],
    [
      "Tool call",
      "git diff --cached -- notes/search.ts",
      "− query.toLowerCase()",
      "+ query.trim().toLowerCase()",
    ],
    [
      "Evaluation",
      "notes/search.ts",
      "− query.toLowerCase()",
      "+ query.trim().toLowerCase()",
      "Does this edit change how search results are ranked?",
    ],
    [
      "Human review",
      "Trim whitespace in note searches",
      "AWAITING APPROVAL",
      "The edit trims whitespace. Ranking is unchanged.",
    ],
  ];
  for (const [i, labels] of stages.entries()) {
    update("workshop", i);
    assert.equal(visible().length, 2);
    const map = check(visible()[0], survey.foundry, quarterScreens.workshop);
    const strip = check(visible()[1], survey.foundry, harnessModules[i]);
    assert.equal(harnessModules[i].label, labels[0]);
    assert.ok(
      map.image.drawn.some((line) => line.includes("ILLUSTRATIVE TRACE")),
    );
    for (const label of labels)
      assert.ok(map.image.drawn.includes(label), label);
    if (labels[0] === "Evaluation") {
      // Allow only the prompt and evidence. The verdict belongs to Human review.
      assert.deepEqual(map.image.drawn, [
        "GITCUE   /   ILLUSTRATIVE TRACE",
        "04 / 05",
        ...labels,
      ]);
    }
    const versions = [map.version, strip.version];
    update("workshop", i);
    assert.deepEqual([map.version, strip.version], versions);
    map.image.drawn.length = 0;
  }
  assert.equal(group.children.length, 5);
  update("workshop", 0, true);
  const lab = visible()[0].material.map;
  const v = lab.version;
  assert.ok(lab.image.drawn.includes("Would you ship this?"));
  update("workshop", 0, true);
  assert.equal(lab.version, v);
  update("workshop", 0);
  assert.equal(lab.version, v + 1);
  assert.ok(lab.image.drawn.includes("READ ONLY"));
  update("workshop", 5);
  assert.equal(visible().length, 0);
  update("systems", 55);
  assert.equal(visible().length, 0);
  update("cinema", 1);
  update(undefined);
  assert.equal(visible().length, 0);
  let count = 0;
  for (const { geometry, material } of group.children)
    for (const item of [geometry, material, material.map]) {
      item.addEventListener("dispose", () => count++);
    }
  dispose();
  dispose();
  update("systems", 0);
  assert.equal(count, 15);
  assert.equal(group.children.length, 0);
});

test("the five lab switches select their own stage from the actual inspection camera", () => {
  const lens = quarters.foundry.stops.find((stop) => stop.id === "workshop");
  const world = (p) => new Vector3(...globalPoint(survey.foundry, p));
  const eye = world(lens.eye);
  const hit = (point) =>
    selectedObject(new Ray(eye, world(point).sub(eye).normalize()), "workshop");
  for (const [index, { center }] of harnessModules.entries()) {
    assert.equal(hit(center), index);
  }
  assert.equal(hit(quarterScreens.workshop.center), undefined);
});

test("selecting the six printed entries updates one reusable texture per physical frame", (t) => {
  const previous = globalThis.document;
  globalThis.document = { createElement: canvas };
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const { group, update, dispose } = displays();
  t.after(dispose);
  for (const [id, print] of Object.entries(gallery)) {
    let previousMap;
    for (const [row, record] of print.records.entries()) {
      update(id, row);
      const visible = group.children.filter((mesh) => mesh.visible);
      assert.equal(visible.length, 1);
      const mesh = visible[0],
        tex = mesh.material.map;
      assert.equal(mesh.geometry.parameters.width, print.width);
      assert.equal(mesh.geometry.parameters.height, print.height);
      if (previousMap) assert.equal(tex, previousMap);
      previousMap = tex;
      const calls = tex.image.drawn;
      assert.ok(calls.includes(record.name) && calls.includes(record.role));
      const center = mesh.position,
        eye = center.clone().add(new Vector3(2, 0.1, 0.3));
      const aim = (u, v) => {
        const target = center
          .clone()
          .add(
            new Vector3(0, (0.5 - v) * print.height, (0.5 - u) * print.width),
          );
        return selectedObject(new Ray(eye, target.sub(eye).normalize()), id);
      };
      assert.equal(aim(0.35, 0.45 + row * 0.204), row);
      assert.equal(aim(0.8, 0.5), undefined, "illustration");
      assert.equal(aim(0.4, 0.25), undefined, "heading");
      const version = tex.version;
      calls.length = 0;
      update(id, row);
      assert.equal(tex.version, version);
      assert.deepEqual(calls, []);
    }
    update(id, print.records.length);
    assert.ok(group.children.every((mesh) => !mesh.visible));
  }
  assert.equal(group.children.length, 2);
});
