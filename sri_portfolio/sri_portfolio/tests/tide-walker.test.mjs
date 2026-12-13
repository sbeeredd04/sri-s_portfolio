import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { AnimationMixer, Box3, Texture, Vector3, Raycaster } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { BODY_RADIUS } from "../app/lib/night-walk.mjs";
async function model(path) {
  const src = await readFile(
    new URL("../public/" + path + "/walker.glb", import.meta.url),
  );
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // Node has no WebP image element. Preserve sampler metadata, mesh, skin and clips.
  loader.register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "cloth_geometry" };
  });
  return {
    ...(await loader.parseAsync(
      src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength),
      "",
    )),
    length: src.length,
  };
}

test("Tideglass traveller retains the original bone tracks, stride, forward axis and native scale", async () => {
  const old = await model("night-line");
  const { scene, animations, length } = await model("tide");
  assert.ok(length < 720000);
  assert.equal(
    scene.getObjectByName("NightWalker").userData.metresPerSecond,
    old.scene.getObjectByName("NightWalker").userData.metresPerSecond,
  );
  assert.deepEqual(
    animations.map((c) => c.name),
    ["Idle", "Walk"],
  );
  for (const oldClip of old.animations) {
    const clip = animations.find((c) => c.name === oldClip.name);
    assert.equal(clip.duration, oldClip.duration);
    assert.equal(clip.tracks.length, oldClip.tracks.length);
    for (const t of clip.tracks) {
      const prev = oldClip.tracks.find((c) => c.name === t.name);
      assert.deepEqual(t.times, prev.times);
      assert.deepEqual(t.values, prev.values);
    }
  }
  let triangles = 0,
    draws = 0;
  scene.traverse((m) => {
    if (!m.isMesh) return;
    assert.ok(m.isSkinnedMesh);
    draws++;
    triangles += m.geometry.index.count / 3;
  });
  assert.ok(triangles < 60000 && draws <= 10);
  assert.ok(!scene.getObjectByName("Messenger"));
  for (const name of [
    "Human_Shirt",
    "Storm_Hood",
    "Backpack",
    "Human_Trousers",
  ]) {
    const m = scene.getObjectByName(name);
    assert.ok(m.material.normalMap);
    assert.ok(m.geometry.attributes.color && m.geometry.attributes.uv);
    assert.ok(
      m.geometry.attributes.skinWeight && m.geometry.attributes.skinIndex,
    );
  }
  const pack = new Box3().setFromObject(
    scene.getObjectByName("Backpack"),
    true,
  );
  assert.ok(pack.min.z < -0.27 && pack.max.y > 1.39);
  const bounds = new Box3().setFromObject(scene, true);
  assert.ok(bounds.max.y > 1.69 && bounds.max.y < 1.82);
});

test("both skin clips fit the capsule and both boot soles preserve stance and foot roll", async () => {
  const { scene, animations } = await model("tide");
  const speed = scene.getObjectByName("NightWalker").userData.metresPerSecond;
  assert.ok(speed > 0);
  assert.ok(animations.some((a) => a.name === "Idle"));
  const point = new Vector3();
  for (const animation of animations) {
    const pose = new AnimationMixer(scene);
    pose.clipAction(animation).play();
    for (let i = 0; i < 48; i++) {
      pose.setTime((i / 48) * animation.duration);
      scene.updateMatrixWorld(true);
      scene.traverse((part) => {
        if (!part.isSkinnedMesh) return;
        let radius = 0;
        for (let j = 0; j < part.geometry.attributes.position.count; j++) {
          part.getVertexPosition(j, point).applyMatrix4(part.matrixWorld);
          radius = Math.max(radius, Math.hypot(point.x, point.z));
        }
        assert.ok(
          radius <= BODY_RADIUS,
          part.name + " exceeds collision bounds",
        );
      });
    }
    pose.stopAllAction();
  }
  const clip = animations.find((a) => a.name === "Walk");
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(clip).play();
  const shoes = ["L", "R"].map((s) => scene.getObjectByName("Human_Shoe_" + s));
  const stance = new Map();
  let highest = 0;
  for (let i = 0; i < 64; i++) {
    const time = (i / 64) * clip.duration;
    scene.rotation.y = Math.PI;
    scene.position.z = -time * speed;
    mixer.setTime(time);
    scene.updateMatrixWorld(true);
    const ground = shoes.map((shoe, j) => {
      const minY = new Box3().setFromObject(shoe, true).min.y;
      highest = Math.max(highest, minY);
      const phase = i / 64 + j / 2;
      if (phase % 1 < 0.58) {
        const key = j + "-" + Math.floor(phase);
        const z = scene
          .getObjectByName("Foot_" + (j ? "R" : "L"))
          .getWorldPosition(point).z;
        if (!stance.has(key)) stance.set(key, z);
        assert.ok(
          Math.abs(z - stance.get(key)) < 0.004,
          "less than 4 mm of drift during planted phase",
        );
      }
      return minY;
    });
    assert.ok(
      Math.abs(Math.min(...ground)) < 0.004,
      "one grounded sole throughout",
    );
  }
  assert.ok(highest > 0.06 && highest < 0.085);
});
// Sample horizontal sections of both hips through the walk cycle. This caught
// fabric poking through the untapered coat at the rear of the right thigh.
test("the coat covers the trouser waistband in motion", async () => {
  const { scene, animations } = await model("tide");
  const pose = new AnimationMixer(scene);
  const walk = animations.find((c) => c.name === "Walk");
  pose.clipAction(walk).play();
  const hip = scene.getObjectByName("Hips");
  const layers = ["Human_Shirt", "Human_Trousers"].map((name) =>
    scene.getObjectByName(name),
  );
  const mid = new Vector3();
  for (let i = 0; i < 16; i++) {
    pose.setTime((walk.duration * i) / 16);
    scene.updateMatrixWorld(true);
    hip.getWorldPosition(mid);
    for (const s of [-1, 1]) {
      for (const h of [-0.024, 0.023]) {
        const from = mid.clone().add(new Vector3(s * 0.106, h, -0.42));
        const hit = new Raycaster(from, new Vector3(0, 0, 1)).intersectObjects(
          layers,
          false,
        )[0];
        assert.equal(hit?.object.name, "Human_Shirt", String([i, s, h]));
      }
    }
  }
});
