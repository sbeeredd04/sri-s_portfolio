"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { foundryTechnicianSource } from "../../lib/foundry-technician-source.mjs";
import { fitTechnicianMeterLight, setTechnicianPose, technicianMeterLight } from "../../lib/foundry-technician.mjs";

export default function FoundryTechnician({ clock, daylight }) {
  const { scene } = useGLTF(foundryTechnicianSource);
  const model = useMemo(() => {
    const root = scene.clone(true);
    const material = scene.getObjectByName("Technician_Head").material.clone();
    const level = { value: 0 };
    fitTechnicianMeterLight(material, level);
    root.traverse((node) => {
      if (node.isMesh) {
        node.material = material;
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
    return {
      root, material, level,
      head: root.getObjectByName("Technician_HeadPivot"),
      thumb: root.getObjectByName("Technician_ThumbPivot"),
      meter: root.getObjectByName("Technician_MeterPivot"),
    };
  }, [scene]);
  useEffect(() => () => model.material.dispose(), [model]);
  model.level.value = technicianMeterLight(daylight);
  useFrame(() => setTechnicianPose(model, clock.current), -1);
  return <primitive object={model.root} />;
}
