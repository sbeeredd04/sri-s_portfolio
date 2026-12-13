import test from "node:test";
import assert from "node:assert/strict";
import {Group, Mesh, PerspectiveCamera, Scene, Vector3, Vector4} from "three";
import {makeCoastWaterReflection} from "../app/lib/coast-water-reflection.mjs";
import {worldPoint, WORLD_RADIUS} from "../app/lib/world-layout.mjs";
import {hallViews,hallCenter} from "../app/lib/calibration-hall.mjs";
import {quayGeometry} from "../app/lib/calibration-quay.mjs";
import {waterLandingSource} from "../app/lib/foundry-water-landing-source.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";

test("the Foundry facade reflects at the physical waterline in both approach views",async()=>{
  const {scene:building}=await shippedModel("/models/islands/calibration-hall.glb",{geometryOnly:true});
  const {scene:gear}=await shippedModel(waterLandingSource.split("?")[0],{geometryOnly:true});
  const quay=new Mesh(quayGeometry()), site=new Group(), scene=new Scene();
  site.name="FoundryEastHall";quay.name="EastHallQuay";building.name="EastHallBuilding";
  site.position.copy(worldPoint("projects",[0,0,0]));building.position.set(...hallCenter);
  site.add(quay,building,gear);scene.add(site);scene.updateMatrixWorld(true);
  const originals=[];
  site.traverseVisible(o=>{if(o.isMesh)originals.push(o.geometry)});
  const calls=[];
  let captureCamera;
  const renderer={
    xr:{enabled:false},shadowMap:{autoUpdate:true},autoClear:true,
    getRenderTarget:()=>null,setRenderTarget(){},getClearAlpha:()=>1,
    getClearColor:c=>c.set("#345876"),setClearColor(){},
    state:{buffers:{depth:{setMask(){}}}},
    render(mirrored,camera){
      captureCamera=camera.clone();
      calls.push(mirrored.children.filter(o=>o.isMesh).map(o=>o.geometry));
    },
  };
  const sun=new Vector3(-.4,.8,.3).normalize();
  for(const [shot,aspect,low] of [[hallViews["calibration-hall"],1.6,false],[hallViews["calibration-hall"].portrait,390/844,true]]){
    const reflection=makeCoastWaterReflection("projects",low);
    const camera=new PerspectiveCamera(shot.fov,aspect,.08,1400);
    camera.position.copy(worldPoint("projects",shot.position));
    camera.lookAt(worldPoint("projects",shot.target));camera.updateMatrixWorld(true);
    const start=calls.length;
    reflection.update(renderer,scene,camera,.86,sun);
    reflection.update(renderer,scene,camera,.86,sun);
    assert.equal(calls.length,start+1,"a fixed camera should reuse the captured view");
    assert.equal(calls.at(-1).length,originals.length);
    assert.ok(calls.at(-1).every(g=>originals.includes(g)));
    const roof=worldPoint("projects",[hallCenter[0],10,hallCenter[2]+10]);
    const below=roof.clone();below.y=2*WORLD_RADIUS-roof.y;
    const t=(WORLD_RADIUS-camera.position.y)/(below.y-camera.position.y);
    const surface=camera.position.clone().lerp(below,t);
    const pixel=roof.clone().project(captureCamera);
    const screenPoint=surface.clone().project(camera);
    const reflectedRoof=below.project(camera);
    assert.ok(Math.hypot(screenPoint.x-reflectedRoof.x,screenPoint.y-reflectedRoof.y)<1e-7);
    const uv=new Vector4(surface.x,surface.y,surface.z,1)
      .applyMatrix4(reflection.uniforms.coastProjection.value);
    assert.ok(Math.abs(uv.x/uv.w-(pixel.x+1)/2)<1e-7);
    assert.ok(Math.abs(uv.y/uv.w-(pixel.y+1)/2)<1e-7);
    reflection.dispose();
  }
  quay.geometry.dispose();quay.material.dispose();
});

test("the three inhabited waterfronts mirror their submitted exterior geometry at its actual placement",async()=>{
  const {reflectedCoast}=await import("../app/lib/coast-water-reflection.mjs");
  const {homeSite}=await import("../app/lib/home-site.mjs");
  const {homeDispatchSource}=await import("../app/lib/home-dispatch-source.mjs");
  const {fieldnotesCoastSource}=await import("../app/lib/fieldnotes-coast-site.mjs");
  const {paperMillSource}=await import("../app/lib/fieldnotes-paper-mill-source.mjs");
  const {paperMill}=await import("../app/lib/paper-maker-site.mjs");
  const {afterHoursCoastSource,raisedContentPoint}=await import("../app/lib/authored-island-sites.mjs");
  const {stageSource}=await import("../app/lib/cinema-stage-source.mjs");
  const {cinemaOrigin}=await import("../app/lib/entertainment-layout.mjs");
  const cases=[
    ["studio","harbor",[
      ["studio",homeSite.landform],["studio",homeSite.architecture],["studio",homeDispatchSource],
    ],["Home_HarborPierAndStairs","Rowhouse_03_Shell","Dispatch_DocksAndCable"]],
    ["entertainment","rowing-float",[
      ["court",afterHoursCoastSource],["entertainment",stageSource,raisedContentPoint("entertainment",cinemaOrigin)],
    ],["AfterHours_ContinuousCoast","AfterHours_Pavilion_MullionsAndEave","Cinema_Proscenium"]],
    ["future","garden-overview",[
      ["future",fieldnotesCoastSource],["future",paperMillSource,paperMill.position,paperMill.yaw],
    ],["Fieldnotes_BluffAndWaterline","PaperMill_House","PaperMill_NorthGlazing"]],
  ];
  for(const [world,stop,sources,landmarks] of cases){
    const scene=new Scene();
    for(const [id,path,position,yaw] of sources){
      const name="WorldDistrict_"+id;
      let root=scene.getObjectByName(name);
      if(!root){root=new Group();root.name=name;root.position.copy(worldPoint(id,[0,0,0]));scene.add(root);}
      const {scene:model}=await shippedModel(path.split("?")[0],{geometryOnly:true});
      if(position)model.position.fromArray(position);
      if(yaw)model.rotation.y=yaw;
      root.add(model);
    }
    scene.updateMatrixWorld(true);
    const camera=new PerspectiveCamera(50,1.6,.08,1400);
    camera.position.copy(worldPoint(world,[1,13,35]));
    camera.lookAt(worldPoint(world,[0,2,0]));camera.updateMatrixWorld(true);
    let meshes,draws=0;
    const renderer={
      xr:{enabled:false},shadowMap:{autoUpdate:true},autoClear:true,
      getRenderTarget:()=>null,setRenderTarget(){},getClearAlpha:()=>1,
      getClearColor:c=>c.set(0),setClearColor(){},
      state:{buffers:{depth:{setMask(){}}}},
      render(pass){draws++;meshes=pass.children.filter(n=>n.isMesh);},
    };
    const reflection=makeCoastWaterReflection(reflectedCoast(world,stop),true);
    const sun=new Vector3(0,1,0);
    for(let i=0;i<2;i++)reflection.update(renderer,scene,camera,.75,sun);
    assert.equal(draws,1,"reuse the capture while the camera rests");
    for(const name of landmarks){
      const actual=scene.getObjectByName(name);
      assert(meshes.some(m=>m.geometry===actual.geometry && m.matrix.equals(actual.matrixWorld)),name);
    }
    const tris=meshes.reduce((sum,m)=>sum+m.geometry.index.count/3,0);
    assert(tris<65000 && meshes.length<35,"bounded waterfront "+world+" "+tris+"/"+meshes.length);
    assert.equal(reflection.uniforms.coastReflection.value.image.width,256);
    reflection.dispose();
    assert.equal(reflection.uniforms.coastReflectionReady.value,0);
    reflection.update(renderer,scene,camera,.75,sun);
    assert.equal(draws,2,"restore the same shoreline after Suspense replays its effects");
    assert.equal(reflection.uniforms.coastReflectionReady.value,1);
    reflection.dispose();
  }
  assert.equal(reflectedCoast("studio","desk"),null);
  assert.equal(reflectedCoast("future","paper-mill"),null);
});
