import test from "node:test";
import assert from "node:assert/strict";
import { Color, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import {
  createAdultModel,
  applyAdultPose,
  adultAppearances,
} from "../app/lib/soft-human-rig.mjs";
import {
  buildResidentDetail,
  buildReaderPortrait,
  residentJacket,
  residentWithinDetail,
} from "../app/lib/bridge-resident-detail.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

test("close residents keep the authored rig and exact body surface, with a projected nose and contrasting work jacket", async () => {
  const { scene } = await shippedModel("/models/characters/soft-human.glb");
  for (const [i, look] of adultAppearances.entries()) {
    const jacket = residentJacket(i);
    const skin = new Color(look.skin),
      dye = new Color(jacket);
    assert.ok(
      skin.r > dye.r * 1.8 && dye.b > dye.r,
      "skin remains distinct from coat under warm light",
    );
    const person = createAdultModel(scene, i, jacket),
      far = person.body.geometry;
    const near = buildResidentDetail(person.body, i);
    assert.equal(near.groups.length, 0);
    assert.ok((near.index.count - far.index.count) / 3 <= 1600);
    assert.deepEqual(
      near.index.array.slice(0, far.index.count),
      far.index.array,
    );
    for (const [name, attr] of Object.entries(far.attributes)) {
      assert.deepEqual(
        near.attributes[name].array.slice(0, attr.array.length),
        attr.array,
      );
    }
    const hand = person.root.getObjectByName("Hand_R"),
      foot = person.root.getObjectByName("Foot_L");
    applyAdultPose(person.root, person.bones, { waveAge: 0.45 });
    person.root.updateMatrixWorld(true);
    const wrist = hand.matrixWorld.clone(),
      shoe = foot.matrixWorld.clone();
    person.body.geometry = near;
    const headIndex = person.body.skeleton.bones.indexOf(
      person.root.getObjectByName("Head"),
    );
    let nose = false,
      eyes = 0;
    for (
      let j = far.attributes.position.count;
      j < near.attributes.position.count;
      j++
    ) {
      const p = new Vector3().fromBufferAttribute(near.attributes.position, j);
      assert.ok(
        p.y >= 0.85 && p.y < 1.72,
        "no detail enters the hand, foot or crown clearance",
      );
      if (p.y > 1.5) {
        assert.equal(near.attributes.skinIndex.getX(j), headIndex);
        if (p.z > 0.095 && Math.abs(p.x) < 0.01) nose = true;
        if (
          Math.abs(p.y - 1.619) < 0.01 &&
          Math.abs(p.x) > 0.024 &&
          p.z > 0.071
        )
          eyes++;
      }
    }
    assert.ok(nose && eyes > 20);
    assert.ok(wrist.equals(hand.matrixWorld) && shoe.equals(foot.matrixWorld));
    near.dispose();
    person.dispose();
  }
});

test("conversation detail switches only across the 5m/6.5m hysteresis", () => {
  assert.equal(residentWithinDetail(4.99 ** 2, false), true);
  assert.equal(residentWithinDetail(5.1 ** 2, false), false);
  assert.equal(residentWithinDetail(6.4 ** 2, true), true);
  assert.equal(residentWithinDetail(6.51 ** 2, true), false);
  assert.equal(residentWithinDetail(60 ** 2, true), false);
});

test("the seated reader has visible expression on each skin tone in one head-weighted draw", async () => {
  const { scene } = await shippedModel("/models/characters/soft-human.glb");
  const material = new MeshBasicMaterial();
  for (const [variation, appearance] of adultAppearances.entries()) {
    const person = createAdultModel(scene, variation);
    const base = person.body.geometry;
    const portrait = buildReaderPortrait(person.body, variation);
    assert.equal(portrait.groups.length, 0);
    assert.ok((portrait.index.count - base.index.count) / 3 <= 300);
    const head = person.body.skeleton.bones.findIndex(b => b.name === "Head");
    const first = base.attributes.position.count;
    for (let i = first; i < portrait.attributes.position.count; i++) {
      assert.equal(portrait.attributes.skinIndex.getX(i), head);
      assert.equal(portrait.attributes.skinWeight.getX(i), 1);
    }
    const mesh = new Mesh(portrait, material);
    function faceAt(x, y) {
      const ray = new Raycaster(new Vector3(x, y, .5), new Vector3(0, 0, -1));
      const hit = ray.intersectObject(mesh)[0];
      assert.ok(hit.face.a >= first, "the authored feature reaches the surface of the real head");
      return { z: hit.point.z, ink: new Color().fromBufferAttribute(portrait.attributes.color, hit.face.a) };
    }
    const paper = faceAt(.045, 1.620).ink;
    const iris = faceAt(.033, 1.620).ink;
    assert.ok(paper.r - iris.r > .44);
    assert.ok(faceAt(.033, 1.647).ink.r < paper.r);
    assert.ok(faceAt(0, 1.565).ink.r < new Color(appearance.skin).r);
    assert.ok(faceAt(.0008, 1.595).z > .10);
    assert.ok(faceAt(.013, 1.686).z > .074);
    portrait.dispose();
    person.dispose();
  }
  material.dispose();
});
