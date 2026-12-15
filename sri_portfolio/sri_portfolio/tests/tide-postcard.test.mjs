import assert from "node:assert/strict";
import { test } from "node:test";
import {
  exposePostcard,
  postcardLayout,
  postcardTime,
} from "../app/lib/tide-postcard.mjs";

function camera() {
  const events = [];
  const ink = {
    fillRect() {},
    drawImage(...frame) {
      events.push(frame);
    },
    fillText(text) {
      events.push(text);
    },
    translate() {},
    scale() {},
    beginPath() {},
    arc() {},
    fill() {},
  };
  const sheet = {
    getContext() {
      return ink;
    },
    toBlob(fn, type, quality) {
      events.push([type, quality]);
      this.complete = fn;
    },
  };
  const ctl = {
    capturePostcard(callback) {
      this.frame = callback;
      return () => {
        this.frame = null;
      };
    },
  };
  const shoot = () =>
    exposePostcard(
      ctl,
      sheet,
      "Golden Gate",
      "Lookout",
      (blob, caption) => events.push([blob, caption]),
      () => events.push("failure"),
    );
  return { ctl, sheet, events, shoot };
}

test("Phone and desktop prints keep the entire scene at native resolution under budget", () => {
  for (const [w, h] of [
    [390, 844],
    [1280, 720],
    [1170, 2532],
    [2560, 1440],
  ]) {
    const layout = postcardLayout(w, h);
    assert.equal(layout.w, w);
    assert.equal(layout.h, h);
    assert.equal(layout.width, layout.w + 2 * layout.inset);
    assert.ok(layout.height > layout.h + 2 * layout.inset);
  }
  const large = postcardLayout(7680, 4320);
  assert.ok(large.width * large.height < 10000000);
  assert.ok(Math.abs(large.w / large.h - 16 / 9) < 0.002);
});

test("Postmarks follow the San Francisco day and seasonal offset", () => {
  assert.deepEqual(postcardTime(new Date("2026-01-01T04:30Z")), {
    date: "Dec 31, 2025",
    time: "8:30 PM PST",
  });
  assert.equal(
    postcardTime(new Date("2026-07-01T18:15Z")).time,
    "11:15 AM PDT",
  );
});

test("The composed frame is copied synchronously before encoding, with place and time", () => {
  const { ctl, sheet, events, shoot } = camera();
  const source = { width: 1000, height: 650 };
  const blob = new Blob(["picture"], { type: "image/jpeg" });
  shoot();
  assert.deepEqual(events, []);
  ctl.frame(source);
  assert.deepEqual(events[0], [source, 21, 21, 1000, 650]);
  assert.equal(events[1], "Golden Gate");
  assert.match(events[2], /LOOKOUT.*SAN FRANCISCO/);
  assert.deepEqual(events.at(-1), ["image/jpeg", 0.96]);
  sheet.complete(blob);
  assert.equal(events.at(-1)[0], blob);
  assert.match(events.at(-1)[1], /Golden Gate from Lookout, San Francisco/);
  assert.equal(ctl.frame, null);
});

test("Cancelling before draw or during encoding prevents late updates", () => {
  const source = { width: 1280, height: 720 };
  const { ctl, sheet, events, shoot } = camera();
  const cancel = shoot();
  const late = ctl.frame;
  cancel();
  late(source);
  assert.deepEqual(events, []);
  const stop = shoot();
  ctl.frame(source);
  const count = events.length;
  stop();
  sheet.complete(new Blob(["picture"]));
  assert.equal(events.length, count);
  assert.equal(ctl.frame, null);
});

test("Missing scene, empty frame, tainted pixels and null encodes are failures", () => {
  for (const reason of ["scene", "empty", "blocked", "encode"]) {
    const { ctl, sheet, events, shoot } = camera();
    if (reason === "scene") delete ctl.capturePostcard;
    if (reason === "blocked")
      sheet.toBlob = () => {
        throw new DOMException("Blocked", "SecurityError");
      };
    shoot();
    ctl.frame?.({ width: 1280, height: reason === "empty" ? 0 : 720 });
    sheet.complete?.(null);
    assert.equal(events.at(-1), "failure", reason);
    assert.equal(!!ctl.frame, false);
  }
});
