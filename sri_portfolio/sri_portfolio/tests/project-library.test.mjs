import test from "node:test";
import assert from "node:assert/strict";
import { settleWorkPosition } from "../app/lib/work-position.mjs";
import {
  matchesProject,
  projectId,
  linkedProjectId,
  workIndexHref,
  readWorkIndex,
} from "../app/lib/project-library.mjs";

test("late project layout corrections yield to input, Back, expiry and unmount", () => {
  for (const cause of [
    "wheel",
    "touchstart",
    "keydown",
    "pointerdown",
    "popstate",
    "expiry",
    "unmount",
    "removed",
  ]) {
    let resize, expire, disconnected, cleared;
    const host = new EventTarget();
    const library = { ownerDocument: { defaultView: host } };
    const target = { isConnected: true };
    host.ResizeObserver = class {
      constructor(fn) {
        resize = fn;
      }
      observe(node) {
        assert.equal(node, library);
      }
      disconnect() {
        disconnected = true;
      }
    };
    host.setTimeout = (fn) => {
      expire = fn;
      return 1;
    };
    host.clearTimeout = (id) => {
      cleared = id;
    };
    let jumps = 0;
    const cancel = settleWorkPosition(library, target, () => jumps++);
    resize();
    assert.equal(jumps, 1);
    if (cause === "unmount") cancel();
    else if (cause === "expiry") expire();
    else if (cause === "removed") target.isConnected = false;
    else host.dispatchEvent(new Event(cause));
    resize();
    assert.equal(jumps, 1, cause);
    assert.ok(disconnected && cleared === 1, cause);
  }
});

test("project search combines words across summaries, tools, and the full story", () => {
  const project = {
    name: "Image lab",
    description: "Inspect microscopy images.",
    stack: ["Python", "Django"],
    story: [
      { title: "Keep processing", body: "A CPU fallback supports clustering." },
    ],
  };
  assert.equal(matchesProject(project, "  PYTHON  fallback "), true);
  assert.equal(matchesProject(project, "images Django"), true);
  assert.equal(matchesProject(project, "Python music"), false);
  assert.equal(matchesProject(project, " "), true);
});

test("short technology queries match words rather than incidental letters", () => {
  assert.equal(
    matchesProject({ name: "A chair", description: "A detailed model" }, "AI"),
    false,
  );
  assert.equal(
    matchesProject({ name: "Assistant", category: "AI · tools" }, "AI"),
    true,
  );
  assert.equal(
    matchesProject({ name: "Music", category: "Music + ML" }, "ml"),
    true,
  );
});

test("project anchors preserve named IDs and reject unrelated or unsafe fragments", () => {
  assert.equal(
    projectId({ id: "gitcue", name: "GitCue / Auto-Git" }),
    "gitcue",
  );
  assert.equal(projectId({ name: "Beli Codes" }), "beli-codes");
  assert.equal(linkedProjectId("#project-gitcue"), "gitcue");
  for (const value of [
    "#work",
    "#project-",
    '#project-" onclick="x',
    "#project-%3Cscript%3E",
    "project-gitcue",
  ])
    assert.equal(linkedProjectId(value), null);
});

test("work filters round trip and clearing a chip removes it from the bookmarked URL", () => {
  const origin = "https://portfolio.test";
  const original = origin + "/rooms/work?tool=Python&from=skills#project-csdna";
  const groups = [{ id: "projects" }];
  const active = { query: "Git & VS Code", filter: "projects", tool: "Python" };
  const filtered = new URL(workIndexHref(original, active), origin);
  assert.deepEqual(readWorkIndex(filtered.searchParams, groups), active);
  assert.equal(filtered.hash, "#foundry-archive");
  const cleared = new URL(
    workIndexHref(filtered, { ...active, tool: null }),
    origin,
  );
  assert.equal(cleared.searchParams.has("tool"), false);
  assert.deepEqual(readWorkIndex(cleared.searchParams, groups), {
    ...active,
    tool: null,
  });
  const reset = workIndexHref(cleared, {
    query: "",
    tool: null,
    filter: "all",
  });
  assert.equal(reset, "/rooms/work?from=skills#foundry-archive");
});
