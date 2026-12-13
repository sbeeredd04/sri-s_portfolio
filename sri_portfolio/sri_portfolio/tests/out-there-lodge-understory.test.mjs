import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Triangle, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import residentSources from "../app/lib/plate-resident-sources.json" with {type:"json"};
import { walkingRoutes, worldPavingGeometry } from "../app/lib/world-paths.mjs";
import { worldPoint } from "../app/lib/world-layout.mjs";
import { source as fieldworksSource } from "../app/lib/out-there-fieldworks-source.mjs";
import { source as hollowSource } from "../app/lib/out-there-redwood-hollow-source.mjs";
import { outThereFrame } from "../app/lib/out-there-p11.mjs";
import { outThereLiveSource } from "../app/lib/out-there-site.mjs";
import { surveyFieldworker, surveyLodge, surveyLodgeView } from "../app/lib/out-there-survey-lodge.mjs";
import { surveyLodgeSource } from "../app/lib/out-there-survey-lodge-source.mjs";
import { surveyTrailPlanting } from "../scripts/survey-trail-planting.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const [{roots}, lodge, island, hollow] = await Promise.all([
  surveyTrailPlanting(),
  shippedModel(surveyLodgeSource.split("?")[0], {geometryOnly:true}),
  shippedModel(outThereLiveSource.split("?")[0], {geometryOnly:true}),
  shippedModel(hollowSource.split("?")[0], {geometryOnly:true}),
]);
const crowns = roots.filter(root => root[4] === "sword");
lodge.scene.position.set(...surveyLodge.position);
lodge.scene.rotation.y = surveyLodge.yaw;
lodge.scene.updateMatrixWorld(true);
const plants = lodge.scene.getObjectByName("Trail_RealUnderstory");
const points = plants.geometry.attributes.position;
const terrain = island.scene.getObjectByName("terrain");
terrain.material.side = DoubleSide;
const {unitsPerMetre: k, seaLevel} = outThereFrame;
const upperSoil=[], woody=[];
hollow.scene.traverse(mesh => {
  if (!mesh.isMesh) return;
  if (/MossAndLiverwortHummocks|ContinuousNeedleLitter|GradedEarthShoulders/.test(mesh.name)) {
    mesh.material.side=DoubleSide;
    upperSoil.push(mesh);
  } else if (/BolesAndButtresses|DownedLimbwood|CompactedMineralTread|YoungRedwoodStems|LichenBoulders/.test(mesh.name)) {
    woody.push(mesh);
  }
});
const ray = new Raycaster(new Vector3(), new Vector3(0,-1,0));
const seen = new Map();
function ground(x,z) {
  const key = Math.round(x*100) + "/" + Math.round(z*100);
  if (!seen.has(key)) {
    ray.ray.origin.set(x*k,80,z*k);
    const [hit] = ray.intersectObject(terrain,false);
    assert.ok(hit, "the fern footprint is on land");
    ray.ray.origin.set(x,45,z);
    const surface=ray.intersectObjects(upperSoil,false)[0];
    const bare=(hit.point.y-seaLevel)/k;
    seen.set(key,Math.max(bare,surface?.point.y??bare));
  }
  return seen.get(key);
}

test("the lodge fern banks have soil-rooted crowns and raised, spreading pinnae on both sides of the approach", async () => {
  const [, , approachZ] = surveyLodge.position;
  assert.ok(crowns.filter(root => root[2] < approachZ).length >= 3);
  assert.ok(crowns.some(root => root[2] > approachZ));
  const p = new Vector3();
  for (const [x,y,z] of crowns) {
    let base = Infinity, top = -Infinity, lowest = Infinity;
    const fronds = new Set(), footprint=new Box3();
    for (let i=0; i<points.count; i++) {
      p.fromBufferAttribute(points,i).applyMatrix4(plants.matrixWorld);
      const dx=p.x-x, dz=p.z-z, run=Math.hypot(dx,dz);
      if (run>.71) continue;
      footprint.expandByPoint(p);
      base=Math.min(base, Math.hypot(run,p.y-y));
      top=Math.max(top,p.y-y);
      lowest=Math.min(lowest,p.y-ground(p.x,p.z));
      if (run>.38 && p.y>y+.12)
        fronds.add(Math.floor((Math.atan2(dz,dx)+Math.PI)*8/(2*Math.PI)));
    }
    const triangle=new Triangle();
    for (const mesh of woody) {
      if(!new Box3().setFromObject(mesh,true).intersectsBox(footprint)) continue;
      const {position}=mesh.geometry.attributes,index=mesh.geometry.index;
      for(let i=0; i<(index?.count??position.count); i+=3){
        for (const [n,v] of [triangle.a,triangle.b,triangle.c].entries())
          v.fromBufferAttribute(position,index?index.getX(i+n):i+n).applyMatrix4(mesh.matrixWorld);
        assert(!footprint.intersectsTriangle(triangle), "the full crown clears "+mesh.name);
      }
    }
    assert.ok(base<.028 && Math.abs(ground(x,z)-y)<.024, "the basal stipes enter the soil");
    assert.ok(top>.48 && top<1.10 && fronds.size>=4, "mature blades arch around taller, upright growth");
    assert.ok(lowest>-.044, `the spreading pinnae clear this bank at ${x},${z} (${lowest})`);
  }
});

test("the notebook worker's actual boots meet the moss beside their specimen, clear of the door, trees and trail", async () => {
  const {feet,specimen,facing}=surveyFieldworker;
  const [x,y,z]=feet, [u,v,w]=specimen;
  const crown=crowns.find(([cx,,cz])=>Math.hypot(cx-u,cz-w)<.025);
  assert.ok(crown && Math.abs(crown[1]-v)<.025, "the notebook faces a fern that the playable habitat actually contains");
  assert.ok(Math.hypot(x-u,z-w)>=.65 && Math.hypot(x-u,z-w)<=1.1);
  assert.ok(Math.abs(Math.atan2(u-x,w-z)-facing)<.003);

  const roads=new Mesh(worldPavingGeometry(walkingRoutes.filter(r=>r.from==="trail")),new MeshBasicMaterial());
  roads.position.copy(worldPoint("trail",[0,0,0])).negate();
  roads.updateMatrixWorld(true);
  const solid=[...woody,roads];
  const fieldworks=await shippedModel(fieldworksSource.split("?")[0],{geometryOnly:true});
  for(const scene of [lodge.scene,fieldworks.scene])
    scene.traverse(n=>{if(n.isMesh && n!==plants)solid.push(n);});
  const tread=island.scene.getObjectByName("trail_continuous").clone();
  const unit=new Matrix4().makeTranslation(0,-seaLevel/k,0).multiply(new Matrix4().makeScale(1/k,1/k));
  tread.matrixWorld.copy(unit).multiply(island.scene.getObjectByName("trail_continuous").matrixWorld);
  solid.push(tread);

  const source=residentSources["out-there/10"].split("?")[0];
  for(const url of [source,source.replace(".glb","-far.glb")]){
    const {scene}=await shippedModel(url,{geometryOnly:true});
    scene.position.set(...feet);
    scene.rotation.y=facing;
    scene.updateMatrixWorld(true);
    const body=scene.getObjectByName("Costume_out-there-10"),pos=body.geometry.attributes.position;
    const gaps=[[],[]],p=new Vector3(),local=new Vector3();
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(body.matrixWorld);
      local.copy(p);
      scene.worldToLocal(local);
      if(local.y<.018)gaps[Number(local.x>0)].push(p.y-ground(p.x,p.z));
    }
    for(const shoe of gaps){
      assert.ok(shoe.length>=6, "probe the low heel and toe vertices on each boot");
      assert.ok(Math.max(...shoe)<.041 && Math.min(...shoe)>-.032, "the full step clears the uneven moss without floating");
      assert.ok(shoe.some(distance=>Math.abs(distance)<.018), "each shoe contacts soil");
    }
    const bounds=new Box3().setFromObject(scene,true);
    for(const obstacle of solid){
      obstacle.geometry.computeBoundingBox();
      if(!obstacle.geometry.boundingBox.clone().applyMatrix4(obstacle.matrixWorld).intersectsBox(bounds))continue;
      const tree=new MeshBVH(obstacle.geometry);
      scene.traverse(part=>{
        if(!part.isMesh)return;
        const relative=obstacle.matrixWorld.clone().invert().multiply(part.matrixWorld);
        assert(!tree.intersectsGeometry(part.geometry,relative), part.name+" intersects "+obstacle.name);
      });
    }
  }
  const chest=new Vector3(x,y+.78,z);
  for(const view of [surveyLodgeView,surveyLodgeView.portrait]){
    const eye=new Vector3(...view.position);
    const sight=new Raycaster(eye,chest.clone().sub(eye).normalize(),.05,eye.distanceTo(chest)-.20);
    assert.equal(sight.intersectObjects(solid,false).length,0, "the reader can see the notebook worker from the trail");
  }
  roads.geometry.dispose();
  roads.material.dispose();
});
