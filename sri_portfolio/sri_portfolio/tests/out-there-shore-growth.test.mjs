import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {Box3,DoubleSide,Group,Matrix4,Mesh,Raycaster,Triangle,Vector3} from "three";
import {acceleratedRaycast,MeshBVH} from "three-mesh-bvh";
import {shippedModel} from "./helpers/authored-model.mjs";
import {distantShoreGrove,shoreGroveSource} from "../app/lib/out-there-shore-growth.mjs";
import {outThereLiveSource} from "../app/lib/out-there-site.mjs";
import {worldPavingGeometry} from "../app/lib/world-paths.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";
import {source as fieldworks} from "../app/lib/out-there-fieldworks-source.mjs";
import {surveyLodgeSource} from "../app/lib/out-there-survey-lodge-source.mjs";
import {surveyLodge} from "../app/lib/out-there-survey-lodge.mjs";
import {source as granite} from "../app/lib/out-there-granite-shore-source.mjs";
import {outThereFrame} from "../app/lib/out-there-p11.mjs";

const measured=JSON.parse(await readFile(new URL("../scripts/blender/outthere-shore-growth.json",import.meta.url)));
const [before,near,far]=await Promise.all([outThereLiveSource,shoreGroveSource,distantShoreGrove].map(path=>shippedModel(path.split("?")[0],{geometryOnly:true})));
const {unitsPerMetre:u,seaLevel:sea}=outThereFrame;
const ground=["terrain","rock"].map(n=>before.scene.getObjectByName(n));
const water=before.scene.getObjectByName("pool");
for(const mesh of [...ground,water]) {
  mesh.geometry.boundsTree=new MeshBVH(mesh.geometry);mesh.raycast=acceleratedRaycast;mesh.material.side=DoubleSide;
}
const down=new Raycaster(new Vector3(),new Vector3(0,-1,0));
down.firstHitOnly=true;
function height(x,z,objects) {
  down.ray.origin.set(x*u,150,z*u);
  const hit=down.intersectObjects(objects)[0];
  return hit?(hit.point.y-sea)/u:-Infinity;
}
const paving=[];
for(const name of ["trail_continuous","bridges_paths_p8","dock_boats"]){
  const mesh=before.scene.getObjectByName(name),g=mesh.geometry, indices=g.index, v=g.attributes.position;
  for(let j=0;j<(indices?.count??v.count);j+=3){
    const pts=[0,1,2].map(k=>{
      const p=new Vector3().fromBufferAttribute(v,indices?indices.getX(j+k):j+k).applyMatrix4(mesh.matrixWorld);
      return new Vector3(p.x/u,0,p.z/u);
    });
    const tri=new Triangle(...pts);
    if(tri.getArea()>1e-8)paving.push(tri);
  }
}
function inspect(scene) {
  const stems=new Map(),crowns=new Map();let batches=0,faces=0;
  scene.traverse(mesh=>{
    if(!mesh.isInstancedMesh)return;
    batches++;faces+=mesh.count*mesh.geometry.index.count/3;
    const collection=mesh.material.alphaTest>0?crowns:stems;
    const v=mesh.geometry.attributes.position,local=new Matrix4();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,local);
      const matrix=new Matrix4().multiplyMatrices(mesh.matrixWorld,local);
      const vertices=Array.from({length:v.count},(_,idx)=>new Vector3().fromBufferAttribute(v,idx).applyMatrix4(matrix));
      const box=new Box3().setFromPoints(vertices),mid=box.getCenter(new Vector3());
      const d=t=>Math.hypot(t.x-mid.x,t.z-mid.z);
      const tree=measured.reduce((a,b)=>d(a)<d(b)?a:b);
      assert.ok(d(tree)<2 && !collection.has(tree),"distinct measured tree part");
      collection.set(tree,{vertices,box});
    }
  });
  assert.equal(batches,8);assert.equal(stems.size,measured.length);assert.equal(crowns.size,measured.length);
  return {stems,crowns,faces};
}
const trail=inspect(near.scene),island=inspect(far.scene);

test("bark in both native grove exports meets the surveyed bank and keeps the same leader",()=>{
  for(const tree of measured){
    const actual=height(tree.x,tree.z,ground);
    assert.ok(Math.abs(actual-tree.base)<.01 && height(tree.x,tree.z,[water])<actual);
    const a=trail.stems.get(tree).box,b=island.stems.get(tree).box;
    assert.ok(a.min.y<=actual+.03 && a.min.y>actual-.75);
    assert.ok(Math.abs(a.max.y-b.max.y)<.40,`leader at ${tree.x},${tree.z}`);
    assert.ok(b.min.y<=actual+.20);
  }
  assert.ok(island.faces<trail.faces*.5);
});

test("the actual lower branches, needles and stems clear the full projected treads, docks and connecting roads",()=>{
  const closest=new Vector3();
  for(const [tree,{vertices}] of trail.stems){
    const origin=new Vector3(tree.x,0,tree.z);
    const occupied=Math.max(...[...vertices,...trail.crowns.get(tree).vertices].filter(p=>p.y<tree.base+2.2).map(p=>Math.hypot(p.x-tree.x,p.z-tree.z)));
    const gap=Math.min(...paving.map(tri=>tri.closestPointToPoint(origin,closest).distanceTo(origin)))-occupied;
    assert.ok(gap>.16,`paved approach at ${tree.x},${tree.z} has ${gap} m clearance`);
  }
});

test("inlet boughs and wood keep the inhabited buildings and live coastal crossings clear",async()=>{
  const [stations,station,stone]=await Promise.all([fieldworks,surveyLodgeSource,granite]
    .map(s=>shippedModel(s.split("?")[0],{geometryOnly:true})));
  const lodgeFrame=new Group();
  lodgeFrame.position.set(...surveyLodge.position);lodgeFrame.rotation.y=surveyLodge.yaw;
  lodgeFrame.add(station.scene);lodgeFrame.updateMatrixWorld(true);
  const road=new Mesh(worldPavingGeometry());
  road.position.copy(worldPoint("trail",[0,0,0])).multiplyScalar(-1);road.updateMatrixWorld(true);
  const structures=[road,...station.scene.getObjectsByProperty("isMesh",true),
    ...stations.scene.getObjectsByProperty("isMesh",true).filter(n=>
      /Cedar|Fittings|FloatingWalk|ResearchJetty|FrameCanoe|CableCarrier|BridgeBearing|PondDippingRail|WetBankBootTread/.test(n.name)),
    stone.scene.getObjectByName("Upland_GraniteLedges"),stone.scene.getObjectByName("Intertidal_FracturedGranite")];
  for(const n of structures)n.geometry.boundsTree ||= new MeshBVH(n.geometry);
  const boxes=structures.map(n=>new Box3().setFromObject(n,true));
  for(const n of near.scene.getObjectsByProperty("isInstancedMesh",true)){
    const wood=n.material.alphaTest===0;
    const bvh=new MeshBVH(n.geometry);
    n.geometry.computeBoundingBox();
    for(let i=0;i<n.count;i++){
      const m=new Matrix4();n.getMatrixAt(i,m);m.premultiply(n.matrixWorld);
      const b=n.geometry.boundingBox.clone().applyMatrix4(m),inv=m.clone().invert();
      for(const [j,structure] of structures.entries()){
        if(!b.intersectsBox(boxes[j]))continue;
        const relative=inv.clone().multiply(structure.matrixWorld);
        assert(!bvh.intersectsGeometry(structure.geometry,relative),
          (wood?"wood":"needles")+" intersect "+(structure.name||"shared boardwalk")+" near "+b.getCenter(new Vector3()).toArray());
      }
    }
  }
});
