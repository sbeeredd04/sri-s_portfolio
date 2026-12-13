"use client";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildFoundryTools, drawFoundryTools, foundryTools } from "../../lib/foundry-tools.mjs";

export default function FoundryTools({ active, night, onVisit, onOpen, onHover }) {
  const invalidate = useThree((s) => s.invalidate);
  const geometry = useMemo(buildFoundryTools, []);
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 696;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, []);
  useLayoutEffect(() => {
    let alive = true;
    const paint = () => {
      if (!alive) return;
      drawFoundryTools(map.image.getContext("2d"), getComputedStyle(document.body).fontFamily);
      map.needsUpdate = true;
      invalidate();
    };
    paint();
    document.fonts.ready.then(paint);
    return () => { alive = false; };
  }, [map, invalidate]);
  useEffect(() => () => {
    map.dispose();
    Object.values(geometry).forEach((g) => g.dispose());
  }, [map, geometry]);
  const click = (event) => {
    event.stopPropagation();
    if (event.delta > 4) return;
    if (active) onOpen();
    else onVisit("tools");
  };
  return (
    <group name="FoundryToolsDisplay" onClick={click}
      onPointerMove={(event) => {
        event.stopPropagation();
        onHover?.(active ? "Read about my tools" : "Tools behind the work", event, "pointer");
      }}
      onPointerOut={(event) => onHover?.("", event)}>
      <mesh geometry={geometry.wood} castShadow receiveShadow>
        <meshStandardMaterial color="#795940" roughness={0.65} />
      </mesh>
      <mesh geometry={geometry.metal} castShadow receiveShadow>
        <meshStandardMaterial color="#39443e" roughness={0.46} metalness={0.3} />
      </mesh>
      <mesh position={foundryTools.surface}>
        <planeGeometry args={foundryTools.surfaceSize} />
        <meshStandardMaterial map={map} roughness={0.88}
          emissiveMap={map} emissive="#ffe4be" emissiveIntensity={night ? 0.22 : 0.025} />
      </mesh>
    </group>
  );
}
