import test from "node:test";
import assert from "node:assert/strict";
import {Box3,Mesh,Raycaster,Triangle,Vector3} from "three";
import {shippedModel} from "./helpers/authored-model.mjs";
import {hallBridge,hallCenter,hallDeck,hallViews,hallWalk,hallWalkWidth,landingWalk,landingWalkWidth} from "../app/lib/calibration-hall.mjs";
import {madeCampus} from "../app/lib/made-campus-data.mjs";
import {worldPavingGeometry} from "../app/lib/world-paths.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";
import {quayGeometry} from "../app/lib/calibration-quay.mjs";
import layout from "../app/lib/calibration-landing.json" with {type:"json"};
import {waterLandingSource} from "../app/lib/foundry-water-landing-source.mjs";
const {scene:campus}=await shippedModel(madeCampus.source.split("?")[0],{geometryOnly:true});
const {scene:hall}=await shippedModel("/models/islands/calibration-hall.glb",{geometryOnly:true});
const {scene:gear}=await shippedModel(waterLandingSource.split("?")[0]);
hall.position.set(...hallCenter);hall.updateMatrixWorld(true);
const quay=new Mesh(quayGeometry());
const road=new Mesh(worldPavingGeometry());
road.position.copy(worldPoint("projects",[0,0,0])).multiplyScalar(-1);
road.updateMatrixWorld(true);
const vertical=new Vector3(0,-1,0);
function support(x,y,z,range=3){
  return new Raycaster(new Vector3(x,y,z),vertical,0,range).intersectObjects([quay,hall,gear,campus,road],true)[0];
}

test("the visitor can take the full-width branch from the hall bridge down every water step",()=>{
  for(let i=1;i<landingWalk.length;i++){
    const a=new Vector3(...landingWalk[i-1]),b=new Vector3(...landingWalk[i]);
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    const side=new Vector3(-dz/length,0,dx/length);
    for(let j=0;j<=Math.ceil(length/.08);j++)for(const fraction of [-.50,-.25,0,.25,.50]){
      const foot=a.clone().lerp(b,j/Math.ceil(length/.08)).addScaledVector(side,landingWalkWidth*fraction);
      const hit=support(foot.x,foot.y+2.15,foot.z,2.32);
      assert.ok(hit && Math.abs(hit.point.y-foot.y)<.095,
        `branch ${i} at ${foot.toArray()} is obstructed or unsupported: ${hit?.point.y}`);
    }
  }
  assert.ok(hallBridge.south-hallBridge.north>=3.3);
});

test("the complete bridge deck and clear stair width have continuous stone support",()=>{
  function checkSection(x,north,south,height) {
    for(let section=0;section<=20;section++){
      const z=north+(south-north)*section/20;
      const hit=support(x,height+2.15,z,2.18);
      assert.ok(hit && Math.abs(hit.point.y-height)<.009,
        `bridge or stair cross section at ${x},${z} obstructed or unsupported: ${hit?.point.y}`);
    }
  }
  for(let section=0;section<=20;section++){
    const x=hallBridge.west+.06+(hallBridge.east-hallBridge.west-.12)*section/20;
    checkSection(x,hallBridge.north+.06,hallBridge.south-.06,hallDeck.top);
  }
  const {head,north,going,risers,low}=layout;
  const rise=(hallDeck.top-low)/risers;
  for(let i=0;i<risers;i++){
    const x=head-(risers-i-.5)*going;
    checkSection(x,north+.10,hallDeck.south-.32,low+(i+1)*rise);
  }
});

test("the supplies on the low quay sit at the water edge and both cameras stand below the apron",()=>{
  const metal=gear.getObjectByName("Landing_CastBittsAndSteelwork");
  const staff=gear.getObjectByName("Landing_DatumStaff");
  assert.ok(metal&&staff);
  for(const [x,z] of layout.bollards){
    const base=new Raycaster(new Vector3(x,layout.low+.20,z),vertical,0,.21).intersectObject(metal,true)[0];
    assert.ok(base && base.point.y-layout.low<.065);
    assert.ok(hallDeck.south-z>.3 && hallDeck.south-z<.65);
  }
  const view=hallViews["water-landing"];
  for(const shot of [view,view.portrait]){
    const [x,y,z]=shot.position,hit=support(x,y,z);
    assert.ok(hit && Math.abs(hit.point.y-layout.low)<.008);
    const gauge=new Vector3(layout.staff[0],1.2,layout.staff[1]-.09);
    const eye=new Vector3(x,y,z);
    const touch=new Raycaster(eye,gauge.clone().sub(eye).normalize(),0,eye.distanceTo(gauge)+.05).intersectObjects([quay,hall,gear,campus,road],true)[0];
    assert.equal(touch?.object,staff);
  }
});

test("the campus balustrade ends at the shore post and no rendered structure intrudes across the bridge throat",()=>{
  const b=hallBridge, body=new Box3(
    new Vector3(b.west,b.top+.045,b.north+.056),
    new Vector3(b.east,b.top+2.16,b.south-.056));
  const bounds=new Box3(),tri=new Triangle();
  for(const root of [campus,quay,gear,hall,road])root.traverse(node=>{
    if(!node.isMesh || !bounds.setFromObject(node).intersectsBox(body))return;
    const {index,attributes:{position}}=node.geometry;
    for(let i=0;i<(index?.count??position.count);i+=3){
      [tri.a,tri.b,tri.c].forEach((v,k)=>v.fromBufferAttribute(position,index?index.getX(i+k):i+k).applyMatrix4(node.matrixWorld));
      assert(!body.intersectsTriangle(tri),node.name+" crosses the clear bridge width");
    }
  });
  const terminal=new Raycaster(new Vector3(b.southRailStart,b.top+1.5,b.south),vertical,0,.6);
  assert(terminal.intersectObject(campus).some(h=>h.object.name.startsWith("Made_PromenadeBalustrade")));
});

test("the bridge girders sit on the bearings, meet the soffit and are visible from the low landing",()=>{
  const b=hallBridge,girders=gear.getObjectByName("Landing_BridgePlateGirders"),seats=gear.getObjectByName("Landing_BridgeBearingSeats");
  for(const z of [b.north+b.girderInset,b.south-b.girderInset]){
    for(const x of [b.westBearing,b.eastBearing]){
      const y=b.soffit-b.girderDepth;
      const pad=new Raycaster(new Vector3(x,y+.03,z),vertical,0,.15).intersectObject(seats)[0];
      assert(pad && Math.abs(pad.point.y-(y-.038))<.002);
    }
    const mid=(b.westBearing+b.eastBearing)/2;
    const flange=new Raycaster(new Vector3(mid,b.soffit+.1,z),vertical,0,.2).intersectObject(girders)[0];
    assert(flange && Math.abs(flange.point.y-b.soffit)<.002);
  }
  for(const view of [hallViews["bridge-bearing"],hallViews["bridge-bearing"].portrait]){
    const eye=new Vector3(...view.position),aim=new Vector3(...view.target);
    const foot=support(eye.x,eye.y,eye.z);
    assert(foot && Math.abs(eye.y-foot.point.y-1.68)<.02);
    const first=new Raycaster(eye,aim.clone().sub(eye).normalize(),0,7).intersectObjects([campus,hall,gear,quay,road],true)[0];
    assert(first && first.object===girders,"visible girder from the stone landing");
  }
});

test("the quay garden roots enter soil, its stone bears on the terrace and its full crown clears every approach", () => {
  const stone=gear.getObjectByName("Landing_GardenGranite"),plants=gear.getObjectByName("Landing_SeasidePlanting");
  const b=new Box3().setFromObject(stone,true), canopy=new Box3().setFromObject(plants,true);
  assert.ok(Math.abs(b.min.y-hallDeck.top-.0055)<.002);
  const soilY=b.min.y+.30;
  assert.ok(Math.abs(canopy.min.y-soilY)<.009 && canopy.max.y>soilY+.45);
  const down=new Vector3(0,-1,0), p=new Vector3();
  for(const x of [b.min.x+.26,b.getCenter(p).x,b.max.x-.23]){
    for(const z of [b.min.z+.26,b.getCenter(p).z,b.max.z-.25]){
      const soil=new Raycaster(new Vector3(x,soilY+.05,z),down,0,.08).intersectObject(stone,false)[0];
      const ground=new Raycaster(new Vector3(x,b.min.y+.025,z),down,0,.04).intersectObject(quay,false)[0];
      assert.ok(soil && Math.abs(soil.point.y-soilY)<.004,"the visible planter has its own soil bed");
      assert.ok(ground && Math.abs(ground.point.y-b.min.y)<.003,"the granite base meets the quay");
    }
  }
  const garden=b.union(canopy), tri=new Triangle();
  for(const root of [hall,campus,road])root.traverse(o=>{
    if(!o.isMesh || !new Box3().setFromObject(o,true).intersectsBox(garden))return;
    const {index,attributes:{position}}=o.geometry;
    for(let i=0;i<(index?.count??position.count);i+=3){
      [tri.a,tri.b,tri.c].forEach((v,k)=>v.fromBufferAttribute(position,index?index.getX(i+k):i+k).applyMatrix4(o.matrixWorld));
      assert(!garden.intersectsTriangle(tri),"the new garden intersects "+o.name);
    }
  });
  for(const [walk,width] of [[hallWalk,hallWalkWidth],[landingWalk,landingWalkWidth]]){
    for(let i=1;i<walk.length;i++){
      const a=new Vector3(...walk[i-1]),v=new Vector3(...walk[i]).sub(a);
      const steps=Math.ceil(v.length()/.04);
      for(let k=0;k<=steps;k++){
        const foot=a.clone().addScaledVector(v,k/steps);
        foot.y=garden.min.y;
        assert.ok(garden.distanceToPoint(foot)>width/2+.065,"planting keeps the whole path shoulder open");
      }
    }
  }
  // A plant's bounding-box centre can fall between its leaves. Probe actual
  // rendered triangles across the crown and check the first visible surface.
  const leafFaces=[], geom=plants.geometry, index=geom.index, vertices=geom.attributes.position;
  const faces=(index?.count ?? vertices.count)/3;
  for(let i=0;i<faces;i+=Math.ceil(faces/96)){
    const target=new Vector3();
    for(let j=0;j<3;j++){
      p.fromBufferAttribute(vertices,index ? index.getX(i*3+j) : i*3+j);
      target.add(p.applyMatrix4(plants.matrixWorld));
    }
    target.divideScalar(3);
    if(target.y>soilY+.16)leafFaces.push(target);
  }
  assert.ok(leafFaces.length>=12,"sampled actual leaf tips in the upper planting");
  for(const view of [hallViews["calibration-hall"],hallViews["calibration-hall"].portrait]){
    const eye=new Vector3(...view.position);
    let visible=0;
    for(const target of leafFaces){
      const line=target.clone().sub(eye);
      const hit=new Raycaster(eye,line.clone().normalize(),0,line.length()+.02).intersectObjects([gear,hall,campus,quay,road],true)[0];
      if(hit?.object===plants)visible++;
    }
    assert.ok(visible>=leafFaces.length*.5,`${visible}/${leafFaces.length} upper leaf samples visible from ${view.position}`);
  }
});

test("real staggered joints recess behind the lower ashlar and cap beneath the tide staff", () => {
  const x=50.56,face=hallDeck.south;
  const cast=(y) => new Raycaster(new Vector3(x,y,face+.34),new Vector3(0,0,-1),0,.50).intersectObject(quay,false)[0]?.point.z;
  const joint=-1.60+(layout.low-.12+1.60)*5/6;
  const mortar=cast(joint),stone=cast(joint+.10),cap=cast(layout.low-.065);
  assert.ok(Math.abs(mortar-(face-.066))<.004,"vertical joint reveals its concrete backing");
  assert.ok(stone>mortar+.035 && stone<face,"the overhanging face is genuine geometry");
  assert.ok(cap>stone && Math.abs(cap-face)<.004,"the dressed cap overhangs the wet stones");
});
