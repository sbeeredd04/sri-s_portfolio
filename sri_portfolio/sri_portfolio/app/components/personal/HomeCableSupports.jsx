"use client";
import { useEffect, useMemo } from "react";
import { buildHomeCableSupports } from "../../lib/home-cable-supports.mjs";

export default function HomeCableSupports() {
  const geometry=useMemo(()=>buildHomeCableSupports().geometry,[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh name="Home_CableCantilevers" geometry={geometry} castShadow receiveShadow>
    <meshStandardMaterial vertexColors roughness={.76} metalness={.24}/>
  </mesh>;
}
