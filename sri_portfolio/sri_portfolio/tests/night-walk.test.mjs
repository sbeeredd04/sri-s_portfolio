import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AnimationMixer, Box3, PerspectiveCamera, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import R from "@dimforge/rapier3d-compat";
import { Texture, Raycaster, Mesh, Group, Object3D } from "three";
import {
  BODY_RADIUS,
  road,
  deck,
  ground,
  spawn,
  lampZ,
  lampX,
  portals,
  track,
  inside,
  outside,
  inLoft,
  nearby,
  boom,
  makeWalk,
  walkVector,
} from "../app/lib/night-walk.mjs";
import { loft } from "../app/lib/line-loft.mjs";
import { paving, streetSet } from "../app/lib/line-street.mjs";
import { makeDriver } from "../app/lib/line-driver.mjs";
const asset = (name) =>
  new URL("../public/night-line/" + name, import.meta.url);
await R.init();
const run = (motor, p, dx, dz, n = 120) => {
  for (let i = 0; i < n; i++) motor.move(p, dx, dz);
  return p;
};
const gap = (p, [x0, x1, z0, z1]) =>
  Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(z0 - p.z, 0, p.z - z1));
test("The entire 86 m street, both widths and grade joint match the actual rendered triangles", () => {
  const floors = deck.map((rect) => new Mesh(paving(rect)));
  const down = new Vector3(0, -1, 0);
  // Check all corners exactly, then cast just inside the outermost edges
  // where a ray on a shared vertex can give an indeterminate side.
  floors.forEach((mesh, i) => {
    const [a, b, c, d] = deck[i],
      v = mesh.geometry.attributes.position;
    for (const [index, [x, z]] of [
      [a, d],
      [b, d],
      [b, c],
      [a, c],
    ].entries()) {
      assert.equal(v.getX(index), Math.fround(x));
      assert.equal(v.getZ(index), z);
      assert.equal(v.getY(index), Math.fround(ground(z)));
    }
  });
  for (let j = 0; j <= 344; j++) {
    const z = Math.max(
      road.min + 0.000001,
      Math.min(road.max - 0.000001, road.min + j / 4),
    );
    for (let i = 0; i <= 106; i++) {
      const x = Math.max(
        road.cliff + 0.000001,
        Math.min(
          road.front - 0.000001,
          road.cliff + ((road.front - road.cliff) * i) / 106,
        ),
      );
      const hit = new Raycaster(
        new Vector3(x, 20, z),
        down,
        0,
        30,
      ).intersectObjects(floors, false)[0];
      assert.ok(
        hit && Math.abs(hit.point.y - ground(z)) < 0.00001,
        "Missing surface at " + [x, z],
      );
    }
  }
});
test("Rapier enforces a variable street envelope and every doorway is reachable from the open promenade", () => {
  const m = makeWalk(R);
  for (const portal of portals) {
    const p = { ...spawn };
    const n = Math.ceil(Math.abs(portal.z - p.z) / 0.1);
    run(m, p, 0, (portal.z - p.z) / n, n);
    run(m, p, portal.x > 4 ? 0.07 : -0.07, 0, 53);
    assert.equal(nearby(p, track.start)?.id, portal.id);
    if (portal.id === "studio") {
      assert.ok(p.x > 5);
      run(m, p, 0.13, 0);
      assert.ok(p.x < 6.41);
    }
  }
  for (let z = -64; z <= 20; z += 0.47) {
    for (const sign of [-1, 1]) {
      const p = { x: 2, z };
      run(m, p, sign * 0.31, 0, 16);
      assert.ok(p.x > road.curb + BODY_RADIUS - 0.001 && p.x < 7 - BODY_RADIUS);
      for (const a of outside) assert.ok(gap(p, a) >= BODY_RADIUS - 0.002);
    }
  }
  assert.ok(run(m, { ...spawn }, 0, -0.19, 500).z >= road.min + BODY_RADIUS);
  assert.ok(run(m, { ...spawn }, 0, 0.19, 500).z <= road.max - BODY_RADIUS);
  m.free();
});
test("The camera cannot back through a wall, a lamp or the cable car", () => {
  assert.ok(boom(2, 1, 1, 0, 5, track.start) < 2.59);
  for (const z of lampZ)
    assert.ok(boom(1.5, z, -1, 0, 5, track.start) < 1.5 - lampX);
  assert.ok(boom(2, -3.6, -1, 0, 5, track.start) < 3.4);
  assert.equal(boom(2, 3, 0, 1, 4.4, track.start), 4.4);
});
test("The loft has a separate physical aisle around the desk, chair and sound system", () => {
  const m = makeWalk(R, true);
  const p = run(m, { x: 8.4, z: -8.5 }, -0.15, 0);
  assert.ok(p.x > 7.76 && p.x < 7.85);
  for (const [x, z, id] of [
    [7.3, -13.4, "fieldnotes"],
    [10.1, -6, "street"],
    [10.9, -11.3, "after-hours"],
  ]) {
    assert.equal(inLoft({ x, z })?.id, id);
    for (const rect of inside) assert.ok(gap({ x, z }, rect) > BODY_RADIUS);
  }
  for (let i = 0; i < 260; i++) {
    const [dx, dz] = walkVector(Math.sin(i * 0.053), Math.cos(i * 0.053), 0.41);
    m.move(p, dx * 0.18, dz * 0.18);
    for (const rect of inside) assert.ok(gap(p, rect) >= BODY_RADIUS - 0.002);
  }
  m.free();
});
test("Real driver follows WASD and orbit, pauses, boards, climbs, disembarks, uses the loft and returns at the same position", async () => {
  const bytes = await readFile(asset("walker.glb"));
  const assets = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    );
  const avatar = assets.scene,
    camera = new PerspectiveCamera(60, 1.6, 0.05, 550),
    tram = new Group(),
    shadow = new Object3D();
  for (const name of ["Uphill", "Downhill"]) {
    const g = new Group();
    g.name = name;
    tram.add(g);
  }
  const props = { view: "walk", active: true, paused: false, still: false };
  const ctl = {
    held: new Set(),
    taps: new Map(),
    ride: () => {},
    prompt: () => {},
    clear: () => {},
    desk: () => {},
    visit: (id) => {
      props.view = id;
    },
    open: (id) => {
      props.panel = id;
    },
  };
  const street = streetSet(
    Array.from({ length: 6 }, () => new Texture()),
    true,
  );
  const lights = {
    sun: { target: new Object3D(), position: new Vector3() },
    head: new Object3D(),
    bulb: new Object3D(),
    direction: new Vector3(),
    lamp: 1,
  };
  const driver = makeDriver({
    R,
    assets,
    avatar,
    camera,
    tram,
    shadow,
    street,
    ctl,
    lights,
    stick: { current: { x: 0, d: 0 } },
    anchors: { current: {} },
  });
  const frames = (n) => {
    for (let i = 0; i < n; i++) driver.frame(1 / 60, props);
  };
  frames(1);
  for (const [key, axis, sign] of [
    ["w", "z", -1],
    ["s", "z", 1],
    ["a", "x", -1],
    ["d", "x", 1],
  ]) {
    const start = avatar.position[axis],
      eye = camera.position[axis];
    ctl.held.add(key);
    frames(20);
    ctl.held.clear();
    frames(20);
    assert.ok(sign * (avatar.position[axis] - start) > 0.55);
    assert.ok(sign * (camera.position[axis] - eye) > 0.55);
  }
  const eye = camera.position.clone();
  ctl.turn(0.46, 0.08);
  frames(8);
  assert.ok(camera.position.distanceTo(eye) > 1.4);
  const here = avatar.position.clone();
  props.paused = true;
  ctl.held.add("w");
  frames(50);
  ctl.held.clear();
  assert.ok(avatar.position.equals(here));
  props.paused = false;
  props.view = "studio";
  frames(2);
  assert.equal(camera.position.y, loft.studioCamera[1]);
  camera.lookAt(new Vector3(...loft.print.centre));
  camera.updateMatrixWorld();
  ctl.click(0.5, 0.5);
  assert.equal(props.panel, "fieldnotes");
  assert.ok(loft.print.centre[2] + 0.085 < loft.bounds[2]);
  props.view = "walk";
  frames(1);
  assert.ok(avatar.position.distanceTo(here) < 0.006);
  ctl.action("ride");
  frames(220);
  assert.ok(tram.position.z < -10 && tram.position.z > track.end);
  const checkpoint = tram.position.clone();
  props.paused = true;
  frames(60);
  assert.ok(checkpoint.equals(tram.position));
  props.paused = false;
  frames(720);
  assert.ok(avatar.visible && avatar.position.z === track.end);
  assert.equal(avatar.position.y, ground(track.end));
  driver.dispose();
  street.dispose();
});
test("Night Line's shipped character plants each skinned boot through the stance, including the authored stride", async () => {
  const bytes = await readFile(asset("walker.glb"));
  assert.ok(bytes.length < 230_000);
  const { scene, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    );
  assert.ok(scene.getObjectByName("Messenger").isSkinnedMesh);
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
