"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { MathUtils } from "three";
import { foundryRunFloorSource, foundryRunFloorPanorama } from "../../lib/foundry-run-floor-source.mjs";
import { gaugeFloor, floorPose } from "../../lib/foundry-run-floor.mjs";
import FoundryTechnician from "./FoundryTechnician";

function FoundryFloorPanorama({onVisit}) {
  const {scene}=useGLTF(foundryRunFloorPanorama);
  return <primitive object={scene} onClick={e=>{if(e.delta<=4){e.stopPropagation();onVisit("run-floor")}}}/>;
}

export default function FoundryRunFloor({distant, ...props}) {
  return distant ? <FoundryFloorPanorama onVisit={props.onVisit}/> : <WorkingFloor {...props}/>;
}

function WorkingFloor({active, stage, animate, night, onVisit, onHover}) {
  const {scene}=useGLTF(foundryRunFloorSource);
  const elapsed=useRef(4.8);
  const reviewClock=useRef(0);
  const bogie=useRef(), specimen=useRef(), pointer=useRef();
  const motion=useRef({...floorPose(stage,elapsed.current,active)});
  const lastInput=useRef({active,stage});
  const model=useMemo(()=>{
    const copy=scene.clone(true), moving=["Bogie","Specimen","Needle"].map(name=>copy.getObjectByName(`GaugeHall_${name}`));
    // GLB quantization may give individual meshes decoding transforms. Keep
    // those transforms intact and move them using independent parent pivots.
    moving.forEach(mesh=>mesh.removeFromParent());
    const lamp=copy.getObjectByName("GaugeHall_PilotLights");
    lamp.material=lamp.material.clone();
    return {copy,moving,light:lamp.material};
  },[scene]);
  useEffect(()=>()=>model.light.dispose(),[model]);
  useFrame((_,dt)=>{
    if(animate) elapsed.current+=Math.min(.05,dt);
    const target=floorPose(stage,elapsed.current,active);
    const m=motion.current;
    const changed=lastInput.current.stage!==stage || lastInput.current.active!==active;
    if(animate || changed) {
      for(const axis of ["carriage","dial","reach","lift"])
        m[axis]=animate?MathUtils.damp(m[axis],target[axis],4,Math.min(dt,.05)):target[axis];
    }
    lastInput.current.stage=stage;
    lastInput.current.active=active;
    if(bogie.current)bogie.current.position.x=m.carriage;
    if(specimen.current)specimen.current.position.y=.60+m.lift;
    if(pointer.current)pointer.current.rotation.z=-m.dial;
    // The operator raises the meter when the specimen reaches the check point.
    reviewClock.current=.7+2.65*m.reach;
    model.light.emissiveIntensity=night?1.12:.32;
  },-1);
  const [x,y,z]=gaugeFloor.center;
  return <group name="FoundryRunFloor" onClick={e=>{if(e.delta<=4){e.stopPropagation();onVisit("run-floor")}}}
    onPointerMove={e=>{e.stopPropagation();onHover?.("Operate the run floor",e,"pointer")}}
    onPointerOut={e=>onHover?.("",e)}>
    <primitive object={model.copy}/>
    <group position={[x+Math.sin(gaugeFloor.yaw)*gaugeFloor.trackOffset, y-.90+gaugeFloor.wheelLift,
      z+Math.cos(gaugeFloor.yaw)*gaugeFloor.trackOffset]} rotation={[0,gaugeFloor.yaw,0]}>
      <group ref={bogie} position={[motion.current.carriage,0,0]}>
        <primitive object={model.moving[0]}/>
        <group ref={specimen} position={[0,.60,0]}><primitive object={model.moving[1]}/></group>
      </group>
    </group>
    <group position={[x+Math.sin(gaugeFloor.yaw)*.34,y,z+Math.cos(gaugeFloor.yaw)*.34]} rotation={[0,gaugeFloor.yaw,0]}>
      <group ref={pointer}><primitive object={model.moving[2]}/></group>
    </group>
    <group name="GaugeHall_ReviewOperator" position={gaugeFloor.operator} rotation={[0,-.38,0]}>
      <FoundryTechnician clock={reviewClock} daylight={night ? .24 : 1}/>
    </group>
  </group>;
}
