"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { DoubleSide, DynamicDrawUsage, Matrix4 } from "three";
import { harborLaunchSource } from "../../lib/bay-craft-source.mjs";
import {
  makeBerthLeads,
  makeBerthStowage,
  mooredLaunchRestWorld,
} from "../../lib/moored-launch.mjs";

export default function MooredLaunch() {
  const { scene } = useGLTF(harborLaunchSource);
  const boatRef = useRef();
  const parts = useMemo(() => {
    const names = [
      "HullAndCockpit",
      "Pilothouse",
      "WorkingDeck",
      "ForwardLight",
    ];
    return names.map((part) => {
      const mesh = scene.getObjectByName("HarborLaunch_" + part).clone();
      mesh.name = "BerthedLaunch_" + part;
      return mesh;
    });
  }, [scene]);
  const stowed = useMemo(makeBerthStowage, []);
  const lines = useMemo(() => {
    const leads = makeBerthLeads();
    leads.geometry.attributes.position.setUsage(DynamicDrawUsage);
    return leads;
  }, []);
  const pose = useMemo(() => new Matrix4(), []);
  const previous = useMemo(() => new Matrix4(), []);
  useFrame(() => {
    const boat = boatRef.current;
    boat.updateWorldMatrix(true, false);
    pose.copy(boat.matrixWorld).invert().multiply(mooredLaunchRestWorld);
    if (!pose.equals(previous)) {
      lines.deform(pose);
      previous.copy(pose);
    }
  });
  useEffect(
    () => () => {
      stowed.dispose();
      lines.geometry.dispose();
    },
    [lines, stowed],
  );
  return (
    <group ref={boatRef} name="MooredLaunch_AtHomePier">
      {parts.map((mesh) => (
        <primitive key={mesh.name} object={mesh} />
      ))}
      <mesh name="BerthedLaunch_LockerCoverAndFenders" geometry={stowed}>
        <meshStandardMaterial vertexColors roughness={0.92} side={DoubleSide} />
      </mesh>
      <mesh name="BerthedLaunch_HeadAndSternLines" geometry={lines.geometry}>
        <meshStandardMaterial vertexColors roughness={0.96} side={DoubleSide} />
      </mesh>
    </group>
  );
}
