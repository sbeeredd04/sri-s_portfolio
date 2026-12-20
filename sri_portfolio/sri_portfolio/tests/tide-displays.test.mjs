import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import {
  benchStrip,
  displays,
  printReviewAtlas,
  readerPrinter,
  studioPrinter,
} from "../app/lib/tide-displays.mjs";
import { gallery, selectedObject } from "../app/lib/tide-gallery.mjs";
import { Ray, SRGBColorSpace, Texture, Vector3 } from "three";
import {
  quarterScreens,
  harnessModules,
  quarters,
} from "../app/lib/tide-quarters.mjs";
import { globalPoint, survey } from "../app/lib/tide-survey.mjs";
import { shows } from "../app/json/personal.js";
import { portfolioProject } from "../app/lib/portfolio-projects.js";
import { itemIds } from "../app/lib/tide-items.mjs";
import { showClips } from "../app/json/show-clips.mjs";

// Record the print calls. Mesh transforms, texture uploads and disposal are
// Three's actual objects, independent of browser and GPU availability.
function canvas() {
  const drawn = [];
  const writes = [];
  const labels = [];
  const transforms = [];
  let dx = 0,
    dy = 0,
    sx = 1,
    sy = 1;
  function noop() {}
  const context = {
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    save: () => transforms.push([dx, dy, sx, sy]),
    restore: () => {
      [dx, dy, sx, sy] = transforms.pop();
    },
    translate: (x, y) => {
      dx += x * sx;
      dy += y * sy;
    },
    scale: (x, y) => {
      sx *= x;
      sy *= y;
    },
    drawImage: noop,
    fillRect: (x, y, w, h) =>
      writes.push([dx + sx * x, dy + sy * y, sx * w, sy * h]),
    strokeRect: noop,
    createRadialGradient: () => ({ addColorStop: noop }),
    measureText: (text) => ({ width: text.length * 21 }),
    fillText: (text, x, y) => {
      drawn.push(text);
      labels.push([text, dx + x * sx, dy + y * sy]);
    },
  };
  return { drawn, writes, labels, getContext: () => context };
}

test("Home reuses the two glass UV regions and only uploads the test when its input changes", async (t) => {
  const previous = globalThis.document;
  globalThis.document = { createElement: canvas };
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const bytes = await readFile(
    new URL("../public/tide/home.glb", import.meta.url),
  );
  const end = 20 + bytes.readUInt32LE(12);
  const model = JSON.parse(bytes.subarray(20, end).toString());
  const material = model.materials.find((m) => m.name === "Night console");
  const index = material.pbrMetallicRoughness.baseColorTexture.index;
  assert.equal(index, material.emissiveTexture.index);
  const image = model.textures[index].extensions.EXT_texture_webp.source;
  const view = model.bufferViews[model.images[image].bufferView];
  const start = end + 8 + view.byteOffset;
  const bitmap = await sharp(
    bytes.subarray(start, start + view.byteLength),
  ).metadata();
  const map = new Texture(bitmap);
  const update = studioPrinter(map);
  assert.equal(typeof update, "function");
  const { group, sync, dispose } = displays(undefined, undefined, update);
  sync("walk", "home", {});
  assert.equal(map.image, bitmap);
  assert.equal(map.version, 0);
  let sheet;
  for (const [i, labels] of [
    ["Software Factory", "Run test", "Original", "Patch"],
    ["Both pass", "Add spaces", "Pass", "Pass"],
    ["Bug caught", "Start over", "Fail", "Pass"],
    ["Software Factory", "Run test", "Original", "Patch"],
  ].entries()) {
    const params = { studioStep: i % 3, stop: i % 2 ? "desk" : undefined };
    sync("desk", "home", params);
    sheet ??= map.image;
    assert.equal(sheet, map.image);
    const wide = [],
      portrait = [];
    for (const [text, x, y] of sheet.labels) {
      assert.ok(
        x >= 0 &&
          x < 1428 &&
          y >= 0 &&
          (x < 1098 ? y < 441 : x > 1116 && y < 520),
      );
      (x < 1098 ? wide : portrait).push(text);
    }
    for (const label of labels) assert.ok(wide.includes(label), label);
    if (i === 1) assert.equal(wide.filter((s) => s === "Pass").length, 2);
    assert.deepEqual(portrait, ["INPUT", "Bay", "EXPECTED", "bay"]);
    sheet.labels.length = 0;
    sync("desk", "home", params);
    assert.equal(map.version, i + 1);
    assert.equal(sheet.labels.length, 0);
    assert.equal(group.children.length, 0);
  }
  sync("desk", "foundry", { item: 0 });
  assert.equal(map.image, bitmap);
  assert.equal(map.version, 5);
  sync("desk", "home", { studioStep: 1 });
  dispose();
  assert.equal(map.image, bitmap);
  assert.equal(map.version, 7);
});

test("the Foundry signs and bench share the shipped textures without overwriting the book or chassis", async (t) => {
  const previous = globalThis.document;
  globalThis.document = { createElement: canvas };
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  for (const quarter of [false, true]) {
    const file = quarter ? "foundry-quarter" : "foundry";
    const bytes = await readFile(
      new URL(`../public/tide/${file}.glb`, import.meta.url),
    );
    const end = 20 + bytes.readUInt32LE(12);
    const model = JSON.parse(bytes.subarray(20, end).toString());
    const material = model.materials.find(
      (m) => m.name === "Instrument scales",
    );
    const index = material.pbrMetallicRoughness.baseColorTexture.index;
    assert.equal(index, material.emissiveTexture.index);
    const image = model.textures[index].extensions.EXT_texture_webp.source;
    const view = model.bufferViews[model.images[image].bufferView];
    const start = end + 8 + view.byteOffset;
    const bitmap = await sharp(
      bytes.subarray(start, start + view.byteLength),
    ).metadata();
    const map = new Texture(bitmap);
    map.flipY = false;
    map.colorSpace = SRGBColorSpace;
    const selectBench = printReviewAtlas(map, quarter);
    const sheet = map.image;
    assert.deepEqual([sheet.width, sheet.height], [1536, 1024]);
    for (const [x, y, w, h] of sheet.writes) {
      if (quarter) assert.ok(y + h < benchStrip.top, "keep the lab monitors");
      else if (y < benchStrip.top)
        assert.ok(
          x >= 1026 && x + w <= 1536 && y + h < 478,
          "keep the book and chassis",
        );
    }
    assert.match(sheet.drawn.join(" "), /AI REVIEW/);
    assert.doesNotMatch(sheet.drawn.join(" "), /gitcue|agentex/i);
    assert.equal(map.colorSpace, SRGBColorSpace);
    assert.equal(map.flipY, false);
    assert.equal(printReviewAtlas(map, quarter), selectBench);
    assert.equal(map.image, sheet);
    assert.equal(map.version, 1);
    if (quarter) continue;
    const { group, sync, dispose } = displays(selectBench);
    t.after(dispose);
    const { top, width, height } = benchStrip;
    for (const [item, slug] of itemIds("foundry").entries()) {
      const project = portfolioProject(slug);
      const route = { item, stop: item % 2 ? "desk" : undefined };
      sync("desk", "foundry", route);
      const left = [],
        right = [];
      for (const [text, x, y] of sheet.labels) {
        if (y >= top) (x < width ? left : right).push(text);
      }
      assert.ok(left.includes(project.name.split(" / ")[0]), slug);
      const [, owner, repo] = new URL(project.url).pathname.split("/");
      assert.deepEqual(right, [
        "TOOLS",
        "REPOSITORY",
        ...project.stack,
        owner + "/",
        repo,
      ]);
      for (let side = 0; side < 2; side++)
        assert.ok(
          sheet.writes.some(
            ([x, y, w, h]) =>
              x === side * width && y === top && w === width && h === height,
          ),
        );
      if (item) assert.ok(sheet.writes.every(([, y]) => y >= top));
      sheet.writes.length = sheet.labels.length = 0;
      sync("desk", "foundry", route);
      sync("desk", "home", { item: 0 });
      assert.equal(map.version, item + 1);
      assert.equal(sheet.labels.length, 0);
      assert.equal(map.image, sheet);
      assert.equal(group.children.length, 0);
    }
  }
});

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
  for (const [index, id] of itemIds("foundry", "systems").entries()) {
    update("systems", index);
    assert.equal(visible().length, 2);
    const maps = visible().map((mesh, i) =>
      check(mesh, survey.foundry, quarterScreens.systems[i]),
    );
    const project = portfolioProject(id);
    assert.ok(maps[0].image.drawn.includes(project.name.split(" / ")[0]));
    assert.ok(
      maps[1].image.drawn.includes(new URL(project.url).pathname.split("/")[2]),
    );
    assert.ok(
      project.stack.every((skill) => maps[1].image.drawn.includes(skill)),
    );
    const right = maps[1].image;
    const rows = right.writes.filter(([x, , w]) => x === 30 && w === 257);
    assert.equal(rows.length, project.stack.length);
    let end = 93;
    for (const [, y, , h] of rows) {
      assert.ok(
        y > end && y + h < right.height,
        id + " tool outside the monitor",
      );
      end = y + h;
    }
    right.writes.length = 0;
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
      "REVIEW COMPLETE",
      "No evidence of a ranking change.",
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
        "AI REVIEW   /   ILLUSTRATIVE TRACE",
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
  assert.ok(lab.image.drawn.includes("AI REVIEW    /    WORKED EXAMPLE"));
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

test("walking to Systems reveals Software Factory and reuses the same screens on focus", (t) => {
  const previous = globalThis.document;
  globalThis.document = { createElement: canvas };
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const { group, sync, dispose } = displays();
  t.after(dispose);
  const visible = () =>
    group.children
      .filter((mesh) => mesh.visible)
      .map((mesh) => mesh.material.map);
  const ctl = { nearestExhibit: "systems", stop: "workshop", item: 2 };
  sync("walk", "home", ctl);
  assert.equal(group.children.length, 0);
  sync("walk", "foundry", ctl);
  const [workflow, stack] = visible();
  assert.match(
    workflow.image.drawn.join(" "),
    /Software Factory Test Both versions Verdict/,
  );
  assert.ok(stack.image.drawn.includes("Claude Code"));
  const versions = visible().map((map) => map.version);
  sync("walk", "foundry", ctl);
  sync("desk", "foundry", { stop: "systems", item: 0 });
  assert.deepEqual(
    visible().map((map) => map.version),
    versions,
  );
  sync("walk", "foundry", { nearestExhibit: "workshop" });
  assert.ok(visible()[0].image.drawn.includes("Would you ship this?"));
  sync("walk", "foundry", { nearestExhibit: "foundry" });
  assert.equal(visible().length, 0);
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

test("The desk redraws only the e-paper face and only when the article changes", (t) => {
  const previous = globalThis.document;
  globalThis.document = { createElement: canvas };
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const source = { width: 1536, height: 1024 };
  const map = new Texture(source);
  const print = readerPrinter(map);
  const panels = displays(undefined, print);
  const page = (item) =>
    panels.sync("desk", "fieldnotes", { stop: "desk", item });
  panels.sync("walk", "fieldnotes", { nearestExhibit: "desk" });
  assert.equal(map.image, source);
  assert.equal(map.version, 0);
  for (const [i, id] of itemIds("fieldnotes").entries()) {
    page(i);
    page(i);
    assert.equal(map.version, i + 1);
    assert.deepEqual(map.image.writes.at(-1), [0, 650, 555, 373]);
    assert.ok(
      map.image.drawn.includes(i + 1 + " / " + itemIds("fieldnotes").length),
    );
    if (id === "agent-wars") assert.ok(map.image.drawn.includes("Wars"));
  }
  assert.equal(readerPrinter(map), print);
  assert.equal(panels.group.children.length, 0);
  panels.dispose();
});
