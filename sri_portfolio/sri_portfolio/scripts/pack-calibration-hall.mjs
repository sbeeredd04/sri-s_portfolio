// Pack the GLB exported by research/foundry-calibration-hall/build-envelope.py.
import { NodeIO, Accessor } from "@gltf-transform/core";
import { BoxGeometry } from "three";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, join, prune, weld, meshopt, simplify, textureCompress } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

// At orbital distance the true mullion sections stay visible. Their 15 mm bevels
// fall below a pixel. Keep each member's original oriented bounding box.
function stripBeamBevels(doc, primitive) {
  const position = primitive.getAttribute("POSITION");
  const lo = position.getMin([]), hi = position.getMax([]);
  const box = new BoxGeometry(...hi.map((value, i) => value - lo[i]));
  box.translate(...hi.map((value, i) => (value + lo[i]) * .5));
  const buffer = position.getBuffer();
  for (const semantic of primitive.listSemantics()) primitive.setAttribute(semantic, null);
  for (const [semantic, attribute] of [["POSITION", box.attributes.position], ["NORMAL", box.attributes.normal]]) {
    primitive.setAttribute(semantic, doc.createAccessor().setType(Accessor.Type.VEC3).setArray(attribute.array).setBuffer(buffer));
  }
  primitive.setIndices(doc.createAccessor().setType(Accessor.Type.SCALAR).setArray(box.index.array).setBuffer(buffer));
  box.dispose();
}

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({"meshopt.encoder": MeshoptEncoder});
const exports = [];
for (const distant of [false,true]) {
  const doc = await io.read(process.argv[2]);
  if (distant) {
    const exterior = /^(Hall slab|Rib substrate|Rib footing|Glazed barrel bay|Glazing above loading portal|Longitudinal glazing bar|Curved glazing mullion|Recessed end-wall glazing|End-wall (concrete sill|vertical mullion|horizontal mullion)|Gauge room (ground slab|back lining|return wall|cornice|upper gallery|floor band|upper window apron|upper lintel|lower apron|lower lintel|corner jamb|recessed pane|glazing cap|continuous sill|door light|door stile|door rail|door hood|work light diffuser)|Pendant diffuser|Loading canopy|Crest handrail|Overhead crane rail|Runway corbel|Runway bracket|Traveling bridge|Trolley bed|Load block cheek|Load hook|Hoist drum|Bolted bedplate|Optical bed (pier|longitudinal rail)|Instrument cradle|Collimator (barrel|front flange)|Honed collimator jacket|Front lens|Gantry knee|Roof receiver)/;
    // Use the continuous rib backing for the distant ceramic face. Individual
    // tile joints and the underlying dark mortar only resolve on the approach.
    const ceramic = doc.createMaterial("Warm ivory fired ceramic - architectural distance")
      .setBaseColorFactor([.76,.70,.59,1]).setRoughnessFactor(.34);
    const bars = /^(End-wall (vertical|horizontal) mullion|Longitudinal glazing bar|Curved glazing mullion|Gauge room|Gantry knee|Crest handrail|Overhead crane rail|Traveling bridge)/;
    const alloy = doc.getRoot().listMaterials().find(material => material.getName() === "Satin machined aluminium");
    alloy?.setBaseColorTexture(null).setBaseColorFactor([.45,.48,.50,1]);
    const squared = new Set();
    const concrete = doc.getRoot().listMaterials().find(material => material.getName() === "Cast concrete foundations");
    for (const node of doc.getRoot().listNodes()) {
      const mesh = node.getMesh(), name = node.getName();
      if (!mesh) continue;
      if (!exterior.test(name)) { node.dispose(); continue; }
      for (const part of mesh.listPrimitives()) {
        if (name.startsWith("Hall slab") && concrete) part.setMaterial(concrete);
        if (name.startsWith("Rib substrate") || part.getMaterial()?.getName() === "Warm ivory fired ceramic") {
          part.setMaterial(ceramic);
        }
      }
      if (bars.test(name) && !squared.has(mesh)) {
        for (const primitive of mesh.listPrimitives()) stripBeamBevels(doc, primitive);
        squared.add(mesh);
      }
    }
  }
  const movingParts = new Set(["CalibrationIndex","GaugeNeedle","GaugeMaster","GaugeSample"]);
  await doc.transform(dedup(), join({filter: node => !movingParts.has(node.getName())}),
    weld(), ...(distant ? [simplify({simplifier: MeshoptSimplifier, ratio:.40, error:.0025})] : []), prune(),
    textureCompress({encoder:sharp,targetFormat:"webp",pattern:/Foundry (turned alloy|bench walnut)/,resize:[256,256],quality:74}),
    meshopt({encoder: MeshoptEncoder, level:"high", quantizePosition:16}));
  const bytes = await io.writeBinary(doc);
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0,16);
  const filename = distant ? "calibration-hall-distant.glb" : "calibration-hall.glb";
  await writeFile(new URL("../public/models/islands/"+filename,import.meta.url),bytes);
  exports.push(`export const ${distant?"hallDistantSource":"hallSource"} = "/models/islands/${filename}?v=${hash}";`);
  console.log(filename,bytes.length,"bytes");
}
await writeFile(new URL("../app/lib/calibration-hall-source.mjs",import.meta.url),exports.join("\n")+"\n");
