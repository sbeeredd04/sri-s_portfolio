"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { sampleQuaySource, sampleQuayPanorama } from "../../lib/foundry-sample-quay-source.mjs";
import PlateResident from "./PlateResident";
import { foundryResidents, quaySubjects, sampleQuay, visitsSampleQuay } from "../../lib/foundry-sample-quay.mjs";

function objectAction(node) {
  for (let mesh=node; mesh; mesh=mesh.parent) {
    if (mesh.name.includes("FS39_") || mesh.name.includes("FS35_")) return "align";
    if (mesh.name.includes("FS23_") || mesh.name.includes("FS18_")) return "berth";
    if (/^FS(19|22|33|36|38|40)_/.test(mesh.name)) return "bench";
  }
  return "street";
}

export default function FoundrySampleQuay({ distant, stop, aligned, lifted, transferred, benchOut, animate, onVisit, onExhibitChange }) {
  const { scene } = useGLTF(distant ? sampleQuayPanorama : sampleQuaySource);
  const invalidate = useThree(state => state.invalidate);
  const model = useMemo(() => {
    const root = scene.clone(true);
    const get = name => root.getObjectByName(name);
    root.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.receiveShadow = true;
      mesh.castShadow = !distant && !mesh.material.transparent;
    });
    return {root, travel:get("Foundry_SampleTravel"), bench:get("SoDA_TeachingBenchCarriage"), ring:get("Foundry_AlignOptics"), lift:get("Foundry_SampleLift"), rope:get("Foundry_SampleRopes")};
  }, [scene,distant]);
  const movement=useRef({rotation:0,height:0,rail:0,bench:0});
  const last=useRef(null);
  useEffect(() => {invalidate();}, [aligned, lifted, transferred, benchOut, animate, invalidate]);
  useFrame((_,dt) => {
    if (!model.ring) return;
    const pose=movement.current;
    const now=[aligned,lifted,benchOut,transferred];
    const changed=last.current && (last.current[0]!==aligned || last.current[1]!==lifted || last.current[2]!==benchOut || last.current[3]!==transferred);
    const rotation=aligned ? Math.PI*.72 : 0;
    const height=lifted ? sampleQuay.sampleLiftTravel[1] : 0;
    const rail=transferred ? sampleQuay.gantryRailTravel : 0;
    if (animate) {
      const step=Math.min(.09,dt);
      const travel=(benchOut ? .72 : 0)-pose.bench;
      pose.bench+=Math.sign(travel)*Math.min(Math.abs(travel),step*.6);
      pose.rail+=Math.sign(rail-pose.rail)*Math.min(Math.abs(rail-pose.rail),step*.82);
      pose.rotation += Math.sign(rotation-pose.rotation)*Math.min(Math.abs(rotation-pose.rotation),step*2.6);
      pose.height += Math.sign(height-pose.height)*Math.min(Math.abs(height-pose.height),step*.75);
    } else if (!last.current || changed) {
      // Motion-off direct operation is immediate. Pausing mid-stroke holds the pose.
      pose.bench=benchOut ? .72 : 0;
      pose.rotation=rotation;
      pose.height=height;
      pose.rail=rail;
    }
    if(model.bench)model.bench.position.z=2.10+pose.bench;
    model.travel.position.x=pose.rail;
    model.ring.rotation.z=pose.rotation;
    model.lift.position.y=pose.height;
    model.rope.position.y=1.76+pose.height;
    model.rope.scale.y=4.38-model.rope.position.y;
    last.current=now;
  }, -1);
  function interact(event) {
    if (event.delta>4) return;
    event.stopPropagation();
    if(event.object.name==="FS07_SlidingTeachingBench"){
      if(stop==="soda-construction")onExhibitChange("soda-bench-out",!benchOut);
      else onVisit("soda-construction");
      return;
    }
    const frontage=event.object.name.match(/^FS0[2-7]_(Aether|Agentex|GitCue|Mesa|csDNA|SoDA)(ArchitecturalProfile|Hardware)$/);
    if(frontage){onVisit(frontage[1].toLowerCase()+"-construction");return;}
    const subject=event.object.name==="FS40_WitnessPortHardware" ? quaySubjects["inspection-window"] : Object.values(quaySubjects).find(s=>s.mesh===event.object.name);
    const atBench=["optics-counter","optics-seated","alignment-ring","specimen-cradle"].includes(stop);
    const action=objectAction(event.object);
    if (atBench && action==="align") onExhibitChange("quay-optics",!aligned);
    else if (event.object.name==="FS23_RailCarriageAndCableDrum" && stop==="berth-hoist") onExhibitChange("quay-transfer",!transferred);
    else if (action==="berth" && stop==="berth-hoist") onExhibitChange("quay-gantry",!lifted);
    else if (subject && !atBench && stop!=="sample-launch") onVisit(subject.id);
    else if (action==="align" || action==="bench") onVisit("optics-counter");
    else if (action==="berth" && stop==="sample-launch") onExhibitChange("quay-gantry",!lifted);
    else onVisit(action==="berth" ? "sample-launch" : "sample-quay");
  }
  return <group>
    <primitive object={model.root} dispose={null} onClick={distant ? undefined : interact}/>
    {!distant && visitsSampleQuay(stop) && foundryResidents.map(([number,position,yaw]) =>
      <PlateResident key={number} district="foundry" number={number} position={position} rotation-y={yaw}/>
    )}
  </group>;
}
