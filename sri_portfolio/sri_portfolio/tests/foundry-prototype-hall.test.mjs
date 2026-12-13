import assert from "node:assert/strict";
import test from "node:test";
import { DoubleSide, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import { madeStop } from "../app/lib/made-campus-views.mjs";
import { foundryMeshTarget } from "../app/lib/foundry-visit-targets.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const { scene } = await shippedModel(madeCampus.source.split("?")[0]);
const get = name => scene.getObjectByName(name);
const hall = get("Made_HackathonHall");
const building = get("Made_Hall_Architecture");
const glass = get("Made_Hall_ClerestoryGlazing");
const ramp = get("Made_HallApproach");
const down = new Vector3(0,-1,0);
const all = [];
scene.traverse(mesh => {
  if (!mesh.isMesh) return;
  mesh.material.side = DoubleSide;
  all.push(mesh);
});
function ray(position,direction,meshes,far=Infinity) {
  return new Raycaster(new Vector3(...position),direction,0,far).intersectObjects(meshes,false)[0];
}

test("the decoded hall entrance supports the whole four-metre approach and clears its door leaves",()=>{
  for (let z=-21.05; z>=-26.40; z-=.07) {
    for (let x=23.005; x<=27; x+=.10) {
      const foot = ray([x,2.65,z],down,[ramp,building]);
      assert.ok(foot && foot.point.y>=2.20 && foot.point.y<=2.41,`missing threshold at ${x}, ${z}`);
      const interior = ray([x,foot.point.y+2.13,z],down,hall.children,2.10);
      assert.ok(!interior,`blocked headroom at ${x}, ${z}: ${interior?.object.name}`);
    }
  }
  assert.ok(ray([25,2.6,-24.96],down,[ramp]).point.y > ray([25,2.6,-21.05],down,[ramp]).point.y+.15);
});

test("both lenses stand on real human-height footing at the entrance, inside the model room and on the quay",()=>{
  for (const [id,ground] of [["hackathons",ramp],["prototype-bench",building],["hall-shore",get("Made_NorthServiceStrip")]]) {
    const stop=madeStop(id);
    for(const {position,target} of [stop,stop.portrait]){
      for (const dx of [-.20,.20]) for(const dz of [-.17,.17]) {
        const foot=ray([position[0]+dx,position[1],position[2]+dz],down,all);
        assert.equal(foot?.object.name,ground.name);
        assert.ok(foot.distance>=1.55 && foot.distance<=1.89);
      }
      const forward=new Vector3(...target).sub(new Vector3(...position)).normalize();
      assert.ok(!ray(position,forward,all,1.50),`${id} starts inside another elevation`);
    }
  }
});

test("waterfront windows open into occupied rooms, and the actual contour model points to its local stop",()=>{
  const east=new Vector3(1,0,0), south=new Vector3(0,0,1);
  const glassHit=ray([20.70,5.03,-39],south,[glass]);
  assert.ok(glassHit && glassHit.distance<4.5);
  assert.ok(!ray([20.70,5.03,-39],south,[building],4.5));
  const sodaShell=get("SoDA_Architecture"),sodaGlass=get("SoDA_Glazing");
  const studio=madeCampus.studios.find(s=>s.id==="soda");
  const y=studio.center[1]+6.70,z=studio.center[2]+3.43;
  assert.ok(ray([-45,y,z],east,[sodaGlass],7.6));
  assert.ok(!ray([-45,y,z],east,[sodaShell],7.6));
  const relief=get("Made_Hall_TerrainModel"),stream=get("Made_Hall_Watershed");
  for(const model of [relief,stream])assert.equal(foundryMeshTarget(model.name)[1],"prototype-bench");
  const high=ray([30.1,5.0,-29.7],down,[relief]);
  assert.ok(high && high.point.y-2.4>1.38);
});

test("the watershed follows the visitor-facing terraces at usable scale in both lenses",()=>{
  const stream=get("Made_Hall_Watershed"), terrain=get("Made_Hall_TerrainModel");
  const mesh=stream.geometry, pos=mesh.attributes.position;
  const view=madeStop("prototype-bench");
  for(const [shot,w,h] of [[view,1280,800],[view.portrait,390,844]]){
    const camera=new PerspectiveCamera(shot.fov,w/h,.1,300);
    camera.position.set(...shot.position);
    camera.lookAt(...shot.target);
    camera.updateMatrixWorld();
    const visibleHeights=new Set(), pixels=[];
    for(let i=0;i<mesh.index.count;i+=3){
      const center=new Vector3();
      for(let j=0;j<3;j++)center.add(stream.localToWorld(new Vector3().fromBufferAttribute(pos,mesh.index.getX(i+j))));
      center.multiplyScalar(1/3);
      const toward=center.clone().sub(camera.position);
      if(new Raycaster(camera.position,toward.clone().normalize(),0,toward.length()-.005).intersectObject(terrain,false).length)continue;
      visibleHeights.add(Math.round(center.y/.06));
      const p=center.clone().project(camera);
      if(Math.abs(p.x)<1 && Math.abs(p.y)<1)pixels.push([p.x*w/2,p.y*h/2]);
    }
    assert.ok(visibleHeights.size>=7,"the catchment must descend all six physical terraces in plain sight");
    const span=axis=>Math.max(...pixels.map(p=>p[axis]))-Math.min(...pixels.map(p=>p[axis]));
    assert.ok(Math.hypot(span(0),span(1))>75,"the stream should be traceable at native viewport resolution");
  }
});
