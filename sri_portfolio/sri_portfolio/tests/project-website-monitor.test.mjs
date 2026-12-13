import test from "node:test";
import assert from "node:assert/strict";
import { Box3, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { projectDemos } from "../app/json/project-demos.mjs";
import {
  createWebsiteMonitorSession,
  websiteMonitorConfig,
  websiteMonitorSurfaces,
  websiteMonitorViewport,
  websiteSandbox,
} from "../app/lib/project-website-monitor.mjs";

function harness() {
  const events = new EventTarget(),
    visibility = new EventTarget();
  visibility.hidden = false;
  const states = [],
    claimed = [],
    released = [],
    escaped = [];
  const session = createWebsiteMonitorSession({
    owner: "monitor",
    events,
    visibility,
    claim(id) {
      claimed.push(id);
      events.dispatchEvent(new CustomEvent("sri:media-owner", { detail: id }));
    },
    release(id) {
      released.push(id);
    },
    onChange(value) {
      states.push(value);
    },
    onEscape() {
      escaped.push(true);
    },
  });
  return { session, events, visibility, states, claimed, released, escaped };
}

test("only the two reviewed project websites are embeddable, with original metadata", () => {
  for (const id of ["aether", "gitcue"]) {
    const config = websiteMonitorConfig(id);
    assert.equal(config.url, projectDemos[id].url);
    assert.equal(new URL(config.url).protocol, "https:");
    assert.equal(new URL(config.url).hostname, `${id}.sriujjwalreddy.com`);
  }
  for (const id of ["agentex", "mesa", "unknown", "__proto__", "constructor"])
    assert.equal(websiteMonitorConfig(id), null);
  const capabilities = new Set(websiteSandbox.split(" "));
  for (const token of [
    "allow-scripts",
    "allow-same-origin",
    "allow-forms",
    "allow-popups",
  ])
    assert.ok(capabilities.has(token));
  for (const token of [
    "allow-top-navigation",
    "allow-top-navigation-by-user-activation",
    "allow-popups-to-escape-sandbox",
  ])
    assert.ok(!capabilities.has(token));
});

test("session is inert until requested and claims one media owner", () => {
  const h = harness();
  assert.deepEqual(h.states, []);
  assert.deepEqual(h.claimed, []);
  h.session.activate();
  h.session.activate();
  assert.deepEqual(h.states, [true]);
  assert.deepEqual(h.claimed, ["monitor"]);
  h.session.close();
  h.session.close();
  assert.deepEqual(h.states, [true, false]);
  assert.deepEqual(h.released, ["monitor"]);
  h.session.dispose();
});

test("hidden documents unload, cannot reopen hidden, and do not resume automatically", () => {
  const h = harness();
  h.session.activate();
  h.visibility.hidden = true;
  h.visibility.dispatchEvent(new Event("visibilitychange"));
  h.session.activate();
  assert.deepEqual(h.states, [true, false]);
  h.visibility.hidden = false;
  h.visibility.dispatchEvent(new Event("visibilitychange"));
  assert.deepEqual(h.states, [true, false]);
  h.session.activate();
  assert.deepEqual(h.states, [true, false, true]);
  h.session.dispose();
});

test("a foreground player replaces the website and parent Escape closes it", () => {
  const h = harness();
  h.session.activate();
  h.events.dispatchEvent(
    new CustomEvent("sri:media-owner", { detail: "video" }),
  );
  assert.deepEqual(h.states, [true, false]);
  h.session.activate();
  const key = new Event("keydown", { cancelable: true });
  key.key = "Escape";
  h.events.dispatchEvent(key);
  assert.ok(key.defaultPrevented);
  assert.deepEqual(h.states, [true, false, true, false]);
  assert.deepEqual(h.escaped, [true]);
  h.session.dispose();
});

test("leaving the studio releases ownership and removes all session listeners", () => {
  const h = harness();
  h.session.activate();
  h.session.dispose();
  assert.deepEqual(h.released, ["monitor"]);
  h.session.activate();
  h.events.dispatchEvent(
    new CustomEvent("sri:media-owner", { detail: "video" }),
  );
  h.visibility.hidden = true;
  h.visibility.dispatchEvent(new Event("visibilitychange"));
  assert.deepEqual(h.states, [true], "unmounted state receives no callbacks");
  assert.deepEqual(h.claimed, ["monitor"]);
});

test("CSS viewports preserve the physical monitor bounds on desktop and phone", () => {
  for (const surface of Object.values(websiteMonitorSurfaces))
    for (const phone of [false, true]) {
      const viewport = websiteMonitorViewport(surface, phone);
      assert.ok(
        Math.abs(
          (viewport.width * viewport.distanceFactor) / 400 - surface.size[0],
        ) < 1e-8,
      );
      assert.ok(
        Math.abs(
          (viewport.height * viewport.distanceFactor) / 400 - surface.size[1],
        ) < 1e-8,
      );
      assert.ok(viewport.width >= 480 && viewport.width <= 1024);
    }
});

test("Aether iframe fits the actual decoded authored screen, with a 6mm front offset", async () => {
  const { scene } = await shippedModel("/models/islands/made-aether.glb");
  const screen = scene.getObjectByName("Aether_DisplayScreen");
  assert.ok(screen?.isMesh);
  const bounds = new Box3();
  const positions = screen.geometry.attributes.position;
  for (let i = 0; i < positions.count; i++)
    bounds.expandByPoint(
      new Vector3()
        .fromBufferAttribute(positions, i)
        .applyMatrix4(screen.matrixWorld),
    );
  const center = bounds.getCenter(new Vector3()),
    size = bounds.getSize(new Vector3());
  const surface = websiteMonitorSurfaces.aether;
  assert.ok(Math.abs(surface.size[0] - size.x) < 0.001);
  assert.ok(Math.abs(surface.size[1] - size.y) < 0.001);
  assert.ok(Math.abs(surface.center[0] - center.x) < 0.001);
  assert.ok(Math.abs(surface.center[1] - center.y) < 0.001);
  assert.ok(Math.abs(surface.center[2] - center.z - 0.006) < 0.0001);
});
