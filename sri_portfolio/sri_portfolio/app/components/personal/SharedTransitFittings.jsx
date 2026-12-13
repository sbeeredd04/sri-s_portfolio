"use client";
import {useEffect,useLayoutEffect,useMemo} from "react";
import {useGLTF} from "@react-three/drei";
import {sharedTransitSource} from "../../lib/shared-transit-source.mjs";

export default function SharedTransitFittings({part,daylight=1,seatDown=false}) {
  const {scene}=useGLTF(sharedTransitSource);
  const assembly=useMemo(()=>{
    const model=scene.getObjectByName(part).clone(true),lamps=[];
    model.traverse(node=>{
      if(!node.isMesh)return;
      node.receiveShadow=true;
      if(node.name==="PortChannelGreen" || node.name==="PierHeadAmber" || node.name==="SaltPierFootLamp"){
        node.material=node.material.clone();
        lamps.push(node.material);
      }
    });
    return {model,lamps};
  },[scene,part]);
  useLayoutEffect(()=>{
    const leaf=assembly.model.getObjectByName("FerrySeatHingeAxis");
    if(leaf)leaf.rotation.x=seatDown?-Math.PI/2:0;
  },[assembly,seatDown]);
  useEffect(()=>{
    for(const lens of assembly.lamps)lens.emissiveIntensity=.18+1.32*(1-daylight);
  },[assembly,daylight]);
  useEffect(()=>()=>assembly.lamps.forEach(material=>material.dispose()),[assembly]);
  return <primitive object={assembly.model} dispose={null}/>;
}
