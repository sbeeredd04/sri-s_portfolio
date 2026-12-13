"use client";
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import FittedSurface from "./FittedSurface";
import { chartPosition, chartPaper } from "../../lib/fieldnotes-chart-view.mjs";
import { printWallChart } from "../../lib/fieldnotes-wall-chart.mjs";

export default function FieldnotesWallChart({ onSelect }) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 864;
    canvas.height = 730;
    printWallChart(canvas.getContext("2d"));
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return (<>
    <FittedSurface part="chart"/>
    <mesh
      position={chartPosition}
      rotation={[0, Math.PI, 0]}
      onClick={(event) => {
        event.stopPropagation();
        if (event.delta <= 4) onSelect("chart");
      }}
    >
      <planeGeometry args={chartPaper} />
      <meshStandardMaterial
        map={map}
        emissiveMap={map}
        emissive="#f7eed6"
        emissiveIntensity={0.34}
        roughness={0.92}
      />
    </mesh>
  </>);
}
