import assert from "node:assert/strict";
import test from "node:test";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {DoubleSide, Raycaster, Vector3} from "three";
import wardrobe from "../app/lib/plate-resident-sources.json" with {type:"json"};
import {residentVisits} from "../app/lib/resident-visits.mjs";
import {sampleCourier,exchangeHandle, exchangeStage, exchangeStages, exchangeView, projectExchange} from "../app/lib/foundry-project-exchange.mjs";
import {projectExchangeSource, projectExchangePanorama} from "../app/lib/foundry-project-exchange-source.mjs";
import {madeCampus} from "../app/lib/made-campus-data.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";

const [near,far,campus] = await Promise.all([projectExchangeSource,projectExchangePanorama,madeCampus.source]
  .map(path=>shippedModel(path.split("?")[0])));
const stats = JSON.parse(await readFile(new URL("../asset-src/stats/made-campus.json",import.meta.url)));
const {center, yaw, enclosure} = projectExchange;
near.scene.position.set(...center);
near.scene.rotation.y = yaw;
near.scene.updateMatrixWorld(true);
function meshes(root) {
  const ms=[];
  root.traverse(m=>{if(m.isMesh){m.material.side=DoubleSide;ms.push(m)}});
  return ms;
}
const working=meshes(near.scene), remote=meshes(far.scene), campusMeshes=meshes(campus.scene);
const paving=campusMeshes.filter(m=>stats.renderedPaving.some(p=>p.name===m.name)||m.name==="Made_FilmPlazaPaving");
const workers=[];
for (const [n,placement] of [[10,residentVisits["meet-calibrator"]],[11,sampleCourier]]) {
  const {scene}=await shippedModel(wardrobe["foundry/"+n].split("?")[0],{geometryOnly:true});
  scene.position.fromArray(placement.feet);
  scene.rotation.y=placement.facing;
  near.scene.add(scene);
  near.scene.updateMatrixWorld(true);
  workers.push(...meshes(scene));
}
function down(x,z,parts,from=4) {
  return new Raycaster(new Vector3(x,from,z),new Vector3(0,-1,0)).intersectObjects(parts,false)[0]?.point.y;
}
function overlap(a,b) {
  for (const poly of [a,b]) for (let i=0;i<poly.length;i++) {
    const [x,z]=poly[i],[xx,zz]=poly[(i+1)%poly.length],dx=z-zz,dz=xx-x;
    const projected=p=>p.map(([px,pz])=>px*dx+pz*dz);
    const u=projected(a),v=projected(b);
    if(Math.min(Math.max(...u),Math.max(...v))<=Math.max(Math.min(...u),Math.min(...v))+.00001)return false;
  }
  return true;
}

test("the real near and distant exchange are bounded and all four decoded controls pivot independently",()=>{
  const count=ms=>ms.reduce((sum,m)=>sum+m.geometry.index.count/3,0);
  assert.equal(working.length,7);
  assert(workers.some(m=>m.name.startsWith("Costume_foundry-10")) && workers.some(m=>m.name.startsWith("Implement_foundry-11")));assert(count(working)<8900);
  assert.equal(remote.length,1);assert(count(remote)<2800);
  for (const [model,src,max] of [[near,projectExchangeSource,108000],[far,projectExchangePanorama,33000]]) {
    assert(model.bytes.length<max);
    assert(src.endsWith(createHash("sha256").update(model.bytes).digest("hex").slice(0,16)));
  }
  for(const m of [...working,...remote])assert(m.geometry.hasAttribute("color"));
  for(const name of ["IntakePlug","TimingArm","ReviewKey","ProofCards"]) {
    const part=near.scene.getObjectByName("ProjectExchange_"+name);
    assert(part && !part.isMesh && part.children.some(c=>c.isMesh),name);
  }
});

test("all structure above the walking surface stays inside the surveyed bay and outside every paved corridor",()=>{
  const xmin=Math.min(...enclosure.map(([x])=>x)),xmax=Math.max(...enclosure.map(([x])=>x));
  const zmin=Math.min(...enclosure.map(([,z])=>z)),zmax=Math.max(...enclosure.map(([,z])=>z));
  const q=new Vector3();
  for(const m of [...working,...workers]) {
    const positions=m.geometry.attributes.position;
    for(let i=0;i<positions.count;i++) {
      q.fromBufferAttribute(positions,i).applyMatrix4(m.matrixWorld);
      if(q.y<center[1]+.027)continue;
      assert(q.x>=xmin&&q.x<=xmax&&q.z>=zmin&&q.z<=zmax,`${m.name} leaves its bay: ${q.toArray()}`);
    }
  }
  assert(stats.renderedPaving.length>=28&&stats.footprints.length>=42);
  for(const route of stats.renderedPaving)for(const path of route.segments)
    assert(!overlap(enclosure,path),route.name+" path");
  for(const prop of stats.footprints)assert(!overlap(enclosure,prop.polygon),prop.name);
  const plants=campusMeshes.filter(m=>/Made_Garden(Groundcover|WoodyShrubs|FlowerDrifts)_/.test(m.name));
  for(let x=21.55;x<=25.8;x+=.16)for(let z=.05;z<=3.85;z+=.16) {
    assert.equal(down(x,z,plants,5),undefined,`plant enters entrance at ${x},${z}`);
    assert(Math.abs(down(x,z,working,2.234)-2.218)<.006,"actual continuous apron top");
  }
  for(const view of [exchangeView,exchangeView.portrait]) {
    const [x,eye,z]=view.position;
    for(const dx of [-.23,0,.23])for(const dz of [-.23,0,.23])
      assert(Math.abs(eye-down(x+dx,z+dz,paving,eye)-1.67)<.043,"lens stands on exported paving");
  }
  // Across every strip of its entire 3.9-metre public mouth, the apron meets
  // the existing paved edge with a step below 2 cm.
  for(let z=.026;z<=3.895;z+=.11) {
    const apron=down(21.37,z,working,2.3),ring=down(21.28,z,paving);
    assert(Math.abs(apron-ring)<.02,`edge at z=${z}`);
  }
});

test("public project examples and physically reachable outcomes agree, including the unsupported wording",()=>{
  for (const [stage,x,next] of [
    ["intake",-1.9,"editing"],["editing",-.23,"more"],["more",.20,"review"],
    ["editing",.36,"review"],["review",2.10,"held"],["review",1.51,"passed"],
    ["held",1.55,"passed"],["passed",-1.8,"intake"],
  ]) {
    assert.equal(exchangeHandle(stage,{x,y:1.7,z:-.16}),next);
    assert(exchangeStage(stage).actions.some(([id])=>id===next));
    assert.equal(exchangeHandle(stage,{x,y:3.4,z:-.16}),null,"the roof only opens the street");
  }
  assert.deepEqual([...new Set(Object.values(exchangeStages).map(s=>s.project))],["soda","gitcue","agentex"]);
  assert.equal(exchangeStage("unrecognized"),exchangeStages.intake);
  assert(exchangeStages.editing.drum>exchangeStages.more.drum);
  assert(exchangeStages.passed.key>exchangeStages.held.key);
  assert.match(exchangeStages.review.description,/sample/);
  assert.match(exchangeStages.held.description,/no evidence/);
});

test("both actual street eyes can read the three fired project nameplates around the cantilever braces",()=>{
  const cabinets=working.filter(m=>m.name==="ProjectExchange_Structure"||m.name==="ProjectExchange_Fittings");
  for(const view of [exchangeView,exchangeView.portrait]) {
    const eye=new Vector3(...view.position);
    for(const cx of [-1.80,0,1.80])for(let dx=-.27;dx<=.271;dx+=.035) {
      const label=near.scene.localToWorld(new Vector3(cx+dx,2.494,-.492));
      const cast=new Raycaster(eye,label.clone().sub(eye).normalize());
      const hit=cast.intersectObjects(cabinets,false)[0];
      assert(hit && hit.distance>=eye.distanceTo(label)-.014,`nameplate is occluded at ${cx},${dx}`);
    }
  }
});
