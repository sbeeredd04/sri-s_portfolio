import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder, MeshoptSimplifier } from "meshoptimizer";
import { outThereLiveSource } from "../app/lib/out-there-site.mjs";

const publicRoot = new URL("../public/", import.meta.url);
const path = outThereLiveSource.split("?")[0].slice(1);
const source = await readFile(new URL(path, publicRoot));
const revision = createHash("sha256").update(source).digest("hex").slice(0, 16);
await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const { scene } = await loader.parseAsync(
  source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength),
  "",
);
const records = [Buffer.from("OTF1" + revision)];
let triangles = 0;
scene.traverse((tree) => {
  if (!tree.isMesh || !/^(redwood|pine)/.test(tree.name)) return;
  const { position, color } = tree.geometry.attributes;
  const positions = new Float32Array(position.count * 3);
  const palette = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    positions.set(
      [position.getX(i), position.getY(i), position.getZ(i)],
      3 * i,
    );
    palette.set([color.getX(i), color.getY(i), color.getZ(i)], 3 * i);
  }
  const original = tree.geometry.index;
  const indices = Uint32Array.from({ length: original.count }, (_, i) =>
    original.getX(i),
  );
  const [reduced] = MeshoptSimplifier.simplifyWithAttributes(
    indices,
    positions,
    3,
    palette,
    3,
    [0.015, 0.015, 0.015],
    null,
    Math.floor((indices.length * 0.52) / 3) * 3,
    0.012,
    ["Permissive", "PreserveFolds"],
  );
  if (position.count > 65535) throw Error("Forest index exceeds 16 bits");
  const name = Buffer.from(tree.name);
  const header = Buffer.alloc(7);
  header.writeUInt8(name.length);
  header.writeUInt16LE(position.count, 1);
  header.writeUInt32LE(reduced.length, 3);
  records.push(header, name, Buffer.from(Uint16Array.from(reduced).buffer));
  triangles += reduced.length / 3;
});
const payload = gzipSync(Buffer.concat(records), { level: 9 });
await writeFile(
  new URL("models/islands/out-there-forest-overview.idx", publicRoot),
  payload,
);
console.log(revision, triangles, "triangles,", payload.length, "bytes");
