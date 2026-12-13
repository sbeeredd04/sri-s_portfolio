import test from "node:test";
import assert from "node:assert/strict";
import {Box3, Group, PerspectiveCamera, Raycaster, Triangle, Vector3} from "three";
import {sceneryLoft as site, loftView, setBackdropHeight} from "../app/lib/scenery-loft.mjs";
import {afterHoursCoastSource} from "../app/lib/after-hours-coast-source.mjs";
import {sceneryLoftSource} from "../app/lib/scenery-loft-source.mjs";
import {raisedContentPoint} from "../app/lib/authored-island-sites.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";
import {worldPavingGeometry} from "../app/lib/world-paths.mjs";
import {orbitCoasts} from "../app/lib/orbit-coast-sources.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";
import layout from "../asset-src/stats/after-hours-source-layout.json" with {type:"json"};

const [model,coast,orbit]=await Promise.all([sceneryLoftSource,afterHoursCoastSource,orbitCoasts.court]
  .map(source=>shippedModel(source.split("?")[0],{geometryOnly:true})));
const mesh=name=>model.scene.getObjectByName("SceneDock_"+name);
const point=(x,y,z)=>new Vector3(x,y,z);
const ray=(meshes,from,dir,range)=>new Raycaster(from,dir,0,range).intersectObjects(meshes,true)[0];
const down=point(0,-1,0);
const bounds=object=>new Box3().setFromObject(object,true);
const ground=coast.scene.getObjectByName("AfterHours_ContinuousCoast");
const terrace=coast.scene.getObjectByName("AfterHours_LoftViewingTerrace");
const approach=coast.scene.getObjectByName("AfterHours_SceneDockApproach");

test("the dock foundation follows the actual bank and clears adjacent courts, seating, all paving and connecting roads",()=>{
  const envelope=bounds(mesh("Envelope"));
  for(const x of [envelope.min.x+.5,envelope.max.x-.5]){
    for(const z of [envelope.min.z+.5,envelope.max.z-.5]){
      const surface=ray([ground],point(x,site.floor+.1,z),down,.6);
      assert(surface && surface.point.y>envelope.min.y && site.floor-surface.point.y<.17);
    }
  }
  // Use the full rendered overhang in plan, including the upper-floor edge.
  for(const neighbor of [...layout.courtFootprints,...layout.obstacles,...layout.paving]){
    for(let i=1;i+1<neighbor.polygon.length;i++){
      const tri=new Triangle(...[neighbor.polygon[0],neighbor.polygon[i],neighbor.polygon[i+1]]
        .map(([x,z])=>point(x,site.floor,z)));
      assert(!envelope.intersectsTriangle(tri),"intersects "+neighbor.name);
    }
  }
  const road=worldPavingGeometry();
  const origin=worldPoint("court",[0,0,0]);
  const triangle=new Triangle();
  for(let i=0;i<road.index.count;i+=3){
    for(const [k,v] of [triangle.a,triangle.b,triangle.c].entries()){
      v.fromBufferAttribute(road.attributes.position,road.index.getX(i+k)).sub(origin);
    }
    assert(!envelope.intersectsTriangle(triangle),"coastal road enters the dock");
  }
  const roof=ray([orbit.scene],point(-19.4,21,40.2),down,4);
  assert(roof && Math.abs(roof.point.y-site.towerRoof)<.22,"the survey model carries the tower");
  assert(model.bytes.length<150000);
  assert.equal(model.scene.getObjectsByProperty("isMesh",true).length,6);
});

test("the public door admits people at full width and the real gallery stair has standing headroom at every tread",()=>{
  const floorMeshes=[model.scene,approach,terrace];
  for(const offset of [-.81,-.4,0,.4,.81]){
    for(let z=site.plan[3]+.65;z>=site.plan[3]-1.7;z-=.12){
      const eye=point(site.doorX+offset,site.floor+1.98,z);
      const floor=ray(floorMeshes,eye,down,2.03);
      assert(floor && Math.abs(floor.point.y-site.floor)<.013,"doorway floor at "+eye.toArray());
    }
    const across=ray([model.scene],point(site.doorX+offset,site.floor+1.73,site.plan[3]+.30),point(0,0,-1),1.70);
    assert(!across,"door jamb or glazing obstructs entry");
  }
  const sx=site.plan[1]-1.0, start=site.plan[3]-2.02;
  for(let i=0;i<22;i++){
    const height=site.floor+(6.56-site.floor)*(i+1)/22;
    for(const offset of [-.36,0,.36]){
      const eye=point(sx+offset,height+1.97,start-(i+.5)*.247);
      const tread=ray([model.scene],eye,down,2.01);
      assert(tread && Math.abs(tread.point.y-height)<.01,"headroom or footing at tread "+(i+1));
    }
  }
});

test("the moving painted drop meets its three lift lines through the whole stroke, with clear travel to the fixed head",()=>{
  const rig=model.scene.clone(true),lines=new Group();
  const drop=rig.getObjectByName("SceneDock_PaintedDrop"),ropes=rig.getObjectByName("SceneDock_LiftLines");
  lines.position.set(0,site.sheaveY,site.cloth.z);
  rig.add(lines);rig.updateMatrixWorld(true);lines.attach(ropes);
  const parts={lines,drop,restY:drop.position.y};
  for(const lift of [0,site.cloth.travel/2,site.cloth.travel,0]){
    setBackdropHeight(parts,lift);
    rig.updateMatrixWorld(true);
    const cable=bounds(ropes),canvas=bounds(drop);
    assert(Math.abs(cable.min.y-canvas.max.y)<.005);
    assert(Math.abs(cable.max.y-site.sheaveY)<.005);
    for(const x of [canvas.min.x+.15,site.cloth.centerX,canvas.max.x-.15]){
      assert(!ray([mesh("Envelope"),mesh("Workshop")],point(x,canvas.min.y,site.cloth.z),point(0,1,0),canvas.max.y-canvas.min.y));
    }
  }
});

test("both terrace cameras see the printed field through the glazed bay at both ends of its travel",()=>{
  const obstacles=[coast.scene,mesh("Envelope"),mesh("Fixtures"),mesh("Workshop")];
  for(const [view,aspect] of [[loftView,1.6],[loftView.portrait,390/844]]){
    const camera=new PerspectiveCamera(view.fov,aspect,.1,100);
    camera.position.fromArray(raisedContentPoint("court",view.position));
    camera.lookAt(...raisedContentPoint("court",view.target));camera.updateMatrixWorld();
    const support=ray([terrace],camera.position,down,1.75);
    assert(support && Math.abs(camera.position.y-support.point.y-1.68)<.01);
    for(const lift of [0,site.cloth.travel]){
      let visible=0;
      for(let i=0;i<7;i++)for(let j=0;j<7;j++){
        const target=point(site.cloth.centerX+(i-3)*site.cloth.width/7,
          site.cloth.bottom+lift+(j+.5)*site.cloth.height/7,site.cloth.z+.061);
        const delta=target.clone().sub(camera.position);
        const first=ray(obstacles,camera.position,delta.clone().normalize(),delta.length()-.012);
        const ndc=target.clone().project(camera);
        if(!first && Math.abs(ndc.x)<1 && Math.abs(ndc.y)<1)visible++;
      }
      assert(visible>=41,"only "+visible+"/49 samples in the open sightline at lift "+lift+" aspect "+aspect);
    }
  }
});
