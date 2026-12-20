import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advanceArrival,
  arrivalCover,
  entryPhase,
  firstArrival,
  flightLength,
  introLength,
  pageLength,
} from "../app/lib/tide-arrival.mjs";
import { tideRoute } from "../app/lib/tide-route.mjs";
import { exploreRoomHref, roomPages } from "../app/lib/website-pages.mjs";

function arrivalAt(href) {
  const url = new URL(href, "https://bay.test");
  return firstArrival(tideRoute(url.searchParams, url.pathname === "/explore"));
}

test("Scroll, free walks and guided departures start on the signed print", () => {
  for (const href of [
    "/",
    "/explore",
    "/explore?tour=1",
    "/explore?place=fieldnotes&light=dusk",
  ])
    assert.equal(arrivalAt(href), "waiting", href);
  assert.ok(introLength > 0 && introLength <= 1100);
});

test("The signature and first frame can finish in either order", () => {
  for (const explore of [true, false]) {
    const phase = (ready, complete) =>
      entryPhase({ explore, ready, complete, instant: false });
    assert.equal(phase(false, false), "sign");
    assert.equal(phase(true, false), "sign");
    assert.equal(phase(false, true), "load");
    assert.equal(phase(true, true), explore ? "choose" : "read");
  }
});

test("Skip and reduced motion release reading but keep Explore gated on a frame and a choice", () => {
  for (const complete of [false, true]) {
    const phase = (ready, explore) =>
      entryPhase({ ready, explore, complete, instant: true });
    assert.equal(phase(false, false), "read");
    assert.equal(phase(true, false), "read");
    assert.equal(phase(false, true), "load");
    assert.equal(phase(true, true), "choose");
  }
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

test("First paint covers loading 3D routes and releases deep links on the first frame", () => {
  function cover(href, status) {
    const url = new URL(href, "https://bay.test");
    const explore = url.pathname === "/explore";
    const route = tideRoute(url.searchParams, explore);
    return arrivalCover({
      explore,
      status,
      panel: route.panel,
      entry: firstArrival(route),
    });
  }
  for (const href of [
    "/explore",
    "/explore?place=fieldnotes",
    "/explore?tour=hands-on",
  ]) {
    assert.equal(cover(href, "loading"), "waiting", href);
    assert.equal(cover(href, "ready"), "waiting", href);
    assert.equal(cover(href, "error"), null, href);
  }
  for (const href of [
    "/explore?camera=world",
    "/explore?place=after-hours&camera=desk&stop=cinema",
    "/explore?place=fieldnotes&camera=desk&stop=bindery",
  ]) {
    assert.equal(cover(href, "loading"), "direct", href);
    assert.equal(cover(href, "ready"), null, href);
    assert.equal(cover(href, "error"), null, href);
  }
  for (const href of [
    "/explore?panel=settings",
    "/explore?place=foundry&panel=search",
    ...roomPages.map(({ id }) => exploreRoomHref(id)),
  ]) {
    const url = new URL(href, "https://bay.test");
    const route = tideRoute(url.searchParams, true);
    assert.equal(cover(href, "loading"), route.panel ? null : "direct", href);
    assert.equal(cover(href, "ready"), null, href);
  }
});

test("A finished or skipped entry cannot reopen on a ready world", () => {
  assert.equal(
    arrivalCover({ status: "ready", entry: null, explore: true }),
    null,
  );
  assert.equal(
    arrivalCover({ status: "ready", entry: "entering", explore: true }),
    "entering",
  );
  assert.equal(
    arrivalCover({ status: "loading", entry: null, explore: false }),
    null,
  );
});

for (const explore of [false, true]) {
  const mode = explore ? "Explore" : "Scroll";
  const duration = explore ? flightLength : pageLength;
  test(`${mode} arrives on time across display refresh rates`, () => {
    assert.ok(duration <= (explore ? 850 : 400));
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
