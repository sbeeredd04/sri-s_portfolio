import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Raycaster, Vector3 } from "three";
import { authoredModel } from "./helpers/authored-model.mjs";
import { sailLoftView } from "../app/lib/home-sail-loft.mjs";
import { homeSite } from "../app/lib/home-site.mjs";
const {scene}=await authoredModel("home-architecture");
scene.updateMatrixWorld(true);
scene.traverse(m=>{if(m.isMesh) m.material.side=DoubleSide;});
const up=new Vector3(0,1,0), down=new Vector3(0,-1,0), east=new Vector3(1,0,0);
const root=id=>scene.getObjectByName("Rowhouse_"+id+"_Root");
const shell=id=>scene.getObjectByName("Rowhouse_"+id+"_Shell");
const glazing=id=>scene.getObjectByName("Rowhouse_"+id+"_Glazing");

test("the resident crew uses a supported mezzanine above the west sail-tensioning room",()=>{
  // From the inner edge of the catwalk, the decoded foot sole and grating
  // are adjacent surfaces at each of the keeper's two different footstalls.
  for(const [z,x] of [[-4.92+1.24-.13,-4.5+.66-.018],[-4.92+1.24+.13,-4.5+.66+.03]]){
    const start=root("10").localToWorld(new Vector3(x,6.358,z));
    const floor=new Raycaster(start,down,0,.05).intersectObject(shell("10"))[0];
    const shoe=new Raycaster(start,up,0,.05).intersectObject(shell("10"))[0];
    assert.ok(floor && shoe);
    assert.ok(shoe.point.y-floor.point.y<.025);
  }
  // The open cut end gives the cable a real sightline to the stretched sail cloth.
  const probe=root("10").localToWorld(new Vector3(-5.2,6.48,2));
  const surface=new Raycaster(probe,east,0,2).intersectObject(shell("10"))[0];
  assert.ok(surface);
  const inside=root("10").worldToLocal(surface.point.clone());
  assert.ok(inside.x>-4.17 && inside.x<-3.55,"sail must be behind the masonry reveal");
});

test("each hillside staff entrance rises to the working floor inside its existing reserved footprint",()=>{
  for(const id of ["10","11","12"]){
    const house=root(id), base=house.getWorldPosition(new Vector3());
    const bounds=new Box3().setFromObject(house,true);
    assert.ok(Math.abs(bounds.min.y-base.y)<.02);
    assert.equal(house.children.filter(c=>c.isMesh).length,2);
    assert.ok(glazing(id));
    for(let n=0;n<6;n++){
      const step=base.clone().add(new Vector3(0,1.35,-5.84+n*.30));
      const hit=new Raycaster(step,down,0,1.45).intersectObject(shell(id))[0];
      assert.ok(hit && Math.abs(hit.point.y-base.y-(n+1)*.17)<.018,"staff stair "+id+"/"+n);
    }
    assert.ok(homeSite.walks.some(w=>w.name==="Rowhouse_"+id+"_WalkToStoop"));
  }
});

test("hauling the actual shell moves the sheet, wheel and fitted hand while keeping the shoes planted",()=>{
  const shop=shell("10"), house=root("10"), positions=shop.geometry.attributes.position;
  assert.deepEqual(shop.morphTargetDictionary,{"Sheet hauled":0});
  const start=new Vector3(),finish=new Vector3();
  const toHouse=p=>house.worldToLocal(shop.localToWorld(p));
  let sheet=0,spokes=0,wrist=0,feet=0;
  for(let i=0;i<positions.count;i++){
    shop.morphTargetInfluences[0]=0;toHouse(shop.getVertexPosition(i,start));
    shop.morphTargetInfluences[0]=1;toHouse(shop.getVertexPosition(i,finish));
    const travel=start.distanceTo(finish);
    if(start.x > -4.36 && start.x < -3.47 && start.z > 1.8 && start.y < 5.6 && start.y>4.1) sheet=Math.max(sheet,travel);
    if(start.z > -3.42 && start.z < -2.66 && start.y>6.88 && start.y<7.67 && start.x< -3.92) spokes=Math.max(spokes,travel);
    if(start.z > -3.31 && start.z < -3.05 && start.y>7.40 && start.y<7.60 && start.x< -3.88) wrist=Math.max(wrist,travel);
    if(start.z< -3.45 && start.z> -3.93 && start.y>6.36 && start.y<6.52) feet=Math.max(feet,travel);
  }
  shop.morphTargetInfluences[0]=0;
  assert.ok(sheet>.34,"sheet tightens at its clew");
  assert.ok(spokes>.24 && wrist>.075,"wheel and sleeve move through the same pull");
  assert.ok(feet<.004);
});

test("both switchback compositions stand at eye height on the actual rendered public tread",async()=>{
  const land=(await authoredModel("home-landform")).scene;
  for(const view of [sailLoftView,sailLoftView.portrait]){
    const probe=new Raycaster(new Vector3(...view.position),down,0,2.1);
    const hit=probe.intersectObject(land,true)[0];
    assert.equal(hit.object.name,"Home_SummitTrail");
    assert.ok(Math.abs(hit.distance-1.68)<.015);
  }
});
