"use client";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace } from "three";
import {
  agentexInterior,
  buildAgentexInterior,
} from "../../lib/agentex-interior.mjs";
import { projectExhibits } from "../../lib/project-exhibits.mjs";
import { Sign } from "./StreetFurniture";

function useDocumentTexture(value) {
  const invalidate = useThree((s) => s.invalidate);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 640;
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, []);
  useLayoutEffect(() => {
    let active = true;
    const draw = () => {
      if (!active) return;
      const ctx = texture.image.getContext("2d"),
        font = getComputedStyle(document.body).fontFamily;
      ctx.fillStyle = "#eee4cf";
      ctx.fillRect(0, 0, 1000, 640);
      ctx.fillStyle = "#4e6659";
      ctx.font = `500 24px ${font}`;
      ctx.fillText("AGENTEX / ILLUSTRATED WORKFLOW", 42, 51);
      ["Original experience", "Tailored draft"].forEach((label, i) => {
        const x = 42 + i * 470;
        ctx.fillStyle = "#fffaf0";
        ctx.fillRect(x, 85, 440, 410);
        ctx.fillStyle = "#314b41";
        ctx.font = `600 29px ${font}`;
        ctx.fillText(label, x + 26, 130);
        ctx.fillStyle = "#b8c8b4";
        for (let row = 0; row < 7; row++) {
          const width = [340, 300, 355, 235, 325, 350, 250][(row + i * 2) % 7];
          if (i === 1 && value !== "context" && row < 2) {
            ctx.fillStyle = "#dce6d5";
            ctx.fillRect(x + 18, 164 + row * 39, 400, 26);
          }
          ctx.fillStyle = "#a1afa1";
          ctx.fillRect(x + 26, 171 + row * 39, width, 5);
        }
        ctx.fillStyle = "#50654f";
        ctx.font = `22px ${font}`;
        ctx.fillText(
          i
            ? "You decide what to keep."
            : "Your experience supplies the facts.",
          x + 26,
          462,
        );
      });
      ctx.fillStyle = "#314b41";
      ctx.font = `500 29px ${font}`;
      ctx.fillText(
        value === "review"
          ? "Read. Compare. Make it yours."
          : "Bring relevant work forward.",
        42,
        558,
      );
      ctx.fillStyle = "#637461";
      ctx.font = `23px ${font}`;
      ctx.fillText("The original stays beside the draft.", 42, 603);
      texture.needsUpdate = true;
      invalidate();
    };
    draw();
    document.fonts.ready.then(draw);
    return () => {
      active = false;
    };
  }, [texture, value, invalidate]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

export default function AgentexInterior({
  night,
  value,
  onProjectOpen,
  onHover,
}) {
  const built = useMemo(buildAgentexInterior, []);
  const documentMap = useDocumentTexture(value);
  useEffect(
    () => () => Object.values(built.geometries).forEach((g) => g.dispose()),
    [built],
  );
  const open = (e) => {
    e.stopPropagation();
    if (e.delta <= 4) onProjectOpen("agentex");
  };
  const hover = (e) => {
    e.stopPropagation();
    onHover?.("Read the Agentex project", e, "pointer");
  };
  return (
    <group>
      {Object.entries(built.geometries).map(([key, geometry]) => (
        <mesh
          key={key}
          geometry={geometry}
          castShadow={key !== "light"}
          receiveShadow
        >
          <meshStandardMaterial
            vertexColors
            {...agentexInterior.materials[key]}
            emissive={key === "light" ? "#ffc987" : "#000000"}
            emissiveIntensity={key === "light" ? (night ? 1.2 : 0.25) : 0}
          />
        </mesh>
      ))}
      <Sign
        position={agentexInterior.heading.center}
        size={agentexInterior.heading.size}
        title={projectExhibits.agentex.title}
        background="#ddd2be"
        foreground="#314c40"
        accent="#9fae8f"
        onClick={open}
        onPointerMove={hover}
        onPointerOut={(e) => onHover?.("", e)}
      />
      <mesh
        position={agentexInterior.document.center}
        rotation={agentexInterior.document.rotation}
        onClick={open}
        onPointerMove={hover}
        onPointerOut={(e) => onHover?.("", e)}
      >
        <planeGeometry args={agentexInterior.document.size} />
        <meshStandardMaterial map={documentMap} roughness={0.86} />
      </mesh>
    </group>
  );
}
