import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const bytes = await readFile(
  new URL("../public/tide/study/gull.glb", import.meta.url),
);
const { scene, animations } = await new GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
const bird = scene.children[0];
const { position, color } = bird.geometry.attributes;

test("Western gull is a single painted flight mesh in metres, bill pointing along +Z", () => {
  assert.equal(scene.children.length, 1);
  assert.ok(
    bird.isMesh &&
      bird.material.isMeshStandardMaterial &&
      bird.material.vertexColors,
  );
  assert.equal(color.count, position.count);
  assert.ok(bird.geometry.index.count / 3 < 4000 && bytes.length < 180000);
  const extents = new Box3().setFromObject(bird, true);
  assert.ok(
    Math.abs(extents.max.x - 0.68) < 0.001 &&
      Math.abs(extents.min.x + 0.68) < 0.001,
  );
  assert.ok(extents.min.z < -0.29 && extents.max.z > 0.28);
  let bill = 0,
    darkPrimaries = 0,
    whiteTips = 0;
  for (let i = 0; i < position.count; i++) {
    if (position.getZ(i) > 0.26 && color.getX(i) > 0.62 && color.getZ(i) < 0.1)
      bill++;
    if (Math.abs(position.getX(i)) > 0.53) {
      if (color.getX(i) < 0.1) darkPrimaries++;
      if (color.getX(i) > 0.8) whiteTips++;
    }
  }
  assert.ok(bill > 15 && darkPrimaries > 20 && whiteTips > 20);
});

test("Glide, recovery and power stroke share a fixed head and fan tail with mirrored hand flexion", () => {
  assert.equal(animations.length, 0);
  assert.deepEqual(bird.morphTargetInfluences, [0, 0]);
  assert.deepEqual(bird.morphTargetDictionary, { Upstroke: 0, Downstroke: 1 });
  const p = new Vector3();
  for (const sign of [-1, 1]) {
    const flex = bird.geometry.morphAttributes.position[sign > 0 ? 0 : 1];
    const tip = new Vector3(),
      wrist = new Vector3(),
      offset = new Vector3(),
      bounds = new Box3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      if (p.z > 0.14 || p.z < -0.17)
        assert.ok(
          Math.hypot(flex.getX(i), flex.getY(i), flex.getZ(i)) < 0.0001,
        );
      offset.fromBufferAttribute(flex, i);
      if (p.x > 0.679) tip.copy(offset);
      if (Math.abs(p.x - 0.323) < 0.001) wrist.copy(offset);
      bounds.expandByPoint(p.add(offset));
    }
    assert.ok(tip.y * sign > 0.2 && wrist.y * sign > 0.1);
    assert.ok(
      wrist.multiplyScalar(2).distanceTo(tip) > 0.05,
      "The hand folds at the wrist",
    );
    assert.ok(
      Math.abs(bounds.min.x + bounds.max.x) < 0.0001 && bounds.max.x < 0.61,
    );
  }
});
