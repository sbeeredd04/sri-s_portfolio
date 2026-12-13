import { bay } from "../app/lib/line-bay.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  Box3,
  Raycaster,
  Texture,
  Triangle,
  Vector3,
  PerspectiveCamera,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { paving } from "../app/lib/tide-plan.mjs";
import { islands, globalPoint } from "../app/lib/tide-survey.mjs";
import { footprint } from "../app/lib/tide-places.mjs";
import { harborMotion } from "../app/lib/line-harbor.mjs";
import { moorings, towerLights } from "../app/lib/tide-moorings.mjs";
const bytes = await readFile(
  new URL("../public/tide/bay.glb", import.meta.url),
);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register((parser) => {
  parser.loadTextureImage = () => Promise.resolve(new Texture());
  return { name: "geometry_only" };
});
const { scene } = await loader.parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
  "",
);
scene.updateMatrixWorld(true);
const parts = [];
scene.traverse((mesh) => {
  if (!mesh.isMesh) return;
  const {
    index,
    attributes: { position },
  } = mesh.geometry;
  const vertices = Array.from({ length: position.count }, (_, i) =>
    new Vector3()
      .fromBufferAttribute(position, i)
      .applyMatrix4(mesh.matrixWorld),
  );
  parts.push({ name: mesh.name, vertices, index });
});
const pads = (site) => [
  site.wing === 1 ? [11.9, 56, -9, 15] : [-56, -11.9, -9, 15],
  footprint,
  [-12, 12, 8, 13.5],
  [-20, 20, 9, 13],
  [-2.5, 2.5, 13.5, 23],
];
const granite = scene.getObjectByName("Salt_fractured_granite");
function span(start, end, width, label) {
  const [ax, , az] = start,
    [bx, , bz] = end;
  const length = Math.hypot(bx - ax, bz - az);
  const cos = (bx - ax) / length,
    sin = (bz - az) / length;
  return {
    label,
    box: new Box3(
      new Vector3(0, -0.05, -width / 2),
      new Vector3(length, 60, width / 2),
    ),
    local(p, out) {
      out.set(
        (p.x - ax) * cos + (p.z - az) * sin,
        p.y,
        (p.z - az) * cos - (p.x - ax) * sin,
      );
    },
  };
}
test("All four buildings, terrace widths, arms, and the full-width diagonal crossing triangles remain clear", () => {
  const zones = [];
  for (const site of islands)
    for (const [left, right, back, front] of pads(site)) {
      const z = (back + front) / 2;
      zones.push(
        span(
          globalPoint(site, [left, 0, z]),
          globalPoint(site, [right, 0, z]),
          front - back,
          site.id,
        ),
      );
    }
  // At a bend the outer corner extends beyond the square end of each span.
  // Clip triangles against the actual mitred faces, including those wedges.
  const decks = paving.map((poly) => {
    const bounds = new Box3().setFromPoints(
      poly.flatMap(([x, z]) => [
        new Vector3(x, -0.05, z),
        new Vector3(x, 60, z),
      ]),
    );
    const faces = poly.map(([x, z], i) => {
      const [u, v] = poly[(i + 1) % 4];
      return (p) => (p.x - x) * (v - z) - (p.z - z) * (u - x);
    });
    faces.push((p) => p.y + 0.05);
    return { bounds, faces };
  });
  function clip(vertices, signed) {
    const result = [];
    for (let k = 0; k < vertices.length; k++) {
      const p = vertices[k],
        q = vertices[(k + 1) % vertices.length];
      const a = signed(p),
        b = signed(q);
      if (a >= 0) result.push(p);
      if (a >= 0 !== b >= 0) result.push(p.clone().lerp(q, a / (a - b)));
    }
    return result;
  }
  const tri = new Triangle();
  const hits = new Map();
  for (const { name, index, vertices: v } of parts) {
    for (let i = 0; i < index.count; i += 3) {
      const a = v[index.getX(i)],
        b = v[index.getX(i + 1)],
        c = v[index.getX(i + 2)];
      if (Math.max(a.y, b.y, c.y) < -0.05) continue;
      tri.set(a, b, c);
      for (const [j, { bounds, faces }] of decks.entries()) {
        if (
          bounds.intersectsTriangle(tri) &&
          faces.reduce(clip, [a, b, c]).length
        )
          hits.set("deck " + j + " " + name, a.toArray());
      }
      for (const { local, box, label } of zones) {
        local(a, tri.a);
        local(b, tri.b);
        local(c, tri.c);
        if (box.intersectsTriangle(tri))
          hits.set(label + " " + name, a.toArray());
      }
    }
  }
  assert.deepEqual([...hits], []);
});
test("The landing, foundations and access arms are seated on the common datum", () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const site of islands)
    for (const [left, right, back, front] of pads(site)) {
      for (let i = 0; i <= 4; i++)
        for (let j = 0; j <= 4; j++) {
          const x = left + 0.02 + ((right - left - 0.04) * i) / 4,
            z = back + 0.02 + ((front - back - 0.04) * j) / 4;
          ray.ray.origin.set(...globalPoint(site, [x, 1, z]));
          const hit = ray.intersectObject(granite)[0];
          assert.ok(
            hit && Math.abs(hit.point.y + 0.09) < 0.012,
            site.id + " " + x + " " + z + " at " + hit?.point.y,
          );
        }
    }
});
test("The shipped rigging and heels of all five keels have a metre of clear water around each vessel", () => {
  const ships = moorings.map(([x, z]) => ({
    x,
    z,
    box: new Box3(),
    parts: new Set(),
  }));
  const batches = ["Champagne_canvas", "Gaff_cutters"];
  for (const { name, vertices } of parts.filter((p) =>
    batches.includes(p.name),
  )) {
    for (const p of vertices) {
      const boat = ships.find(({ x, z }) => Math.hypot(x - p.x, z - p.z) < 4);
      assert.ok(boat);
      boat.box.expandByPoint(p);
      boat.parts.add(name);
    }
  }
  for (const boat of ships) {
    assert.equal(boat.parts.size, 2);
    assert.ok(boat.box.min.y < -5 && boat.box.max.y > -2);
    boat.box.expandByScalar(1);
  }
  const tri = new Triangle();
  for (const { name, vertices, index } of parts.filter(
    (p) => !batches.includes(p.name),
  )) {
    for (let i = 0; i < index.count; i += 3) {
      tri.set(
        vertices[index.getX(i)],
        vertices[index.getX(i + 1)],
        vertices[index.getX(i + 2)],
      );
      for (const boat of ships)
        if (boat.box.intersectsTriangle(tri))
          assert.fail(name + " crossing " + boat.x + "," + boat.z);
    }
  }
});

test("Tideglass covers all shores and synchronizes heave, tide, and weather pause", () => {
  const water = bay(false, scene, true),
    { u } = water;
  const camera = new PerspectiveCamera();
  try {
    water.set("dusk", new Vector3(-0.9, 0.24, 0.05), { rain: 0.7, wind: 0 });
    const { data, width } = u.shoreMap.value.image;
    const frame = u.coastFrame.value;
    const lights = parts.find(({ name }) => name === "Amber_windows");
    for (const [i, anchor] of towerLights.entries()) {
      assert.deepEqual(u.quayLight.value[islands.length + i].toArray(), anchor);
      const target = new Vector3(...anchor);
      assert.ok(
        lights.vertices.some(
          (p) => Math.abs(p.y - target.y) < 0.12 && target.distanceTo(p) < 2.95,
        ),
      );
    }
    for (const [i, site] of islands.entries()) {
      assert.deepEqual(
        u.quayLight.value[i].toArray(),
        globalPoint(site, [0, 2.5, 8]),
      );
      let contacts = 0;
      for (let j = 0; j < data.length; j++)
        if (data[j] === 0) {
          const x = frame.x + (((j % width) + 0.5) * frame.z) / width;
          const z = frame.y + ((Math.floor(j / width) + 0.5) * frame.z) / width;
          if (Math.hypot(x - site.x, z - site.z) < 28) contacts++;
        }
      assert.ok(contacts > 220, site.id + " contour");
    }
    for (const [time, tide] of [
      [24, 0.22],
      [72, -0.22],
    ]) {
      water.update(time, camera, "walk", false);
      assert.ok(Math.abs(u.tide.value - tide) < 1e-8);
      for (const [x, z] of moorings) {
        const wave =
          0.88 *
          (0.095 * Math.sin(x * 0.64 + z * 0.77 + time * 0.89) +
            0.08 * Math.sin(z * 0.9 - time * 0.61));
        assert.ok(Math.abs(water.heave(x, z) - tide - wave) < 1e-8);
      }
      assert.ok(water.effects.visible);
      water.update(time + 5, camera, "walk", true);
      assert.equal(u.elapsed.value, time);
      assert.ok(!water.effects.visible);
    }
    water.update(87, camera, "world", false);
    assert.equal(u.aerial.value, 1);
    assert.ok(!water.effects.visible);
  } finally {
    water.dispose();
  }
});
test("Camera-relative rainfall excludes every rendered roof and the trained branches clear its overhang", async () => {
  const water = bay(true, scene, true);
  const camera = new PerspectiveCamera();
  try {
    water.set("day", new Vector3(0.3, 0.7, -0.1), { rain: 1, wind: 5 });
    const [drops, rings] = water.effects.children;
    assert.equal(
      drops.geometry.attributes.seed,
      rings.geometry.attributes.seed,
    );
    const { seed } = drops.geometry.attributes;
    const foliage = parts.filter((part) =>
      ["Wind_trained_cypresses", "Gale_shaped_sprays"].includes(part.name),
    );
    for (const [i, site] of islands.entries()) {
      const raw = await readFile(
        new URL("../public/tide/" + site.id + ".glb", import.meta.url),
      );
      const { scene: model } = await loader.parseAsync(
        raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
        "",
      );
      model.rotation.y = site.yaw;
      model.position.set(site.x, 0, site.z);
      model.updateMatrixWorld(true);
      const bounds = new Box3().setFromObject(model, true);
      const roof = water.u.roofs.value[i];
      assert.ok(
        roof.x < bounds.min.x - 0.016 &&
          roof.y < bounds.min.z - 0.016 &&
          roof.z > bounds.max.x + 0.016 &&
          roof.w > bounds.max.z + 0.016,
        site.id + " shed",
      );
      const tri = new Triangle();
      for (const { vertices: v, index, name } of foliage) {
        for (let j = 0; j < index.count; j += 3) {
          tri.set(v[index.getX(j)], v[index.getX(j + 1)], v[index.getX(j + 2)]);
          if (bounds.intersectsTriangle(tri))
            assert.fail(site.id + " roof crosses " + name);
        }
      }
      camera.position.set(...globalPoint(site, [0, 1.5, 15.1]));
      water.update(i, camera, "walk", false);
      let outdoor = 0,
        sheltered = 0;
      const wrap = (x, eye) => x - 48 * Math.floor((x - eye + 24) / 48);
      for (let j = 0; j < drops.geometry.instanceCount; j++) {
        const x = wrap(seed.getX(j), camera.position.x),
          z = wrap(seed.getZ(j), camera.position.z);
        if (roof.x <= x && x <= roof.z && roof.y <= z && z <= roof.w)
          sheltered++;
        else outdoor++;
      }
      assert.ok(
        outdoor > 800 && sheltered > 120,
        site.id + " both wet and sheltered sites",
      );
    }
  } finally {
    water.dispose();
  }
});

test("All five boats ride the changing sea, keeping their rig and hull together through pause", () => {
  const water = bay(false, scene, true);
  const camera = new PerspectiveCamera();
  const model = scene.clone(true);
  const motion = harborMotion(model, water, moorings);
  try {
    // Compare a low and high tide with different pitch and roll. Matrix
    // transforms must preserve distances even across the two draw batches.
    const references = moorings.map(([x, z]) =>
      motion.batches.map(({ geometry }) => {
        const { position } = geometry.attributes;
        const vertex = new Vector3();
        let best = Infinity,
          index = -1;
        for (let i = 0; i < position.count; i++) {
          vertex.fromBufferAttribute(position, i);
          const d = Math.hypot(vertex.x - x, vertex.z - z);
          if (d < best) {
            index = i;
            best = d;
          }
        }
        assert.ok(best < 2);
        const read = () => new Vector3().fromBufferAttribute(position, index);
        return { read, initial: read() };
      }),
    );
    water.set("day", new Vector3(0.2, 0.7, 0.1), { wind: 8 });
    for (const time of [24, 72]) {
      water.update(time, camera, "walk", false);
      motion.update(time, 0, false);
      for (const [j, [hull, sail]] of references.entries()) {
        const [x, z] = moorings[j];
        assert.ok(
          Math.abs(
            hull.initial.distanceTo(sail.initial) -
              hull.read().distanceTo(sail.read()),
          ) < 0.0001,
        );
        assert.ok(
          Math.abs(hull.read().y - hull.initial.y - water.heave(x, z)) < 0.065,
        );
        assert.ok(
          Math.abs(sail.read().y - sail.initial.y - water.heave(x, z)) < 0.14,
        );
      }
      const snapshot = references.map(([hull]) => hull.read());
      water.update(time + 1, camera, "walk", true);
      motion.update(time + 1, 0, true);
      assert.deepEqual(
        references.map(([hull]) => hull.read()),
        snapshot,
      );
    }
  } finally {
    motion.dispose();
    water.dispose();
  }
});

test("Every hillside pane is mounted on a real facade, with the road bench and forest on textured rock", () => {
  const houses = scene.getObjectByName("Hillside_houses"),
    cliffs = scene.getObjectByName("Far_ridges");
  const forest = scene.getObjectByName("Wooded_ridgelines");
  assert.ok(cliffs.material.map && cliffs.material.normalMap);
  assert.ok(forest.material.alphaTest > 0 && forest.material.map);
  const panes = parts.find(({ name }) => name === "Hillside_windows");
  assert.ok(panes.index.count > 600);
  const tri = new Triangle(),
    ray = new Raycaster();
  ray.far = 0.068;
  for (let i = 0; i < panes.index.count; i += 3) {
    const v = (j) => panes.vertices[panes.index.getX(i + j)];
    tri.set(v(0), v(1), v(2));
    tri.getMidpoint(ray.ray.origin);
    tri.getNormal(ray.ray.direction).negate();
    assert.ok(ray.intersectObject(houses).length, `Pane ${i / 3} has no wall`);
  }
  const highway = parts.find(({ name }) => name === "Coastal_highway");
  ray.ray.direction.set(0, -1, 0);
  ray.far = 2.15;
  // A higher crest may conceal some stretches as the road curves into the pass.
  let supported = 0;
  for (let i = 0; i < highway.vertices.length; i += 53) {
    ray.ray.origin.copy(highway.vertices[i]).y += 0.06;
    if (ray.intersectObject(cliffs).length) supported++;
  }
  assert.ok(supported > (highway.vertices.length / 53) * 0.88);
});

test("Each second roof remains dry right up to the exported gutters", async () => {
  const water = bay(true, scene, true);
  try {
    for (const [i, site] of islands.entries()) {
      const raw = await readFile(
        new URL("../public/tide/" + site.id + "-quarter.glb", import.meta.url),
      );
      const { scene: model } = await loader.parseAsync(
        raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
        "",
      );
      model.rotation.y = site.yaw;
      model.position.set(site.x, 0, site.z);
      model.updateMatrixWorld(true);
      const b = new Box3().setFromObject(model, true),
        r = water.u.roofs.value[islands.length + i];
      assert.ok(
        r.x < b.min.x - 0.016 &&
          r.y < b.min.z - 0.016 &&
          r.z > b.max.x + 0.016 &&
          r.w > b.max.z + 0.016,
        site.id,
      );
    }
  } finally {
    water.dispose();
  }
});

test("All four garden shelves join a continuous dry ridge to the mainland", () => {
  const mainland = scene.getObjectByName("Mainland_waterfront");
  const ridges = scene.getObjectByName("Far_ridges");
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const site of islands) {
    let joined = false;
    for (let d = 56; d <= 154; d += 2) {
      ray.ray.origin.set(...globalPoint(site, [site.wing * d, 66, 2.5]));
      const base = ray.intersectObject(mainland)[0];
      assert.ok(base && base.point.y > -4.1, site.id + " disconnected at " + d);
      if (d > 70 && (ray.intersectObject(ridges)[0]?.point.y ?? -100) > -4.1) {
        joined = true;
        break;
      }
    }
    assert.ok(joined, site.id + " misses the hills");
  }
});

test("Downtown has lit offices on both sides, a tall crown and a view from Home and Foundry", () => {
  const downtown = scene.getObjectByName("Downtown_glass");
  const tower = new Box3().setFromObject(downtown, true);
  assert.ok(tower.max.y > 52 && tower.max.x - tower.min.x > 85);
  const water = bay(false, scene, true);
  try {
    for (const name of ["Office_lights", "Studio_lights"]) {
      const windows = scene.getObjectByName(name);
      assert.ok(windows.geometry.attributes.color.count > 260);
      const shader = {
        uniforms: {},
        fragmentShader: "#include <emissivemap_fragment>",
      };
      windows.material.onBeforeCompile(shader);
      assert.equal(shader.uniforms.cityTime, water.u.elapsed);
      assert.equal(shader.uniforms.cityPower, water.u.lit);
      assert.ok(shader.fragmentShader.includes("totalEmissiveRadiance"));
    }
    for (const from of [new Vector3(47, 2, 0), new Vector3(-65, 3, -20)]) {
      const ray = new Raycaster(
        from,
        new Vector3(61, 46, -64).sub(from).normalize(),
      );
      const hit = ray.intersectObject(scene).find((x) => x.point.y > 10);
      assert.ok(
        ["Office_lights", "Studio_lights", "Downtown_glass"].includes(
          hit?.object?.name,
        ),
        hit?.object?.name,
      );
    }
  } finally {
    water.dispose();
  }
});

test("Market Street glazing is textured and the paired office lights sit against the exported façades", () => {
  const glass = scene.getObjectByName("Downtown_glass");
  assert.ok(glass.material.map && glass.geometry.attributes.uv);
  assert.ok(glass.material.metalness > 0.4 && glass.material.roughness < 0.4);
  const uv = glass.geometry.attributes.uv;
  let repeats = 0;
  for (let i = 0; i < uv.count; i++)
    if (uv.getY(i) < 0 || uv.getY(i) > 1) repeats++;
  assert.ok(
    repeats > 300,
    "the curtain wall needs full storeys of glazing above each sill",
  );

  const ray = new Raycaster();
  ray.far = 0.068;
  for (const name of ["Office_lights", "Studio_lights"]) {
    const windows = scene.getObjectByName(name);
    const { index, vertices } = parts.find((part) => part.name === name);
    const colors = windows.geometry.attributes.color;
    // A neutral blue-grey substrate drives the independent phase of each
    // office. Saturated random RGB made the unlit glass look like confetti.
    for (let i = 0; i < colors.count; i++) {
      assert.ok(
        colors.getX(i) <= colors.getY(i) && colors.getY(i) <= colors.getZ(i),
      );
    }
    const tri = new Triangle();
    // Probe each side and elevation in the packed mesh order. Only the
    // metalwork may be closer than the glass behind the illuminated bay.
    for (let i = 0; i < index.count; i += 3 * 53) {
      tri.set(
        vertices[index.getX(i)],
        vertices[index.getX(i + 1)],
        vertices[index.getX(i + 2)],
      );
      tri.getMidpoint(ray.ray.origin);
      tri.getNormal(ray.ray.direction).negate();
      assert.ok(
        ray.intersectObject(glass, false)[0],
        `${name} floats near ${ray.ray.origin.toArray()}`,
      );
    }
  }
  const crown = parts.find((part) => part.name === "Crown_lights");
  const elevations = crown.vertices
    .filter((v) => v.y > 53)
    .map((v) => v.y)
    .sort((a, b) => a - b);
  const rings = elevations.filter((y, i) => !i || y - elevations[i - 1] > 0.35);
  assert.ok(
    rings.length >= 5,
    "the rolled metal crown needs multiple recessed light bands",
  );
});

test("the coastal horizon has three increasing tiers of relief and mixed conifer silhouettes", () => {
  const { vertices } = parts.find(({ name }) => name === "Far_ridges");
  const crests = [0, 0, 0];
  for (const { x, y, z } of vertices) {
    const r = Math.hypot(x + 35, z - 10);
    const tier = r < 190 ? 0 : r < 235 ? 1 : 2;
    crests[tier] = Math.max(crests[tier], y);
  }
  assert.ok(
    crests[0] > 20 && crests[1] > crests[0] + 6 && crests[2] > crests[1] + 6,
    `Indistinct headlands at ${crests} m`,
  );
  const {
    attributes: { uv },
    index,
  } = scene.getObjectByName("Wooded_ridgelines").geometry;
  const count = Array(8).fill(0);
  for (let i = 0; i < index.count; i += 3) {
    const cell = (j) => Math.floor(8 * uv.getX(index.getX(i + j)));
    assert.ok(
      cell(0) === cell(1) && cell(0) === cell(2),
      "A conifer samples two different silhouettes",
    );
    count[cell(0)]++;
  }
  assert.ok(
    count.every((n) => n > 40),
    `Insufficient diversity in the hillside canopy: ${count}`,
  );
});

test("the downtown quay has a continuous dry coping, textured face and a submerged foot", () => {
  const stone = scene.getObjectByName("Embarcadero_stone");
  assert.ok(stone.material.map && stone.material.normalMap);
  const mainland = scene.getObjectByName("Mainland_waterfront");
  assert.notEqual(stone.material.map, mainland.material.map);
  assert.notEqual(stone.material.normalMap, mainland.material.normalMap);
  const ray = new Raycaster();
  let previous, previousU, course;
  for (let j = 0; j < 220; j++) {
    const x = 6.1 + j * 0.25;
    ray.ray.direction.set(0, 0, -1);
    ray.ray.origin.set(x, 0, 0);
    const { point: face, uv } = ray.intersectObject(stone)[0];
    // One continuous masonry run, with horizontal courses at sea level.
    course ??= uv.y;
    assert.ok(Math.abs(uv.y - course) < 0.001);
    assert.ok(uv.x > 0 && uv.x < 1);
    if (previousU !== undefined) {
      assert.ok(uv.x - previousU > 0.003 && uv.x - previousU < 0.006);
    }
    previousU = uv.x;
    ray.ray.origin.y = -6.9;
    assert.ok(ray.intersectObject(stone)[0].point.z > face.z);
    ray.ray.direction.set(0, -1, 0);
    const levels = [0.41, 1.27, 2.23].map((depth) => {
      ray.ray.origin.set(x, 10, face.z - depth);
      return ray.intersectObject(stone)[0].point.y;
    });
    assert.ok(
      levels[0] > 2.8 && Math.max(...levels) - Math.min(...levels) < 0.012,
    );
    if (previous) assert.ok(Math.abs(previous - levels[0]) < 0.026);
    previous = levels[0];
  }
});
