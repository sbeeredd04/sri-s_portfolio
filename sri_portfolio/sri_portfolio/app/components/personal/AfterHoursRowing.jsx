"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { MathUtils } from "three";
import { rowingSite } from "../../lib/after-hours-rowing.mjs";
import { rowingSource } from "../../lib/after-hours-rowing-source.mjs";

export default function AfterHoursRowing({ detailed, animate, squared, atFloat, onVisit, onTurn }) {
  const { scene } = useGLTF(rowingSource);
  const invalidate = useThree(state => state.invalidate);
  const clock = useRef(null);
  const { model, oar } = useMemo(() => {
    const model = scene.clone(true);
    const root = model.getObjectByName("BoatClub_Root");
    for (const node of root.children) {
      node.visible = node.name === "BoatClub_DistantShore" ? !detailed : detailed;
    }
    return { model, oar: root.getObjectByName("BoatClub_Oarlock") };
  }, [scene, detailed]);
  useEffect(() => {
    clock.current = null;
    if (!oar) return;
    const goal = squared ? Math.PI / 2 : 0;
    if (animate && detailed && atFloat && Math.abs(oar.rotation.x-goal) > .001) {
      clock.current = { start:oar.rotation.x, goal, time:0 };
    } else oar.rotation.x = goal;
    invalidate();
  }, [oar, squared, animate, detailed, atFloat, invalidate]);
  useFrame((_, dt) => {
    const stroke = clock.current;
    if (!stroke) return;
    stroke.time = Math.min(.62, stroke.time+dt);
    const t = MathUtils.smoothstep(stroke.time,0,.62);
    oar.rotation.x = MathUtils.lerp(stroke.start,stroke.goal,t);
    if (stroke.time === .62) clock.current = null;
    else invalidate();
  });
  return <group position={[rowingSite.x,-2.8,rowingSite.z-43]} rotation-y={rowingSite.yaw}>
    <primitive object={model} dispose={null} onClick={event => {
      if (event.delta > 4) return;
      event.stopPropagation();
      if (atFloat) onTurn();
      else onVisit();
    }} />
  </group>;
}
