import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advanceArrival,
  advanceTitles,
  firstArrival,
  flightLength,
  introBeat,
  introLength,
  openingFrame,
  pageLength,
} from "../app/lib/tide-arrival.mjs";
import { tideRoute } from "../app/lib/tide-route.mjs";
import { exploreRoomHref, roomPages } from "../app/lib/website-pages.mjs";

function arrivalAt(href) {
  const url = new URL(href, "https://bay.test");
  return firstArrival(tideRoute(url.searchParams, url.pathname === "/explore"));
}

test("Scroll, free walks and guided departures start with the full score", () => {
  for (const href of [
    "/",
    "/explore",
    "/explore?tour=1",
    "/explore?place=fieldnotes&light=dusk",
  ])
    assert.equal(arrivalAt(href), "waiting", href);
  assert.equal(introBeat, 880);
  assert.equal(introLength - 4 * introBeat, 1120, "signature after four words");
});

test("Direct reading, exhibit, map and settings links bypass the opening", () => {
  for (const href of [
    "/?panel=foundry&tab=skills",
    "/explore?panel=settings",
    "/explore?place=fieldnotes&panel=search",
    "/explore?camera=world",
    "/explore?place=foundry&camera=desk&stop=agent-garden",
    ...roomPages.map(({ id }) => exploreRoomHref(id)),
  ])
    assert.equal(arrivalAt(href), null, href);
});

for (const explore of [false, true]) {
  const mode = explore ? "Explore" : "Scroll";
  const duration = explore ? flightLength : pageLength;
  test(`${mode} arrives on time across display refresh rates`, () => {
    assert.equal(duration, explore ? 2350 : 1500);
    for (const hz of [20, 30, 60, 120, 144]) {
      let progress = 0;
      const last = Math.ceil((duration * hz) / 1000);
      for (let n = 1; n <= last; n++) {
        progress = advanceArrival(progress, 1 / hz, explore, false);
        const expected = Math.min(1, (1000 * n) / (hz * duration));
        assert.ok(Math.abs(progress - expected) < 1e-10, `${hz} Hz frame ${n}`);
      }
      assert.equal(advanceArrival(progress, 1 / hz, explore, false), 1);
      assert.equal(advanceArrival(1, 1 / hz, explore, false), 1);
    }
  });

  test(`${mode} limits stalls, ignores bad deltas and honors reduced motion`, () => {
    for (const delta of [0, -0.04, NaN, undefined])
      assert.equal(advanceArrival(0.35, delta, explore, false), 0.35);
    for (const start of [NaN, -1, undefined])
      assert.equal(advanceArrival(start, 0, explore, false), 0);
    const afterPause = advanceArrival(0.35, 120, explore, false);
    assert.ok(Math.abs(afterPause - 0.35 - 65 / duration) < 1e-10);
    assert.equal(advanceArrival(0.999, 120, explore, false), 1);
    assert.equal(advanceArrival(0, 0, explore, true), 1);
    assert.equal(advanceArrival(afterPause, 0, explore, true), 1);
  });
}

test("The signature fades before the aperture opens and the flash peaks once", () => {
  const start = openingFrame(0);
  assert.deepEqual(start, {
    drop: 0,
    fade: 1,
    flare: 0,
    radius: 0,
    approach: 0,
    done: false,
  });
  assert.deepEqual(openingFrame(-1), start);
  assert.deepEqual(openingFrame(2), openingFrame(1));
  assert.ok(openingFrame(0.098).drop < 0.5, "the period accelerates");
  assert.equal(openingFrame(0.16).fade, 0);
  assert.equal(openingFrame(0.16).radius, 0);
  assert.ok(openingFrame(0.235).flare > 0.99);
  assert.ok(openingFrame(0.38).flare < 1e-10);
  assert.ok(openingFrame(0.4).approach < 0.5, "the camera eases in");
});

test("The aperture clears every corner before revealing the final landing", () => {
  let previous = openingFrame(0);
  let falling = false;
  for (let n = 1; n <= 1000; n++) {
    const frame = openingFrame(n / 1000);
    for (const key of ["radius", "approach", "drop"]) {
      assert.ok(frame[key] >= previous[key] && frame[key] <= 1, key);
    }
    assert.ok(frame.fade <= previous.fade && frame.fade >= 0);
    assert.ok(frame.flare >= 0 && frame.flare <= 1);
    if (frame.flare < previous.flare) falling = true;
    if (falling) assert.ok(frame.flare <= previous.flare);
    if (frame.done && !previous.done) {
      // The mask is centred at 50%, 52% with its radius in vmax.
      assert.ok(previous.radius > Math.hypot(0.5, 0.52));
      assert.ok(n < 700, "leave time to see the live 3D camera land");
      assert.equal(frame.approach, 1);
    }
    if (previous.done) assert.deepEqual(frame, previous);
    previous = frame;
  }
  assert.equal(previous.done, true);
});

test("even the last slow frame clears a square viewport before handoff", () => {
  const largestStep = advanceArrival(0, 10, false, false);
  const lastFrame = openingFrame(0.642 - largestStep);
  assert.ok(lastFrame.radius > Math.hypot(0.5, 0.52) + 0.03);
});

test("a blocked first draw cannot skip a chapter or finish the titles", () => {
  let elapsed = advanceTitles(650, 3300);
  assert.equal(elapsed, 715);
  assert.equal(advanceTitles(elapsed, NaN), elapsed);
  const visits = [0, 0, 0, 0, 0];
  for (let frame = 0; frame < 300; frame++) {
    if (elapsed === introLength) break;
    visits[Math.min(4, Math.floor(elapsed / introBeat))]++;
    elapsed = advanceTitles(elapsed, 1000 / 60);
  }
  assert.equal(elapsed, introLength);
  assert.ok(visits.every((count) => count > 0));
});
