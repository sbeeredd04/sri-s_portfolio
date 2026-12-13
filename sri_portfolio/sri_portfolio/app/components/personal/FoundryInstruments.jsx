"use client";
import {useEffect,useMemo,useRef} from "react";
import {useFrame,useThree} from "@react-three/fiber";
import {useGLTF} from "@react-three/drei";
import {Vector3} from "three";
import {lineSource} from "../../lib/foundry-improvements-source.mjs";
import {foundryImprovementStops,foundryOperations,instrumentLineOrigin} from "../../lib/foundry-improvements.mjs";

const rotateAxis=new Vector3(.69,.56,.46).normalize();
export function FoundryInstruments({stop,values,animate,visit,change}) {
  const {scene}=useGLTF(lineSource);
  const invalidate=useThree(s=>s.invalidate);
  const model=useMemo(()=>{
    const root=scene.clone(true);
    root.traverse(n=>{if(n.isMesh){n.castShadow=!n.material.transparent; n.receiveShadow=true;}});
    const at=s=>root.getObjectByName("LineMotion_"+s);
    return {root,gate:at("Gate"),carrier:at("Carrier"),focus:at("Focus"),drawer:at("Drawer"),liftLeft:at("LiftLeft"),liftRight:at("LiftRight")};
  },[scene]);
  const pose=useRef({}), previous=useRef({});
  useEffect(()=>{invalidate();},[values,invalidate]);
  useFrame((_,dt)=>{
    for(const n of [9,11,12,15,30]){
      const target=Number(Boolean(values["line-"+n]));
      if(pose.current[n]===undefined || !animate && previous.current[n]!==target) pose.current[n]=target;
      if(animate)pose.current[n]+=Math.sign(target-pose.current[n])*Math.min(Math.abs(target-pose.current[n]),Math.min(.08,dt)*1.25);
      previous.current[n]=target;
    }
    model.gate.quaternion.setFromAxisAngle(rotateAxis,pose.current[9]*Math.PI*2/3);
    model.carrier.position.x=1.98+pose.current[11]*.29;
    model.focus.position.y=1.246-.029*pose.current[12];
    model.focus.rotation.y=pose.current[12]*1.14;
    model.drawer.position.z=.27+.184*pose.current[15];
    model.liftLeft.position.x=-2.73-.326-.31*pose.current[30];
    model.liftRight.position.x=-2.73+.326+.31*pose.current[30];
  },-1);
  function press(e){
    if(e.delta>4)return;
    const n=e.object.userData.study;
    if(!foundryImprovementStops[n])return;
    e.stopPropagation();
    if(stop===foundryImprovementStops[n] && foundryOperations[n])change("line-"+n,!values["line-"+n]);
    else visit(foundryImprovementStops[n]);
  }
  return <group position={instrumentLineOrigin} rotation-y={Math.PI}><primitive object={model.root} dispose={null} onClick={press}/></group>;
}

