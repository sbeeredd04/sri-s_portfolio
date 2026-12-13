import test from "node:test";
import assert from "node:assert/strict";
import {Box3,BoxGeometry,Mesh,Raycaster,Triangle,Vector3} from "three";
import {cinemaQuay,quayEdgeView,quayFloor,quayWalks,quayWalkStart} from "../app/lib/cinema-quay.mjs";
import {raisedContentPoint} from "../app/lib/authored-island-sites.mjs";
import {afterHoursCoastSource} from "../app/lib/after-hours-coast-source.mjs";
import {cinemaQuayHardware} from "../app/lib/cinema-quay-source.mjs";
import {entertainmentPaths} from "../app/lib/entertainment-layout.mjs";
import {pavingPlacements,pavingSize} from "../app/lib/paving-layout.mjs";
import {makeWalkNetwork,walkStart} from "../app/lib/walk-network.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";
import {worldPavingGeometry} from "../app/lib/world-paths.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";

const read=src=>shippedModel(src.split("?")[0], {geometryOnly:true});
const [{scene:coast},{scene:hardware,bytes}]=await Promise.all([read(afterHoursCoastSource),read(cinemaQuayHardware)]);
const deck=coast.getObjectByName("AfterHours_QuayPromenade");
const court=coast.getObjectByName("AfterHours_QuayBenchCourt");
const wall=coast.getObjectByName("AfterHours_QuayRetainingWall");
const worldBase=worldPoint("court",[0,0,0]);
const publicSurfaces=[deck,...["AfterHours_LawnReturn","AfterHours_SceneDockApproach",
  "AfterHours_LoftViewingTerrace"].map(name=>coast.getObjectByName(name))];
const shape=new BoxGeometry(...pavingSize);
for(const s of pavingPlacements("entertainment",entertainmentPaths)){
  const stone=new Mesh(shape);
  stone.position.set(s.x,2.8+s.y,43+s.z);
  stone.scale.y=s.height/pavingSize[1];
  stone.updateMatrixWorld();
  publicSurfaces.push(stone);
}
const down=new Vector3(0,-1,0);
const hit=(meshes,point,dir,far)=>new Raycaster(point,dir,0,far).intersectObjects(meshes,true)[0];
const physicalRoad=new Mesh(worldPavingGeometry());
physicalRoad.position.copy(worldBase).multiplyScalar(-1);physicalRoad.updateMatrixWorld(true);

test("the promenade spans the actual south bank, drains seaward and meets a wall below tide",()=>{
  for(let i=1;i<cinemaQuay.sections.length;i++){
    const [xa,ia,ea]=cinemaQuay.sections[i-1], [xb,ib,eb]=cinemaQuay.sections[i];
    for(const t of [.08,.30,.56,.89]){
      const x=xa+(xb-xa)*t, inside=ia+(ib-ia)*t, outside=ea+(eb-ea)*t;
      const heights=[];
      for(let k=0;k<9;k++){
        const z=inside+.05+(outside-inside-cinemaQuay.edgeWidth-.10)*k/8;
        const ground=hit([deck],new Vector3(x,8,z),down,8);
        assert(ground && Math.abs(ground.point.y-quayFloor(x,z)[1])<.005);
        heights.push(ground.point.y);
      }
      assert(heights[0]-heights.at(-1)>.059);
      const toe=hit([wall],new Vector3(x,-.84,outside+1),new Vector3(0,0,-1),2);
      assert(toe && Math.abs(toe.point.z-outside)<.006,"wall continues below low water");
    }
  }
  for(const [a,b,n,f] of cinemaQuay.planters){
    assert(!hit([court],new Vector3((a+b)/2,6,(n+f)/2),down,5),"open soil in the palm well");
    assert(hit([hardware.getObjectByName("Quay_RootBedsAndRushes")],new Vector3(a+.23,6,n+.23),down,5));
  }
});

test("the rendered footway supports the playable walk across its full cruising width and clears quay fittings and bay roads",()=>{
  const path=makeWalkNetwork().filter(e=>e.authoredPath==="cinema-quay");
  assert.equal(path.length,quayWalks.reduce((n,pts)=>n+pts.length-1,0));
  const start=walkStart("court",false,"cinema-quay");
  assert(start.position.distanceTo(worldPoint("court",quayWalkStart[0]))<.003);
  const road=physicalRoad.geometry;
  let count=0;
  for(const {a,b,half} of path){
    const p=a.clone().sub(worldBase),q=b.clone().sub(worldBase);
    const side=new Vector3(q.z-p.z,0,p.x-q.x).normalize();
    const body=new Box3();
    for(let i=0;i<=Math.ceil(p.distanceTo(q)/.22);i++)for(const lane of [-half,0,half]){
      const sample=p.clone().lerp(q,i/Math.ceil(p.distanceTo(q)/.22)).addScaledVector(side,lane*.96);
      const eye=sample.clone();eye.y+=1.92;
      const ground=hit(publicSurfaces,eye,down,2.02);
      assert(ground && Math.abs(ground.point.y-sample.y)<.045,"bearing at "+sample.toArray());
      const hardwareHit=hit([hardware],eye,down,1.87);
      assert(!hardwareHit,"fitting obstructs visitor at "+sample.toArray());
      body.expandByPoint(sample);body.expandByPoint(eye);count++;
    }
    const triangle=new Triangle();
    for(let ii=0;ii<road.index.count;ii+=3){
      for(const [j,v] of [triangle.a,triangle.b,triangle.c].entries())
        v.fromBufferAttribute(road.attributes.position,road.index.getX(ii+j)).applyMatrix4(physicalRoad.matrixWorld);
      assert(!body.intersectsTriangle(triangle),"connecting road crosses the shore promenade");
    }
  }
  assert(count>500);
  assert(bytes.length<140000);
});


test("both shore inspection cameras stand on paving and see the seaward mooring horn through the guard",()=>{
  const steel=hardware.getObjectByName("Quay_RailsAndDrain");
  for(const view of [quayEdgeView,quayEdgeView.portrait]){
    const eye=new Vector3(...raisedContentPoint("court",view.position));
    const stone=hit([deck],eye,down,2);
    assert(stone && Math.abs(eye.y-stone.point.y-1.68)<.01);
    for(const offset of [-.14,.14]){
      const horn=new Vector3(...raisedContentPoint("court",view.target));
      horn.x+=offset;
      const direction=horn.clone().sub(eye).normalize();
      const nearest=hit([steel],eye,direction,eye.distanceTo(horn)+.1);
      assert(nearest && nearest.point.distanceTo(horn)<.10,`view blocked before cleat at ${horn.toArray()}`);
    }
  }
});
