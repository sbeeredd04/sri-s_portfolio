import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Texture } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { TideLoader } from "../app/lib/tide-images.mjs";

const asset = (name) =>
  readFile(new URL(`../public/tide/${name}.glb`, import.meta.url));

// Feed the real GLBs through FileLoader, GLTFLoader and Meshopt. Only the
// browser image decoder is replaced, at the point that receives blob URLs.
function harness(t) {
  if (!globalThis.self) {
    globalThis.self = globalThis;
    t.after(() => delete globalThis.self);
  }
  if (!globalThis.ProgressEvent) {
    globalThis.ProgressEvent = class {};
    t.after(() => delete globalThis.ProgressEvent);
  }
  const loader = new TideLoader().setMeshoptDecoder(MeshoptDecoder);
  let reads = 0;
  loader.register((parser) => {
    parser.textureLoader = {
      load(url, accept) {
        reads++;
        queueMicrotask(() => accept(new Texture({ url })));
      },
    };
    return { name: "TestDecoder" };
  });
  return {
    reads: () => reads,
    load: async (data) => {
      const url = URL.createObjectURL(new Blob([data]));
      try {
        return await loader.loadAsync(url);
      } finally {
        URL.revokeObjectURL(url);
      }
    },
  };
}

test("the four islands, quarters and gardens decode each matching plate once", async (t) => {
  const { load, reads } = harness(t);
  const rooms = ["home", "foundry", "after-hours", "fieldnotes"];
  const files = [...rooms, ...rooms.map((s) => s + "-quarter"), "gardens"];
  const bytes = await Promise.all(files.map(asset));
  const models = await Promise.all(bytes.map(load));
  const unique = new Map();
  const textures = new Set();
  for (const { parser } of models) {
    const maps = await parser.getDependencies("texture");
    for (const [i, map] of maps.entries()) {
      const id = parser.json.textures[i].extensions.EXT_texture_webp.source;
      const view = parser.json.images[id].bufferView;
      const data = await parser.getDependency("bufferView", view);
      const key = Buffer.from(data).toString("base64");
      const match = unique.get(key);
      if (match) {
        assert.notEqual(match, map);
        assert.notEqual(match.offset, map.offset);
        assert.equal(match.source, map.source);
      } else unique.set(key, map);
      textures.add(map);
    }
  }
  assert.equal(reads(), unique.size);
  assert.equal(new Set([...textures].map((t) => t.source)).size, unique.size);
  assert.ok(textures.size - reads() >= 50);
});

test("same-size edits survive and the live Studio monitors own their pixels", async (t) => {
  const { load } = harness(t);
  const original = await asset("home");
  const edited = Buffer.from(original);
  const end = 20 + original.readUInt32LE(12);
  const json = JSON.parse(original.toString("utf8", 20, end));
  const index = json.images.findIndex((image) => image.name === "color.webp");
  const view = json.bufferViews[json.images[index].bufferView];
  edited[end + 8 + view.byteOffset + view.byteLength - 1] ^= 1;
  const [a, b] = await Promise.all([load(original), load(edited)]);
  const slot = json.textures.findIndex(
    (texture) => texture.extensions.EXT_texture_webp.source === index,
  );
  const before = await a.parser.getDependency("texture", slot);
  const after = await b.parser.getDependency("texture", slot);
  assert.notEqual(before.source, after.source);
  const display = (glb) =>
    glb.scene.getObjectByName("Night_console").material.map;
  const image = display(b).image;
  display(a).image = {};
  assert.equal(display(b).image, image);
});

test("settling a failed batch releases its image pool before retry", async (t) => {
  const { load, reads } = harness(t);
  const data = await asset("foundry");
  const [good, failed] = await Promise.allSettled([load(data), load("{}")]);
  assert.equal(good.status, "fulfilled");
  assert.equal(failed.status, "rejected");
  const first = reads();
  assert.ok(first > 0);
  await load(data);
  assert.equal(reads(), first * 2);
});
