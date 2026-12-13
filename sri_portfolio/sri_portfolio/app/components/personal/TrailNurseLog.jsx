"use client";
import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import { nurseLogSource } from "../../lib/out-there-nurse-log-source.mjs";

export default function TrailNurseLog({ onVisit }) {
  const { scene } = useGLTF(nurseLogSource);
  const log = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse(node => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
    return copy;
  }, [scene]);
  return <primitive object={log} dispose={null} onClick={onVisit && (event => {
    if (event.delta > 4) return;
    event.stopPropagation();
    onVisit("nurse-log");
  })} />;
}
