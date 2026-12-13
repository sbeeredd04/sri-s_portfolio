import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../", import.meta.url));
const scratch = await mkdtemp(path.join(tmpdir(), "station-residents-"));
const atlas = path.join(scratch, "atlas"), models = path.join(scratch, "models");
const workwear = process.argv.includes("--foundry-workwear");
const papermaker = process.argv.includes("--papermaker");
const selected = workwear ? "foundry-10,foundry-15" : papermaker ? "fieldnotes-10" : "";
const blend = path.resolve(app, workwear ? "../../research/foundry-receiving-quay/Foundry workwear.blend"
  : papermaker ? "../../research/field-station-2026-11-24/Fieldnotes Papermaker.blend"
  : "../../research/field-station-2026-11-24/Resident Wardrobe.blend");
try {
  execFileSync("python3", ["scripts/blender/residents/build_atlases.py", atlas], {cwd:app, stdio:"inherit"});
  execFileSync(process.env.BLENDER_BIN || "blender", ["-b", "-t", "2", "--disable-autoexec",
    "--python-exit-code", "1", "--python", "scripts/blender/residents/build.py", "--",
    "--atlas", atlas, "--models", models, "--blend", blend,...(selected ? ["--only",selected] : [])], {cwd:app, stdio:"inherit"});
  execFileSync(process.execPath, ["scripts/pack-plate-residents.mjs", models,...(selected ? ["--partial"] : [])], {cwd:app, stdio:"inherit"});
} finally {
  await rm(scratch, {recursive:true, force:true});
}
