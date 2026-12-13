"use client";
import {useEffect,useMemo} from "react";
import {useGLTF} from "@react-three/drei";
import {homeTransitLantern} from "../../lib/home-transit-lantern-source.mjs";
import {prismMaterial} from "../../lib/home-transit-lantern.mjs";

export default function HomeTransitLantern({indicator,atEastTable,onStopSelect,onTurntable}) {
  const {scene}=useGLTF(homeTransitLantern);
  const lamp=useMemo(()=>{
    const copy=scene.clone(true), lenses=[];
    copy.updateMatrixWorld(true);
    copy.traverse(mesh=>{
      if(!mesh.isMesh || !mesh.name.endsWith("Prisms")) return;
      mesh.material=prismMaterial(mesh,indicator);
      lenses.push(mesh.material);
    });
    return {copy,lenses};
  },[scene,indicator]);
  useEffect(()=>()=>lamp.lenses.forEach(m=>m.dispose()),[lamp]);
  return <primitive object={lamp.copy} dispose={null} onClick={event=>{
    if(event.delta>4)return;
    event.stopPropagation();
    if(event.object.name.startsWith("Transit_Wharf"))onStopSelect("east-landing");
    else if(atEastTable)onTurntable?.();
    else onStopSelect("east-junction");
  }}/>;
}
