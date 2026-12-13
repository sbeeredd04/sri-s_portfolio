import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Line3, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { buildHomeCableSupports, homeCableWireGeometry } from "../app/lib/home-cable-supports.mjs";
import { homeCableLanes, newCablePose, sampleCableCar } from "../app/lib/home-cables.mjs";
import { homeSite } from "../app/lib/home-site.mjs";
import { bayCraftSource, gondolaShoe } from "../app/lib/bay-craft-source.mjs";
import { authoredModel, shippedModel } from "./helpers/authored-model.mjs";
import { WORLD_RADIUS, worldPoint } from "../app/lib/world-layout.mjs";

const {geometry,supports}=buildHomeCableSupports();
const bvh=new MeshBVH(geometry);
const {scene:craft}=await shippedModel(bayCraftSource.split("?")[0]);
const offsets=worldPoint("studio",[0,0,0]).sub(new Vector3(0,WORLD_RADIUS,0));
const down=new Vector3(0,-1,0);
const upright=new Vector3(1,1,1);

test("seven steel cantilevers share one draw and their eight rollers meet the upper strand",()=>{
  assert.equal(geometry.groups.length,0);
  assert.equal(supports.length,7);
  assert.ok(geometry.attributes.position.count/3<4000);
  const rollers=supports.flatMap(s=>s.bearings);
  assert.equal(rollers.length,8);
  for(const bearing of rollers){
    // The two bottom rim points span the strand; intersection lies on the
    // actual roller triangle, not just the center of a mathematical wheel.
    const nearest=bvh.closestPointToPoint(bearing.contact);
    assert.ok(nearest.distance<.00002);
  }
  for(const [laneIndex,lane] of homeCableLanes.entries()){
    const wire=homeCableWireGeometry(lane.line,lane.offset);
    const targets=laneIndex<2?[supports[0].bearings[laneIndex]]:supports.slice(1).map(s=>s.bearings[0]);
    const vertices=wire.attributes.position;
    for(const {contact} of targets){
      let gap=Infinity;
      for(let j=0;j<vertices.count;j++)gap=Math.min(gap,new Vector3().fromBufferAttribute(vertices,j).distanceTo(contact));
      assert.ok(gap<.00002,"roller underside must meet the exported upper strand vertex");
    }
    const centers=wire.userData.sections.map(r=>r.center);
    const spans=centers.slice(1).map((p,i)=>new Line3(centers[i],p));
    const tmp=new Vector3();
    for(let i=0;i<=2000;i++){
      const u=i/2000,t=lane.line.getTangentAt(u),p=lane.line.getPointAt(u);
      p.addScaledVector(new Vector3(t.z,0,-t.x).normalize(),lane.offset);
      assert.ok(spans.some(s=>s.closestPointToPoint(p,true,tmp).distanceToSquared(p)<.002**2));
    }
    wire.dispose();
  }
});

test("moving cabins, hanger stems and under-running shoes clear every mast on all three lanes",()=>{
  const cabin=craft.getObjectByName("Gondola_Root");
  const shell=new Box3(),stem=new Box3();
  cabin.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
      if(v.y<=2.23)shell.expandByPoint(v);
      if(Math.abs(v.y-2.60)<.001)stem.expandByPoint(v);
    }
  });
  // Broad boxes cover curved panel corners and the space occupied between
  // 60Hz sample positions. The very top uses the true round running shoe.
  assert.ok(shell.min.x<-.8 && shell.max.z>1.1 && stem.max.y>2.54);
  shell.expandByScalar(.11);
  stem.min.y=2.18;
  stem.expandByScalar(.022);
  const matrix=new Matrix4(),pose=newCablePose(),center=new Vector3();
  for(const [i,lane] of homeCableLanes.entries()){
    for(let frame=0;frame<=lane.period*60;frame++){
      sampleCableCar(i,frame/60,16,pose);
      matrix.compose(pose.position,pose.rotation,upright);
      assert.ok(!bvh.intersectsBox(shell,matrix),`lane ${i}, frame ${frame}: cabin strikes steel`);
      assert.ok(!bvh.intersectsBox(stem,matrix),`lane ${i}, frame ${frame}: hanger strikes steel`);
      center.fromArray(gondolaShoe).applyMatrix4(matrix);
      const near=bvh.closestPointToPoint(center,{},0,.10);
      assert.ok(!near || near.distance>.052,`lane ${i}, frame ${frame}: shoe strikes saddle`);
    }
  }
});

test("footings intersect surveyed terrain and clear the full paved pedestrian volume and occupied structures",async()=>{
  const assets=await Promise.all(["home-landform","home-architecture"].map(authoredModel));
  const solids=[];
  for(const {scene} of assets) scene.traverse(m=>{if(m.isMesh)solids.push(m);});
  const terrain=solids.find(m=>m.name==="Home_ContinuousHill");
  const terrainProbe=new Mesh(terrain.geometry,new MeshBasicMaterial({side:DoubleSide}));
  terrainProbe.matrixWorld.copy(terrain.matrixWorld);
  for(const s of supports){
    const foot=s.foot.clone().sub(offsets);
    for(let i=0;i<36;i++){
      const probe=new Vector3().fromBufferAttribute(geometry.attributes.position,s.first+i).sub(offsets);
      probe.y=foot.y+3;
      const hit=new Raycaster(probe,down,0,6).intersectObject(terrainProbe)[0];
      assert.ok(hit,`${s.name} footing misses the hill`);
      assert.ok(hit.point.y>foot.y-.84 && hit.point.y<foot.y+s.capHeight,`${s.name}: pad site height ${hit.point.y} vs ${foot.y}`);
    }
  }
  const paths=new Set(homeSite.walks.map(w=>w.name));
  for(const mesh of solids){
    if (/ContinuousHill|BranchedShrubs|CoastalUnderstory|FlowerDrifts|SlopeLeafMats/.test(mesh.name)) continue;
    const world=new Matrix4().makeTranslation(...offsets.toArray()).multiply(mesh.matrixWorld);
    assert.ok(!bvh.intersectsGeometry(mesh.geometry,world),mesh.name+" intersects support");
    if(!paths.has(mesh.name))continue;
    // Sweep the entire exported ribbon (including its actual width and
    // mitred shoulders) to standing head height, independently of centerlines.
    for(let y=.1;y<=2.11;y+=.10){
      const lift=new Matrix4().makeTranslation(0,y,0).multiply(world);
      assert.ok(!bvh.intersectsGeometry(mesh.geometry,lift),mesh.name+" standing lane hits a support");
    }
  }
});
