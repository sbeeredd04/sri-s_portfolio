// Run from the app root. The editor gets the exact meshes shipped to Three,
// minus transport compression. Nothing in public/tide is rewritten.
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize } from "@gltf-transform/functions";
import * as T from "three";
import { MeshoptDecoder } from "meshoptimizer";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { islands } from "../../../app/lib/tide-survey.mjs";
import { walkingRise } from "../../../app/lib/tide-grade.mjs";
import { paths } from "../../../app/lib/tide-paths.mjs";
import { paving } from "../../../app/lib/tide-plan.mjs";

const dir = process.argv[2];
if (!dir) throw new Error("Supply an output directory");
await mkdir(dir, { recursive: true });
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const parts = [
  { id: "bay" },
  { id: "gardens" },
  ...islands,
  ...islands.map((i) => ({ ...i, id: i.id + "-quarter" })),
];
for (const { id } of parts) {
  const doc = await io.read("public/tide/" + id + ".glb");
  await doc.transform(dequantize());
  for (const tex of doc.getRoot().listTextures()) {
    tex
      .setImage(await sharp(tex.getImage()).png().toBuffer())
      .setMimeType("image/png")
      .setURI("");
  }
  for (const ext of doc.getRoot().listExtensionsUsed())
    if (ext.extensionName.startsWith("EXT_")) ext.dispose();
  await io.write(join(dir, id + ".glb"), doc);
}

// Expand only for the offline bake. Instance transforms and mitered board
// corners come straight from the renderer. Leave light halos and mirrors out.
const doc = new Document(),
  scene = doc.createScene(),
  buffer = doc.createBuffer();
const deck = paths(
  [1, 2, 3].map(() => new T.Texture()),
  false,
  walkingRise,
);
for (const [i, object] of deck.group.children.entries()) {
  if (object.isReflector || object.material === deck.pool) continue;
  const a = object.geometry,
    points = [],
    indices = [],
    uv = [],
    mat = new T.Matrix4(),
    v = new T.Vector3();
  for (let k = 0; k < object.count; k++) {
    if (object.isInstancedMesh) object.getMatrixAt(k, mat);
    const start = points.length / 3;
    for (let j = 0; j < a.attributes.position.count; j++)
      points.push(
        ...v
          .fromBufferAttribute(a.attributes.position, j)
          .applyMatrix4(mat)
          .toArray(),
      );
    for (const index of a.index.array) indices.push(start + index);
    if (a.attributes.uv) uv.push(...a.attributes.uv.array);
  }
  const data = (type, array) =>
    doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const name = i === 0 ? "Promenade" : "Pier " + i;
  const prim = doc
    .createPrimitive()
    .setAttribute("POSITION", data("VEC3", new Float32Array(points)))
    .setIndices(data("SCALAR", new Uint32Array(indices)))
    .setMaterial(
      doc
        .createMaterial(name)
        .setBaseColorFactor([...object.material.color.toArray(), 1]),
    );
  if (uv.length)
    prim.setAttribute("TEXCOORD_0", data("VEC2", new Float32Array(uv)));
  scene.addChild(
    doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)),
  );
}
await io.write(join(dir, "promenade.glb"), doc);
await writeFile(
  join(dir, "survey.json"),
  JSON.stringify({ parts: [...parts, { id: "promenade" }], paving }),
);
