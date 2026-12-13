import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { Box3, Raycaster, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";

const catalog = JSON.parse(await readFile(new URL("../public/models/CATALOG.json", import.meta.url), "utf8"));
const source = "scripts/blender/build_field_station_furnishings.py";
const envelopes = {
  "bench-wooden": [1.17, .9, .51],
  "street-lamp": [.71, 3.88, .39],
  "picnic-table": [2.25, .76, 3.03],
  "trash-can": [.78, .91, .56],
  "fire-hydrant": [.27, .81, .30],
  fern: [.999, .44, .91],
  "plant-leafy": [.71, .85, .67],
  "plant-tall": [.59, 1.35, .64],
  "tree-small-broadleaf": [3, 4.63, 4.29],
  "tree-broadleaf": [24.3, 19.7, 19.5],
  "tree-fir": [6.6, 18.85, 6.47],
  "tree-pine-dense": [4.24, 5.65, 4.30],
};
const scenes = new Map();
for (const [name, limits] of Object.entries(envelopes)) {
  const url = `models/${name}.glb`;
  const {scene} = await shippedModel(`/${url}`);
  scenes.set(name, scene);
  test(`${name} keeps the reserved metre footprint with original vertex-painted geometry`, () => {
    const entries = [...catalog.models, ...catalog.sculpted].filter(({file}) => file === url);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].source, source);
    const bounds = new Box3().setFromObject(scene, true);
    assert(bounds.min.y > -.06 && bounds.min.y < .03);
    const sizes = bounds.getSize(new Vector3()).toArray();
    assert(sizes.every((value,i) => value <= limits[i] && value > limits[i]*.65));
    scene.traverse((node) => {
      if (!node.isMesh) return;
      assert(node.geometry.attributes.color && node.material.vertexColors);
      assert(!node.material.map && !node.material.normalMap && !node.material.roughnessMap);
    });
  });
}

const down = (scene, point) =>
  new Raycaster(new Vector3(...point),new Vector3(0,-1,0)).intersectObject(scene,true)[0]?.point.y;

test("the redwood bench faces its approach and its entire sitting surface meets the design datum", () => {
  const scene = scenes.get("bench-wooden");
  for (const x of [-.51,0,.51]) {
    for (const z of [-.145,-.053,.039,.131]) {
      const y=down(scene,[x,.60,z]);
      assert(Math.abs(y-.468) < .012);
    }
    assert(down(scene,[x,1,-.20]) > .77, "back support is behind the seat");
  }
});

test("the enameled picnic table and the opal mast expose working planes without changing materials in use", () => {
  const table=scenes.get("picnic-table");
  assert(Math.abs(down(table,[0,1,0])-.746)<.004);
  for(const z of [-1.198,1.198])
    assert(Math.abs(down(table,[.3,1,z])-.472)<.007);
  const lamp=scenes.get("street-lamp");
  const lenses=lamp.getObjectByName("street-lamp-lenses");
  assert(lenses.material.name.includes("Bulb"),"glow selector recognises only the emitter");
  assert(!lamp.getObjectByName("street-lamp").material.name.match(/bulb|glass/i));
  assert(new Box3().setFromObject(lenses,true).min.y>3.10);
});
