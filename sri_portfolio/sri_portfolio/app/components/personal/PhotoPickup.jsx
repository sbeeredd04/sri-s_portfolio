"use client";
import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace } from "three";
import { pickupCenter, pickupPitch, pickupSize } from "../../lib/home-photo-window.mjs";

export default function PhotoPickup({ paper, onPick }) {
  const invalidate = useThree(s => s.invalidate);
  const texture = useMemo(() => {
    if (!paper?.canvas) return null;
    const print = new CanvasTexture(paper.canvas);
    print.colorSpace = SRGBColorSpace;
    return print;
  }, [paper]);
  useEffect(() => {
    invalidate();
    return () => texture?.dispose();
  }, [texture, invalidate]);
  return <mesh name={paper ? "Home_ReadyPickupPrint" : "Home_PickupPaper"} position={pickupCenter} rotation={[pickupPitch,0,0]}
    onClick={event => { if (event.delta <= 4) { event.stopPropagation(); onPick(); } }}>
    <planeGeometry args={pickupSize} />
    <meshStandardMaterial key={texture?.uuid || "paper"} map={texture} color="#fffaf0" roughness={.76} />
  </mesh>;
}
