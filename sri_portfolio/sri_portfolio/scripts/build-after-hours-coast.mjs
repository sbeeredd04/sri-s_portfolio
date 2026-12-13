// Build and audit the real exported After Hours coast.
// node scripts/build-after-hours-coast.mjs [--verify-only]
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { Box3, Vector3, Raycaster } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { getBounds, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, weld, meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import {
  courts,
  courtPaths,
  courtBenches,
  courtPicnicTables,
  courtBins,
  courtLamps,
  courtViews,
  volleyballShelterSeats,
} from "../app/lib/court-layout.mjs";
import {
  cinemaOrigin,
  cinemaScreen,
  cinemaSeats,
  cinemaGarden,
  listeningSeat,
  facingYaw,
  entertainmentPaths,
} from "../app/lib/entertainment-layout.mjs";
import { pavingCells, pavingSize } from "../app/lib/paving-layout.mjs";
import { tidalCoveView,coveKayakView } from "../app/lib/tidal-cove.mjs";
import { sceneryApron,sceneryApproach,sceneryForecourt,sceneryShop } from "../app/lib/scenery-paint-site.mjs";
import { placeStops } from "../app/lib/place-stops.mjs";
import {filmWing, filmEntryApron, editEntryApron} from "../app/lib/cinema-film-wing.mjs";
const app = fileURLToPath(new URL("../", import.meta.url));
const file = new URL(
  "../public/models/islands/after-hours-coast.glb",
  import.meta.url,
);
const statsFile = new URL(
  "../asset-src/stats/after-hours-coast.json",
  import.meta.url,
);
const input = new URL(
  "../asset-src/stats/after-hours-source-layout.json",
  import.meta.url,
);
const L = 2.8,
  Z = 43;
const rect = (x, z, w, d, yaw = 0) => {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [w / 2, d / 2],
    [-w / 2, d / 2],
  ].map(([a, b]) => [x + c * a + s * b, z - s * a + c * b]);
};
const fp = (name, x, z, w, d, kind = "prop", yaw = 0, height = [L, L + 2]) => ({
  name,
  kind,
  polygon: rect(x, z, w, d, yaw),
  height,
});
const courtFootprints = Object.entries(courts).map(([id, c]) =>
  fp(
    id,
    ...c.center,
    c.width + c.apron * 2,
    c.depth + c.apron * 2,
    "courtApron",
    0,
    [L - 0.007, L + 0.045],
  ),
);
const x0 = cinemaOrigin[0],
  z0 = Z + cinemaOrigin[2];
const cprop = (id, p, w, d, kind, yaw = 0) =>
  fp(id, x0 + p[0], z0 + p[2], w, d, kind, yaw);
// Reserve the roof overhang as well as the plinth when placing coast vegetation.
await MeshoptDecoder.ready;
const shopIO = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder});
const shopDocument = await shopIO.read(app+"public/models/islands/scenic-print-shop.glb");
const shopBounds = getBounds(shopDocument.getRoot().listScenes()[0]);
const extent = i => shopBounds.max[i]-shopBounds.min[i];
const middle = i => (shopBounds.max[i]+shopBounds.min[i])/2;
const cs = Math.cos(sceneryShop.yaw), sn = Math.sin(sceneryShop.yaw);
const shopLot = fp("SceneryPrintingHouse", sceneryShop.position[0]+cs*middle(0)+sn*middle(2),
  Z+sceneryShop.position[2]-sn*middle(0)+cs*middle(2),extent(0),extent(2),"building",sceneryShop.yaw);
const [west,east,north,south]=filmWing.main;
const wingLot=(name,x1,x2,z1,z2)=>fp(name,x0+(x1+x2)/2,z0+(z1+z2)/2,x2-x1,z2-z1,"cinema");
const layout = {
  courtFootprints,
  volleyballShelterSeats,
  paving: [
    {name:"WindingRoomEntry",kind:"paving",height:[L-.10,L+.14],
      polygon:filmEntryApron.map(([x,,z])=>[x0+x,z0+z])},
    {name:"EditSuiteEntry",kind:"paving",height:[L-.10,L+.14],
      polygon:editEntryApron.map(([x,,z])=>[x0+x,z0+z])},
    ...sceneryForecourt.map((triangle, index) => ({
      name: "PrintShopForecourt" + index, kind: "paving", height: [L-.11,L+.137],
      polygon: triangle.map(([x,,z]) => [x, z + Z]),
    })),
    ...[sceneryApproach,sceneryApron].flatMap((sections, index)=>sections.slice(1).map((next,i)=>({
      name:"PrintShopWalk"+index+"_"+i,kind:"paving",height:[L-.11,L+.137],
      polygon:[sections[i][0],sections[i][1],next[1],next[0]].map(([x,,z])=>[x,z+Z]),
    }))),
    ...pavingCells(courtPaths).map((p, i) =>
      fp(`courtPaver${i}`, p.x, p.z, pavingSize[0], pavingSize[2], "paving"),
    ),
    ...pavingCells([...entertainmentPaths, [[24, 7], [13, 6], 2]]).map((p, i) =>
      fp(
        `entertainmentPaver${i}`,
        p.x,
        p.z + Z,
        pavingSize[0],
        pavingSize[2],
        "paving",
      ),
    ),
  ],
  obstacles: [
    shopLot,
    wingLot("CinemaFilmStore",west-.13,east+.13,north-.11,south+.16),
    wingLot("CinemaFilmStair",-3.04,.85,filmWing.stairRear-1.15,-1.39),
    wingLot("CinemaBoothLink",.72,2.22,-2.61,-1.355),
    ...["colour","sound"].map(use=>{
      const [x1,x2,z1,z2]=filmWing.editRooms[use];
      return wingLot("Cinema_"+use,x1-.11,x2+.11,z1-.11,z2+.11);
    }),
    ...courtFootprints,
    ...courtBenches.map((p, i) =>
      fp(
        `courtBench${i}`,
        p.position[0],
        p.position[2],
        2.65,
        1.0,
        "seat",
        p.rotation[1],
      ),
    ),
    ...courtPicnicTables.map((p, i) =>
      fp(
        `courtPicnic${i}`,
        p.position[0],
        p.position[2],
        3.02,
        2.5,
        "seat",
        p.rotation,
      ),
    ),
    ...courtBins.map((p, i) =>
      fp(
        `courtBin${i}`,
        p.position[0],
        p.position[2],
        0.67,
        0.67,
        "prop",
        p.rotation,
      ),
    ),
    ...courtLamps.map((p, i) =>
      fp(`courtLamp${i}`, p[0], p[2], 0.19, 0.19, "prop"),
    ),
    fp("cinemaFullRaisedBase", x0, z0 + 1.5, 6.2, 6, "cinema"),
    ...cinemaSeats.map((p, i) =>
      cprop(`cinemaChair${i}`, p.position, 1.06, 0.96, "seat", p.yaw),
    ),
    ...cinemaGarden.beanbags.map((p, i) =>
      cprop(`cinemaBeanbag${i}`, p.position, 1, 0.92, "seat", p.yaw),
    ),
    cprop("cinemaBooth", cinemaGarden.booth.position, 1.4, 1.2, "cinema"),
    cprop(
      "cinemaCart",
      cinemaGarden.cart.position,
      cinemaGarden.cart.halfSize[0] * 2,
      cinemaGarden.cart.halfSize[1] * 2,
      "cinema",
      cinemaGarden.cart.yaw,
    ),
    fp("existingGardenBench", 5.5, 48.5, 2.65, 1, "seat"),
    ...[-5.5, 3.6, 11.8].map((x, i) =>
      fp(`existingGardenLamp${i}`, x, 48.5, 0.19, 0.19, "prop"),
    ),
    fp(
      "listeningChair",
      listeningSeat.position[0],
      Z + listeningSeat.position[2],
      1.6,
      1.54,
      "seat",
      facingYaw(listeningSeat.position, listeningSeat.target),
    ),
    fp("listeningConsole", -2, 40.4, 4.4, 0.8, "listening"),
    fp("listeningPiano", 1.65, 44.8, 2.2, 1.0, "listening"),
    fp("listeningRecordCrate", -4.1, 45.75, 1.05, 0.85, "listening"),
    fp("listeningTable", -0.3, 44, 1.8, 1.1, "listening"),
  ],
  closeCameras: [
    ...Object.entries({...courtViews,"tidal-cove":tidalCoveView,"cove-kayak":coveKayakView}).flatMap(([id, v]) =>
      [
        [id, v.position],
        [id + "Portrait", v.portrait.position],
      ].map(([n, p]) => ({ id: n, point: [p[0], p[1] + L, p[2]] })),
    ),
    ...placeStops.entertainment.flatMap(({ id, position, portrait }) => [
      { id, point: [position[0], L + position[1], Z + position[2]] },
      { id: id + "Portrait", point: [portrait.position[0], L + portrait.position[1], Z + portrait.position[2]] },
    ]),
  ],
  notes:
    "Court apron dimensions from SportsCourts.Surface. Snapped paving cells from the production pavingCells function, including the entertainment walking join. Cinema and listening positions retain their original local transforms.",
};
if (!process.argv.includes("--verify-only")) {
  await mkdir(fileURLToPath(new URL("../asset-src/stats/", import.meta.url)), {
    recursive: true,
  });
  await writeFile(input, JSON.stringify(layout, null, 2) + "\n");
  const b = spawnSync(
    "blender",
    [
      "-b",
      "--disable-autoexec",
      "--python-exit-code",
      "1",
      "--python",
      "scripts/blender/build_after_hours_coast.py",
    ],
    {
      cwd: app,
      stdio: "inherit",
      env: { ...process.env, AFTER_HOURS_LAYOUT_PATH: fileURLToPath(input) },
    },
  );
  assert.equal(b.status, 0, "After Hours authoring failed");
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      "meshopt.decoder": MeshoptDecoder,
      "meshopt.encoder": MeshoptEncoder,
    });
  const doc = await io.read(fileURLToPath(file));
  const names = doc
    .getRoot()
    .listNodes()
    .map((n) => n.getName());
  await doc.transform(
    dedup({ propertyTypes: ["Accessor", "Material"] }),
    weld(),
    meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 16 }),
  );
  assert.deepEqual(
    doc
      .getRoot()
      .listNodes()
      .map((n) => n.getName()),
    names,
  );
  await io.write(fileURLToPath(file), doc);
  const joineryFile = new URL("../public/models/islands/after-hours-listening-joinery.glb", import.meta.url);
  const joinery = await io.read(fileURLToPath(joineryFile));
  await joinery.transform(weld(), dedup(), meshopt({encoder:MeshoptEncoder, level:"medium", quantizePosition:16}));
  const joineryBytes = await io.writeBinary(joinery);
  assert(joineryBytes.length < 160000, "Listening gallery interior payload");
  await writeFile(joineryFile, joineryBytes);
  const joineryRevision = createHash("sha256").update(joineryBytes).digest("hex").slice(0,16);
  await writeFile(new URL("../app/lib/after-hours-listening-source.mjs",import.meta.url),
    `// Generated by scripts/build-after-hours-coast.mjs\nexport const listeningJoinerySource = "/models/islands/after-hours-listening-joinery.glb?v=${joineryRevision}";\n`);
  const quayFile = new URL("../public/models/islands/cinema-quay-hardware.glb",import.meta.url);
  const quay = await io.read(fileURLToPath(quayFile));
  await quay.transform(weld(),dedup(),meshopt({encoder:MeshoptEncoder,level:"medium",quantizePosition:16}));
  const hardware = await io.writeBinary(quay);
  assert(hardware.length<140000,"Cinema quay hardware payload");
  await writeFile(quayFile,hardware);
  const quayRevision=createHash("sha256").update(hardware).digest("hex").slice(0,16);
  await writeFile(new URL("../app/lib/cinema-quay-source.mjs",import.meta.url),
    `// Generated by scripts/build-after-hours-coast.mjs\nexport const cinemaQuayHardware="/models/islands/cinema-quay-hardware.glb?v=${quayRevision}";\n`);
  const loftFile=new URL("../public/models/islands/scenery-loft.glb",import.meta.url);
  const loft=await io.read(fileURLToPath(loftFile));
  await loft.transform(weld(),dedup(),meshopt({encoder:MeshoptEncoder,level:"high",quantizePosition:16}));
  const loftBytes=await io.writeBinary(loft);
  await writeFile(loftFile,loftBytes);
  const loftHash=createHash("sha256").update(loftBytes).digest("hex").slice(0,16);
  await writeFile(new URL("../app/lib/scenery-loft-source.mjs",import.meta.url),
    `// Generated by scripts/build-after-hours-coast.mjs
export const sceneryLoftSource="/models/islands/scenery-loft.glb?v=${loftHash}";
`);
  const kayaks = new URL("../public/models/islands/after-hours-kayaks.glb",import.meta.url);
  const boats = await io.read(fileURLToPath(kayaks));
  await boats.transform(weld(),dedup(),meshopt({encoder:MeshoptEncoder,level:"medium",quantizePosition:16}));
  const data = await io.writeBinary(boats);
  assert(data.length<120000,"Kayak berth payload");
  await writeFile(kayaks,data);
  const hash = createHash("sha256").update(data).digest("hex").slice(0,16);
  await writeFile(new URL("../app/lib/cove-boats-source.mjs",import.meta.url),
    `// Generated by scripts/build-after-hours-coast.mjs
export const coveBoatsSource = "/models/islands/after-hours-kayaks.glb?v=${hash}";
`);
}
const bytes = await readFile(file),
  stats = JSON.parse(await readFile(statsFile, "utf8"));
assert.deepEqual(
  stats.legacyReservation,
  layout,
  "Existing layout changed; rebuild coast against current coordinates",
);
const json = JSON.parse(
  bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString("utf8"),
);
assert(json.extensionsUsed.includes("EXT_meshopt_compression"));
assert(
  json.meshes.every((m) =>
    m.primitives.every((p) => p.attributes.COLOR_0 !== undefined),
  ),
);
await MeshoptDecoder.ready;
const gltf = await new Promise((resolve, reject) =>
  new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parse(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
      resolve,
      reject,
    ),
);
gltf.scene.updateMatrixWorld(true);
const node = (n) => {
  const o = gltf.scene.getObjectByName(n);
  assert(o, `Missing ${n}`);
  return o;
};
node("AfterHours_CoastRoot");
node("AfterHours_Pavilion_Archive");
let triangles = 0,
  primitives = 0;
const colors = new Set();
gltf.scene.traverse((o) => {
  if (!o.isMesh) return;
  const g = o.geometry,
    c = g.getAttribute("color");
  assert(c && o.material.vertexColors);
  triangles += (g.index?.count ?? g.attributes.position.count) / 3;
  primitives++;
  for (let i = 0; i < c.count; i++)
    colors.add(
      [c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(4)).join(","),
    );
});
for (const [n, p] of Object.entries(stats.anchors)) {
  const q = node(n).getWorldPosition(new Vector3()).toArray();
  assert(
    q.every((v, i) => Math.abs(v - p[i]) < 0.005),
    `Anchor drift ${n}`,
  );
}
function sat(a, b) {
  let overlap = Infinity;
  for (const poly of [a, b])
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i],
        q = poly[(i + 1) % poly.length],
        dx = q[0] - p[0],
        dz = q[1] - p[1],
        le = Math.hypot(dx, dz);
      if (le < 1e-8) continue;
      const n = [-dz / le, dx / le],
        f = (v) => v[0] * n[0] + v[1] * n[1],
        aa = a.map(f),
        bb = b.map(f);
      const o =
        Math.min(Math.max(...aa), Math.max(...bb)) -
        Math.max(Math.min(...aa), Math.min(...bb));
      if (o <= 0.021) return 0;
      overlap = Math.min(overlap, o);
    }
  return overlap;
}
function meshTriangles(root) {
  const out = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry,
      p = g.getAttribute("position"),
      index = g.index;
    for (let k = 0; k < (index?.count ?? p.count); k += 3) {
      const tri = [];
      for (let j = 0; j < 3; j++)
        tri.push(
          new Vector3()
            .fromBufferAttribute(p, index ? index.getX(k + j) : k + j)
            .applyMatrix4(o.matrixWorld),
        );
      out.push(tri);
    }
  });
  return out;
}
const defects = [],
  paths = [];
for (const path of stats.newPaths) {
  const tris = meshTriangles(node(path.name)).map((t) =>
    t.map((v) => [v.x, v.z]),
  );
  const projected = tris.filter(
    (t) =>
      Math.abs(
        (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) -
          (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]),
      ) > 1e-6,
  );
  assert(projected.length, `No real triangles ${path.name}`);
  paths.push({ name: path.name, decodedTriangles: projected.length });
  for (const fp of [...layout.obstacles, ...stats.obstacles]) {
    let p = 0;
    for (const tri of projected) p = Math.max(p, sat(tri, fp.polygon));
    if (p)
      defects.push({
        path: path.name,
        obstacle: fp.name,
        overlap: +p.toFixed(3),
      });
  }
}
const legacyObstructions = [];
for (const a of [...layout.obstacles, ...layout.paving])
  for (const b of stats.obstacles) {
    const p = sat(a.polygon, b.polygon);
    if (p)
      legacyObstructions.push({
        legacy: a.name,
        obstacle: b.name,
        overlap: +p.toFixed(3),
      });
  }
// Inspect the actual exported garden triangles against all real local paving
// cells, court aprons, furniture and every new connecting ribbon triangle.
// A centre-only planting check cannot certify leaf or lantern clearance.
const gardenReservations = [...layout.obstacles, ...layout.paving].map((p) => ({
  name: p.name,
  polygon: p.polygon,
}));
for (const path of stats.newPaths)
  for (const t of meshTriangles(node(path.name)))
    gardenReservations.push({
      name: path.name,
      polygon: t.map((p) => [p.x, p.z]),
    });
const grid = new Map(),
  gridSize = 3;
const extents = (p) => [
  Math.min(...p.map((v) => v[0])),
  Math.max(...p.map((v) => v[0])),
  Math.min(...p.map((v) => v[1])),
  Math.max(...p.map((v) => v[1])),
];
for (const p of gardenReservations) {
  const [x0, x1, z0, z1] = extents(p.polygon);
  for (let x = Math.floor(x0 / gridSize); x <= Math.floor(x1 / gridSize); x++)
    for (
      let z = Math.floor(z0 / gridSize);
      z <= Math.floor(z1 / gridSize);
      z++
    ) {
      const key = x + "," + z;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(p);
    }
}
const gardenDefects = [],
  gardenNodes = [];
let gardenTriangles = 0;
gltf.scene.traverse((o) => {
  if (o.isMesh && o.name.startsWith("AfterHours_Garden_")) gardenNodes.push(o);
});
for (const o of gardenNodes)
  for (const t of meshTriangles(o)) {
    gardenTriangles++;
    const p = t.map((v) => [v.x, v.z]),
      [x0, x1, z0, z1] = extents(p),
      candidates = new Set();
    for (let x = Math.floor(x0 / gridSize); x <= Math.floor(x1 / gridSize); x++)
      for (
        let z = Math.floor(z0 / gridSize);
        z <= Math.floor(z1 / gridSize);
        z++
      )
        for (const q of grid.get(x + "," + z) ?? []) candidates.add(q);
    for (const q of candidates)
      if (sat(p, q.polygon) > 0.021) {
        gardenDefects.push({ mesh: o.name, reservation: q.name });
        break;
      }
  }
assert(
  gardenTriangles > 6000,
  "The authored planted borders must be present in the shipped mesh",
);
const ground = node("AfterHours_ContinuousCoast"),
  ray = new Raycaster();
const at = (x, z) => {
  ray.set(new Vector3(x, 40, z), new Vector3(0, -1, 0));
  return ray.intersectObject(ground, true)[0]?.point.y;
};
const supportDefects = [];
let supportSamples = 0;
for (const a of [
  ...layout.courtFootprints,
  ...layout.paving,
  ...layout.obstacles.filter((x) => x.kind === "cinema"),
]) {
  const ps = [
    ...a.polygon,
    [
      a.polygon.reduce((s, p) => s + p[0], 0) / a.polygon.length,
      a.polygon.reduce((s, p) => s + p[1], 0) / a.polygon.length,
    ],
  ];
  for (const p of ps) {
    const y = at(...p);
    supportSamples++;
    if (y == null || y < L - 0.115 || y > L + 0.007)
      supportDefects.push({ footprint: a.name, point: p, y });
  }
}
const cameraObstructions = [];
for (const c of layout.closeCameras) {
  for (const o of stats.obstacles) {
    if (c.point[1] < o.height[0] || c.point[1] > o.height[1]) continue;
    const poly = rect(c.point[0], c.point[2], 0.66, 0.66);
    const p = sat(poly, o.polygon);
    if (p)
      cameraObstructions.push({
        camera: c.id,
        object: o.name,
        overlap: +p.toFixed(3),
      });
  }
}
for (const p of [...cinemaSeats, ...cinemaGarden.beanbags]) {
  const v = new Vector3(
    cinemaScreen[0] - p.position[0],
    0,
    cinemaScreen[2] - p.position[2],
  ).normalize();
  assert(
    v.dot(new Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw))) > 0.99999,
    "Existing cinema seat no longer faces screen",
  );
}
const shelter = stats.obstacles.find(({ name }) => name === "AfterHours_SpectatorShelter");
assert(shelter, "Spectator shelter needs an audited reservation");
const [shelterX0, shelterX1, shelterZ0, shelterZ1] = extents(shelter.polygon);
const shelterNames = ["SpectatorShell", "SpectatorSeats", "SpectatorUnderlights"]
  .map((name) => node(`AfterHours_${name}`));
const shelterTriangles = shelterNames.flatMap(meshTriangles);
assert(shelterTriangles.length >= 800 && shelterTriangles.length <= 2000);
const obstacles = [
  ...layout.courtFootprints,
  ...layout.paving,
  ...stats.obstacles.filter((other) => other.name !== shelter.name),
];
for (const triangle of shelterTriangles) {
  for (const { x, y, z } of triangle) {
    assert(x >= shelterX0 - .002 && x <= shelterX1 + .002);
    assert(z >= shelterZ0 - .002 && z <= shelterZ1 + .002);
    assert(y >= shelter.height[0] - .002 && y <= shelter.height[1] + .002);
  }
  for (const obstacle of obstacles) {
    assert.equal(sat(triangle.map(({ x, z }) => [x, z]), obstacle.polygon), 0,
      `Shelter geometry reaches ${obstacle.name}`);
  }
}
function shelterHit(x, z, y, mesh) {
  ray.set(new Vector3(x, y, z), new Vector3(0, -1, 0));
  return ray.intersectObject(mesh, true)[0]?.point.y;
}
for (const {x,z,y,ground,yaw} of stats.spectatorSeats) {
  assert.equal(yaw, 0, "Spectators and pans face the net");
  for (const dx of [-.22,0,.22]) for (const dz of [-.08,.05,.15]) {
    assert(Math.abs(shelterHit(x+dx,z+dz,4.1,shelterNames[1])-y)<.002,
      "Usable seat pan stays level at the seated rig datum");
  }
  for (const dx of [-.18,.18]) {
    assert(Math.abs(shelterHit(x+dx,z-.043,ground+.10,shelterNames[1])-ground+.02)<.01,
      "Seat posts reach the authored terrace");
  }
  assert(Math.abs(at(x,z)-ground)<.002);
  assert(shelterHit(x,z+.42,8,shelterNames[0])-ground>2.65);
}
const bounds = new Box3().setFromObject(gltf.scene, true),
  round = (v) => v.toArray().map((x) => +x.toFixed(4));
const passed =
  !defects.length &&
  !legacyObstructions.length &&
  !supportDefects.length &&
  !cameraObstructions.length &&
  !gardenDefects.length;
Object.assign(stats, {
  triangles,
  primitives,
  bytes: bytes.length,
  sha256: createHash("sha256").update(bytes).digest("hex"),
  bounds: { min: round(bounds.min), max: round(bounds.max) },
  palette: { everyPrimitive: true, uniqueColors: colors.size },
  audit: {
    passed,
    paths,
    legacyPavingCells: layout.paving.length,
    terrainSupportSamples: supportSamples,
    defects,
    legacyObstructions,
    supportDefects,
    cameraObstructions,
    gardenTriangles,
    gardenDefects,
    shelterTriangles: shelterTriangles.length,
  },
});
await writeFile(statsFile, JSON.stringify(stats, null, 2) + "\n");
console.log(
  JSON.stringify(
    {
      triangles,
      primitives,
      bytes: bytes.length,
      bounds: stats.bounds,
      audit: stats.audit,
    },
    null,
    2,
  ),
);
assert(passed, "Actual rendered coast clearance or ground support failed");
assert(
  triangles <= 35000,
  `Coast ${triangles} triangles exceed exterior allocation`,
);
assert(
  bytes.length <= 850000,
  `Coast ${bytes.length} bytes exceed exterior allocation`,
);

const coastSourceFile = new URL("../app/lib/after-hours-coast-source.mjs", import.meta.url);
const coastSource = `// Generated by scripts/build-after-hours-coast.mjs
export const afterHoursCoastSource = "/models/islands/after-hours-coast.glb?v=${stats.sha256.slice(0, 16)}";
`;
if (process.argv.includes("--verify-only")) {
  assert.equal(await readFile(coastSourceFile, "utf8"), coastSource, "Rebuild the After Hours coast source");
} else {
  await writeFile(coastSourceFile, coastSource);
}
