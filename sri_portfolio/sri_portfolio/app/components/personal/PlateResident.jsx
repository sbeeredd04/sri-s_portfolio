"use client";

import { Suspense, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { movePorchPrint } from "../../lib/home-summit-entrance.mjs";
import sources from "../../lib/plate-resident-sources.json";

function DressedFigure({ source, hideForearms, hideTool, movingGrip }) {
  const { scene } = useGLTF(source);
  const invalidate = useThree(state => state.invalidate);
  const figure = useMemo(() => {
    const copy = scene.clone(true);
    const moving = [];
    copy.traverse(node => {
      if (!node.isMesh) return;
      const arm = node.name.startsWith("Forearms_");
      const tool = node.name.startsWith("Implement_");
      node.visible = !(arm && hideForearms || tool && hideTool);
      node.castShadow = true;
      node.receiveShadow = true;
      if (movingGrip && (arm || tool)) moving.push([node, node.position.clone()]);
    });
    return { copy, moving };
  }, [scene, hideForearms, hideTool, movingGrip]);

  useLayoutEffect(() => {
    invalidate();
  }, [figure, invalidate]);

  useFrame(() => {
    if (!movingGrip) return;
    const angle = movingGrip();
    for (const [mesh, rest] of figure.moving) movePorchPrint(mesh, rest, angle);
  });
  return <primitive object={figure.copy} dispose={null} />;
}

// Gallery and close workers request the full clothing, distant streets select the small mesh.
export default function PlateResident({ district, number, detailed = false, hideForearms = false,
  hideTool = false, streamDistance = Infinity, nearDistance = 15, movingGrip, ...transform }) {
  const key = district + "/" + String(number).padStart(2, "0");
  const source = sources[key];
  const root = useRef();
  const point = useMemo(() => new Vector3(), []);
  const [near, setNear] = useState(false);
  const [within, setWithin] = useState(!Number.isFinite(streamDistance));
  useFrame(({camera}) => {
    if (detailed || !root.current) return;
    root.current.getWorldPosition(point);
    const distance = camera.position.distanceToSquared(point);
    if (within && distance > (streamDistance+3)**2) setWithin(false);
    if (!within && distance < streamDistance**2) setWithin(true);
    if (near && distance > (nearDistance+4)**2) setNear(false);
    if (!near && distance < nearDistance**2) setNear(true);
  });
  if (!source) return null;
  const activeSource = detailed || near ? source : source.replace(".glb?", "-far.glb?");
  return <group name={"PlateResident_" + district + "_" + number} ref={root} {...transform}>
    {(detailed || within) && <Suspense fallback={null}>
      <DressedFigure source={activeSource} hideForearms={hideForearms} hideTool={hideTool}
        movingGrip={movingGrip} />
    </Suspense>}
  </group>;
}
