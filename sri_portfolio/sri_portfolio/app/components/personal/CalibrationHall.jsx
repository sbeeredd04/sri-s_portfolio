"use client";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame,useThree } from "@react-three/fiber";
import { MathUtils, Color, Group, Scene, HemisphereLight, DirectionalLight, PMREMGenerator, TextureLoader, RepeatWrapping } from "three";
import SharedIslandAsset from "./SharedIslandAsset";
import {waterLandingSource} from "../../lib/foundry-water-landing-source.mjs";
import { illumination } from "../../lib/world-lighting.mjs";
import { skyState } from "../../lib/atmosphere.mjs";
import { biomeMoods } from "../../lib/world-time.mjs";
import { hallCenter,hallIndex,indexRestDegrees,gaugePivot,gaugeSampleAngle,gaugeSampleMicrons } from "../../lib/calibration-hall.mjs";
import { quayGeometry,quayMaterial } from "../../lib/calibration-quay.mjs";
import { hallSource,hallDistantSource } from "../../lib/calibration-hall-source.mjs";
import { finishCollimatorGlass } from "../../lib/calibration-hall-lighting.mjs";

export default function CalibrationHall({stop,night,solar,aligned,sample=false,animate,visit,toggle,compare}) {
  const site=useRef(null);
  const gl=useThree(state=>state.gl);
  const near=["bridge-bearing","water-landing","calibration-hall","calibration-bench","gauge-room","calibration-glaze","roam:water-landing","roam:calibration-hall"].includes(stop);
  const {scene}=useGLTF(near?hallSource:hallDistantSource);
  const quay=useMemo(()=>({geometry:quayGeometry(),material:quayMaterial()}),[]);
  useEffect(()=>()=>{quay.geometry.dispose();quay.material.dispose()},[quay]);
  const invalidate=useThree(state=>state.invalidate);
  useEffect(()=>{
    if(!near)return;
    const material=quay.material;
    let current=true;
    const texture=new TextureLoader().load("/materials/mobile/granite/color.webp",map=>{
      if(!current)return;
      map.wrapS=map.wrapT=RepeatWrapping;
      map.anisotropy=Math.min(4,gl.capabilities.getMaxAnisotropy());
      map.needsUpdate=true;
      material.userData.granite=map;
      material.defines={...material.defines,QUAY_GRANITE:1};
      material.needsUpdate=true;
      invalidate();
    });
    return ()=>{
      current=false;
      delete material.defines?.QUAY_GRANITE;
      delete material.userData.granite;
      material.needsUpdate=true;
      texture.dispose();
    };
  },[quay,near,gl,invalidate]);
  const {building,pivot,indicator,blocks,finishes}=useMemo(()=>{
    const building=scene.clone(true);
    const finishes = new Map();
    building.traverse(node=>{
      if (!node.isMesh) return;
      const source=node.material;
      if (!finishes.has(source)) {
        const mat=source.clone();
        // Glazed ceramic picks up a cream sky fill. Keep the glaze image in
        // the diffuse channel so the fine crackle follows the curved panels.
        if (mat.name.includes("fired ceramic")) {
          mat.color.set("#fff5dd");
          mat.roughness=.30;
          mat.emissive.set("#e7cfaa");
          mat.emissiveIntensity=night ? .016 : .085;
          mat.emissiveMap=mat.map;
        }
        if (mat.name.includes("structural steel")) mat.color.lerp(new Color("#536473"),.24);
        if (mat.name.includes("Oxidized brass")) mat.color.set("#9d865e");
        if (mat.name === "Gantry ochre") mat.color.set("#a07949");
        if (mat.name === "Lapped charcoal granite") {
          mat.color.set("#696d70");
          mat.roughness=.31;
        }
        if (mat.name.includes("low-iron glazing")) {
          // A thin pane through the occupied hall. Four faces can overlap at
          // this oblique approach, so the tint is measured per face.
          mat.color.set(near ? "#b4cfce" : "#74979d");
          mat.opacity=near ? .24 : .26;
          mat.depthWrite=false;
          mat.roughness=.21;
          mat.envMapIntensity=.72;
          if (near) {
            mat.onBeforeCompile=shader=>{
              shader.fragmentShader=shader.fragmentShader.replace("#include <normal_fragment_maps>",`
                #include <normal_fragment_maps>
                float edgeReflection=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
                diffuseColor.a=clamp(.105+.56*edgeReflection,.105,.67);
                roughnessFactor=mix(.15,.09,edgeReflection);
              `);
            };
            mat.customProgramCacheKey=()=>"hall-glass-angle-v1";
          }
        }
        if (mat.name === "Optical glass") finishCollimatorGlass(mat,near);
        finishes.set(source,mat);
      }
      node.material=finishes.get(source);
      node.castShadow=!node.material.transparent;
      node.receiveShadow=true;
    });
    const index=building.getObjectByName("CalibrationIndex");
    // Mesh quantization recentres the triangle on its bounds. The axle stays
    // at the machined spindle, including while the dial is between detents.
    const pivot=new Group();
    pivot.position.set(...hallIndex);
    building.add(pivot);
    if(index) pivot.attach(index);
    const indicator=new Group();
    indicator.position.set(...gaugePivot);
    building.add(indicator);
    const needle=building.getObjectByName("GaugeNeedle");
    if(needle) indicator.attach(needle);
    const blocks=["GaugeMaster","GaugeSample"].map(name=>building.getObjectByName(name));
    for(const block of blocks) if(block) {
      building.attach(block);
      block.userData.rest=block.position.clone();
    }
    return {building,pivot,indicator,blocks,finishes};
  },[scene,near,night]);
  useEffect(()=>{
    const [master,comparison]=blocks;
    if(!master || !comparison)return;
    master.position.copy(sample?comparison.userData.rest:master.userData.rest);
    comparison.position.copy(sample?master.userData.rest:comparison.userData.rest);
    if(sample){
      // Quantization centres each block on its bounds. Seat both lower faces.
      const halfDifference=gaugeSampleMicrons*.5e-6;
      master.position.y-=halfDifference;
      comparison.position.y+=halfDifference;
    }
    invalidate();
  },[blocks,sample,invalidate]);
  useEffect(()=>()=>finishes.forEach(mat=>mat.dispose()),[finishes]);
  // Recapture only when the local sky has visibly changed. Interaction,
  // pointer movement and a different bench sample reuse these same two maps.
  const band = n => Math.round(n*8)/8;
  const day = band(solar?.daylight ?? (night ? 0 : 1));
  const cloud = band(solar?.weather?.cloud ?? 0);
  const rain = band(solar?.weather?.rain ?? 0);
  const warmth = band(solar?.warmth ?? 0);
  const [sx,sy,sz] = (solar?.direction ?? [-.7,.56,.41]).map(band);
  useEffect(()=>{
    if(!near)return;
    const weather = {cloud,rain};
    const sky = skyState({world:"projects",daylight:day,warmth,sunHeight:sy,
      altitude:0,focusDistance:30,weather});
    const exposure = illumination({daylight:day,weather});
    const capture=new Scene();
    capture.background=sky.horizon;
    const reflected=building.clone(true);
    reflected.position.set(5.5,-.2,-18);
    const moonlit = day <= .05;
    const sun = new DirectionalLight(moonlit ? "#c6d3ed" : biomeMoods.projects.sun, exposure.direct);
    if (moonlit) sun.position.set(-.5,.8,.5);
    else {
      sun.position.set(sx,sy,sz);
      sun.color.lerp(new Color("#ffb67c"),warmth*(1-.8*cloud)*.5);
    }
    const ground=sky.horizon.clone().multiply(new Color("#a59b8a"));
    capture.add(reflected,sun,new HemisphereLight(sky.zenith,ground,exposure.sky));
    const generator=new PMREMGenerator(gl);
    const environment=generator.fromScene(capture,.025,.15,65,{size:64});
    const panes=[...finishes.values()].find(material=>material.name.includes("low-iron glazing"));
    if(panes){panes.envMap=environment.texture;panes.needsUpdate=true;}
    const interiorMetals = [...finishes.values()].filter(material =>
      ["Optical glass","Coated objective doublet","Satin machined aluminium","Blue graphite structural steel","Oxidized brass fittings"].includes(material.name));
    // A 32px interior probe resolves the portal, framing and strips in the
    // optical cell. The same filtered map gives brushed metal broader reflections.
    reflected.position.set(-hallIndex[0]+.14,-hallIndex[1],-hallIndex[2]);
    const lensEnvironment=generator.fromScene(capture,0,.065,55,{size:32});
    for (const finish of interiorMetals) {
      finish.envMap=lensEnvironment.texture;
      if (finish.name !== "Optical glass") finish.envMapIntensity=.72;
      finish.needsUpdate=true;
    }
    generator.dispose();
    quay.material.envMap=environment.texture;
    quay.material.envMapIntensity=night ? .45 : .85;
    quay.material.needsUpdate=true;
    return ()=>{
      if(panes){panes.envMap=null;panes.needsUpdate=true;}
      for (const finish of interiorMetals) {
        finish.envMap=null;
        finish.needsUpdate=true;
      }
      quay.material.envMap=null;
      quay.material.needsUpdate=true;
      lensEnvironment?.dispose();
      environment.dispose();
    };
  },[gl,building,finishes,near,night,quay,day,cloud,rain,warmth,sx,sy,sz]);
  useFrame((_,dt)=>{
    const reading=sample?gaugeSampleAngle:0;
    indicator.rotation.z=animate ? MathUtils.damp(indicator.rotation.z,reading,12,Math.min(.08,dt)) : reading;
    const target=aligned?0:MathUtils.degToRad(indexRestDegrees);
    pivot.rotation.x=animate ? MathUtils.damp(pivot.rotation.x,target,8,Math.min(.08,dt)) : target;
  });
  return <group name="FoundryEastHall">
    <mesh name="EastHallQuay" geometry={quay.geometry} material={quay.material} receiveShadow/>
    {(near || stop === "foundry-overlook") && <Suspense fallback={null}><SharedIslandAsset source={waterLandingSource} night={night}
      onClick={event=>{if(event.delta<=4){event.stopPropagation();visit(event.object.name.startsWith("Landing_Bridge")?"bridge-bearing":"water-landing");}}}/></Suspense>}
    <group ref={site} position={hallCenter} onClick={event=>{
      if(event.delta>4)return;
      if(stop==="gauge-room"){
        const hit=site.current.worldToLocal(event.point.clone());
        if(Math.abs(hit.x-gaugePivot[0])>.26 || Math.abs(hit.y-gaugePivot[1])>.42 || Math.abs(hit.z-gaugePivot[2])>.72)return;
        event.stopPropagation();
        compare?.();
      }else if(stop==="calibration-bench"){
        const hit=site.current.worldToLocal(event.point.clone());
        if(Math.abs(hit.x-hallIndex[0])>.30 || Math.hypot(hit.y-hallIndex[1],hit.z-hallIndex[2])>.86)return;
        event.stopPropagation();
        toggle();
      }else{
        event.stopPropagation();
        if(stop==="calibration-hall"){
          const hit=site.current.worldToLocal(event.point.clone());
          visit(hit.x < -8.9 && hit.z < -8.4 ? "gauge-room" : "calibration-bench");
        }else visit("calibration-hall");
      }
    }}>
      <primitive name="EastHallBuilding" object={building}/>
    </group>
  </group>;
}
