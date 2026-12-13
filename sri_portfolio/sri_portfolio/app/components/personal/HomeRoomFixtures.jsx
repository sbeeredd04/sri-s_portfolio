"use client";
import { useEffect, useMemo } from "react";
import { buildHomeRoomFixtures } from "../../lib/home-room-fixtures.mjs";

export default function HomeRoomFixtures({ night }) {
  const geometry = useMemo(() => buildHomeRoomFixtures(), []);
  useEffect(() => () => Object.values(geometry).forEach((part) => part.dispose()), [geometry]);
  return (
    <group name="Summit_RoomPracticalSources" raycast={() => null}>
      <mesh geometry={geometry.brass}>
        <meshStandardMaterial color="#ad8752" roughness={.46} metalness={.52} />
      </mesh>
      <mesh geometry={geometry.opal}>
        <meshStandardMaterial
          color="#f0e4c8" roughness={.85} metalness={0} flatShading
          emissive="#ffbd78" emissiveIntensity={night ? 1.15 : .06}
        />
      </mesh>
    </group>
  );
}
