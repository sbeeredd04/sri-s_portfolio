import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {MeshoptDecoder,MeshoptEncoder} from "meshoptimizer";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {createHash} from "node:crypto";
import {Vector3,Group,DoubleSide,Raycaster,Mesh,MeshBasicMaterial} from "three";
import {MeshBVH,acceleratedRaycast} from "three-mesh-bvh";
import {shippedModel} from "./helpers/authored-model.mjs";
import {source as canopySource} from "../app/lib/out-there-canopy-source.mjs";
import {source as fieldSource,hasFieldProofs} from "../app/lib/out-there-fieldworks-source.mjs";
import {outThereLiveSource} from "../app/lib/out-there-site.mjs";
import {outThereFrame} from "../app/lib/out-there-p11.mjs";
import {woodlandViews,woodlandTrailStops,woodlandParent,woodlandDetail,woodlandPlateStops,woodlandWorkers} from "../app/lib/out-there-fieldworks.mjs";
import {outThereWalks} from "../app/lib/out-there-walk-runtime.mjs";
import residentSources from "../app/lib/plate-resident-sources.json" with {type:"json"};
import {source as overlookSource} from "../app/lib/out-there-stone-overlook-source.mjs";
import {overlookPaths,overlookWalkWidth} from "../app/lib/out-there-overlook.mjs";
import {studyWorldLink} from "../app/lib/improvement-guide.mjs";
import jettyPath from "../app/lib/out-there-jetty-path.json" with {type:"json"};
import {advanceWalker,makeWalkNetwork,RUN_SPEED,walkStart} from "../app/lib/walk-network.mjs";
import {walkingRoutes,worldPavingGeometry} from "../app/lib/world-paths.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";
import layout from "../scripts/blender/outthere-fieldwork-layout.json" with {type:"json"};
import springBed from "../scripts/blender/outthere-spring-bed.json" with {type:"json"};

// GLTFLoader's WebP plugin runs before its texture override. Drop just the texture references
// in this in-memory inspection copy, preserving alpha modes and the actual meshopt buffers.
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
async function inspect(path){
 const bytes=await readFile(new URL("../public"+path.split("?")[0],import.meta.url)),doc=await io.readBinary(bytes);
 for(const material of doc.getRoot().listMaterials())material.setBaseColorTexture(null);
 const data=await io.writeBinary(doc),{scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer,"");
 scene.updateMatrixWorld(true);return {scene,bytes};
}
const [grove,field,base]=await Promise.all([inspect(canopySource),inspect(fieldSource),shippedModel(outThereLiveSource.split("?")[0])]);
const overlook=await inspect(overlookSource);
const overlookTreads=["Overlook_DuffAndBedding","Overlook_FlagstoneApron"].map(n=>overlook.scene.getObjectByName(n));
for(const mesh of overlookTreads){mesh.geometry.boundsTree=new MeshBVH(mesh.geometry);mesh.raycast=acceleratedRaycast;mesh.material.side=DoubleSide;}
const scale=outThereFrame.unitsPerMetre, frame=new Group();
frame.position.y=-outThereFrame.seaLevel/scale;frame.scale.setScalar(1/scale);frame.add(base.scene);frame.updateMatrixWorld(true);
const terrain=base.scene.getObjectByName("terrain"),rock=base.scene.getObjectByName("rock");
const trailNames=["trail_continuous","bridges_paths_p8","dock_boats"];
const pavement=new Mesh(worldPavingGeometry(walkingRoutes.filter(route=>route.from==="trail")),new MeshBasicMaterial({side:DoubleSide}));
pavement.position.copy(worldPoint("trail",[0,0,0])).negate();pavement.updateMatrixWorld(true);
const treads=[...trailNames.map(name=>base.scene.getObjectByName(name)).filter(Boolean),pavement];
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));ray.firstHitOnly=true;
for(const mesh of [terrain,rock,...treads].filter(Boolean)){
  mesh.geometry.boundsTree=new MeshBVH(mesh.geometry);mesh.raycast=acceleratedRaycast;mesh.material.side=DoubleSide;
}
function hit(x,z,meshes) {
  ray.ray.origin.set(x,100,z);return ray.intersectObjects(meshes,false)[0]?.point.y;
}
function points(object) {
  const results=[];object.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const a=mesh.geometry.attributes.position;
    for(let i=0;i<a.count;i++)results.push(mesh.localToWorld(new Vector3().fromBufferAttribute(a,i)));
  });
  return results;
}
test("both installed woodland assemblies have content-addressed browser exports",()=>{
  for(const [model,url,limit] of [[grove,canopySource,2450000],[field,fieldSource,2450000]]){
    assert.ok(url.endsWith(createHash("sha256").update(model.bytes).digest("hex").slice(0,16)));
    assert.ok(model.bytes.length<limit);
  }
});
test("the spring emerges from dry ground, with buried bed edges and a connected lake outfall",()=>{
  const group=field.scene.getObjectByName("Fieldwork_40_GroundwaterSeep");
  const gravel=group.getObjectByName("Seep_Gravel"),flow=group.getObjectByName("Seep_Outflow");
  const lake=base.scene.getObjectByName("pool");
  const toWorld=([x,y,z])=>group.localToWorld(new Vector3(x,y,z));
  const position=(row,band)=>toWorld(springBed[row][band]);
  const samples=springBed.length;
  let previous=Infinity;
  for(let i=0;i<samples-1;i++){
    const center=position(i,4).lerp(position(i+1,4),.5);
    const y=hit(center.x,center.z,[flow]),bed=hit(center.x,center.z,[gravel]);
    assert.ok(Number.isFinite(y)&&Number.isFinite(bed)&&y-bed>=.013&&y-bed<.045,
      "continuous shallow water above the gravel at section "+i);
    assert.ok(y<=previous+.001,"flow cannot climb a downstream section");
    previous=y;
    for(const [border,inner] of [[0,1],[8,7]]){
      const outer=position(i,border).lerp(position(i+1,border),.5);
      const innerPoint=position(i,inner).lerp(position(i+1,inner),.5);
      outer.lerp(innerPoint,.018); // Sample just inside the rendered gravel boundary.
      const margin=hit(outer.x,outer.z,[gravel]),ground=hit(outer.x,outer.z,[terrain,rock]);
      assert.ok(Number.isFinite(margin)&&margin<ground-.012&&margin>ground-.05,"edge buried in actual terrain");
    }
  }
  const head=position(0,4),mouth=position(samples-1,4);
  assert.equal(hit(head.x,head.z,[lake]),undefined,"source is on the bank");
  assert.ok(hit(mouth.x,mouth.z,[lake])>previous+.006,"outflow meets the lake underwater");
  for(const mesh of group.children){
    for(const {x,z} of points(mesh))assert.equal(hit(x,z,treads),undefined,"full spring footprint clears the trail");
  }
});
test("44 physically placed trees retain separate opaque branching bark and masked needle sprays",()=>{
  const stems=new Map(),crowns=new Map();
  grove.scene.traverse(node=>{
    if(!node.isMesh)return;
    const collection=node.name.startsWith("Woodland_Bark")?stems:crowns;
    assert.ok(node.geometry.attributes.uv.count>100);
    if(collection===crowns)assert.ok(node.material.alphaTest>.1);
    for(const name of node.userData.trees.split(",")){assert.ok(!collection.has(name));collection.set(name,node);}
  });
  assert.equal(stems.size,44);assert.equal(crowns.size,44);
  for(const tree of layout.trees){
    assert.ok(crowns.has(tree.node)&&stems.has(tree.node));
    const [x,z]=tree.rootXZ;assert.ok(Math.abs(hit(x,z,[terrain,rock])-tree.base)<.015);
    const stemPoints=points(stems.get(tree.node));const foot=stemPoints.filter(p=>Math.hypot(p.x-x,p.z-z)<Math.max(1.9,tree.radius*.49));
    assert.ok(foot.length>=8,tree.node);
    assert.ok(foot.some(p=>p.y-tree.base<.04),tree.node+" rooted");
  }
  for(const name of ["pine_grove_12","pine_grove_20","redwood_grove_7","redwood_grove_19","pine5"])
    assert.equal(stems.get(name).userData.trees,name,"near tree has independently culled high-resolution geometry");
});
test("the original 40 references resolve and every close camera stands at eye height on a rendered path",async()=>{
 assert.deepEqual(Object.keys(woodlandPlateStops).map(Number),Array.from({length:40},(_,i)=>i+1));
 for(const [id,view] of Object.entries(woodlandViews)){
    const [x,y,z]=view.position;
    assert.deepEqual(view.position,view.portrait.position,id);
    const tread=hit(x,z,id.startsWith("stone-overlook")?[...treads,...overlookTreads]:treads);
    assert.ok(Math.abs(tread-(y-1.68))<.11,id+": camera floor "+tread+" vs "+(y-1.68));
    if(view.marker?.startsWith("Costume_out-there-")){
      const number=view.marker.split("-").at(-1);
      const person=await inspect(residentSources["out-there/"+number]);
      assert.ok(person.scene.getObjectByName(view.marker),id);
    }else if(id.startsWith("stone-overlook"))assert.ok(overlook.scene.getObjectByName(view.marker),id);
    else if(view.marker)assert.ok(field.scene.getObjectByName(view.marker),id);
    const start=walkStart("trail",false,id);
    assert.ok(start.position.distanceTo(worldPoint("trail",[x,y-1.676,z]))<.002,id+" walks from its actual place");
 }
 for(const [id,item] of Object.entries(woodlandDetail))assert.ok(woodlandViews[id]&&woodlandViews[item.stop],id);
 assert.ok(woodlandTrailStops.every(id=>woodlandViews[id]));
 for(const [id,parent] of Object.entries(woodlandParent))if(woodlandViews[id])assert.ok(woodlandTrailStops.includes(parent));
 assert.equal(new Set(woodlandWorkers.map(person=>person.number)).size,5);
});
test("all new baseline building and equipment plates identify separate modeled assemblies",()=>{
 const plates=new Set();field.scene.traverse(node=>{if(node.userData.plate)plates.add(node.userData.plate)});
 for(const n of [2,3,4,5,6,7,8,9,18,20,21,22,23,29,36,37,38,39,40])assert.ok(plates.has(n),String(n));
 for(const name of ["DouglasFirSnag","MossCushions_Grove","WetBankBootTread","SplitAlderRounds","Seep_Gravel","LitterFernMargin_Grove"]){
   assert.ok(points(field.scene.getObjectByName(name)).length>=12,name);
 }
 for(const n of [33,34,35,36])if(hasFieldProofs)assert.equal(field.scene.getObjectByName("BirdersFieldPrint_"+n)?.userData.fieldProofPage,n);
});
test("the canopy's duff follows sampled terrain instead of intersecting the groomed trail",()=>{
 for(const {node} of layout.floorStudies){
   const vertices=points(field.scene.getObjectByName("Duff_"+node));
   let largest=0;
   for(const p of vertices){
     largest=Math.max(largest,Math.abs(p.y-hit(p.x,p.z,[terrain,rock])));
     assert.ok(hit(p.x,p.z,treads)===undefined,node+" duff reaches a path");
   }
   assert.ok(largest<.047,node+" max ground separation "+largest);
 }
});
test("the buildings and their full modeled roofs, steps, handrails and footings stay outside the original path footprint",()=>{
  const names=[];field.scene.traverse(n=>{if(n.isMesh&&/^(InletGauge_|ShakeLodge_|CameraBlind_|CableHouse_|WarmingHut_|StormShelter_|Fallen_RootplateAndBole)/.test(n.name))names.push(n.name);});
  const failures=[];
  for(const name of names){
   const node=field.scene.getObjectByName(name),vertices=points(node),index=node.geometry.index;
   assert.ok(vertices.length,name);
   const footprint=new Map();
   for(let i=0;i<index.count;i+=3){
     const [a,b,c]=[0,1,2].map(k=>vertices[index.getX(i+k)]);
     const subdivisions=Math.max(1,Math.ceil(Math.max(Math.hypot(a.x-b.x,a.z-b.z),
       Math.hypot(c.x-b.x,c.z-b.z),Math.hypot(a.x-c.x,a.z-c.z))/.12));
     for(let u=0;u<=subdivisions;u++)for(let v=0;v<=subdivisions-u;v++){
       const x=a.x+(b.x-a.x)*u/subdivisions+(c.x-a.x)*v/subdivisions;
       const z=a.z+(b.z-a.z)*u/subdivisions+(c.z-a.z)*v/subdivisions;
       footprint.set(Math.round(x*135)+","+Math.round(z*135),[x,z]);
     }
   }
   const overlaps=Array.from(footprint.values()).filter(([x,z])=>Number.isFinite(hit(x,z,treads)));
   if(overlaps.length)failures.push([name,overlaps.length,overlaps[0]]);
  }
  assert.deepEqual(failures,[]);
});

test("the wetland spur takes a walker from the trail onto the real timberwork",()=>{
 const network=makeWalkNetwork(false);const spur=network.filter(edge=>edge.authoredPath==="ResearchJetty");assert.equal(spur.length,jettyPath.points.length-1);
 const walker=walkStart("trail",false,"field-jetty"),forward=walker.forward.clone();
 for(let frame=0;frame<72;frame++) advanceWalker(walker,forward,1/60,network,RUN_SPEED);
 assert.ok(walker.position.distanceTo(worldPoint("trail",jettyPath.points[2]))<.50,
   "the normal forward control crosses the gangway onto the floating deck");
 const boards=[field.scene.getObjectByName("FloatingWalk_Deck"),field.scene.getObjectByName("ResearchJetty_Cedar")];
 for(const mesh of boards){mesh.material.side=DoubleSide;mesh.geometry.boundsTree=new MeshBVH(mesh.geometry);mesh.raycast=acceleratedRaycast;}
 for(let i=1;i<jettyPath.points.length-1;i++){
   const a=jettyPath.points[i],b=jettyPath.points[i+1];
   for(const t of [.05,.25,.5,.77,.92]){
     const x=a[0]+t*(b[0]-a[0]),z=a[2]+t*(b[2]-a[2]),y=a[1]+t*(b[1]-a[1]);let supported=0;
     for(const off of [-.35,0,.35]){
       const d=Math.hypot(b[2]-a[2],b[0]-a[0]);
       // Include heel and toe so a sub-centimetre seam between two planks is traversable.
       const supportedAtSole = [-.055,0,.055].some(sole=>{
         const surface=hit(x+(off*(b[2]-a[2])+sole*(b[0]-a[0]))/d,
           z+(-off*(b[0]-a[0])+sole*(b[2]-a[2]))/d,boards);
         return Number.isFinite(surface) && Math.abs(surface-y)<.14;
       });
       if(supportedAtSole)supported++;
     }
     assert.ok(supported>=2,"navigable spur/" + i + " actual bearing at " + t);
   }
 }
});

test("all four field prints carry real pictures, face the public viewpoint and clear the blind's posts",()=>{
  assert.equal(hasFieldProofs,true);
  const glb=JSON.parse(field.bytes.subarray(20,20+field.bytes.readUInt32LE(12)).toString());
  const ink=glb.materials.find(m=>m.name.startsWith("Field proofs"));
  assert.ok(Number.isInteger(ink.pbrMetallicRoughness.baseColorTexture.index),"embedded ink atlas");
  const pAge=field.scene.getObjectByName("BirdersFieldPrint_33");
  const eye=new Vector3(...woodlandViews["field-proof-fern"].position);
  const meshes=[];field.scene.traverse(n=>{if(n.isMesh&&(!n.userData.fieldProofPage || n===pAge)){n.material.side=DoubleSide;meshes.push(n);}});
  const pageVertices=points(pAge);
  const middle=pageVertices.reduce((sum,p)=>sum.add(p),new Vector3()).multiplyScalar(1/pageVertices.length);
  for(const vertex of [middle,...pageVertices.map(p=>p.clone().lerp(middle,.20))]){
    const direction=vertex.clone().sub(eye).normalize();
    const probe=new Raycaster(eye,direction);
    assert.equal(probe.intersectObjects(meshes,false)[0]?.object.name,"BirdersFieldPrint_33");
  }
});

test("the overlook follows its original narrow-bluff study, uses four native loadbearing piers and real fittings",()=>{
  assert.equal(new URL(studyWorldLink("out-there",29),"http://local").searchParams.get("stop"),"stone-overlook");
  for(const name of ["StormwoodRails","ForgedSockets","BoltsAndWashers","FlagstoneApron","CurvedStoneCourses","WatershedCopings","DrapedJointMoss","BluffEdgeBeds","BankFerns"]){
    assert.ok(overlook.scene.getObjectByName("Overlook_"+name)?.geometry,"functional mesh "+name);
  }
  for(let i=1;i<=4;i++){
    const mesh=overlook.scene.getObjectByName("Overlook_Pier_0"+i);
    const ys=points(mesh).map(p=>p.y);
    assert.ok(Math.max(...ys)-Math.min(...ys)>.88,"five courses of actual masonry");
  }
  assert.ok(overlook.bytes.length<1_700_000,"packed geometry and surfaces share one island-only resource");
  assert.ok(overlookSource.endsWith(createHash("sha256").update(overlook.bytes).digest("hex").slice(0,16)));
});
test("the real public trail joins the flagstones across the whole 1.5 metre tread in both directions",()=>{
  const surface=[...treads,...overlookTreads];
  const blockers=[];
  for(const model of [overlook,field,grove]){
    model.scene.traverse(mesh=>{
      if(!mesh.isMesh || model===overlook && /FlagstoneApron|DuffAndBedding|FallenNeedles/.test(mesh.name))return;
      // Include flora, seats, building sides, and their overhangs; sample the actual drawn solids.
      mesh.geometry.boundsTree??=new MeshBVH(mesh.geometry);mesh.raycast=acceleratedRaycast;mesh.material.side=DoubleSide;
      blockers.push(mesh);
    });
  }
  const upward=new Raycaster(new Vector3(),new Vector3(0,1,0),0,1.93);upward.firstHitOnly=true;
  const misses=[],overlaps=[];
  for(const line of overlookPaths)for(let i=1;i<line.length;i++){
    const a=new Vector3(...line[i-1]),b=new Vector3(...line[i]);const delta=b.clone().sub(a);
    const perp=new Vector3(-delta.z,0,delta.x).normalize(),steps=Math.ceil(delta.length()/.095);
    for(let s=0;s<=steps;s++)for(let k=-4;k<=4;k++){
      const q=a.clone().lerp(b,s/steps).addScaledVector(perp,k*overlookWalkWidth/8);
      const bearing=hit(q.x,q.z,surface);
      if(!Number.isFinite(bearing)||Math.abs(bearing-q.y)>.09)misses.push([q.toArray(),bearing]);
      upward.ray.origin.copy(q);upward.ray.origin.y=Math.max(q.y,bearing??q.y)+.035;
      const obstruction=upward.intersectObjects(blockers,false)[0];
      if(obstruction)overlaps.push([q.x,q.z,obstruction.object.name]);
    }
  }
  assert.deepEqual(misses.slice(0,2),[],"measured bearing under the full walk");
  assert.deepEqual(overlaps.slice(0,2),[],"head and shoulders clear along the full walk");
  const network=makeWalkNetwork(false);
  assert.equal(network.filter(s=>s.authoredPath==="StoneOverlook").length,5);
  // Walk from the original tread two metres away, onto the new pier and back.
  const junction=worldPoint("trail",overlookPaths[0][0]);
  const old=outThereWalks.find(r=>r.id==="J1__L1").points.map(p=>worldPoint("trail",p));
  const start=old.find(p=>p.x>junction.x && p.distanceTo(junction)<1.8);
  const end=worldPoint("trail",overlookPaths[0].at(-1));
  const walker=walkStart("trail",false);walker.position.copy(start);
  function to(target){
    for(let i=0;i<150 && walker.position.distanceTo(target)>.13;i++){
      const forward=target.clone().sub(walker.position).normalize();
      advanceWalker(walker,forward,1/60,network,RUN_SPEED);
    }
    assert.ok(walker.position.distanceTo(target)<.18,"walking control reaches "+target.toArray());
  }
  to(junction);to(end);to(junction);to(start);
});
