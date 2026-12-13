import assert from "node:assert/strict";
import test from "node:test";
import { Box3, DoubleSide, Raycaster, Vector3 } from "three";
import { foundryRunFloorPanorama, foundryRunFloorSource } from "../app/lib/foundry-run-floor-source.mjs";
import { gaugeFloor, floorRun, floorPose, nextFloorStage } from "../app/lib/foundry-run-floor.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const [full,far,campus] = await Promise.all([foundryRunFloorSource,foundryRunFloorPanorama,madeCampus.source]
  .map(src=>shippedModel(src.split("?")[0])));
const meshes=model=>{const result=[];model.scene.traverse(o=>{if(o.isMesh){o.material.side=DoubleSide;result.push(o)}});return result};
const working=meshes(full),distant=meshes(far),planting=meshes(campus).filter(m=>/^Made_Garden(Groundcover|FlowerDrifts|WoodyShrubs)_/.test(m.name));
const shell=full.scene.getObjectByName("GaugeHall_Structure");
function down(x,z,list,y=4.28) {
  return new Raycaster(new Vector3(x,y,z),new Vector3(0,-1,0)).intersectObjects(list,false)[0];
}

test("every published crane action has a bounded result and human review precedes release",()=>{
  let state="choose";
  assert.equal(nextFloorStage(state,"release"),state);
  for(const next of ["load-three","review-three"])state=nextFloorStage(state,next);
  assert.match(floorRun(state).description,/72 of 60/);
  assert.equal(nextFloorStage(state,"release"),"review-three");
  for (const next of ["revise","review-two","release"]) state=nextFloorStage(state,next);
  assert.equal(state,"release");
  assert.match(floorRun(state).description,/18 minutes/);
  state="choose";
  for(const next of ["load-two","review-two","release","choose"])state=nextFloorStage(state,next);
  assert.equal(state,"choose");
  for(const t of [0,4,6.1,10,15,18.95]) {
    const a=floorPose(null,t,false);
    assert(a.carriage>=-2.52&&a.carriage<=2.06&&a.reach>=0&&a.reach<=1);
  }
  assert.deepEqual(floorPose("review-three",0,true),floorPose("review-three",120,true));
  assert(floorPose("release",0,true).carriage>floorPose("review-three",0,true).carriage);
});

test("working instrument and single-draw skyline fit their independent geometry and transfer budgets",()=>{
  const triangles=parts=>parts.reduce((sum,o)=>sum+(o.geometry.index?.count??o.geometry.attributes.position.count)/3,0);
  assert.equal(working.length,7);
  assert.equal(distant.length,1);assert(triangles(distant)<1600);
  assert(triangles(working)<16000);
  assert(full.bytes.byteLength<170000&&far.bytes.byteLength<24000);
  for(const m of [...working,...distant])assert(m.geometry.hasAttribute("color"));
  const nearBox=new Box3().setFromObject(shell,true), farBox=new Box3().setFromObject(distant[0],true);
  assert(Math.abs(nearBox.max.y-farBox.max.y)<.02);
  assert(Math.abs(nearBox.max.x-farBox.max.x)<.02);
});

test("the technician stands on the authored floor, above the full grass cutout, beside the receiving path",()=>{
  const [x,y,z]=gaugeFloor.operator;
  const foot=down(x,z,[shell]);assert(foot&&Math.abs(foot.point.y-y)<.003);
  const ground=campus.scene.getObjectByName("Made_AgentexReceivingApproach");
  assert(Math.abs(down(-1.905,-16.22,[ground]).point.y-2.234)<.009);
  const heights=[-1.87,-1.58,-1.45,-1.34,-1.24,-1.16,-1.02].map(x=>down(x,-16.22,[shell]).point.y);
  assert(heights.every((h,i)=>i===0||h>=heights[i-1]-.002));
  assert(heights.at(-1)-heights[0]<.23);
  assert.deepEqual(gaugeFloor.apron,madeCampus.landscape.gaugeApron);
  for(let px=-1.85;px<1.25;px+=.15)for(let pz=-17.57;pz< -15.27;pz+=.15)
    assert(!down(px,pz,planting),`Plant rises into the equipment deck at ${px},${pz}`);
  const street=campus.scene.getObjectByName("Made_FilmPlazaPaving");
  for (const view of [gaugeFloor.view,gaugeFloor.view.portrait]) {
    const [x,y,z]=view.position;
    assert(Math.abs(y-down(x,z,[street],y).point.y-1.65)<.015);
  }
});

test("low architecture leaves the complete paved studio approach clear",()=>{
  const path=campus.scene.getObjectByName("Made_AgentexReceivingApproach");
  const names=["GaugeHall_Structure","GaugeHall_Machining","GaugeHall_PilotLights"];
  const low=names.map(n=>full.scene.getObjectByName(n));
  for(let z=-18.46;z< -12.03;z+=.14)for(let x=-4.18;x<=-1.89;x+=.11) {
    const p=down(x,z,[path]);
    if(p)assert(!down(x,z,low,p.point.y+2.10),`A public path is obstructed at ${x},${z}`);
  }
});

test("specimen travels in front of the instrument rim and both wheel treads contact their rails",()=>{
  const bogie=new Box3().setFromObject(full.scene.getObjectByName("GaugeHall_Bogie"),true);
  const sample=new Box3().setFromObject(full.scene.getObjectByName("GaugeHall_Specimen"),true);
  // The front face of the graduated gauge and its cursor are 0.40m from the datum.
  for(const box of [bogie,sample])assert(gaugeFloor.trackOffset+box.min.z>.41);
  assert(Math.abs(bogie.min.y+gaugeFloor.wheelLift-.075)<.002);
});
