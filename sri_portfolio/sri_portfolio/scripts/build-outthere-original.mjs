// Pack a clean Blender build; optional output keeps preview candidates isolated.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  dedup,
  meshopt,
  prune,
  unpartition,
  weld,
} from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import { resolve, join } from "node:path";
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../", import.meta.url));
const output = resolve(
  process.env.TRAIL_ORIGINAL_OUTPUT ||
    join(app, "asset-src/authored/trail-original/generated"),
);
await mkdir(output, { recursive: true });
if (process.argv.includes("--build-source")) {
  const build = spawnSync(
    "blender",
    [
      "-b",
      "--factory-startup",
      "--python-exit-code",
      "1",
      "--python",
      "scripts/blender/build_outthere_original.py",
    ],
    {
      cwd: app,
      env: { ...process.env, TRAIL_ORIGINAL_OUTPUT: output },
      stdio: "inherit",
    },
  );
  if (build.status !== 0) throw new Error("Original trail source build failed");
}
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
    "meshopt.decoder": MeshoptDecoder,
  });
const model = await io.read(join(output, "trail-original-raw.glb"));
await model.transform(
  weld(),
  dedup(),
  prune({ keepLeaves: true, keepAttributes: true }),
  meshopt({
    encoder: MeshoptEncoder,
    level: "medium",
    quantizePosition: 16,
    quantizeColor: 12,
    quantizeNormal: 12,
  }),
  unpartition(),
);
await io.write(join(output, "trail-original.glb"), model);
console.log(join(output, "trail-original.glb"));
