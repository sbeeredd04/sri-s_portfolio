import test from "node:test";
import assert from "node:assert/strict";
import {BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3} from "three";
import {freeWalkSurface,moveOnGround} from "../app/lib/free-walk-surface.mjs";
import {worldPoint,WORLD_RADIUS} from "../app/lib/world-layout.mjs";
import {walkStart,nearestWalk,makeWalkNetwork} from "../app/lib/walk-network.mjs";
import {outThereFrame,outThereNode} from "../app/lib/out-there-p11.mjs";
import {outThereLiveSource,trailWalkEntrances} from "../app/lib/out-there-site.mjs";
import {surveyLodgeSource} from "../app/lib/out-there-survey-lodge-source.mjs";
import {surveyLodge} from "../app/lib/out-there-survey-lodge.mjs";
import {source as fieldworks} from "../app/lib/out-there-fieldworks-source.mjs";
import {source as hollow} from "../app/lib/out-there-redwood-hollow-source.mjs";
import {source as graniteShore} from "../app/lib/out-there-granite-shore-source.mjs";
import sitePlan from "../scripts/blender/outthere_site_plan.json" with {type:"json"};
import {source as stoneLookout} from "../app/lib/out-there-stone-overlook-source.mjs";
import {shoreGroveSource} from "../app/lib/out-there-shore-growth.mjs";
import {source as mature} from "../app/lib/out-there-canopy-source.mjs";
import {manualWalkEntry,acceptsWalkEntry} from "../app/lib/walk-entries.mjs";
import {worldPavingGeometry} from "../app/lib/world-paths.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";

function walk(scene,state,direction,frames) {
  const surface=freeWalkSurface();
  for(let i=0;i<frames;i++){
    if(i%12===0)surface.refresh(scene,state.position);
    moveOnGround(state,direction,1/30,3,surface);
  }
}

async function woodlandSite() {
  const [island,trees,lodge,...woodland]=await Promise.all([outThereLiveSource,mature,surveyLodgeSource,fieldworks,hollow,stoneLookout,shoreGroveSource,graniteShore].map(async s=>
    (await shippedModel(s.split("?")[0],{geometryOnly:true})).scene));
  const scene=new Group();scene.userData.district="trail";scene.position.copy(worldPoint("trail",[0,0,0]));
  island.scale.setScalar(1/outThereFrame.unitsPerMetre);
  island.position.y=-outThereFrame.seaLevel/outThereFrame.unitsPerMetre;
  island.traverse(mesh=>{if(/^(redwood|pine)/.test(mesh.name))mesh.visible=false;});
  lodge.position.set(...surveyLodge.position);lodge.rotation.y=surveyLodge.yaw;
  trees.traverse(node=>{if(node.userData.trees==="pine_grove_12") node.visible=false;});
  scene.add(island,trees,lodge,...woodland);
  const deck = new Mesh(worldPavingGeometry(),new MeshBasicMaterial());
  deck.position.copy(scene.position).negate();
  deck.userData.walkDeck = true;
  scene.add(deck);
  scene.updateMatrixWorld(true);
  return scene;
}

test("manual travel crosses the actual trail edge laterally and diagonally, and can return", async()=>{
  const scene=await woodlandSite();
  for(const angle of [-90,-120]){
    const state=walkStart("trail",false), start=state.position.clone();
    const dir=state.forward.clone().setY(0).normalize().applyAxisAngle(state.up,angle*Math.PI/180);
    walk(scene,state,dir,85);
    const nearest=nearestWalk(state.position,makeWalkNetwork());
    assert.ok(Math.sqrt(nearest.distance)>nearest.segment.half+3, "walk beyond the rendered route width");
    assert.ok(state.position.clone().sub(start).dot(dir)>7.5);
    walk(scene,state,dir.negate(),85);
    assert.ok(state.position.distanceTo(start)<.65,"can get back from open ground");
  }
});

test("the walk button and deep link use the same supported floor at all named woodland stops", async()=>{
  const scene = await woodlandSite(), surface = freeWalkSurface();
  for (const entry of Object.keys(trailWalkEntrances)) {
    const stop = manualWalkEntry("trail",entry);
    assert.equal(stop,"roam:"+entry);
    assert.ok(acceptsWalkEntry("trail",stop));
    const state = walkStart("trail",false,entry);
    surface.refresh(scene,state.position);
    const ground = surface.foothold(state.position.x,state.position.z,state.position.y);
    assert.ok(ground && Math.abs(ground.height-state.position.y)<.22,entry);
    for(let angle=0;angle<360;angle+=45){
      const visitor=walkStart("trail",false,entry);
      const direction=visitor.forward.clone().applyAxisAngle(visitor.up,angle*Math.PI/180);
      walk(scene,visitor,direction,12);
      assert.ok(visitor.position.sub(state.position).dot(direction)>.12,entry+" "+angle);
    }
  }
  const summit = walkStart("trail",false,"overlook");
  assert.ok(summit.position.distanceTo(worldPoint("trail",outThereNode("DOOR")))<.01);
  assert.ok(summit.position.distanceTo(walkStart("trail").position)>50);
  assert.equal(manualWalkEntry("studio","arrival"),"roam");
  assert.equal(manualWalkEntry("studio","bookshelf"),"roam:roof");
  assert.ok(acceptsWalkEntry("court","roam:cinema-quay"));
  assert.ok(acceptsWalkEntry("projects","roam:water-landing"));
  assert.ok(acceptsWalkEntry("future","roam:writing"));
  for(const invalid of ["roam:constructor","roam:__proto__","roam:cinema-quay","roam:","street:1"])
    assert.equal(acceptsWalkEntry("trail",invalid),false);
});

function followTrail(scene,surface,visitor,path,label) {
  let frame=0;
  for(const target of path){
    let tries=0;
    const remaining=()=>Math.hypot(target.x-visitor.position.x,target.z-visitor.position.z);
    while(remaining()>.14 && tries++<70){
      if(frame++%9===0) surface.refresh(scene,visitor.position);
      const direction=target.clone().sub(visitor.position).setY(0).normalize();
      moveOnGround(visitor,direction,1/30,3,surface);
    }
    assert.ok(remaining()<=.14,label+" at "+target.toArray());
  }
}

test("all 31 built forest trails clear a walking body across their public width, in both directions", async()=>{
  const scene=await woodlandSite(), surface=freeWalkSurface();
  for(const route of sitePlan.routes){
    for(const lane of [-1,0,1]){
      // At the edge of the public tread the 27 cm body reaches the full
      // surveyed width. The graded soil outside it remains available to roam.
      const offset=lane*(route.width/2-.27);
      const points=route.stations.map(([x,y,z],i,stations)=>{
        const a=stations[Math.max(0,i-1)], b=stations[Math.min(stations.length-1,i+1)];
        const dx=b[0]-a[0], dz=b[2]-a[2], length=Math.hypot(dx,dz);
        return worldPoint("trail",[x-dz/length*offset,y,z+dx/length*offset]);
      });
      for(const path of [points,points.toReversed()]){
        const visitor=walkStart("trail");
        visitor.position.copy(path[0]);
        followTrail(scene,surface,visitor,path,route.id+" lane "+lane);
      }
    }
  }
});

test("a visitor can hike from the landing to the summit and return on the other side of the island",async()=>{
  const scene=await woodlandSite(), surface=freeWalkSurface();
  const byId=new Map(sitePlan.routes.map(route=>[route.id,route.stations]));
  const visitor=walkStart("trail");
  const origin=visitor.position.clone();
  function followNodes(nodes){
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i-1],b=nodes[i];
      const path=byId.get(a+"__"+b) || byId.get(b+"__"+a)?.toReversed()
        || [outThereNode(a),outThereNode(b)];
      followTrail(scene,surface,visitor,path.map(p=>worldPoint("trail",p)),a+" to "+b);
    }
  }
  followNodes(["ENTRY","J1","T1","T2","T3","J2","S1","S2","S3","S4","S5","TARN_VIEW","J5","J3","STAIR_TOP","DOOR"]);
  assert.ok(visitor.position.distanceTo(worldPoint("trail",outThereNode("DOOR")))<.24);
  followNodes(["DOOR","STAIR_TOP","J3","TARN_SHORE","FB_E","FB_W","W3","W2C","W2B","W2","W1","J4","L3","BRIDGE","L2","L1","J1","ENTRY"]);
  assert.ok(visitor.position.distanceTo(origin)<.25);
  assert.ok(visitor.distance>400);
});

test("the shipped summit stair is traversable in both directions through its board seams", async()=>{
  const scene = await woodlandSite(), surface = freeWalkSurface();
  for(const [start,end] of [["DOOR","J3"],["J3","DOOR"]]){
    for(const lane of [-.48,0,.48]) for(const speed of [3,5.8]){
      const state = walkStart("trail",false,"overlook");
      state.position.copy(worldPoint("trail",outThereNode(start)));
      const goal = worldPoint("trail",outThereNode(end));
      state.position.x += lane;
      goal.x += lane;
      const direction = goal.clone().sub(state.position).setY(0).normalize();
      let remaining;
      for(let frame=0;frame<180;frame++){
        if(frame%9===0) surface.refresh(scene,state.position);
        moveOnGround(state,direction,1/30,speed,surface);
        remaining = Math.hypot(goal.x-state.position.x,goal.z-state.position.z);
        if(remaining<.12) break;
      }
      assert.ok(remaining<.12 && Math.abs(goal.y-state.position.y)<.23,
        `${start} to ${end}, lane ${lane}, speed ${speed}, ${remaining} m short`);
    }
  }
});

test("a visitor slides around an instanced wall but cannot step over a drop, walk across water or through a door",()=>{
  const scene=new Group();scene.userData.district="projects";scene.position.y=WORLD_RADIUS;
  const mat=new MeshBasicMaterial(),floor=new Mesh(new BoxGeometry(12,.2,12),mat);
  floor.position.y=.9;scene.add(floor);
  const wall=new InstancedMesh(new BoxGeometry(.12,3,4),mat,1);
  wall.setMatrixAt(0,new Matrix4().makeTranslation(1.4,2.5,0));scene.add(wall);
  const pool=new Mesh(new BoxGeometry(2,.1,4),mat);pool.name="pool";pool.position.set(-2,1.13,0);scene.add(pool);
  const bough=new Mesh(new BoxGeometry(.03,1,2),new MeshBasicMaterial({alphaTest:.35}));
  bough.name="Woodland_Sprays";bough.position.set(.45,2,0);scene.add(bough);
  scene.updateMatrixWorld(true);
  const cam=freeWalkSurface(),head=new Vector3(0,WORLD_RADIUS+2,0);
  cam.refresh(scene,head);
  const boom=cam.cameraClearance(head,new Vector3(4,head.y,0));
  assert.ok(boom>1.10 && boom<1.21,"only the solid wall shortens the boom");
  const state={position:new Vector3(0,WORLD_RADIUS+1.004,0),forward:new Vector3(1,0,0),velocity:new Vector3(),distance:0};
  walk(scene,state,new Vector3(1,0,0),40);
  assert.ok(state.position.x>.8 && state.position.x<1.1);
  walk(scene,state,new Vector3(1,0,1).normalize(),60);
  assert.ok(state.position.x>1.75 && state.position.z>2.3,"walk around the end of the wall");
  walk(scene,state,new Vector3(0,0,1),90);
  assert.ok(state.position.z<5.81);
  const probe=freeWalkSurface();probe.refresh(scene,new Vector3(-1.6,WORLD_RADIUS+1,0));
  assert.equal(probe.foothold(-1.6,0,WORLD_RADIUS+1),null);
});

test("the other four island arrivals have footing and accept input on all eight headings", async()=>{
  const {homeSite}=await import("../app/lib/home-site.mjs");
  const {madeCampus}=await import("../app/lib/made-campus-data.mjs");
  const {afterHoursCoastSource}=await import("../app/lib/after-hours-coast-source.mjs");
  const {fieldnotesCoastSource}=await import("../app/lib/fieldnotes-coast-source.mjs");
  const districts=[
    ["studio",[homeSite.landform,homeSite.architecture]],["projects",[madeCampus.source]],
    ["court",[afterHoursCoastSource]],["future",[fieldnotesCoastSource]],
  ];
  for(const [id,urls] of districts){
    const district=new Group();district.position.copy(worldPoint(id,[0,0,0]));
    district.name="WorldDistrict_"+id;district.userData.district=id;
    for(const url of urls)district.add((await shippedModel(url.split("?")[0],{geometryOnly:true})).scene);
    district.updateMatrixWorld(true);
    for(let angle=0;angle<360;angle+=45){
      const state=walkStart(id,false), origin=state.position.clone();
      const direction=state.forward.clone().applyAxisAngle(state.up,angle*Math.PI/180);
      walk(district,state,direction,34);
      assert.ok(state.position.sub(origin).dot(direction)>.85,id+" "+angle);
    }
  }
});

test("the full rendered inter-island deck supports free travel in either lateral lane", async()=>{
  const {worldPavingGeometry,walkingRoutes,pathPose,isBayCrossing}=await import("../app/lib/world-paths.mjs");
  const geometry=worldPavingGeometry();
  const deck=new Mesh(geometry,new MeshBasicMaterial());deck.userData.walkDeck=true;
  deck.updateMatrixWorld();
  const crossing=walkingRoutes.find(isBayCrossing);
  for(const lane of [-.75,.75]){
    const pose=pathPose(crossing,.48,lane);
    const state={position:pose.position,forward:pose.forward.clone(),velocity:new Vector3(),distance:0};
    const origin=state.position.clone(),direction=pose.forward.clone();
    walk(deck,state,direction,28);
    assert.ok(state.position.clone().sub(origin).dot(direction)>2.4);
    walk(deck,state,direction.negate(),28);
    assert.ok(state.position.distanceTo(origin)<.6);
  }
});
