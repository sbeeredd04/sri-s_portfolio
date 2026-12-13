"use client";
import { residentVisits } from "../../lib/resident-visits.mjs";
import PlateResident from "./PlateResident";
import { useLayoutEffect, useMemo, useRef } from "react";
import useDistrictPigment from "./useDistrictPigment";
import useLodgeGlazing from "./useLodgeGlazing";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { surveyLodgeSource } from "../../lib/out-there-survey-lodge-source.mjs";
import { surveyLodge, surveyFieldworker, isSurveyPressHit, setSurveyPress } from "../../lib/out-there-survey-lodge.mjs";

export default function SurveyLodge({ stop, proof, animate, onVisit, onPrint }) {
  const active = stop === "survey-lodge" || stop === "fern-press" || stop === "meet-ranger";
  const {scene} = useGLTF(surveyLodgeSource);
  const workshop = useMemo(() => {
    const root=scene.clone(true);
    root.traverse(o => { if (o.isMesh) { o.castShadow=true; o.receiveShadow=true; } });
    return {root, lever:root.getObjectByName("Lodge_Lever"), print:root.getObjectByName("Lodge_FernProof")};
  }, [scene]);
  useDistrictPigment(workshop.root,"trail",true);
  useLodgeGlazing(workshop.root);
  const pull=useRef({requested:proof,phase:1});
  const invalidate=useThree(s=>s.invalidate);
  useLayoutEffect(() => {
    const press=pull.current;
    if (!animate || !active || !proof) press.phase=1;
    else if (!press.requested) press.phase=0;
    press.requested=proof;
    setSurveyPress(workshop.lever,workshop.print,proof,press.phase);
    invalidate();
  },[proof,workshop,active,animate,invalidate]);
  useFrame((_,dt) => {
    const press=pull.current;
    if (press.phase>=1) return;
    press.phase=Math.min(1,press.phase+Math.min(dt,.08)/1.16);
    setSurveyPress(workshop.lever,workshop.print,proof,press.phase);
    if (press.phase<1) invalidate();
  });
  return <>
    <group position={surveyLodge.position} rotation={[0,surveyLodge.yaw,0]}>
    <primitive object={workshop.root} dispose={null} onClick={event=>{
      if(event.delta>4 || event.object.name.startsWith("Trail_"))return;
      event.stopPropagation();
      if (!active) onVisit?.("survey-lodge");
      else if (isSurveyPressHit(event.object.name, workshop.root.worldToLocal(event.point.clone()))) {
        if (stop === "fern-press") onPrint?.();
        else onVisit?.("fern-press");
      }
    }}/>

      <PlateResident district="out-there" number={11} detailed={active} nearDistance={8} streamDistance={35} position={residentVisits["meet-ranger"].feet} rotation-y={residentVisits["meet-ranger"].facing} />
    </group>
    <PlateResident district="out-there" number={10} detailed={active} nearDistance={8} streamDistance={35}
      position={surveyFieldworker.feet} rotation-y={surveyFieldworker.facing}/>
  </>;
}
