import test from "node:test";
import assert from "node:assert/strict";
import {DoubleSide,Mesh,Raycaster,Vector3} from "three";
import {shippedModel} from "./helpers/authored-model.mjs";
import ridges from "../scripts/blender/outthere-ridge.json" with {type:"json"};
import sites from "../app/lib/out-there-granite-sites.json" with {type:"json"};
import {source} from "../app/lib/out-there-granite-shore-source.mjs";
import {ridgeView,graniteShoreView,outThereLiveSource} from "../app/lib/out-there-site.mjs";
import {outThereFrame} from "../app/lib/out-there-p11.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";
import {worldPavingGeometry} from "../app/lib/world-paths.mjs";

const [coast,original]=await Promise.all([source,outThereLiveSource].map(s=>shippedModel(s.split("?")[0],{geometryOnly:true})));
original.scene.scale.setScalar(1/outThereFrame.unitsPerMetre);
original.scene.position.y=-outThereFrame.seaLevel/outThereFrame.unitsPerMetre;
original.scene.updateMatrixWorld(true);
const terrain=original.scene.getObjectByName("terrain"),rock=coast.scene.getObjectByName("Intertidal_FracturedGranite"),
      plants=coast.scene.getObjectByName("Intertidal_ShelteredGrasses");
const ridgeline=coast.scene.getObjectByName("Upland_GraniteLedges");
const road=new Mesh(worldPavingGeometry());
road.position.copy(worldPoint("trail",[0,0,0])).multiplyScalar(-1);
road.updateMatrixWorld(true);
const height=(mesh,x,z)=>new Raycaster(new Vector3(x,80,z),new Vector3(0,-1,0)).intersectObject(mesh)[0]?.point.y ?? -20;
for(const mesh of [terrain,rock,road])mesh.material.side=DoubleSide;

test("the granite spurs join the original bank, project into water, and the cameras stand on deck",()=>{
  for(const s of sites){
    const sample=(mesh,d)=>height(mesh,s.x+s.tz*d,s.z-s.tx*d);
    assert.ok(sample(terrain,-2.25)>=sample(rock,-2.25)-.25,"the heel sits inside its bank");
    assert.ok([.4,.8,1.2,1.6].some(d=>sample(rock,d)>.05&&sample(terrain,d)<.015),"exposed granite must reach past the native waterline");
    for(const p of s.planting)assert.ok(Math.abs(height(terrain,p.x,p.z)-p.y)<.08,"plant roots touch ground");
  }
  for(const view of [graniteShoreView,graniteShoreView.portrait]){
    const [x,y,z]=view.position;
    assert.ok(Math.abs(y-height(road,x,z)-1.68)<.045);
  }
});

function projected(mesh){
  const {position}=mesh.geometry.attributes,index=mesh.geometry.index,v=new Vector3();
  const points=Array.from({length:position.count},(_,i)=>{
    v.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);return [v.x,v.z];
  });
  return Array.from({length:(index?.count??points.length)/3},(_,i)=>
    [0,1,2].map(j=>points[index?index.getX(i*3+j):i*3+j]));
}
function cells(tri){
  const xx=tri.map(p=>p[0]),zz=tri.map(p=>p[1]),keys=[];
  for(let i=Math.floor(Math.min(...xx)/4);i<=Math.floor(Math.max(...xx)/4);i++)
    for(let j=Math.floor(Math.min(...zz)/4);j<=Math.floor(Math.max(...zz)/4);j++)keys.push(i+","+j);
  return keys;
}
// A separating axis from either triangle also catches a narrow leaf or a shelf
// edge crossing a road triangle when neither triangle contains the other's centre.
function overlaps(a,b){
  for(const t of [a,b])for(let i=0;i<3;i++){
    const p=t[i],q=t[(i+1)%3],nx=p[1]-q[1],nz=q[0]-p[0];
    if(Math.abs(nx)+Math.abs(nz)<1e-8)continue;
    const pa=a.map(v=>v[0]*nx+v[1]*nz),pb=b.map(v=>v[0]*nx+v[1]*nz);
    if(Math.max(...pa)<Math.min(...pb) || Math.max(...pb)<Math.min(...pa))return false;
  }
  return true;
}
test("no rendered granite or planted triangle enters the docks, road, trail or either branch of the boardwalk",()=>{
  const grid=new Map();
  for(const mesh of [road,...["trail_continuous","bridges_paths_p8","dock_boats"].map(name=>original.scene.getObjectByName(name))]){
    for(const tri of projected(mesh))for(const key of cells(tri)){
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(tri);
    }
  }
  for(const mesh of [rock,plants,ridgeline])for(const tri of projected(mesh))for(const key of cells(tri)){
    assert.ok(!grid.get(key)?.some(path=>overlaps(tri,path)),mesh.name+" crosses paving");
  }
});

test("the island overview opens after the coastline and young grove have both been drawn",async()=>{
  const {destinationFramePainted}=await import("../app/lib/scene-startup.mjs");
  const grove={name:"OutThere_ShoreGrove"};
  const branch={parent:grove};
  const ready=(...meshes)=>destinationFramePainted("trail","island-overview",
    {opaque:meshes.map(object=>({object})),transmissive:[],transparent:[]},{trail:original.scene});
  assert.equal(ready(terrain),false);
  assert.equal(ready(terrain,branch),false);
  assert.equal(ready(terrain,rock),false);
  assert.equal(ready(terrain,rock,branch),true);
});

test("upland granite shoulders expose a crest, return to the surveyed hillside and are visible from both paved eyes",()=>{
  const ridgeGround=[terrain,original.scene.getObjectByName("rock")];
  for(const site of ridges){
    const across=site.columns[8];
    for(const idx of [0,8]){
      const [x,y,z]=across[idx];
      assert.ok(Math.abs(Math.max(...ridgeGround.map(m=>height(m,x,z)))-y)<.04);
      const contact=across[idx===0?1:7];
      const stoneHeight=height(ridgeline,contact[0],contact[2]);
      assert.ok(stoneHeight>-15,"each lens continues into both sides of its bank");
    }
    const [x,y,z]=across[4];
    assert.ok(height(ridgeline,x,z)>y+.35,"a substantial exposed brow");
  }
  const tread=original.scene.getObjectByName("trail_continuous");
  const foreground=[ridgeline,...original.scene.children.filter(n=>n.isMesh&&/^(terrain|rock|redwood|pine|lookout|trail_continuous|cable_tower)/.test(n.name))];
  for(const view of [ridgeView,ridgeView.portrait]){
    const [x,y,z]=view.position;
    assert.ok(Math.abs(y-height(tread,x,z)-1.68)<.03,"standing on the trail");
    const eye=new Vector3(x,y,z),direction=new Vector3(...view.target).sub(eye).normalize();
    assert.equal(new Raycaster(eye,direction).intersectObjects(foreground,false)[0]?.object.name,"Upland_GraniteLedges");
  }
});
