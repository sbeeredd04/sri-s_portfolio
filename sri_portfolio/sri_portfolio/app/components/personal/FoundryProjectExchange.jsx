"use client";
import { residentVisits } from "../../lib/resident-visits.mjs";
import PlateResident from "./PlateResident";
import useDistrictPigment from "./useDistrictPigment";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { MathUtils } from "three";
import { projectExchange, sampleCourier, exchangeHandle, exchangeStage } from "../../lib/foundry-project-exchange.mjs";
import { projectExchangePanorama, projectExchangeSource } from "../../lib/foundry-project-exchange-source.mjs";

export default function FoundryProjectExchange({distant, active, stage, animate, night, onVisit, onStage, onHover}) {
  const {scene} = useGLTF(distant ? projectExchangePanorama : projectExchangeSource);
  const wrapper = useRef();
  const input = useRef();
  const model = useMemo(() => {
    const mesh = scene.clone(true);
    const part = name => mesh.getObjectByName("ProjectExchange_" + name);
    const bulbs = part("Worklights");
    if (bulbs) bulbs.material = bulbs.material.clone();
    return {mesh, bulbs, plug:part("IntakePlug"), arm:part("TimingArm"), key:part("ReviewKey"), cards:part("ProofCards")};
  }, [scene]);
  useDistrictPigment(model.mesh, "foundry", !distant);
  useEffect(() => () => model.bulbs?.material.dispose(), [model]);

  useFrame((_, dt) => {
    if (!model.plug) return;
    const current = active ? stage || "intake" : "intake";
    const pose = exchangeStage(current);
    const previous = input.current;
    const changed = previous?.model !== model || previous.stage !== current;
    model.bulbs.material.emissiveIntensity = (night ? 1.04 : .29) * (pose.proof ? 1.42 : pose.line ? 1.15 : 1);
    if (!animate && !changed) return;
    const move = (from, to) => animate && previous?.model === model
      ? MathUtils.damp(from, to, 6.7, Math.min(.05,dt)) : to;
    model.plug.rotation.z = move(model.plug.rotation.z, pose.line ? -.18 : .78);
    model.arm.rotation.z = move(model.arm.rotation.z, -pose.drum);
    model.key.rotation.z = move(model.key.rotation.z, pose.key);
    model.cards.position.z = move(model.cards.position.z, pose.proof ? .078 : -.43);
    model.cards.rotation.x = move(model.cards.rotation.x, pose.proof ? .09 : -1.13);
    if (changed) input.current = {model, stage:current};
  }, -1);

  function actionAt(event) {
    const point = wrapper.current.worldToLocal(event.point.clone());
    return exchangeHandle(stage, point);
  }

  return <group ref={wrapper} name="StreetProjectExchange" position={projectExchange.center}
    rotation={[0,projectExchange.yaw,0]}
    onClick={event => {
      if (event.delta > 4) return;
      event.stopPropagation();
      if (!active) { onVisit("signal-yard"); return; }
      const next = actionAt(event);
      if (next) onStage(next);
    }}
    onPointerMove={event => {
      event.stopPropagation();
      if (!active) { onHover?.("Try the project exchange",event,"pointer"); return; }
      const next = actionAt(event);
      const action = exchangeStage(stage).actions.find(([id]) => id === next);
      onHover?.(action?.[1] || "",event,action ? "pointer" : undefined);
    }}
    onPointerOut={event => onHover?.("",event)}>
    <primitive object={model.mesh}/>
    {!distant && <>
      <PlateResident district="foundry" number={11} streamDistance={35} nearDistance={8}
        position={sampleCourier.feet} rotation-y={sampleCourier.facing}/>
      <PlateResident district="foundry" number={10} detailed={active} streamDistance={35} nearDistance={8}
      position={residentVisits["meet-calibrator"].feet} rotation-y={residentVisits["meet-calibrator"].facing}
      />
    </>}
  </group>;
}
