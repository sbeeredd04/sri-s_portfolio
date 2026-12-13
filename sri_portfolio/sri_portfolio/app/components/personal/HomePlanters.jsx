"use client";
import { useEffect, useMemo } from "react";
import { buildHomePlanter, homePlanters, homePlanterMaterials } from "../../lib/home-planters.mjs";

function Planter({ kind, position, rotation }) {
  const built = useMemo(() => buildHomePlanter(kind), [kind]);
  useEffect(() => () => Object.values(built.geometries).forEach(g => g.dispose()), [built]);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {Object.entries(built.geometries).map(([material, geometry]) => (
        <mesh key={material} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial vertexColors {...homePlanterMaterials[material]} />
        </mesh>
      ))}
    </group>
  );
}

export default function HomePlanters() {
  return homePlanters.map((plant) => <Planter key={plant.kind} {...plant} />);
}
