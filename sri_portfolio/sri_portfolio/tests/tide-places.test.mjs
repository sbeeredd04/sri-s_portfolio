import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Box3, Texture, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { displayPoint } from "../app/lib/tide-quarters.mjs";
import {
  places,
  walls,
  footprint,
  entrance,
  writingPoint,
  writingDesk,
  deskReader,
} from "../app/lib/tide-places.mjs";
import { matrixText } from "../app/lib/matrix-text.mjs";
import { benchStrip } from "../app/lib/tide-displays.mjs";

const loader = new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register((parser) => {
    parser.loadTextureImage = () => Promise.resolve(new Texture());
    return { name: "geometry_only" };
  });
const down = new Vector3(0, -1, 0),
  up = new Vector3(0, 1, 0);
for (const [
  slug,
  { deskEye, deskTarget, deskStand, blockers },
] of Object.entries(places)) {
  const bytes = await readFile(
    new URL(`../public/tide/${slug}.glb`, import.meta.url),
  );
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((m) => {
    if (m.isMesh) meshes.push(m);
  });
  const floor = meshes.find((o) => o.material.name === "Floor");
  const bounds = new Box3().setFromObject(floor, true);
  if (slug === "foundry") {
    test("both bench monitors sample their own half of the live project print", () => {
      const { top, width, height } = benchStrip;
      const eye = new Vector3(...deskEye);
      for (const side of [0, 1]) {
        for (const x of [-1, 0, 1]) {
          for (const y of [-1, 0, 1]) {
            const target = new Vector3(
              (side ? 0.571 : -0.571) + 0.51 * x,
              1.633 - 0.3 * y,
              -2.874,
            );
            const ray = new Raycaster(eye, target.sub(eye).normalize());
            const hit = ray.intersectObjects(meshes)[0];
            assert.equal(hit.object.material.name, "Instrument scales");
            assert.equal(
              hit.object.material.emissiveMap,
              hit.object.material.map,
            );
            const u = (hit.uv.x * 1536) / width - side;
            const v = (hit.uv.y * 1024 - top) / height;
            assert.ok(Math.abs(u - (0.5 + 0.48 * x)) < 0.02);
            assert.ok(Math.abs(v - (0.5 + 0.47 * y)) < 0.02);
          }
        }
      }
    });
    test("Foundry's entrance spells the interface's dot pattern from the approach", () => {
      const { path, width } = matrixText("FOUNDRY");
      const pitch = 3.6 / width;
      const eye = new Vector3(0, 1.65, 15);
      const ray = new Raycaster();
      let bulbs = 0;
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < width; col++) {
          const lit = path.includes(`M${col + 0.5} ${row + 0.5}h`);
          const target = new Vector3(
            (col + 0.5 - width / 2) * pitch,
            entrance.heights.foundry - entrance.signDrop + (3 - row) * pitch,
            lit ? 7.949 : 7.942,
          );
          ray.set(eye, target.clone().sub(eye).normalize());
          const hit = ray.intersectObjects(meshes)[0];
          assert.equal(
            hit?.object.material.name,
            lit ? "Gilded type" : "Black oxide",
            `Cell ${col},${row} is missing or occluded`,
          );
          assert.ok(hit.point.distanceTo(target) < 0.002);
          if (lit) {
            assert.ok(hit.object.material.emissive.r > 0);
            bulbs++;
          }
        }
      }
      assert.equal(bulbs, 108);
    });
  }
  test(`${slug}: the visitor can see the actual display surfaces from the desk camera`, () => {
    const eye = new Vector3(...deskEye);
    // Sample the finished artwork in world space. A screen hidden behind a
    // bezel, a new prop or a reverse-facing decal is a failure.
    const displays = {
      foundry: [
        ["Instrument scales", 0, 1.16, -2.48],
        ["Instrument scales", -0.571, 1.633, -2.874],
        ["Instrument scales", 0.571, 1.633, -2.874],
        ["Instrument scales", 1.329, 1.093, -2.557],
      ],
      "after-hours": [
        ["Letterpress", 1.246, 1.093, -3.421],
        ["Shellac", 0.036, 1.021, -3.412],
      ],
      fieldnotes: [
        ["Letterpress", ...writingPoint("journal", 0.19, 0.89, -2.918)],
        ["Letterpress", ...writingPoint("reader", 1.028, 1.272, -3.438)],
        // The last line used to disappear behind the books and cup.
        ["Letterpress", ...writingPoint("reader", 1.357, 1.165, -3.408)],
        ["Letterpress", ...writingPoint("camera", -0.772, 0.837, -2.593)],
      ],
    };
    for (const [material, ...xyz] of displays[slug]) {
      const target = new Vector3(...xyz);
      const hit = new Raycaster(
        eye,
        target.clone().sub(eye).normalize(),
        0,
        eye.distanceTo(target) + 0.007,
      ).intersectObjects(meshes)[0];
      assert.equal(hit?.object.material.name, material, xyz.join(", "));
      assert.ok(hit.point.distanceTo(target) < 0.007);
      const normal = hit.face.normal
        .clone()
        .transformDirection(hit.object.matrixWorld);
      assert.ok(normal.dot(hit.point.clone().sub(eye)) < 0);
    }
  });
  test(`${slug}: the floor shades the plinths and the textiles share one woven finish`, () => {
    const cloth = meshes.filter((o) => o.material.name === "Soft goods");
    assert.equal(cloth.length, 1);
    assert.ok(cloth[0].material.map && cloth[0].material.normalMap);
    const [left, right, back, front] = blockers[walls.length];
    const { color, position } = floor.geometry.attributes;
    const brightness = [[], []];
    for (let i = 0; i < position.count; i++) {
      const { x, y, z } = floor.localToWorld(
        floor.getVertexPosition(i, new Vector3()),
      );
      if (Math.abs(y) > 0.001 || x < left || x > right) continue;
      if (z >= back && z <= front) brightness[0].push(color.getY(i));
      if (z >= 0 && z <= 1) brightness[1].push(color.getY(i));
    }
    const average = (array) => array.reduce((s, n) => s + n, 0) / array.length;
    assert.ok(average(brightness[0]) < 0.8 * average(brightness[1]));
  });
  test(`${slug}: the print atlas remains mapped to the desk after compression`, () => {
    const names = ["Letterpress"];
    if (slug !== "fieldnotes") names.push("Instrument scales");
    for (const name of names) {
      const mesh = meshes.find((o) => o.material.name === name);
      assert.ok(mesh?.material.map, name);
      if (name === "Instrument scales") assert.ok(mesh.material.emissiveMap);
      const { uv, position } = mesh.geometry.attributes;
      assert.equal(uv.count, position.count);
      const [left, right, back, front] = blockers[walls.length];
      let deskVertices = 0;
      for (let j = 0; j < uv.count; j++) {
        const p = mesh.localToWorld(mesh.getVertexPosition(j, new Vector3()));
        if (p.x < left || p.x > right || p.z < back || p.z > front) continue;
        deskVertices++;
        for (const v of [uv.getX(j), uv.getY(j)])
          assert.ok(v >= 0 && v <= 1, "lettering is inside the atlas");
      }
      assert.ok(deskVertices >= 4);
    }
  });
  test(`${slug}: the signature surface carries its authored colour, grain and normals`, () => {
    const finish = {
      foundry: "Etched skin",
      "after-hours": "Nacre",
      fieldnotes: "Celadon",
    }[slug];
    const surface = meshes.find((o) => o.material.name === finish);
    assert.ok(surface.material.map && surface.material.normalMap);
    assert.ok(
      surface.geometry.attributes.uv && surface.geometry.attributes.color,
    );
    assert.ok(
      surface.material.metalness > 0.1 && surface.material.roughness < 0.35,
    );
    assert.ok(
      meshes.some(
        (o) =>
          o.material.name === "Insulated glass" &&
          o.material.transparent &&
          o.material.opacity < 0.2,
      ),
    );
  });
  test(`${slug}: the full entry opening is supported from the threshold to the desk`, () => {
    assert.ok(Math.abs(bounds.max.y) < 0.001);
    for (const [actual, expected] of [
      bounds.min.x,
      bounds.max.x,
      bounds.min.z,
      bounds.max.z,
    ].map((v, i) => [v, footprint[i]]))
      assert.ok(Math.abs(actual - expected) < 0.001);
    for (let z = deskStand[1]; z < 8; z += 0.33) {
      for (const x of [-1.985, -1, 0, 1, 1.985]) {
        const support = new Raycaster(
          new Vector3(x, 0.2, z),
          down,
          0,
          0.202,
        ).intersectObject(floor)[0];
        assert.ok(support && Math.abs(support.point.y) < 0.001);
      }
    }
    // Even a narrow obstruction crossing the aisle is detectable between
    // samples. Every complete triangle at body height must fit its collider.
    for (const mesh of meshes) {
      const geo = mesh.geometry;
      const points = Array.from(
        { length: geo.attributes.position.count },
        (_, i) => mesh.localToWorld(mesh.getVertexPosition(i, new Vector3())),
      );
      for (let j = 0; j < geo.index.count; j += 3) {
        const a = points[geo.index.getX(j)],
          b = points[geo.index.getX(j + 1)],
          c = points[geo.index.getX(j + 2)];
        if (Math.max(a.y, b.y, c.y) < 0.009 || Math.min(a.y, b.y, c.y) > 2.16)
          continue;
        for (const p of [a, b, c]) {
          if (p.y < 0.009 || p.y > 2.16) continue;
          assert.ok(
            blockers.some(
              ([l, r, d, f]) =>
                p.x >= l - 0.004 &&
                p.x <= r + 0.004 &&
                p.z >= d - 0.004 &&
                p.z <= f + 0.004,
            ),
            `${mesh.name} outside blocking plan at ${p.toArray()}`,
          );
        }
        if (Math.max(a.z, b.z, c.z) < deskStand[1]) continue;
        assert.ok(
          Math.min(a.x, b.x, c.x) >= 1.995 || Math.max(a.x, b.x, c.x) <= -1.995,
          "clear four-metre approach",
        );
      }
    }
  });
  test(`${slug}: close camera reaches a physical exhibit with clear sightlines`, () => {
    const eye = new Vector3(...deskEye),
      target = new Vector3(...deskTarget);
    const hit = new Raycaster(
      eye,
      target.clone().sub(eye).normalize(),
      0,
      eye.distanceTo(target) + 1,
    ).intersectObjects(meshes)[0];
    assert.ok(
      hit && hit.point.distanceTo(target) < 0.68,
      hit?.point.toArray().join(","),
    );
    assert.ok(
      new Raycaster(
        new Vector3(deskStand[0], 0.02, deskStand[1]),
        up,
        0,
        2.2,
      ).intersectObjects(meshes).length === 0,
    );
    const [l, r, d, f] = blockers[walls.length];
    assert.ok(deskStand[1] - f > 0.51);
    assert.ok(l < target.x && target.x < r && d < target.z && target.z < f);
    assert.ok(
      new Raycaster(
        new Vector3(0, 2.45, (d + f) / 2),
        down,
        0.05,
        2.22,
      ).intersectObjects(meshes).length,
    );
  });
  if (slug === "fieldnotes") {
    // Measure the decoded batches, including the global mesh transforms
    // and quantization applied after Blender. Never infer size from a pivot.
    function surfaceBounds(material, within) {
      const box = new Box3();
      const point = new Vector3();
      for (const mesh of meshes) {
        if (mesh.material.name !== material) continue;
        for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
          mesh.localToWorld(mesh.getVertexPosition(i, point));
          if (within(point)) box.expandByPoint(point);
        }
      }
      assert.ok(!box.isEmpty(), material);
      return box;
    }

    test("The camera, writing pad and cup fit a person's reach and the desk top", () => {
      const [l, r, back, front] = blockers[walls.length];
      const onDesk = (p) =>
        p.x >= l && p.x <= r && p.z >= back && p.z <= front && p.y < 1.6;
      const top = surfaceBounds(
        "Glulam",
        (p) => onDesk(p) && p.z > front - 0.1,
      );
      assert.ok(Math.abs(top.max.y - writingDesk.height) < 0.001);
      const split = writingDesk.camera.to[0] + 0.12;
      const grip = surfaceBounds(
        "Milled grip",
        (p) => onDesk(p) && p.x < split,
      );
      const pad = surfaceBounds(
        "Milled grip",
        (p) => onDesk(p) && p.x >= split,
      );
      const mug = surfaceBounds(
        "Black oxide",
        (p) =>
          onDesk(p) &&
          p.x > pad.max.x &&
          p.z > back + 0.43 &&
          p.y >= top.max.y - 0.001,
      );
      for (const [object, dimensions] of [
        [grip, [0.14, 0.071, 0.078]],
        [pad, [0.407, 0.002, 0.267]],
        [mug, [0.148, 0.093, 0.101]],
      ]) {
        const size = object.getSize(new Vector3());
        assert.ok(
          size.distanceTo(new Vector3(...dimensions)) < 0.003,
          size.toArray(),
        );
        assert.ok(Math.abs(object.min.y - writingDesk.height) < 0.003);
      }
      assert.ok(grip.max.x < pad.min.x - 0.04);
      assert.ok(pad.max.x < mug.min.x - 0.04);
    });
    test("Both reading stools face their notebooks with legroom below the tabletop", () => {
      for (const [l, r, back, front] of blockers.slice(walls.length + 5)) {
        const here = (p) =>
          p.x > l - 0.002 &&
          p.x < r + 0.002 &&
          p.z > back - 0.002 &&
          p.z < front + 0.002;
        const cushion = surfaceBounds(
          "Milled grip",
          (p) => here(p) && p.y < 0.6,
        );
        const notebook = surfaceBounds("Letterpress", here);
        const seat = cushion.getCenter(new Vector3());
        assert.ok(cushion.max.y > 0.44 && cushion.max.y < 0.48);
        assert.ok(Math.abs(cushion.max.z - front) < 0.002);
        assert.ok(
          Math.abs(seat.x - notebook.getCenter(new Vector3()).x) < 0.005,
        );
        assert.ok(cushion.min.z > notebook.max.z);
        const [under] = new Raycaster(
          new Vector3(seat.x, cushion.max.y, notebook.max.z),
          up,
        ).intersectObjects(meshes);
        assert.ok(under.distance > 0.24 && under.distance < 0.29);
      }
    });
    test("The full touch surface of the reader matches its printed page", () => {
      const eye = new Vector3(...deskEye);
      for (const x of [-0.48, 0, 0.48])
        for (const y of [-0.48, 0, 0.48]) {
          const position = new Vector3(
            ...displayPoint(
              deskReader,
              deskReader.width * x,
              deskReader.height * y,
            ),
          );
          const [hit] = new Raycaster(
            eye,
            position.clone().sub(eye).normalize(),
          ).intersectObjects(meshes);
          assert.equal(hit.object.material.name, "Letterpress");
          assert.ok(hit.point.distanceTo(position) < 0.003);
        }
    });
    test("The camera lens has clear glass in front of a recessed printed iris", () => {
      const axis = new Vector3(0, 0, -1);
      const cast = (y) =>
        new Raycaster(
          new Vector3(...writingPoint("camera", -0.777, y, -2.45)),
          axis,
          0,
          0.37 * writingDesk.camera.scale,
        ).intersectObjects(meshes);
      const [glass, iris] = cast(0.995);
      const [scale] = cast(1.103);
      assert.equal(glass.object.material.name, "Insulated glass");
      assert.ok(glass.object.material.opacity < 0.25);
      assert.equal(iris.object.material.name, "Letterpress");
      assert.equal(iris.object.material.map, scale.object.material.map);
      assert.ok(glass.point.z > scale.point.z);
      assert.ok(scale.point.z - iris.point.z > 0.01 * writingDesk.camera.scale);
      // Both regions share the upper-right part of the journal texture.
      for (const hit of [iris, scale]) {
        assert.ok(hit.uv.x > 2 / 3 && hit.uv.y < 0.5);
      }
    });
    test("The camera base, strap, vase and print rest on the desk", () => {
      for (const [material, part, x, z] of [
        ["Spun brass", "camera", -0.89, -3.085],
        ["Black oxide", "camera", -1.726, -2.769],
        ["Celadon", "vase", -1.579, -3.36],
        ["Soft goods", "camera", -0.772, -2.59],
      ]) {
        const hits = new Raycaster(
          new Vector3(...writingPoint(part, x, 0.815, z)),
          up,
          0,
          0.04,
        ).intersectObjects(meshes);
        const height = (name) =>
          hits.find((hit) => hit.object.material.name === name)?.point.y;
        assert.ok(
          Math.abs(height("Glulam") - height(material)) < 0.001,
          material,
        );
      }
    });
  }
  if (slug === "after-hours")
    test("A full revolution of the vinyl keeps its spindle fixed", () => {
      const platter = scene.getObjectByName("Platter");
      assert.ok(platter);
      const center = platter.getWorldPosition(new Vector3());
      for (let i = 0; i <= 8; i++) {
        platter.rotation.y = (Math.PI * i) / 4;
        platter.updateMatrixWorld(true);
        const disc = new Box3().setFromObject(platter, true);
        const top = disc.getCenter(new Vector3());
        assert.ok(Math.hypot(top.x - center.x, top.z - center.z) < 0.002);
        assert.ok(disc.min.y > 1 && disc.max.y < 1.06);
      }
    });
}
