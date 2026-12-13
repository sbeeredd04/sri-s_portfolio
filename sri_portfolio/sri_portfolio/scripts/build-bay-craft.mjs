import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile, rename } from "node:fs/promises";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Box3, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { launchSurfaceImage } from "./harbor-launch-finish.mjs";
import { weld, meshopt, simplifyPrimitive } from "@gltf-transform/functions";

const app = fileURLToPath(new URL("../", import.meta.url));
const glb = new URL("../public/models/islands/bay-craft.glb", import.meta.url);
const nearGlb = new URL(
  "../public/models/islands/harbor-launch.glb",
  import.meta.url,
);
const statsFile = new URL("../asset-src/stats/bay-craft.json", import.meta.url);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const verifyOnly = process.argv.includes("--verify-only");
const staged = verifyOnly
  ? glb
  : new URL(".bay-craft-" + process.pid + ".glb", glb);
const nearStage = verifyOnly
  ? nearGlb
  : new URL(".harbor-launch-" + process.pid + ".glb", nearGlb);
if (!verifyOnly) {
  const scratch=mkdtempSync(join(tmpdir(),"launch-finish-"));
  process.on("exit", () => {
    rmSync(scratch,{force:true,recursive:true});
    rmSync(staged, { force: true });
    rmSync(nearStage, { force: true });
  });
  const portrait=join(scratch,"crew.png"), atlas=join(scratch,"launch.jpg");
  execFileSync("python3",["scripts/blender/residents/build_atlases.py","--face","home/11",portrait],{cwd:app});
  const finishBytes=await launchSurfaceImage(portrait);
  await writeFile(atlas,finishBytes);
  const blender = spawnSync(
    "blender",
    [
      "-b",
      "--disable-autoexec",
      "--python-exit-code",
      "1",
      "--python",
      "scripts/blender/build_bay_craft.py",
      "--",
      fileURLToPath(staged),
      fileURLToPath(nearStage), atlas,
    ],
    { cwd: app, stdio: "inherit" },
  );
  assert.equal(blender.status, 0);
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      "meshopt.decoder": MeshoptDecoder,
      "meshopt.encoder": MeshoptEncoder,
    });
  for (const target of [staged, nearStage]) {
    const doc = await io.read(fileURLToPath(target));
    if (target === nearStage) {
      await doc.transform(weld());
      const pilot=doc.getRoot().listNodes().find(node=>node.getName()==="HarborLaunch_PilotAtWheel");
      for(const primitive of pilot.getMesh().listPrimitives())
        simplifyPrimitive(primitive,{simplifier:MeshoptSimplifier,ratio:.47,error:.008});
      const texture = doc
        .createTexture("Hand-cut timber and woven sea jacket")
        .setMimeType("image/jpeg")
        .setImage(finishBytes);
      const matte = doc
        .getRoot()
        .listMaterials()
        .find((m) => m.getName() === "BayCraft_MattePalette");
      matte.setBaseColorTexture(texture);
    }
    await doc.transform(
      weld(),
      meshopt({
        encoder: MeshoptEncoder,
        level: "medium",
        quantizePosition: 16,
      }),
    );
    await io.write(fileURLToPath(target), doc);
  }
}
const bytes = await readFile(staged);
const stats = JSON.parse(await readFile(statsFile, "utf8"));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const decode = (buffer) =>
  new Promise((resolve, reject) =>
    loader.parse(
      buffer.buffer.slice(
        buffer.byteOffset,
        buffer.byteOffset + buffer.byteLength,
      ),
      "",
      resolve,
      reject,
    ),
  );
const { scene } = await decode(bytes);
scene.updateMatrixWorld(true);
const named = (name) => {
  const object = scene.getObjectByName(name);
  assert(object, `Missing ${name}`);
  return object;
};
let triangles = 0,
  primitives = 0;
const bounds = {};
for (const name of stats.roots) {
  const node = named(name);
  assert(node.getWorldPosition(new Vector3()).length() < 0.001);
  node.traverse((o) => {
    if (!o.isMesh) return;
    triangles +=
      (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    primitives++;
    assert(o.geometry.getAttribute("color") && o.material.vertexColors);
  });
  const box = new Box3().setFromObject(node, true);
  bounds[name] = {
    min: box.min.toArray(),
    max: box.max.toArray(),
    size: box.getSize(new Vector3()).toArray(),
  };
}
assert(triangles <= 8000 && primitives <= 8 && bytes.length <= 185000,
  `Bay traffic: ${triangles} triangles, ${primitives} draws, ${bytes.length} bytes`);
assert(bounds.Ferry_Root.min[1] < 0 && bounds.Sailboat_Root.min[1] < 0);
assert(bounds.Ferry_Root.size[2] > 10.8 && bounds.Ferry_Root.size[2] < 11.3);
assert(
  bounds.Sailboat_Root.size[2] > 3.9 && bounds.Sailboat_Root.size[2] < 4.2,
);
for (const [name, point] of Object.entries(stats.anchors))
  assert(
    named(name)
      .getWorldPosition(new Vector3())
      .distanceTo(new Vector3(...point)) < 0.003,
  );
Object.assign(stats, {
  bytes: bytes.length,
  triangles,
  primitives,
  bounds,
  sha256: createHash("sha256").update(bytes).digest("hex"),
});
const nearBytes = await readFile(nearStage);
// Decode physical geometry independently of the browser image decoder.
const reader = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.decoder": MeshoptDecoder,
    "meshopt.encoder": MeshoptEncoder,
  });
const nearDoc = await reader.readBinary(nearBytes);
const finish = nearDoc
  .getRoot()
  .listMaterials()
  .find((m) => m.getName() === "BayCraft_MattePalette");
const atlasBytes = finish.getBaseColorTexture()?.getImage()?.length;
assert(atlasBytes > 1000);
finish.setBaseColorTexture(null);
const detailed = (await decode(await reader.writeBinary(nearDoc))).scene;
detailed.updateMatrixWorld(true);
const launch = detailed.getObjectByName(stats.detailedLaunch.root);
assert(launch && launch.getWorldPosition(new Vector3()).length() < 0.001);
let nearTris = 0,
  nearPrimitives = 0;
launch.traverse((mesh) => {
  if (!mesh.isMesh) return;
  assert(mesh.geometry.attributes.color && mesh.material.vertexColors);
  nearTris +=
    (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
  nearPrimitives++;
});
const box = new Box3().setFromObject(launch, true);
for (const dimension of ["x", "y", "z"]) {
  const axis = { x: 0, y: 1, z: 2 }[dimension];
  assert(
    box.min[dimension] >= [-1.041, -0.341, -2.501][axis] &&
      box.max[dimension] <= [1.041, 1.961, 2.621][axis],
    `launch exceeds the surveyed traffic envelope on ${dimension}: ${box.min[dimension]}/${box.max[dimension]}`,
  );
}
for (const [name, position] of Object.entries(stats.detailedLaunch.anchors)) {
  assert(
    launch
      .getObjectByName(name)
      .getWorldPosition(new Vector3())
      .distanceTo(new Vector3(...position)) < 0.003,
  );
}
for (const name of [
  "HarborLaunch_PilotAtWheel",
  "Launch_CompassCard",
  "Launch_CompassRose",
  "Launch_DialPaper",
  "HarborLaunch_WorkingDeck",
])
  assert(launch.getObjectByName(name));
assert(nearTris <= 8000 && nearPrimitives <= 7 && nearBytes.length <= 180000,
  `Launch: ${nearTris} triangles, ${nearPrimitives} draws, ${nearBytes.length} bytes`);
Object.assign(stats.detailedLaunch, {
  bytes: nearBytes.length,
  triangles: nearTris,
  primitives: nearPrimitives,
  atlasBytes,
  bounds: { min: box.min.toArray(), max: box.max.toArray() },
  sha256: createHash("sha256").update(nearBytes).digest("hex"),
});
if (!verifyOnly) {
  await rename(staged, glb);
  await rename(nearStage, nearGlb);
}
await writeFile(statsFile, JSON.stringify(stats, null, 2) + "\n");
await writeFile(
  new URL("../app/lib/bay-craft-source.mjs", import.meta.url),
  [
    "// Generated by scripts/build-bay-craft.mjs from the shipped model.",
    'export const bayCraftSource = "/models/islands/bay-craft.glb?v=' +
      stats.sha256.slice(0, 16) +
      '";',
    'export const harborLaunchSource = "/models/islands/harbor-launch.glb?v=' +
      stats.detailedLaunch.sha256.slice(0, 16) +
      '";',
    ...Object.entries({
      launchEye: "Launch_PassengerEye",
      launchSeat: "Launch_PassengerSeat",
      launchHelmLook: "Launch_HelmLook",
      launchHarborLook: "Launch_HarborLook",
      launchBoardingStep: "Launch_BoardingStep",
      launchCompass: "Launch_CompassPivot",
    }).map(
      ([name, anchor]) =>
        `export const ${name} = ${JSON.stringify(stats.detailedLaunch.anchors[anchor])};`,
    ),
    "export const gondolaEye = " +
      JSON.stringify(stats.anchors.Gondola_PassengerEye) +
      ";",
    "export const gondolaShoe = " +
      JSON.stringify(stats.anchors.Gondola_ShoeCentre) +
      ";",
    "",
  ].join("\n"),
);
console.log(JSON.stringify(stats, null, 2));
