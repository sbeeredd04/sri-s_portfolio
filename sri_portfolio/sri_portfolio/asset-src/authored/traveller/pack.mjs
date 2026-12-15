import sharp from "sharp";
import { NodeIO } from "@gltf-transform/core";
import {
  KHRTextureTransform,
  EXTTextureWebP,
  ALL_EXTENSIONS,
} from "@gltf-transform/extensions";
import { dedup, prune, weld, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(process.argv[2]);
const transforms = doc.createExtension(KHRTextureTransform);
doc.createExtension(EXTTextureWebP).setRequired(true);
const root = doc.getRoot();
const tints = {
  Brows: [0.18, 0.1, 0.08],
  Lashes: [0.22, 0.14, 0.1],
  Hair: [0.24, 0.19, 0.18],
};
for (const m of root.listMaterials()) {
  const name = m.getName();
  if (tints[name]) m.setBaseColorFactor([...tints[name], 1]);
  if (["Waxed canvas", "Ochre ripstop"].includes(name))
    m.getNormalTextureInfo().setExtension(
      "KHR_texture_transform",
      transforms.createTransform().setScale([16, 16]),
    );
}
for (const t of root.listTextures()) {
  const name = t.getName();
  const width = /portrait|stubble/i.test(name)
    ? 2048
    : /suit/.test(name)
      ? 1024
      : /shoe|eyebrow|eyelash|short|brown_eye/.test(name)
        ? 512
        : 256;
  const img = await sharp(t.getImage())
    .resize({ width, withoutEnlargement: true })
    .webp({
      quality: /normal/.test(name) ? 76 : 89,
      alphaQuality: 82,
      effort: 5,
    })
    .toBuffer();
  t.setImage(img).setMimeType("image/webp");
  console.log(name, img.length);
}
await doc.transform(
  weld(),
  dedup(),
  prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }),
  meshopt({
    encoder: MeshoptEncoder,
    level: "high",
    quantizePosition: 16,
    quantizeTexcoord: 14,
  }),
);
await io.write(process.argv[3], doc);
