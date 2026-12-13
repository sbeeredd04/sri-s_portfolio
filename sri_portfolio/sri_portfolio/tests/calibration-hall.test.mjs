import test from "node:test";
import assert from "node:assert/strict";
import {Box3,Mesh,PerspectiveCamera,Raycaster,Triangle,Vector3} from "three";
import {shippedModel} from "./helpers/authored-model.mjs";
import {hallWalk,hallWalkWidth,hallCenter,hallDeck,hallViews,hallIndex,hallSconces,gaugeDial,gaugePivot,gaugeSampleAngle,gaugeSampleMicrons} from "../app/lib/calibration-hall.mjs";
import gaugeBench from "../app/lib/gauge-bench.json" with {type:"json"};
import portal from "../app/lib/calibration-portal.json" with {type:"json"};
import {quayGeometry} from "../app/lib/calibration-quay.mjs";
import {madeCampus} from "../app/lib/made-campus-data.mjs";
import {worldPavingGeometry} from "../app/lib/world-paths.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";

const {scene:campus}=await shippedModel(madeCampus.source.split("?")[0]);
const {scene:hall}=await shippedModel("/models/islands/calibration-hall.glb",{geometryOnly:true});

test("the comparator compares two machined blocks on a centred, independently movable needle",()=>{
  const bounds=name=>new Box3().setFromObject(hall.getObjectByName(name),true);
  const master=bounds("GaugeMaster").getSize(new Vector3());
  const sample=bounds("GaugeSample").getSize(new Vector3());
  assert.ok(Math.abs(master.y-.064)<1e-6);
  assert.ok(Math.abs((sample.y-master.y)*1e6-gaugeSampleMicrons)<.1);
  const needle=bounds("GaugeNeedle"), pivot=hall.localToWorld(new Vector3(...gaugePivot));
  assert.ok(needle.containsPoint(pivot));
  assert.ok(needle.max.y-pivot.y>gaugeBench.dialRadius*.75);
  assert.equal(gaugeSampleAngle,-8*7*Math.PI/180);
});
hall.position.set(...hallCenter);
hall.updateMatrixWorld(true);
const quay=new Mesh(quayGeometry());
const down=new Vector3(0,-1,0);

test("the full visitor route is supported and clears structures from promenade to instrument",()=>{
  for(let i=1;i<hallWalk.length;i++){
    const a=new Vector3(...hallWalk[i-1]),b=new Vector3(...hallWalk[i]);
    const across=b.clone().sub(a);
    across.set(-across.z,0,across.x).normalize();
    const steps=Math.ceil(a.distanceTo(b)/.16);
    for(let n=0;n<=steps;n++)for(let lane=-3;lane<=3;lane++){
      const p=a.clone().lerp(b,n/steps).addScaledVector(across,lane*hallWalkWidth/6);
      const ray=new Raycaster(p.clone().add(new Vector3(0,2.05,0)),down,0,2.14);
      const hits=ray.intersectObjects([campus,quay,hall],true);
      assert.ok(hits.length && Math.abs(hits[0].point.y-p.y)<.055,
        `leg ${i} at ${p.toArray()}: ${hits[0]?.object.name} at ${hits[0]?.point.y}`);
    }
  }
});

test("the extension clears every rendered local paving mesh and connecting road",()=>{
  const {west,east,north,south}=hallDeck;
  const lot=new Box3(new Vector3(west,-3,north),new Vector3(east,25,south));
  campus.traverse(mesh=>{
    if(mesh.isMesh) assert.ok(!lot.intersectsBox(new Box3().setFromObject(mesh,true)),mesh.name);
  });
  const road=worldPavingGeometry();
  const origin=worldPoint("projects",[0,0,0]);
  const triangle=new Triangle();
  for(let i=0;i<road.index.count;i+=3){
    for(const [j,p] of [triangle.a,triangle.b,triangle.c].entries())
      p.fromBufferAttribute(road.attributes.position,road.index.getX(i+j)).sub(origin);
    assert.ok(!lot.intersectsTriangle(triangle),"road enters the quay extension");
  }
});

test("both arrival cameras stand on the pier deck and face the working entrance",()=>{
  const view=hallViews["calibration-hall"];
  for(const lens of [view,view.portrait]){
    const eye=new Vector3(...lens.position);
    const footing=new Raycaster(eye,down,0,1.8).intersectObject(campus)[0];
    assert.ok(footing?.object.name==="Made_SEPierTHeadPiles" && Math.abs(eye.y-footing.point.y-1.66)<.04,"standing eye height");
    const opening=new Vector3(hallCenter[0]-8.13,hallCenter[1]+2.7,hallCenter[2]+10);
    const toward=opening.clone().sub(eye);
    const block=new Raycaster(eye,toward.clone().normalize(),0,toward.length()-.1).intersectObjects([campus,quay,hall],true);
    assert.equal(block.length,0,"clear view to the loading bay");
    for(const [dy,dz] of [[0,0],[.65,0],[-.65,0],[0,.65],[0,-.65],[.45,.45],[.45,-.45],[-.45,.45],[-.45,-.45]]){
      const dial=new Vector3(...hallCenter).add(new Vector3(...hallIndex));
      dial.y+=dy;
      dial.z+=dz;
      const sight=dial.sub(eye);
      const ray=new Raycaster(eye,sight.clone().normalize(),0,sight.length()-.11);
      assert.equal(ray.intersectObjects([campus,quay,hall],true).length,0,"optical face visible from arrival");
    }
  }
});

test("the portrait pier view frames the full ceramic arch and glazed vault above its controls",()=>{
  const view=hallViews["calibration-hall"].portrait;
  for(const [width,height] of [[360,800],[390,844],[430,932]]){
    const camera=new PerspectiveCamera(view.fov,width/height,.1,250);
    camera.position.fromArray(view.position);
    camera.lookAt(...view.target);
    camera.updateMatrixWorld(true);
    const point=new Vector3();
    for(const name of ["Glazed_barrel_bay","Ceramic_rib_panel"]){
      const mesh=hall.getObjectByName(name),position=mesh.geometry.getAttribute("position");
      const bounds=new Box3();
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).project(camera);
        bounds.expandByPoint(point.set((1+point.x)*width/2,(1-point.y)*height/2,0));
      }
      assert.ok(bounds.min.x>5 && bounds.max.x<width-5,`${name} side edges at ${width}px`);
      assert.ok(bounds.min.y>178 && bounds.max.y<height-220,`${name} clears the phone controls`);
      assert.ok(bounds.max.x-bounds.min.x>width*.77,`${name} remains legible`);
    }
  }
});

test("the shipped loading aperture, canopy and lamp guards line up with the working bay",()=>{
  const point=(x,y,z)=>new Vector3(x,y,z).add(new Vector3(...hallCenter));
  const inward=new Vector3(1,0,0),up=new Vector3(0,1,0);
  for(let z=5.3;z<=12.4;z+=.15){
    for(const y of [1.1,2.5,4.2]){
      const opening=new Raycaster(point(-10,y,z),inward,0,3).intersectObject(hall);
      assert.equal(opening.length,0,"loading envelope clear to 4.2m");
    }
    const hood=new Raycaster(point(-8.8,5.70,z),up,0,.66).intersectObject(hall)[0];
    assert.ok(hood,"continuous canopy over the aperture");
  }
  for(const station of hallSconces){
    const start=point(...station);
    start.y+=.10;
    const fixture=new Raycaster(start,inward,0,.20).intersectObject(hall)[0];
    assert.equal(fixture?.object.material.name,"Warm opal","emitter fixed to the lamp face");
  }
});

test("the playable optic has a crowned face inside its retaining ring",()=>{
  const glass=[];
  hall.traverse(mesh=>{
    if(mesh.isMesh && mesh.material.name==="Optical glass")glass.push(mesh);
  });
  const depths=[0,.28,.55].map(radius=>{
    const start=new Vector3(...hallCenter).add(new Vector3(-4,hallIndex[1]+radius,hallIndex[2]));
    const hit=new Raycaster(start,new Vector3(1,0,0),0,2).intersectObjects(glass)[0];
    assert.ok(hit,"optical element covers the aperture");
    return hit.point.x;
  });
  assert.ok(depths[0]<depths[1] && depths[2]-depths[0]>.065 && depths[2]-depths[0]<.085,
    "glass curves away from the visitor toward the cell");
});

const instrumentPoint=(x,station,height)=>new Vector3(hallCenter[0]-x,hallCenter[1]+height,hallCenter[2]-station);
const forward=new Vector3(1,0,0);
test("counterbored alloy carries the lens fasteners and the entire graduated annulus",()=>{
  const axis=-portal.benchStation;
  const machined=[];
  hall.traverse(n=>{if(n.isMesh && n.material.name==="Satin machined aluminium")machined.push(n);});
  for(const angle of [.19,1.38,2.67,4.08,5.68])for(const r of [.653,.71,.801]){
    const p=instrumentPoint(3.14,axis+r*Math.cos(angle),1.91+r*Math.sin(angle));
    const face=new Raycaster(p,forward,0,.45).intersectObjects(machined)[0];
    assert(face && Math.abs(face.distance-(3.14-2.867))<.003,"full metal face between glass and fastener circle");
    assert(face.object.material.map && face.uv,"visible machined grain exported on the front flange");
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const p=instrumentPoint(3.14,axis+.797*Math.cos(a),1.91+.797*Math.sin(a));
    const hits=new Raycaster(p,forward,0,.45).intersectObject(hall,true);
    const screw=hits.find(h=>h.object.material.name==="Blue graphite structural steel");
    const face=hits.find(h=>h.object.material.name==="Satin machined aluminium");
    assert(screw && face && face.distance>screw.distance && face.distance-screw.distance<.053,
      "cap screw passes into its load-bearing flange");
  }
});

test("the crowned optical window opens onto a real stepped bore, rear element and axial witness",()=>{
  const near=hallViews["calibration-bench"];
  const axis=-portal.benchStation;
  const layers=(origin,dir)=>new Raycaster(origin,dir,0,8).intersectObject(hall,true);
  for(const [radius,depth] of [[.57,2.717],[.52,2.635],[.47,2.535],[.41,2.427],[.35,2.335]]){
    const hits=layers(instrumentPoint(2.94,axis+radius*.8,1.91+radius*.6),forward);
    const shoulder=hits.find(hit=>hit.object.material.name==="Blue graphite structural steel");
    assert(shoulder && Math.abs(2.94-shoulder.distance-depth)<.004,"stepped anti-reflection baffle at working depth");
  }
  for(const lens of [near,near.portrait]){
    const eye=new Vector3(...lens.position);
    for(const [offset,dy] of [[-.19,.16],[.19,.16],[-.19,-.16],[.19,-.16],[.04,.04]]){
      const target=instrumentPoint(2.304,axis+offset,1.91+dy);
      const hits=layers(eye,target.sub(eye).normalize());
      assert.equal(hits[0]?.object.material.name,"Optical glass","clear line to the coated window");
      const next=hits.find(h=>h.object.material.name!=="Optical glass");
      assert.equal(next?.object.material.name,"Coated objective doublet","clear line through the actual barrel");
      const axialDepth=next.point.x-hits[0].point.x;
      assert(axialDepth>.51 && axialDepth<.57,"glass-to-doublet depth along the optical axis");
    }
  }
  const nonCentre=layers(instrumentPoint(2.40,axis+.064,1.91+.048),forward);
  assert.equal(nonCentre[0].object.material.name,"Warm opal");
  assert.equal(nonCentre[1].object.material.name,"Coated objective doublet");
  assert(nonCentre[1].distance-nonCentre[0].distance<.006,"witness belongs to the optical cell");
});

test("continuous bed rails bear on the six mineral piers from the concrete floor to the optical saddles",()=>{
  for(const x of [-1.3,.6,2.55])for(const offset of [-.60,.60]){
    const p=instrumentPoint(x+.14,-portal.benchStation+offset,1.04);
    const hits=new Raycaster(p,down,0,.95).intersectObject(hall,true);
    const heights=mat=>hits.filter(h=>h.object.material.name===mat).map(h=>h.point.y-hallCenter[1]);
    assert(heights("Cast concrete foundations").some(h=>Math.abs(h-.740)<.004));
    for(const height of [.7805,.9325,1.015]){
      assert(heights("Blue graphite structural steel").some(h=>Math.abs(h-height)<.004),"bearing rail or saddle missing");
    }
    assert(heights("Cast workshop floor").some(h=>Math.abs(h-.170)<.004));
  }
  for(const x of [-.61,-.20,.95,1.50,2.10])for(const offset of [-.60,.60]){
    const point=instrumentPoint(x,-portal.benchStation+offset,.98);
    const hit=new Raycaster(point,down,0,.07).intersectObject(hall,true)[0];
    assert(hit?.object.material.name==="Blue graphite structural steel","continuous longitudinal bed rail");
  }
});

test("the gauge-room comparator bears on the timber counter in front of its fitted cabinet and two hanging instruments",()=>{
  const timber=[];
  hall.traverse(n=>{if(n.isMesh && n.material.name==="Sealed instrument bench")timber.push(n);});
  for(const x of [gaugeBench.axis-.17,gaugeBench.axis+.17])for(const dy of [-.17,.17]){
    const hits=new Raycaster(instrumentPoint(x,gaugeBench.station+dy,1.30),down,0,.32)
      .intersectObject(hall,true);
    assert(hits.some(h=>h.object.material.name==="Lapped charcoal granite" && Math.abs(h.point.y-hallCenter[1]-1.131)<.003));
    assert(hits.some(h=>timber.includes(h.object) && h.object.material.map && Math.abs(h.point.y-hallCenter[1]-gaugeBench.counterTop)<.002));
  }
  for(const [x,r] of [[10.312,.111],[10.828,.146]]){
    const lining=new Raycaster(instrumentPoint(x,14.04,1.64),new Vector3(0,0,-1),0,.45).intersectObject(hall,true)[0];
    assert.equal(lining?.object.material.name,"Warm gray instrument-room panels","light liner behind the dark measuring bow");
    for(const angle of [.88,1.51,2.53,3.50]){
      const point=instrumentPoint(x+Math.cos(angle)*r,14.04,1.868+Math.sin(angle)*r);
      const hits=new Raycaster(point,new Vector3(0,0,-1),0,.33).intersectObject(hall,true);
      const bow=hits.find(h=>h.object.material.name==="Blue graphite structural steel");
      assert(bow && Math.abs(bow.distance-.268)<.004,"actual cast micrometer bow in the open case");
      if(angle===.88)assert(hits[0].object.material.name==="Oxidized brass fittings" && bow.distance-hits[0].distance<.010,
        "the brass rack engages the micrometer bow");
      else assert.equal(hits[0],bow,"working bow unobstructed");
    }
    const drawer=new Raycaster(instrumentPoint(x+.15,13.96,1.20),new Vector3(0,0,-1),0,.31).intersectObjects(timber)[0];
    assert(drawer && drawer.object.material.map,"reference drawer fronts face the working aisle");
  }
});

test("the packed close finishes preserve circumferential machining and the warm long grain of the fitted bench",async()=>{
  const {NodeIO}=await import("@gltf-transform/core");
  const {ALL_EXTENSIONS}=await import("@gltf-transform/extensions");
  const {MeshoptDecoder}=await import("meshoptimizer");
  const {default:sharp}=await import("sharp");
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder});
  const doc=await io.read(new URL("../public/models/islands/calibration-hall.glb",import.meta.url).pathname);
  for(const [material,metal] of [["Satin machined aluminium",true],["Sealed instrument bench",false]]){
    const map=doc.getRoot().listMaterials().find(m=>m.getName()===material).getBaseColorTexture();
    assert.equal(map.getMimeType(),"image/webp");
    assert.deepEqual(map.getSize(),[256,256]);
    const {data,info}=await sharp(map.getImage()).removeAlpha().raw().toBuffer({resolveWithObject:true});
    let along=0,across=0,warmth=0,n=0;
    for(let y=1;y<info.height;y++)for(let x=1;x<info.width;x++){
      const i=(y*info.width+x)*3;
      along+=Math.abs(data[i+1]-data[i-2]);
      across+=Math.abs(data[i+1]-data[i-info.width*3+1]);
      warmth+=data[i]-data[i+2];n++;
    }
    assert(across>along*2 && across/n>2,"brushing and timber grain stay legible in the material's long axis");
    assert(metal ? Math.abs(warmth/n)<5 : warmth/n>35);
    assert(map.getImage().length<7000,"a phone streams each of the close finishes in under 7 kB");
  }
});

test("the island overview retains the glazed gable and its actual horizontal glazing bars", async () => {
  const {hallDistantSource} = await import("../app/lib/calibration-hall-source.mjs");
  const {scene, bytes} = await shippedModel(hallDistantSource.split("?")[0], {geometryOnly:true});
  assert.ok(bytes.length < 256000, "the globe shares this compact shell");
  const steel = [], panes = [];
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (mesh.material.name.includes("structural steel")) steel.push(mesh);
    if (mesh.material.name.includes("low-iron glazing")) panes.push(mesh);
  });
  for (const side of [-1, 1]) {
    const direction = new Vector3(0, 0, -side);
    const ray = y => new Raycaster(new Vector3(.52, y, 15 * side), direction, 0, 1.1);
    assert.ok(ray(4.4).intersectObjects(steel).length, "crossbar at the native transom height");
    assert.equal(ray(3.74).intersectObjects(steel).length, 0, "clear aperture between bars");
    assert.ok(ray(3.74).intersectObjects(panes).length, "architectural glazing inside the opening");
  }
});

test("both gauge room views stand on the entry floor with the comparator face in clear sight",()=>{
  for(const shot of [hallViews["gauge-room"],hallViews["gauge-room"].portrait]){
    const eye=new Vector3(...shot.position);
    const support=new Raycaster(eye,down,0,2).intersectObject(hall,true)[0];
    assert.ok(support && Math.abs(support.distance-1.65)<.015,"visitor stands inside the door on the slab");
    const radius=gaugeBench.dialRadius*.67;
    for(const [dx,dy] of [[0,0],[-radius,0],[radius,0],[0,radius],[0,-radius]]){
      const sample=new Vector3(...gaugeDial).add(new Vector3(dx,dy,0));
      const toward=sample.sub(eye), distance=toward.length();
      const first=new Raycaster(eye,toward.normalize(),0,distance+.03).intersectObjects([campus,quay,hall],true)[0];
      assert.ok(first && Math.abs(first.distance-distance)<.025,"visible dial face or needle at each sample");
    }
  }
});

test("the gauge room stair meets the upper gallery and the entrance divides the sill into two risers",()=>{
  function floorAt(x,z,height){
    const start=new Vector3(hallCenter[0]-x,hallCenter[1]+height+.10,hallCenter[2]-z);
    const hit=new Raycaster(start,down,0,.23).intersectObject(hall,true)[0];
    assert.ok(hit && Math.abs(hit.point.y-hallCenter[1]-height)<.025,"missing tread at "+[x,z,height]);
  }
  for(let z=12.95;z<14.27;z+=.045)for(const x of [9.29,9.54,9.81])floorAt(x,z,2.61);
  for(let x=9.34;x<10.91;x+=.045)for(const z of [13.81,14.10])floorAt(x,z,2.61);
  for(const z of [10.95,11.22,11.55,11.93]){
    floorAt(11.43,z,.10);
    floorAt(11.05,z,.21);
  }
});
