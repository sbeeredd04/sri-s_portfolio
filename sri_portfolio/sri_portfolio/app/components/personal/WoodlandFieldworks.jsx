"use client";
import { Suspense, useLayoutEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import {cascadeBankFerns} from "../../lib/out-there-spillway.mjs";
import { source } from "../../lib/out-there-fieldworks-source.mjs";
import { woodlandPlateStops, woodlandProofPages, woodlandWorkers } from "../../lib/out-there-fieldworks.mjs";
import SharedTransitFittings from "./SharedTransitFittings";
import PlateResident from "./PlateResident";
import StoneOverlook from "./StoneOverlook";

export default function WoodlandFieldworks({stop,onVisit}) {
  const {scene} = useGLTF(source);
  const stations=useMemo(()=>{
    const model=scene.clone(true);
    model.name="Woodland_FieldStations";
    model.traverse(node=>{
      if(!node.isMesh)return;
      node.castShadow=true; node.receiveShadow=true;
      node.userData.islandFeature="Field station";
    });
    return model;
  },[scene]);
  const bank=useMemo(()=>cascadeBankFerns(scene.getObjectByName("SwordFern_Blades")),[scene]);
  useLayoutEffect(()=>()=>bank.levels[0].object.dispose(),[bank]);
  useLayoutEffect(()=>{
    const currentPage=woodlandProofPages[stop] || 33;
    stations.traverse(node=>{
      if(node.userData.fieldProofPage) node.visible=node.userData.fieldProofPage===currentPage;
    });
  },[stations,stop]);
  return <group>
    <primitive object={bank} dispose={null}/>
    <Suspense fallback={null}><StoneOverlook stop={stop} onVisit={onVisit}/></Suspense>
    <Suspense fallback={null}><SharedTransitFittings part="JettyTransferFittings"/></Suspense>
    <primitive object={stations} dispose={null} onClick={event=>{
      if(event.delta>4)return;
      let node=event.object;
      if(node.userData.fieldProofPage){
        event.stopPropagation();
        const leaf=Object.keys(woodlandProofPages).find(id=>woodlandProofPages[id]===node.userData.fieldProofPage);
        if(leaf && leaf!==stop)onVisit?.(leaf);
        return;
      }
      while(node && !node.userData.plate)node=node.parent;
      const destination=node && woodlandPlateStops[node.userData.plate];
      if(destination && destination!==stop){event.stopPropagation();onVisit?.(destination);}
    }}/>
    {woodlandWorkers.map(person=><PlateResident key={person.number} district="out-there" number={person.number}
      detailed={woodlandPlateStops[person.number]===stop} position={person.position} rotation={[0,person.yaw,0]}/>)}
  </group>;
}
