"use client";
import { useEffect, useMemo } from "react";
import { buildStudioSofa, studioSofa } from "../../lib/studio-sofa.mjs";

// Hand-shaped linen cushions and warm timber share the world's polygon
// language. Geometry is also consumed by the full-width circulation audit.
export default function StudioSofa() {
  const { geometries } = useMemo(buildStudioSofa, []);
  useEffect(() => () => Object.values(geometries).forEach(g => g.dispose()), [geometries]);
  return (
    <group name="HomeReadingSofa">
      {Object.entries(geometries).map(([name, geometry]) => (
        <mesh key={name} name={`HomeReadingSofa_${name}`} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial vertexColors flatShading {...studioSofa.materials[name]} />
        </mesh>
      ))}
    </group>
  );
}
