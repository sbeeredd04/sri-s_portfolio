import assert from "node:assert/strict";
import test from "node:test";
import { Box3, DoubleSide, Raycaster, Vector3 } from "three";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import { workshopLayout as site, workshopFrame, workshopLessons, workshopPerformance, workshopStops, workshopWalk } from "../app/lib/soda-workshop.mjs";
import { beginBridgeWalk, sampleBridgeWalk } from "../app/lib/bridge-walk.mjs";
import { streetStop } from "../app/lib/street-view.mjs";
import { worldPoint } from "../app/lib/world-layout.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const {scene} = await shippedModel(madeCampus.source.split("?")[0]);
const [arcade,cart,publicWalk,ramp] = ["Made_WorkshopArcade","Made_WorkshopProjectorCart","Made_PlazaRing_W","SoDA_Approach"]
  .map(name=>scene.getObjectByName(name));
const plants = [];
scene.traverse(node=>{
  if (!node.isMesh) return;
  node.material.side=DoubleSide;
  if (/^Made_Garden(Groundcover|FlowerDrifts|WoodyShrubs)_/.test(node.name)) plants.push(node);
});
const down = (x,z,y,meshes) => new Raycaster(new Vector3(x,y,z),new Vector3(0,-1,0)).intersectObjects(meshes,false)[0];

test("all three stops walk on the exported western paving in both directions",()=>{
  const origin = worldPoint("projects",[0,0,0]);
  for(const id of site.stops.map(s=>s.id))assert.equal(streetStop("projects",id)?.group,"workshop-lane");
  for(const [i,j] of [[0,1],[1,2],[2,1],[1,0]]) {
    const seg=beginBridgeWalk(workshopStops[i],workshopStops[j],null,new Vector3(0,0,1));
    const eye=new Vector3(),target=new Vector3();
    for(let k=0;k<=30;k++){
      sampleBridgeWalk(seg,k/30,eye,target);
      const local=eye.clone().sub(origin);
      const hit=down(local.x,local.z,local.y,[publicWalk]);
      assert.ok(hit && Math.abs(hit.distance-1.68)<.035);
    }
  }
  assert.equal(workshopWalk.width,3);
});

test("the whole western public walk and ramp clear the arcade and active class",()=>{
  for(let z=-3.8;z<=15.2;z+=.17)for(let x=-21.51;x<=-18.49;x+=.13){
    const hit=down(x,z,4.5,[publicWalk]);if(!hit)continue;
    for(const mesh of [arcade,cart])assert.ok(!down(x,z,hit.point.y+2.12,[mesh]));
  }
  const bodyRadius=.45,cartBounds=new Box3().setFromObject(cart,true);
  assert.ok(cartBounds.max.x+site.travel < -21.51);
  assert.ok(site.cart[0]+site.travel+site.coachOffset[0]+bodyRadius < -21.51);
  assert.ok(site.learner[0]+bodyRadius < -21.51);
  for(let z=3.4;z<8.59;z+=.15)for(let x=-26.07;x<=-21.22;x+=.23){
    const surface=down(x,z,3,[ramp]);if(!surface)continue;
    const roof=down(x,z,10,[arcade]);
    if(roof)assert.ok(roof.point.y-surface.point.y>2.20);
    assert.ok(!down(x,z,surface.point.y+2.20,[arcade]));
  }
});

test("both people and all four rolling casters have support throughout a lesson",()=>{
  const [cx,cy,cz]=site.cart;
  for(let t=0;t<20;t+=.25){
    const p=workshopPerformance(t,true);
    assert.ok(p.offset>=0&&p.offset<=site.travel && p.point>=0&&p.point<=1);
    if(p.speed>0)assert.ok(p.point<.001);
    for(const [x,z] of [[site.learner[0],site.learner[2]],[cx+p.offset+site.coachOffset[0],cz],
      ...[-.32,.30].flatMap(x=>[-.255,.255].map(z=>[cx+p.offset+x,cz+z]))]){
      const floor=down(x,z,cy+.20,[arcade]);
      assert.ok(floor && Math.abs(floor.point.y-cy)<.016);
    }
  }
  const [min,max]=[site.pad[0],site.pad[2]];
  for(let x=min[0]+.04;x<max[0];x+=.25)for(let z=min[1]+.04;z<max[1];z+=.27)
    assert.ok(!down(x,z,5,plants),"vegetation intersects the working platform");
  assert.deepEqual(Object.keys(workshopLessons),["flask","docker"]);
  assert.deepEqual([0,.79,.8,1.59,1.6,2.4].map(workshopFrame),[0,0,1,1,2,2]);
  for(const lesson of Object.values(workshopLessons))assert.equal(lesson.frames.length,3);
});
