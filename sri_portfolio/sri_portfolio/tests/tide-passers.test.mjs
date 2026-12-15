import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  AnimationClip,
  Box3,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Texture,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import {
  footTraffic,
  residents,
  stroll,
  walks,
} from "../app/lib/tide-passers.mjs";
import { onDeck, rails, walls } from "../app/lib/tide-plan.mjs";
import { BODY_RADIUS } from "../app/lib/night-walk.mjs";

async function load(name) {
  const bytes = await readFile(
    new URL("../public/tide/" + name + ".glb", import.meta.url),
  );
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register((p) => {
    p.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "geometry" };
  });
  return loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    "",
  );
}

test("six independent promenade and bridge loops clear every wall, deck edge, turn and rail through a pass", () => {
  assert.equal(walks.length, 6);
  const people = walks.map(stroll);
  const others = people.map((step, i) => {
    const { x, z, yaw } = step(0);
    return { x: x + 7 * Math.sin(yaw), z: z + 7 * Math.cos(yaw) };
  });
  const previous = people.map((step) => ({ ...step(0) }));
  const ranges = walks.map(() => Infinity);
  for (let frame = 0; frame < 2100; frame++) {
    const poses = people.map((step, i) => step(1 / 18, others[i]));
    for (const [i, { x, z, yaw, travel }] of poses.entries()) {
      const p = previous[i];
      assert.ok(Math.hypot(x - p.x, z - p.z) < 0.165);
      assert.ok(Math.abs(yaw - p.yaw) < 0.41);
      assert.ok(travel > p.travel);
      Object.assign(p, poses[i]);
      ranges[i] = Math.min(
        ranges[i],
        Math.hypot(x - others[i].x, z - others[i].z),
      );
      for (let j = 0; j < i; j++)
        assert.ok(Math.hypot(poses[j].x - x, poses[j].z - z) > BODY_RADIUS * 2);
      for (const [l, r, b, f] of walls)
        assert.ok(
          Math.hypot(Math.max(0, l - x, x - r), Math.max(0, b - z, z - f)) >
            BODY_RADIUS,
        );
      for (const [[a, b], [c, d]] of rails) {
        const u = c - a,
          v = d - b;
        const q = Math.max(
          0,
          Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v)),
        );
        assert.ok(Math.hypot(x - a - u * q, z - b - v * q) > BODY_RADIUS + 0.1);
      }
      for (let k = 0; k < 12; k++) {
        const angle = (k * Math.PI) / 6;
        assert.ok(
          onDeck(
            x + BODY_RADIUS * Math.cos(angle),
            z + BODY_RADIUS * Math.sin(angle),
          ),
        );
      }
    }
  }
  for (const [i, p] of previous.entries()) {
    assert.ok(p.travel > walks[i].half * 2);
    assert.ok(ranges[i] > 1.11 && ranges[i] < 1.36);
    assert.deepEqual(people[i](0, others[i]), p);
  }
});

test("both exported resident outfits follow the traveller's walk and pause in place", async (t) => {
  const [model, player] = await Promise.all([load("passers"), load("walker")]);
  const walk = AnimationClip.findByName(player.animations, "Walk");
  const stride =
    player.scene.getObjectByName("NightWalker").userData.walkStride;
  const root = new Group();
  const shadow = new Mesh(new PlaneGeometry(), new MeshBasicMaterial());
  shadow.rotation.x = -Math.PI / 2;
  const idle = AnimationClip.findByName(player.animations, "Idle");
  assert.ok(idle);
  const traffic = footTraffic(root, model.scene, shadow, walk, stride, idle);
  assert.equal(root.children.length, residents.length);
  t.after(() => {
    traffic.dispose();
    assert.equal(root.children.length, 0);
  });
  const camera = new PerspectiveCamera(53, 1.5, 0.05, 130);
  camera.layers.enable(1);
  for (const index of [0, 3]) {
    const r = walks[index];
    const resident = root.children[index];
    const person = resident.getObjectByName(r.style);
    assert.ok(person.isSkinnedMesh && person.skeleton.bones.length === 20);
    assert.ok(
      person.geometry.index.count < 21000 && person.layers.test(camera.layers),
    );
    const foot = person.skeleton.getBoneByName("Foot_R");
    let lowest = Infinity,
      highest = -Infinity,
      rotations = [];
    for (let frame = 0; frame < 50; frame++) {
      camera.position.set(r.x + 6, 2, r.z + 8);
      camera.lookAt(r.x + 6, 1, r.z);
      camera.updateMatrixWorld();
      traffic.update(camera, null, 1 / 30, false, false);
      root.updateMatrixWorld(true);
      assert.ok(resident.visible);
      const bounds = new Box3().setFromObject(person, true);
      lowest = Math.min(lowest, bounds.min.y);
      highest = Math.max(highest, bounds.min.y);
      rotations.push(foot.quaternion.x);
      assert.ok(bounds.max.y > 1.5 && bounds.max.y < 1.97);
    }
    assert.ok(lowest > -0.008 && highest < 0.014, [lowest, highest].join("/"));
    assert.ok(Math.max(...rotations) - Math.min(...rotations) > 0.07);
    const head = person.skeleton.getBoneByName("Head");
    const gaze = head.quaternion.clone();
    const paused = resident.position.clone();
    traffic.update(camera, null, 0, false, false);
    assert.ok(paused.equals(resident.position));
    assert.ok(gaze.equals(head.quaternion));
    assert.equal(foot.quaternion.x, rotations.at(-1));
    traffic.update(camera, paused, 0, false, false);
    assert.equal(resident.visible, false);
    traffic.update(camera, null, 1 / 30, false, true);
    assert.ok(root.children.every((body) => !body.visible));
    camera.position.z += 18;
    camera.updateMatrixWorld();
    traffic.update(camera, null, 1 / 30, true, false);
    assert.equal(resident.visible, false);
  }
});

function onRoute({ x, z, dx, dz }, u, v, du = 0, dv = 0) {
  return {
    x: x + dx * u - dz * v,
    z: z + dz * u + dx * v,
    vx: dx * du - dz * dv,
    vz: dz * du + dx * dv,
  };
}

test("residents anticipate a runner in either direction, yield at a crossing and turn early near occupied landings", () => {
  for (const r of walks)
    for (const fps of [15, 60]) {
      for (const [du, dv] of [
        [-4.85, 0],
        [4.85, 0],
        [0, 2.32],
        [0, 0],
      ]) {
        const start = 5;
        const step = stroll({ ...r, start });
        const prev = { ...step(0) };
        const landing = !du && !dv;
        const player = onRoute(
          r,
          landing ? r.straight + 0.6 : start + (r.pace - du) * 3,
          -r.radius - dv * 3,
          du,
          dv,
        );
        let gap = Infinity,
          slowest = Infinity,
          glance = 0;
        for (let f = 0; f < (landing ? 55 : 9) * fps; f++) {
          player.x += player.vx / fps;
          player.z += player.vz / fps;
          const p = step(1 / fps, player);
          gap = Math.min(gap, Math.hypot(p.x - player.x, p.z - player.z));
          slowest = Math.min(slowest, p.speed);
          glance = Math.max(glance, Math.abs(p.glance));
          assert.ok(Math.abs(prev.yaw - p.yaw) * fps < 4.51);
          assert.ok(Math.hypot(p.x - prev.x, p.z - prev.z) * fps < 2.4);
          assert.ok(onDeck(p.x, p.z));
          Object.assign(prev, p);
        }
        assert.ok(gap > 1.14 && gap < 2.2);
        if (dv) assert.ok(slowest < 0.3 && prev.speed > 0.8);
        if (landing) assert.ok(prev.travel > r.straight && glance > 0.25);
        assert.deepEqual(step(0, player), prev);
      }
    }
});

test("terrace neighbours pass a stationary visitor and each other without stopping or leaving the pavement", () => {
  const neighbors = residents.slice(walks.length);
  assert.equal(neighbors.length, 4);
  for (const [i, other] of neighbors.entries()) {
    const route = walks[i];
    for (const [u, v] of [
      [3, -1.3],
      [19, 0],
      [route.straight - 0.5, 1.2],
    ]) {
      const a = stroll(route),
        b = stroll(other),
        player = onRoute(route, u, v);
      const A = { ...a(0) },
        B = { ...b(0) };
      for (let f = 0; f < 152 * 20; f++) {
        const one = a(0.05, player, B),
          two = b(0.05, player, A);
        assert.ok(Math.hypot(one.x - two.x, one.z - two.z) > 1.1);
        for (const p of [one, two]) {
          if (f > 40)
            assert.ok(Math.hypot(p.x - player.x, p.z - player.z) > 1.1);
          assert.ok(p.speed < 2.4);
          assert.ok(onDeck(p.x, p.z));
          assert.ok(
            Math.abs((p.z - route.z) * route.dx - (p.x - route.x) * route.dz) <=
              route.halfWidth - 0.79,
          );
        }
        Object.assign(A, one);
        Object.assign(B, two);
      }
      assert.ok(Math.min(A.travel, B.travel) > route.half * 2);
    }
  }
});
