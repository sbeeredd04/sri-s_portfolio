"use client";
import {useEffect,useLayoutEffect,useMemo,useRef} from "react";
import {useFrame,useThree} from "@react-three/fiber";
import {useGLTF} from "@react-three/drei";
import {lightVertexPalette} from "./SharedIslandAsset";
import {Group} from "three";
import {worldPoint} from "../../lib/world-layout.mjs";
import {sceneryLoftSource} from "../../lib/scenery-loft-source.mjs";
import {sceneryLoft,setBackdropHeight} from "../../lib/scenery-loft.mjs";
import {afterHoursGlazing} from "./afterHoursGlazing.mjs";

// Two shielded warm spot heads are fixed to the glazing rail. Evaluate their
// wash on the moving fabric in district metres, without a scene-wide light.
function printedCanvas(original){
  const material=original.clone();
  const rail=sceneryLoft.washRail;
  const origin=worldPoint("court",[0,0,0]);
  material.onBeforeCompile=shader=>{
    shader.uniforms.loftOrigin={value:origin};
    shader.vertexShader="varying vec3 vPrintMetres; uniform vec3 loftOrigin;\n"+
      shader.vertexShader.replace("#include <project_vertex>",
        "vPrintMetres=(modelMatrix*vec4(transformed,1.)).xyz-loftOrigin;\n#include <project_vertex>");
    shader.fragmentShader="varying vec3 vPrintMetres;\n"+shader.fragmentShader.replace(
      "#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        vec3 toA=vec3(${rail.x[0]},${rail.y},${rail.z})-vPrintMetres;
        vec3 toB=vec3(${rail.x[1]},${rail.y},${rail.z})-vPrintMetres;
        float wash=14.*(max(normalize(toA).z,0.)/(3.+dot(toA,toA))
                       +max(normalize(toB).z,0.)/(3.+dot(toB,toB)));
        vec2 thread=vPrintMetres.xy*1300.;
        vec2 footprint=fwidth(thread);
        vec2 weave=cos(thread)*(1.-smoothstep(vec2(.36),vec2(3.14),footprint));
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.53)*(.12+min(wash,1.45))*(1.+.024*(weave.x+weave.y));`);
  };
  material.customProgramCacheKey=()=>"scene-dock-cloth-wash";
  return material;
}

export default function SceneryLoft({active,raised,animate,night,onVisit,onOperate}){
  const {scene}=useGLTF(sceneryLoftSource);
  const invalidate=useThree(s=>s.invalidate);
  const lift=useRef(0);
  const daylight=useMemo(()=>({value:1}),[]);
  daylight.value=night?0:1;
  const parts=useMemo(()=>{
    const root=scene.clone(true);
    const drop=root.getObjectByName("SceneDock_PaintedDrop");
    const rope=root.getObjectByName("SceneDock_LiftLines");
    const lamps=root.getObjectByName("SceneDock_Fixtures");
    const pane=root.getObjectByName("SceneDock_Glazing");
    drop.material=printedCanvas(drop.material);
    pane.material=afterHoursGlazing(pane.material,daylight,.30);
    lamps.material=lamps.material.clone();
    lightVertexPalette(lamps.material);
    // The upper tangent of the sheaves is fixed even after glTF quantization.
    const lines=new Group();
    lines.position.set(0,sceneryLoft.sheaveY,sceneryLoft.cloth.z);
    root.add(lines);
    root.updateMatrixWorld(true);
    lines.attach(rope);
    root.traverse(n=>{
      if(n.isMesh){n.castShadow=n!==pane && n!==lamps;n.receiveShadow=n!==pane;}
    });
    return {root,drop,restY:drop.position.y,lines,bulbs:lamps.material,pane:pane.material};
  },[scene,daylight]);
  useEffect(()=>()=>{parts.bulbs.dispose();parts.pane.dispose();parts.drop.material.dispose();},[parts]);
  useLayoutEffect(()=>{
    parts.bulbs.emissiveIntensity=night?2.0:1.2;
    if(!animate){lift.current=raised?sceneryLoft.cloth.travel:0;setBackdropHeight(parts,lift.current);}
    invalidate();
  },[animate,night,raised,parts,invalidate]);
  useFrame((_,dt)=>{
    const target=raised?sceneryLoft.cloth.travel:0;
    if(!animate || target===lift.current)return;
    const delta=target-lift.current;
    lift.current+=Math.sign(delta)*Math.min(Math.abs(delta),Math.min(dt,.1)*1.8);
    setBackdropHeight(parts,lift.current);
    invalidate();
  });
  return <primitive object={parts.root} dispose={null} onClick={e=>{
    if(e.delta>4)return;
    if(active && e.object.name==="SceneDock_Glazing")return;
    e.stopPropagation();
    if(!active)onVisit();
    else if(e.object===parts.drop)onOperate();
  }}/>;
}
