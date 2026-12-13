// Build and inspect the actual exported GLB through Three's runtime loader.
// node scripts/build-made-studio.mjs [--verify-only]
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  AnimationMixer, Box3, Color, LoopOnce, Raycaster, Vector3,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const app = fileURLToPath(new URL("../", import.meta.url));
const file = new URL("../public/models/islands/made-aether.glb", import.meta.url);
if (!process.argv.includes("--verify-only")) {
  const built = spawnSync("blender", ["-b", "--disable-autoexec", "--python", "scripts/blender/build_made_studio.py"],
    { cwd: app, stdio: "inherit" });
  assert.equal(built.status, 0, "Blender asset build failed");
  // Blender leaves the 16-bit vertex palette uncompressed. Re-encode the
  // existing attribute streams without applying a quantization transform.
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder,
  });
  const model = await io.read(fileURLToPath(file));
  model.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(fileURLToPath(file), model);
}
const statsFile = new URL("../asset-src/stats/made-aether.json", import.meta.url);
const bytes = await readFile(file);
const stats = JSON.parse(await readFile(statsFile, "utf8"));
assert.equal(bytes.readUInt32LE(0), 0x46546c67, "Expected a binary glTF file");
const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString("utf8"));
assert.ok(json.extensionsUsed.includes("EXT_meshopt_compression"), "Meshopt extension missing");
assert.ok(json.meshes.every((mesh) => mesh.primitives.every((p) => p.attributes.COLOR_0 !== undefined)),
  "An exported primitive lost its palette color attribute");
await MeshoptDecoder.ready;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await new Promise((resolve, reject) => loader.parse(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "", resolve, reject,
));
const root = gltf.scene;
root.updateMatrixWorld(true);
const node = (name) => {
  const found = root.getObjectByName(name);
  assert.ok(found, `Missing exported node ${name}`);
  return found;
};
node("Aether_Root");
node("Aether_DisplayScreen");
for (const name of stats.doorPivots) node(name);
for (const side of ["L", "R"])
  assert.equal(node(`Aether_Door_${side}Inner`).parent.name, `Aether_Door_${side}Outer`,
    "Bifold hierarchy was flattened");
const rounded = (v) => v.map((x) => Math.round(x * 10000) / 10000);
const serialBox = (b) => ({ min: rounded(b.min.toArray()), max: rounded(b.max.toArray()), size: rounded(b.getSize(new Vector3()).toArray()) });
const closedBounds = new Box3().setFromObject(root, true);
const actualAnchors = {};
for (const [name, expected] of Object.entries(stats.anchors)) {
  const point = node(name).getWorldPosition(new Vector3()).toArray();
  assert.ok(point.every((v, i) => Math.abs(v - expected[i]) < .002), `Anchor changed during export: ${name}`);
  actualAnchors[name] = rounded(point);
}
let triangles = 0, primitives = 0, vertexCount = 0;
const colors = new Map();
root.traverse((object) => {
  if (!object.isMesh) return;
  primitives++;
  const g = object.geometry;
  triangles += (g.index?.count ?? g.attributes.position.count) / 3;
  vertexCount += g.attributes.position.count;
  const c = g.getAttribute("color");
  assert.ok(c, `Palette lost in Three loader for ${object.name}`);
  assert.ok(object.material.vertexColors, `Material ignores palette on ${object.name}`);
  for (let i = 0; i < c.count; i++) {
    const rgb = [c.getX(i), c.getY(i), c.getZ(i)];
    colors.set(rgb.map((v) => v.toFixed(6)).join(","), rgb);
  }
});
const paletteChecks = {};
for (const [name, hex] of Object.entries(stats.paletteHex)) {
  const target = new Color(`#${hex}`).toArray();
  const error = Math.min(...Array.from(colors.values(), (rgb) => Math.hypot(...rgb.map((v, i) => v - target[i]))));
  assert.ok(error < .008, `Source palette tone ${name} disappeared (${error})`);
  paletteChecks[name] = +error.toFixed(6);
}
const clip = gltf.animations.find((a) => a.name === "OpenFacade");
assert.ok(clip, `Missing OpenFacade clip; got ${gltf.animations.map((a) => a.name).join(", ")}`);
assert.ok(Math.abs(clip.duration - 1.1) < .005, `Unexpected duration ${clip.duration}`);
for (const name of stats.doorPivots)
  assert.ok(clip.tracks.some((t) => t.name === `${name}.quaternion`), `Missing rotation track ${name}`);
const mixer = new AnimationMixer(root);
const action = mixer.clipAction(clip);
action.setLoop(LoopOnce, 1);
action.clampWhenFinished = true;
action.play();
const sweep = { left: new Box3(), right: new Box3() };
const poseBounds = [];
for (let i = 0; i <= 66; i++) {
  const time = clip.duration * i / 66;
  mixer.setTime(time);
  root.updateMatrixWorld(true);
  const left = new Box3().setFromObject(node("Aether_Door_LOuter"), true);
  const right = new Box3().setFromObject(node("Aether_Door_ROuter"), true);
  sweep.left.union(left);
  sweep.right.union(right);
  if ([0, 33, 66].includes(i)) poseBounds.push({ time: +time.toFixed(4), left: serialBox(left), right: serialBox(right) });
}
const finalLeft = new Box3().setFromObject(node("Aether_Door_LOuter"), true);
const finalRight = new Box3().setFromObject(node("Aether_Door_ROuter"), true);
const openClearWidth = finalRight.min.x - finalLeft.max.x;
assert.ok(openClearWidth > 8.5, `Open panels restrict clear width to ${openClearWidth}m`);
assert.ok(sweep.left.max.x < .12 && sweep.right.min.x > -.12, "Bifold sweep crossed the opposite side");
assert.ok(sweep.left.min.z > 2.75 && sweep.right.min.z > 2.75, "Door sweeps exceed their reserved interior zone");
const size = closedBounds.getSize(new Vector3());
assert.ok(size.x <= 12.05 && size.z <= 11.05, `Architectural footprint changed: ${size.toArray()}`);
assert.ok(closedBounds.min.y >= -.01 && closedBounds.max.y <= 8.43, "Ground pivot or 8.4m height changed");
assert.ok(triangles < 12000, `${triangles} triangles exceed the single-showroom budget`);
assert.ok(bytes.length < 300000, `${bytes.length} bytes exceed the single-showroom budget`);
const display = node("Aether_DisplayScreen");
const displayNormal = new Vector3().fromBufferAttribute(display.geometry.getAttribute("normal"), 0).transformDirection(display.matrixWorld);
assert.ok(displayNormal.z > .99, "Display plane is not facing Three +Z");
assert.ok(display.geometry.getAttribute("uv"), "Display plane lost UVs");
const draftingBox = new Box3(new Vector3(-.68,.96,.48),new Vector3(.58,2.10,1.66));
const ray = new Raycaster();
const interior = node("Aether_Interior");
const tableTop=stats.draftingTable.top;
function sight(from,to,objects) {
  const start=new Vector3(...from);
  ray.set(start,new Vector3(...to).sub(start).normalize());
  return ray.intersectObjects(objects,false)[0];
}
// A passerby sees a glazed drawing board through a real west wall opening.
// The folds stay inside their original swept envelope beside the plotting bay.
const shell = node("Aether_Architecture"), panes = node("Aether_FixedGlazing");
for (const [y, z] of [[1.62, 4.20], [2.10, 2.74], [2.20, -.25], [6.10, 2.15]]) {
  const hit = sight([-8, y, z], [-4.9, y, z], [shell, panes]);
  assert.equal(hit?.object, panes, `Unobstructed passage glazing at ${y}, ${z}`);
}
const pier = sight([-8, 1.62, 1.9], [-5, 1.62, 1.9], [shell, panes]);
assert.equal(pier?.object, shell, "Full masonry pier between the two map-room bays");
for (const z of [2.54, 3.02, 3.65, 4.46]) {
  const chart = sight([-6.5, 1.72, z], [-4.9, 1.72, z], [shell, interior]);
  assert.equal(chart?.object, interior, "Real plotting surface behind the glass");
  assert(chart.point.x < sweep.left.min.x - .20 && chart.point.x > -5.6,
    "Chart sits inside the studio and away from the folding facade");
}
const throughFacade=[0,1.83,9.5], nearDesk=[1.15,1.91,2.38];
const branchMeshes=Object.entries(stats.draftingTable.branchesXZ).map(([id,[x,z]])=>{
  const branch=node(id);
  assert.ok(draftingBox.containsBox(new Box3().setFromObject(branch,true)));
  const paper = sight([x,1.52,z],[x,tableTop,z],[interior]);
  assert.ok(paper && paper.point.y > tableTop+.10 && paper.point.y < tableTop+.15);
  const touch=[x,paper.point.y+.029,z];
  for(const eye of [throughFacade,nearDesk]) {
    const hit=sight(eye,touch,[branch,interior,node("Aether_Architecture")]);
    assert.equal(hit?.object,branch,`Visible branch from ${eye}`);
  }
  return branch;
});
assert(!new Box3().setFromObject(branchMeshes[0],true)
  .intersectsBox(new Box3().setFromObject(branchMeshes[1],true)),
  "Each model branch needs an independent hit surface");
const clamp = node("Aether_MetalDetails");
const trimPosition=clamp.geometry.getAttribute("position");
const fixturePoints=[];
for(let i=0;i<trimPosition.count;i++){
  const point=new Vector3().fromBufferAttribute(trimPosition,i).applyMatrix4(clamp.matrixWorld);
  if(point.x>-.75 && point.x<.15 && point.y>.90 && point.y<2.20 && point.z>.82 && point.z<1.52)
    fixturePoints.push(point);
}
assert(fixturePoints.length>110,"Actual clamp, links and shade are present");
const fixtureBox=new Box3().setFromPoints(fixturePoints);
assert(draftingBox.containsBox(fixtureBox),"Fixture stays inside the drafting reservation");
assert(fixtureBox.min.x + 3.35 > 2.65,"Clamp clears the full west aisle to its nearest plinth");
assert(fixtureBox.min.y<1.035 && fixtureBox.max.y>1.98, "A real clamp and arm span");
const bolt=sight([-.55,1.32,1.19],[-.55,tableTop,1.19],[clamp]);
assert.ok(bolt && bolt.point.y>tableTop+.11 && bolt.point.y<1.35);
const lens=sight([-.12,1.44,1.12],stats.draftingTable.lampLens,[node("Aether_CeilingLights")]);
assert.ok(lens && lens.point.distanceTo(new Vector3(...stats.draftingTable.lampLens))<.003,
  "Warm emitter stays inside its separately modeled reflector");
const tableTint=[];
const {position,color}=interior.geometry.attributes;
for(let i=0;i<position.count;i++){
  const {x,y,z}=new Vector3().fromBufferAttribute(position,i).applyMatrix4(interior.matrixWorld);
  if(Math.abs(y-tableTop)>.001 || Math.abs(x)>.58)continue;
  tableTint.push({x,z,red:color.getX(i)});
}
const maxRed=(points)=>Math.max(...points.map(({red})=>red));
assert(maxRed(tableTint.filter(({z})=> z>.7 && z<1.65)) >
  maxRed(tableTint.filter(({z})=> z<.2)) + .12,"Table light pool stays local");
assert.equal(interior.material.emissiveIntensity * interior.material.emissive.getHex(),0,
  "Tabletop must stay matte and non-emissive");
assert(2.75-draftingBox.max.z>1.0,"Drafting work clears the animated door sweep in depth");
Object.assign(stats, {
  bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex"),
  triangles, primitives, vertexCount, exportedBounds: serialBox(closedBounds),
  exportedAnchors: actualAnchors, animationNames: gltf.animations.map((a) => a.name),
  animationDurationSeconds: +clip.duration.toFixed(5), animationTracks: clip.tracks.map((t) => t.name),
  doorSweepMetres: { left: serialBox(sweep.left), right: serialBox(sweep.right), openClearWidth: +openClearWidth.toFixed(4), poses: poseBounds },
  paletteRoundTrip: { attribute: "COLOR_0", allMeshPrimitivesRetained: true, uniqueColors: colors.size, maximumLinearError: Math.max(...Object.values(paletteChecks)), perColorError: paletteChecks },
  integrity: { loader: "Three GLTFLoader + MeshoptDecoder", hierarchyRetained: true, anchorsRetained: true, clipRetained: true, screenNormal: rounded(displayNormal.toArray()), checkedDoorFrames: 67 },
});
await writeFile(statsFile, JSON.stringify(stats, null, 2) + "\n");
const assetUrl = `/models/islands/made-aether.glb?v=${stats.sha256.slice(0, 16)}`;
await writeFile(new URL("../app/lib/made-aether-asset.mjs", import.meta.url),
  `// Generated by scripts/build-made-studio.mjs from the verified GLB.\nexport const aetherAsset = ${JSON.stringify(assetUrl)};\n`);
console.log(JSON.stringify({ asset: stats.asset, triangles, bytes: bytes.length, bounds: stats.exportedBounds, animation: clip.name,
  seconds: clip.duration, paletteColors: colors.size, doorSweep: stats.doorSweepMetres, anchors: actualAnchors }, null, 2));
