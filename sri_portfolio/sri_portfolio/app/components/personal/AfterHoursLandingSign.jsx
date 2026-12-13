"use client";
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { Box } from "./ScenePrimitives";
import { afterHoursLandingSign } from "../../lib/authored-island-sites.mjs";

export default function AfterHoursLandingSign() {
  const face = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#57312e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#eca862";
    ctx.lineWidth = 3;
    ctx.strokeRect(9, 9, 494, 238);
    ctx.fillStyle = "#fff2d9";
    ctx.font = "bold 74px Georgia, serif";
    ctx.fillText("After Hours", 24, 112, 464);
    ctx.font = "bold 43px sans-serif";
    ctx.fillText("↑ Courts & cinema", 24, 199, 464);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => face.dispose(), [face]);

  const { position, yaw, post, panel } = afterHoursLandingSign;
  // The panel faces the final Red Span viewpoint from the deck shoulder.
  return (
    <group position={position} rotation-y={yaw}>
      <Box position={[0, 0.83, 0]} size={post} color="#503e38" />
      <Box position={[0, 1.6, 0]} size={panel}
        color="#b76152" radius={0.022} />
      <mesh position={[0, 1.6, 0.04]}>
        <planeGeometry args={[1.65, 0.82]} />
        <meshBasicMaterial map={face} toneMapped={false} />
      </mesh>
    </group>
  );
}
