import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Color, Raycaster, Vector3 } from "three";
import { homeSite } from "../app/lib/home-site.mjs";
import { printmakerStance, printmakerStroke } from "../app/lib/home-printmaker.mjs";
import { homePrintmakerSource } from "../app/lib/home-printmaker-source.mjs";
import { authoredModel, shippedModel } from "./helpers/authored-model.mjs";

test("the original low-tier printmaker holds a real sheet on the decoded desk through a full pull", async () => {
  const [path, version] = homePrintmakerSource.split("?v=");
  const { scene, bytes } = await shippedModel(path);
  assert.equal(createHash("sha256").update(bytes).digest("hex").slice(0, 16), version);
  const meshes = [];
  scene.traverse(node => { if (node.isMesh) meshes.push(node); });
  assert.equal(meshes.length, 1);
  const [worker] = meshes;
  assert.ok(worker.geometry.index.count / 3 < 3800 && bytes.length < 48000);
  const { scene: home } = await authoredModel("home-architecture");
  const shell = home.getObjectByName("Rowhouse_04_Shell");
  scene.position.fromArray(printmakerStance);
  scene.updateMatrixWorld(true);
  const point = new Vector3();
  const colors = worker.geometry.getAttribute("color");
  const vertexColor = new Color();
  function vertices(hex) {
    const expected = new Color(hex);
    const result = [];
    for (let i = 0; i < colors.count; i++) {
      vertexColor.fromBufferAttribute(colors, i);
      if (Math.max(...vertexColor.toArray().map((v,k) => Math.abs(v - expected.toArray()[k]))) < .003) {
        result.push(worker.localToWorld(worker.getVertexPosition(i, point)).clone());
      }
    }
    assert.ok(result.length, hex);
    return result;
  }
  function support(vertex) {
    const ray = new Raycaster(vertex.clone().add(new Vector3(0,.04,0)),new Vector3(0,-1,0),0,.09);
    const [hit] = ray.intersectObject(shell);
    assert.ok(hit, "surface beneath the authored contact");
    return hit.point.y;
  }
  const low = pts => Math.min(...pts.map(p => p.y));
  const soles = vertices("#543e38").filter(p=>p.y < printmakerStance[1]+.005);
  assert.ok(soles.length > 12);
  for (const sole of soles) assert.ok(Math.abs(sole.y-support(sole)) < .004);
  const sheet = vertices("#d9ceb2");
  const bottom = low(sheet);
  for (const corner of sheet.filter(p => p.y < bottom+.001))
    assert.ok(Math.abs(corner.y-support(corner)) < .005, "test sheet rests flat on counter");
  const anchor = homeSite.anchors.Home_PhotoCounterWorkingProof;
  const lo = axis => Math.min(...sheet.map(p=>p[axis]));
  const hi = axis => Math.max(...sheet.map(p=>p[axis]));
  assert.ok(Math.abs((lo("x")+hi("x"))/2-anchor[0])<.002 && Math.abs((lo("z")+hi("z"))/2-anchor[2])<.002);
  const fingertips = () => vertices("#bb815f").filter(p=>p.x < anchor[0]-.10 && p.z > anchor[2]);
  const palmStart = low(fingertips());
  const bladeZ = [];
  for (const seconds of [0,1.1,2.2,3.55,4.35,6]) {
    worker.morphTargetInfluences[0]=printmakerStroke(seconds);
    const edge=vertices("#384b4c");
    assert.ok(edge.every(p=>p.x>=lo("x") && p.x<=hi("x") && p.z>=lo("z") && p.z<=hi("z")));
    assert.ok(Math.abs(low(edge)-hi("y"))<.004, "rubber edge rides the paper");
    assert.ok(Math.abs(low(fingertips())-palmStart)<.0001 && Math.abs(palmStart-hi("y"))<.004,
      "the other hand holds the sheet down while the blade travels");
    bladeZ.push(edge[0].z);
  }
  assert.ok(Math.abs(bladeZ[2]-bladeZ[0]-.178)<.001);
  assert.equal(bladeZ[2],bladeZ[3]);
  assert.equal(bladeZ[0],bladeZ[5]);
});
