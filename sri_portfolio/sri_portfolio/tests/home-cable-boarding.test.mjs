import assert from "node:assert/strict";
import test from "node:test";
import {Box3,DoubleSide,Matrix4,Mesh,MeshBasicMaterial,Raycaster,Vector3} from "three";
import {MeshBVH} from "three-mesh-bvh";
import {buildHomeCablePlatforms,cableDoorLanding} from "../app/lib/home-cable-platforms.mjs";
import {buildHomeCableSupports} from "../app/lib/home-cable-supports.mjs";
import {homeCableLanes,summitLaneIndex,cableWindowView,newCablePose,sampleCableCar} from "../app/lib/home-cables.mjs";
import {homeSite} from "../app/lib/home-site.mjs";
import {bayCraftSource} from "../app/lib/bay-craft-source.mjs";
import {WORLD_RADIUS,worldPoint} from "../app/lib/world-layout.mjs";
import {authoredModel,shippedModel} from "./helpers/authored-model.mjs";
const [bay,ground,house]=await Promise.all([shippedModel(bayCraftSource.split("?")[0]),authoredModel("home-landform"),authoredModel("home-architecture")]);
const frame=bay.scene.getObjectByName("Gondola_RedShellAndHanger"),panes=bay.scene.getObjectByName("Gondola_GlazedPanels");
const steel=buildHomeCableSupports().geometry,deck=buildHomeCablePlatforms(),steelBVH=new MeshBVH(steel),deckBVH=new MeshBVH(deck);
const v=(...p)=>new Vector3(...p),home=worldPoint("studio",[0,0,0]).sub(v(0,WORLD_RADIUS,0));
const lane=homeCableLanes[summitLaneIndex],mat=new MeshBasicMaterial({side:DoubleSide});
test("the stopped cabin's end doors open into clear vestibules and meet the real landing floor",()=>{
  const yRay=new Raycaster(),landing=new Mesh(deck,mat);
  for(const [terminal,sign,t] of [["harbor",-1,(1-lane.phase)*lane.period],["summit",1,(.5-lane.phase)*lane.period]]){
    const pose=sampleCableCar(summitLaneIndex,t,16,newCablePose());
    const gate=cableDoorLanding(terminal);
    yRay.set(gate.head.clone().addScaledVector(gate.dir,.11).add(v(0,.1,0)),v(0,-1,0));
    const hit=yRay.intersectObject(landing)[0];assert(hit);assert(Math.abs(hit.point.y-gate.head.y)<.013);
    for(const mesh of [frame,panes]){
      mesh.material.side=DoubleSide;mesh.morphTargetInfluences.fill(0);
    }
    const ray=new Raycaster(),index=terminal==="harbor"?0:1;
    for(const x of [-.27,0,.27]){
      ray.set(v(x,.48,sign*1.3),v(0,0,-sign));ray.far=.46;
      assert(ray.intersectObject(frame)[0],"latched panel closes the doorway");
    }
    for(const mesh of [frame,panes])mesh.morphTargetInfluences[index]=1;
    for(const x of [-.28,-.14,0,.14,.28])for(const y of [.28,.53,.73,1.04,1.45,1.61]){
      ray.set(v(x,y,sign*1.3),v(0,0,-sign));ray.far=.55;
      assert.equal(ray.intersectObjects([frame,panes])[0],undefined,`blocked ${terminal} doorway at ${x},${y}`);
    }
    assert.equal(pose.harborDoors+pose.summitDoors,1);
    assert.equal(Math.abs(pose.euler.z),0);
  }
  frame.morphTargetInfluences.fill(0);panes.morphTargetInfluences.fill(0);
  for(let t=0;t<lane.period;t+=.05){
    const a=sampleCableCar(summitLaneIndex,t,16,newCablePose());
    if(!a.harborDoors&&!a.summitDoors)continue;
    const b=sampleCableCar(summitLaneIndex,t+.004,16,newCablePose());
    assert(a.position.distanceTo(b.position)<.00001);
  }
});
test("new landing decks clear the rendered Home paths at full width and standing height",()=>{
  // Existing paved top faces include the kerb shoulders and all connecting roads.
  const paths=new Set(homeSite.walks.map(w=>w.name)),local=new Matrix4().makeTranslation(...home.toArray());
  for(const scene of [ground.scene,house.scene])scene.traverse(mesh=>{
    if(!mesh.isMesh||!paths.has(mesh.name))return;
    const matrix=local.clone().multiply(mesh.matrixWorld);
    for(let h=.055;h<=2.1;h+=.079) {
      const swept=new Matrix4().makeTranslation(0,h,0).multiply(matrix);
      assert(!deckBVH.intersectsGeometry(mesh.geometry,swept),`landing intersects ${mesh.name} at ${h.toFixed(3)}m`);
    }
  });
});
test("the chase eye sees the cabin without entering the surveyed terrain, rail or structure over a full lap",()=>{
  const blockers=[...[[steelBVH,new Matrix4()],[deckBVH,new Matrix4()]]];
  for(const scene of [ground.scene,house.scene])scene.traverse(mesh=>{
    if(!mesh.isMesh||(!/ContinuousHill|Summit_Structure|_Shell$|Home_CoastOak/.test(mesh.name)))return;
    const matrix=new Matrix4().makeTranslation(...home.toArray()).multiply(mesh.matrixWorld);
    blockers.push([new MeshBVH(mesh.geometry),matrix.invert()]);
  });
  const pos=v(),target=v(),a=v(),b=v();const failures={};
  for(let t=0;t<=lane.period;t+=.16){
    const pose=sampleCableCar(summitLaneIndex,t,16,newCablePose());cableWindowView(pose,"car",pos,target);pos.y-=WORLD_RADIUS;target.y-=WORLD_RADIUS;
    for(let i=0;i<blockers.length;i++) {
      const [bvh,inv]=blockers[i];a.copy(pos).applyMatrix4(inv);b.copy(target).applyMatrix4(inv);
      const end=b.distanceTo(a);const ray=new Raycaster(a,b.sub(a).normalize()).ray;
      if(bvh.raycastFirst(ray,DoubleSide,.001,end-.35)) (failures[i]??=[]).push(+t.toFixed(2));
    }
  }
  assert.deepEqual(Object.fromEntries(Object.entries(failures).map(([k,ts])=>[k,[ts[0],ts.at(-1),ts.length]])),{});
});
test("the new decks, mitred turns and both flights provide a continuous clear shoulder between door and ground",()=>{
  const offset=(x,y,z)=>v(x+home.x,y,z+home.z);
  for(const place of ["harbor","summit"]){
    const head=cableDoorLanding(place).head,H=head.y;
    const route=place==="harbor"?[
      head,offset(-48.42,H,49.72),offset(-47.36,H,49.72),offset(-42.55,2.61,49.72),offset(-41.79,2.61,49.72),offset(-41.79,2.605,48.807)
    ]:[head,offset(14,H,-16.50),offset(16.45,H,-16.50),offset(16.45,H,-17.25),offset(16.45,24.8,-23.59)];
    for(let i=1;i<route.length;i++){
      const n=Math.ceil(route[i-1].distanceTo(route[i])/.18);
      for(let j=0;j<=n;j++){
        const center=route[i-1].clone().lerp(route[i],j/n);
        // 72 cm visitors can turn from the cabin onto the wider landing.
        // Start the sweep just above the adjacent uphill tread's nosing.
        const box=new Box3(center.clone().add(v(-.36,.32,-.36)),center.clone().add(v(.36,2.08,.36)));
        const intersects=deckBVH.shapecast({intersectsBounds:b=>b.intersectsBox(box),intersectsTriangle:t=>box.intersectsTriangle(t)});
        assert(!intersects,`${place} landing cut through the circulation at ${center.toArray()}`);
      }
    }
  }
});
