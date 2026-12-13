import test from "node:test";
import assert from "node:assert/strict";
import {
  albumMount,
  albumStorageKey,
  leafWidth,
  maxCaptionLength,
  mountedPhotograph,
  paintAlbum,
  readAlbum,
} from "../app/lib/field-album.mjs";
import {
  counterSample,
  fitOnPhotoPaper,
} from "../app/lib/home-photo-proof.mjs";
import { exposureFrameReady } from "../app/lib/out-there-photo.mjs";
import { destinationFramePainted } from "../app/lib/scene-startup.mjs";

const proof = {
  src: "data:image/jpeg;base64,/9j/4AAQ",
  lens: "photo-wide",
  visitor: true,
};
const store = (value) => ({
  getItem(key) {
    assert.equal(key, albumStorageKey);
    return value;
  },
});

test("a mounted visitor print retains its own lens, finish and caption after reload", () => {
  const album = mountedPhotograph(proof, "mono", "  Western shore  ");
  assert.deepEqual(readAlbum(store(JSON.stringify(album))), {
    proof,
    finish: "mono",
    caption: "Western shore",
  });
  assert.notEqual(album.proof, proof);
  assert.equal(mountedPhotograph(proof, "unknown").finish, "color");
  assert.equal(
    mountedPhotograph(proof, "color", "a".repeat(120)).caption.length,
    maxCaptionLength,
  );
});
test("unreadable entries, the counter sample and web sources leave the album empty", () => {
  for (const value of [
    null,
    "broken",
    JSON.stringify({ proof: counterSample }),
    JSON.stringify({
      proof: { ...proof, src: "https://example.com/photo.jpg" },
    }),
    JSON.stringify({
      proof: { ...proof, src: proof.src + "A".repeat(400000) },
    }),
  ])
    assert.equal(readAlbum(store(value)), null);
  assert.equal(
    readAlbum({
      getItem() {
        throw new Error("Storage unavailable");
      },
    }),
    null,
  );
});
test("portrait and landscape mounts follow the developed exposure inside the leaf", () => {
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [1280, 800],
    [700, 700],
  ]) {
    const rect = fitOnPhotoPaper(width, height),
      m = albumMount(rect);
    assert.ok(
      Math.abs((m.width - 20) / (m.height - 20) - rect.width / rect.height) <
        0.000001,
    );
    assert.ok(
      m.x >= 45 &&
        m.x + m.width <= leafWidth - 45 &&
        m.y >= 218 &&
        m.y + m.height <= 662,
    );
    assert.ok(Math.abs(2 * m.x + m.width - leafWidth) < 0.000001);
  }
});
function painter() {
  const images = [],
    words = [];
  return {
    images,
    words,
    drawImage(...args) {
      images.push(args);
    },
    fillText(s) {
      words.push(s);
    },
    measureText(s) {
      return { width: Array.from(s).length * 15 };
    },
    fillRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {},
    stroke() {},
  };
}
test("the downloadable plate uses exactly the exposed paper rectangle and includes the saved caption", () => {
  const left = painter(),
    right = painter(),
    canvas = {},
    rect = fitOnPhotoPaper(390, 844),
    mount = albumMount(rect);
  const entry = mountedPhotograph(proof, "mono", "Lake after rain.");
  paintAlbum(left, right, entry, { rect, canvas }, null);
  assert.deepEqual(right.images, [
    [
      canvas,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      mount.x + 10,
      mount.y + 10,
      mount.width - 20,
      mount.height - 20,
    ],
  ]);
  assert.ok(right.words.includes("Lake after rain."));
  assert.ok(right.words.includes("Silver print · Home darkroom"));
  assert.ok(left.words.includes("Five-by-seven field camera"));
  const failed = painter();
  paintAlbum(painter(), failed, entry, { failed: true }, null);
  assert.ok(failed.words.includes("Print unavailable"));
});
test("the camera and its entrance wait for the lake subject in an actual submitted draw", () => {
  for (const stop of [
    "plate-wide",
    "plate-detail",
    "photo-wide",
    "photo-detail",
  ]) {
    const district = {};
    const renderList = {
      opaque: [
        { object: { name: "neighbor", userData: { islandFeature: true } } },
      ],
      transmissive: [],
      transparent: [],
    };
    assert.equal(exposureFrameReady(renderList), false);
    assert.equal(
      destinationFramePainted("trail", stop, renderList, { trail: district }),
      false,
    );
    for (const pass of ["opaque", "transmissive", "transparent"]) {
      renderList[pass].push({ object: { name: "waterfall" } });
      assert.equal(exposureFrameReady(renderList), true);
      assert.equal(
        destinationFramePainted("trail", stop, renderList, { trail: district }),
        true,
      );
      renderList[pass].pop();
    }
  }
});

test("both the entrance and shutter see the main colour draw before ambient occlusion replaces it", async () => {
  const { observeCameraDraw } = await import("../app/lib/camera-draw.mjs");
  const originalPasses = [];
  const previous = function (...args) {
    originalPasses.push([this, ...args]);
  };
  const scene = { onAfterRender: previous },
    camera = {},
    shadowCamera = {};
  let draws = [{ object: { name: "waterfall" } }];
  const renderer = {
    renderLists: {
      get: () => ({ opaque: [], transmissive: [], transparent: draws }),
    },
  };
  let warmed = 0,
    exposed = 0;
  const stopWarm = observeCameraDraw(scene, camera, (list) => {
    if (exposureFrameReady(list)) {
      warmed++;
      stopWarm();
    }
  });
  const stopShutter = observeCameraDraw(scene, camera, (list) => {
    if (exposureFrameReady(list)) exposed++;
  });
  scene.onAfterRender(renderer, scene, shadowCamera, "shadow");
  scene.onAfterRender(renderer, scene, camera, "colour");
  scene.overrideMaterial = {};
  draws = [];
  scene.onAfterRender(renderer, scene, camera, "occlusion");
  assert.equal(warmed, 1);
  assert.equal(exposed, 1);
  assert.equal(originalPasses.length, 3);
  assert.equal(originalPasses[1][0], scene);
  assert.equal(originalPasses[1].at(-1), "colour");
  stopShutter();
  assert.equal(scene.onAfterRender, previous);
  const next = observeCameraDraw(scene, camera, () => {});
  stopWarm(); // React also cleans up an already-settled entrance on unmount.
  const joined = scene.onAfterRender;
  const last = observeCameraDraw(scene, camera, () => {});
  assert.equal(scene.onAfterRender, joined);
  next();
  last();
  assert.equal(scene.onAfterRender, previous);
});
