import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Raycaster, Vector3 } from "three";
import { authoredModel } from "./helpers/authored-model.mjs";
import { homeSite } from "../app/lib/home-site.mjs";
import { eastLandingView,eastTableView } from "../app/lib/home-east-junction.mjs";

const {scene}=await authoredModel("home-architecture");
scene.updateMatrixWorld(true);
const house=scene.getObjectByName("Rowhouse_09_Root");
const shell=scene.getObjectByName("Rowhouse_09_Shell");
const pivot=scene.getObjectByName("East_Junction_Pivot");
const machine=scene.getObjectByName("East_Junction_Carriage");
const base=house.getWorldPosition(new Vector3());
const down=new Vector3(0,-1,0);
shell.material.side=DoubleSide;
machine.material.side=DoubleSide;
function tread(x,y,z,at) {
  return new Raycaster(base.clone().add(new Vector3(x,y,z)),down,0,.4).intersectObject(at)[0]?.point.y-base.y;
}

test("axles meet the rails on a flush, supported rigid service table in both alignments",()=>{
  assert.equal(machine.parent,pivot);
  assert.equal(pivot.parent,house);
  for (const turn of [0,Math.PI/2]) {
    pivot.rotation.y=turn;
    scene.updateMatrixWorld(true);
    // The deck rails line up with the fixed feeder rails in both orientations.
    const a=3.23, b=3.74;
    const deck=tread(turn?a:.67,1.4,turn?.67:a,machine);
    const rail=tread(turn?b:.67,1.4,turn?.67:b,shell);
    assert.ok(Math.abs(deck-1.103)<.007 && Math.abs(deck-rail)<.008);
  }
  pivot.rotation.y=0;
  scene.updateMatrixWorld(true);
  for(const x of [-.67,.67]) for(const z of [-1.44,1.44]) {
    const origin=base.clone().add(new Vector3(x,1.103,z));
    // Machined wheel treads touch the upper face of the table rail.
    const crest=new Raycaster(origin.clone().addScaledVector(down,.025),down.clone().negate(),0,.08)
      .intersectObject(machine).map(hit=>hit.point.y-base.y);
    assert.ok(crest.filter(y=>Math.abs(y-1.103)<.008).length>=2);
  }
  for (const [x,z] of [[-.12,1.72],[.13,1.72]]) {
    const hits=new Raycaster(base.clone().add(new Vector3(x,1.762,z)),down,0,.06).intersectObject(machine);
    assert.ok(hits.some(hit=>Math.abs(hit.point.y-base.y-1.753)<.005),"operator boot sole meets the open platform");
  }
});

test("the rotating vehicle has an uninterrupted physical sweep clear of masonry and every public walkway",()=>{
  // The decoded car and deck fit within the 3.47 m circular pit. Wall,
  // pillars and fixed tracks beyond the pit stay outside the swept cylinder.
  const p=new Vector3();
  const lower=[];
  const pos=shell.geometry.attributes.position;
  for(let i=0;i<pos.count;i++) {
    p.fromBufferAttribute(pos,i);house.worldToLocal(shell.localToWorld(p));
    if(p.y>1.07 && p.y<4.29)lower.push(Math.hypot(p.x,p.z));
  }
  assert.ok(Math.min(...lower)>3.455);
  const central=new Vector3(base.x,0,base.z);
  for(const s of homeSite.walks){
    for(let i=1;i<s.points.length;i++){
      const a=new Vector3(s.points[i-1][0],0,s.points[i-1][2]);
      const b=new Vector3(s.points[i][0],0,s.points[i][2]);
      const ab=b.clone().sub(a);
      const frac=Math.max(0,Math.min(1,central.clone().sub(a).dot(ab)/ab.lengthSq()));
      assert.ok(a.addScaledVector(ab,frac).distanceTo(central)-s.width/2>3.48,`${s.name} enters the turning pit`);
    }
  }
  for (let i=0;i<=12;i++){
    pivot.rotation.y=i*Math.PI/24;scene.updateMatrixWorld(true);
    const bounds=new Box3().setFromObject(machine,true);
    assert.ok(bounds.min.y-base.y>.922 && bounds.max.y-base.y<4.004);
    const vertices=machine.geometry.attributes.position;
    let radius=0;
    for(let j=0;j<vertices.count;j++){
      p.fromBufferAttribute(vertices,j);house.worldToLocal(machine.localToWorld(p));
      radius=Math.max(radius,Math.hypot(p.x,p.z));
    }
    assert.ok(radius<=3.405);
  }
  pivot.rotation.y=0;scene.updateMatrixWorld(true);
});

test("an east ramp visitor can see the real cable car at human eye height through its service portal",()=>{
  for(const [view,name] of [[eastLandingView,"Home_EastLandingWalk"],[eastTableView,"Home_EastAlleyRamp"]]){
    const path=homeSite.walks.find(w=>w.name===name);
    assert.ok(path.points.some(([x,y,z])=>x===view.position[0] && Math.abs(y+1.68-view.position[1])<.0001 && z===view.position[2]));
    assert.equal(view.portrait.position,view.position);
    const origin=new Vector3(...view.position);
    const target=base.clone().add(new Vector3(.98,2.39,.28));
    const probe=new Raycaster(origin,target.clone().sub(origin).normalize());
    const car=probe.intersectObject(machine)[0], facade=probe.intersectObject(shell)[0];
    assert.ok(car && (!facade||car.distance<facade.distance),`${name} has no open sightline to the car`);
  }
});

test("the east portal instrument is backed, carried by the beam, and visible above clear track approaches",()=>{
  const fromEast = new Vector3(-1,0,0);
  const sample = (y,z) => {
    const eye=base.clone().add(new Vector3(5.25,y,z));
    const hits=new Raycaster(eye,fromEast,0,1.75).intersectObject(shell);
    return hits.map(hit=>hit.point.x-base.x);
  };
  const front=sample(3.93,2.43);
  assert.ok(front.some(x=>Math.abs(x-4.51)<.007) && front.some(x=>Math.abs(x-4.16)<.007));
  for(const z of [2.43-.79,2.43+.79]){
    for(const y of [4.49,5.28,6.10,6.34])assert.ok(sample(y,z).length,`instrument hanger is missing at ${y},${z}`);
  }
  const xyz=shell.geometry.attributes.position,p=new Vector3();
  const face=[];
  for(let i=0;i<xyz.count;i++){
    p.fromBufferAttribute(xyz,i);house.worldToLocal(shell.localToWorld(p));
    if(Math.abs(p.x-4.51)<.004 && Math.abs(p.y-3.93)<.53 && Math.abs(p.z-2.43)<1.1)face.push(p.clone());
  }
  assert.ok(face.length>=8);
  assert.ok(Math.min(...face.map(v=>v.z))>1.16,"inset face clears the full width of the aligned car");
  const center=base.clone().add(new Vector3(4.51,3.93,2.43));
  for(const view of [eastLandingView,eastTableView]){
    const eye=new Vector3(...view.position);
    const first=new Raycaster(eye,center.clone().sub(eye).normalize()).intersectObject(shell)[0];
    assert.ok(first && first.point.distanceTo(center)<.012,"view of the instrument face must stay open");
  }
});
