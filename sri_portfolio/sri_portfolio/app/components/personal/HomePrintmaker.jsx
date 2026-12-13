"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { homePrintmakerSource } from "../../lib/home-printmaker-source.mjs";
import { printmakerStance, printmakerStroke } from "../../lib/home-printmaker.mjs";

export default function HomePrintmaker({ water }) {
  const { scene } = useGLTF(homePrintmakerSource);
  const worker = useMemo(() => scene.getObjectByName("Home_Printmaker_WorkingProof").clone(), [scene]);
  useFrame(() => {
    worker.morphTargetInfluences[0] = printmakerStroke(water.time.value);
  });
  return <group position={printmakerStance}><primitive object={worker} dispose={null} /></group>;
}
