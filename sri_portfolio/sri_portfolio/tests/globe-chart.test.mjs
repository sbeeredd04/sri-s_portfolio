import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { globeCenter, globeRadius, globePoint, globeFrame, globeFov } from "../app/lib/globe-chart.mjs";
import { WORLD_RADIUS } from "../app/lib/world-layout.mjs";
import { shorelines } from "../app/lib/shoreline-contours.mjs";
import { bayTraffic } from "../app/lib/bay-traffic.mjs";

test("all five rendered waterlines, moving hulls and masts share the overview globe", () => {
  const check = (x,z) => {
    const water = globePoint(new Vector3(x,WORLD_RADIUS,z));
    const up = water.clone().sub(globeCenter).normalize();
    assert.ok(Math.abs(water.distanceTo(globeCenter)-globeRadius) < 1e-9);
    assert.ok(Math.abs(Math.acos(Math.min(1,up.y))*globeRadius-Math.hypot(x,z)) < 1e-8);
    const mast = globePoint(new Vector3(x,WORLD_RADIUS+5,z));
    assert.ok(water.addScaledVector(up,5).distanceTo(mast) < 1e-9);
  };
  for (const shore of shorelines) for (const [x,z] of shore.points) check(x,z);
  for (const boat of bayTraffic) {
    if (boat.at) check(boat.at[0],boat.at[2]);
    else for (let i=0;i<96;i++) {
      const {x,z} = boat.line.getPointAt(i/96);
      check(x,z);
    }
  }
});

test("the whole globe clears the introduction and bottom navigation at real preview sizes", () => {
  for (const [width,height,introBottom,vertical] of [[390,844,270,true],[844,867,338,true],[1280,800,0,false]]) {
    const frame = globeFrame(width,height,introBottom);
    const camera = new PerspectiveCamera(globeFov,width/height,1,4000);
    camera.position.copy(globeCenter).addScaledVector(new Vector3(.10,.94,.32).normalize(),frame.distance);
    camera.lookAt(globeCenter);
    camera.setViewOffset(width,height,frame.offsetX,frame.offsetY,width,height);
    camera.updateMatrixWorld();
    for (const {points} of shorelines) for (const [x,z] of points) {
      const screen = globePoint(new Vector3(x,WORLD_RADIUS+5,z)).project(camera);
      const px = (1+screen.x)*width/2, py = (1-screen.y)*height/2;
      assert.ok(px>8 && px<width-8 && py>28 && py<height-101);
      if (vertical) assert.ok(py>introBottom+3);
      else assert.ok(px>425);
    }
  }
});

test("the five orbit meshes derive from the current playable geometry and stay within their display budgets",async()=>{
  const {readFile}=await import("node:fs/promises");
  const {createHash}=await import("node:crypto");
  const {orbitCoasts,orbitInputs}=await import("../app/lib/orbit-coast-sources.mjs");
  const {shippedModel}=await import("./helpers/authored-model.mjs");
  const digest=data=>createHash("sha256").update(data).digest("hex").slice(0,16);
  const districts=["studio","projects","court","trail","future"];
  assert.deepEqual(Object.keys(orbitCoasts).sort(),[...districts].sort());
  for(const district of districts) {
    for(const [path,revision] of orbitInputs[district])
      assert.equal(digest(await readFile(new URL("../public"+path,import.meta.url))),revision,district+" must follow "+path);
    const [path,revision]=orbitCoasts[district].split("?v=");
    const {scene,bytes}=await shippedModel(path);
    assert.equal(digest(bytes),revision);
    let draws=0,triangles=0;
    const pigments=new Set();
    scene.traverse(mesh=>{
      if(!mesh.isMesh)return;
      draws++;
      triangles+=mesh.geometry.index.count/3;
      assert(mesh.geometry.attributes.normal && mesh.material.vertexColors);
      assert(mesh.material.metalness<.2,"paint and land must receive diffuse skylight");
      const colors=mesh.geometry.attributes.color;
      for(let i=0;i<colors.count;i+=13)
        pigments.add([colors.getX(i),colors.getY(i),colors.getZ(i)].map(c=>Math.round(c*255)).join("/"));
    });
    assert(draws>=1 && draws<=2 && triangles<30000 && bytes.length<780000,district);
    assert(pigments.size>30,district+" maintains the actual land, roof and structure pigments");
  }
});

test("each island and the calibration quay fit inside the visible overview at desktop and phone aspect ratios",async()=>{
  const {islandOverviewFrame}=await import("../app/lib/island-overview-frame.mjs");
  const {orbitCoasts}=await import("../app/lib/orbit-coast-sources.mjs");
  const {hallDeck,hallCenter}=await import("../app/lib/calibration-hall.mjs");
  const {hallDistantSource}=await import("../app/lib/calibration-hall-source.mjs");
  const {shippedModel}=await import("./helpers/authored-model.mjs");
  const stops={studio:"overview",projects:"foundry-overlook",court:"pier-overlook",trail:"island-overview",future:"garden-overview"};
  for(const [region,stop] of Object.entries(stops)){
    const {scene}=await shippedModel(orbitCoasts[region].split("?")[0]);
    const positions=[];
    function visit(mesh){
      if(!mesh.isMesh)return;
      const attr=mesh.geometry.attributes.position,v=new Vector3();
      for(let i=0;i<attr.count;i++) {
        v.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
        if(v.y>=0)positions.push(v.clone());
      }
    }
    scene.updateMatrixWorld(true);scene.traverse(visit);
    if(region==="projects"){
      const {scene:hall}=await shippedModel(hallDistantSource.split("?")[0],{geometryOnly:true});
      hall.position.fromArray(hallCenter);hall.updateMatrixWorld(true);hall.traverse(visit);
      for(const x of [hallDeck.west,hallDeck.east])for(const z of [hallDeck.north,hallDeck.south])positions.push(new Vector3(x,hallDeck.top,z));
    }
    for(const [w,h] of [[1280,800],[390,844],[844,390]]){
      const frame=islandOverviewFrame(region,stop,w,h);
      const camera=new PerspectiveCamera(frame.fov,w/h,.1,1400);
      camera.position.fromArray(frame.position);camera.lookAt(...frame.target);
      camera.setViewOffset(w,h,frame.offsetX,frame.offsetY,w,h);camera.updateMatrixWorld();
      const point=new Vector3();
      for(const p of positions){
        point.copy(p).project(camera);
        const x=(1+point.x)*w/2,y=(1-point.y)*h/2;
        assert(x>=(w<h?10:Math.min(300,w*.22)) && x<w-9 && y>=(w<h?110:52) && y<h-(w<h?180:h<530?76:115),region+" extent outside usable frame at "+w+" x "+h);
      }
    }
  }
});
