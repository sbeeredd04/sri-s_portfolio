"use client";

import { useLayoutEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import PlateResident from "./PlateResident";
import { useThree } from "@react-three/fiber";
import { shorePhotographer, surveyCameraSite } from "../../lib/out-there-photo.mjs";
import { outThereCameraSource } from "../../lib/out-there-field-camera-source.mjs";

export default function ShoreFieldCamera({ stop, exposed, onVisit }) {
  const { scene } = useGLTF(outThereCameraSource);
  const invalidate = useThree(s => s.invalidate);
  const camera = useMemo(() => {
    const model = scene.clone(true);
    const slide = model.getObjectByName("Survey_DarkSlide");
    return { model, slide, rest: slide.position.x };
  }, [scene]);
  useLayoutEffect(() => {
    camera.slide.position.x = camera.rest + (exposed ? .095 : 0);
    invalidate();
  }, [exposed, camera, invalidate]);
  // A plate is exposed from the bead of glass inside the physical lens. Keep
  // its own lensboard and cloth out of the optical image.
  const framing = stop === "plate-wide" || stop === "plate-detail" || stop === "photo-wide" || stop === "photo-detail";
  return <group position={surveyCameraSite.site} rotation={[0,surveyCameraSite.yaw,0]} visible={!framing}>
    <primitive object={camera.model} dispose={null} onClick={event => {
      if (event.delta > 4) return;
      event.stopPropagation();
      onVisit("field-camera");
    }} />
    {!framing && <PlateResident district="out-there" number={12} detailed={stop === "field-camera"} hideTool streamDistance={32} nearDistance={9}
      position={shorePhotographer.feet} rotation={shorePhotographer.rotation} />}
  </group>;
}
