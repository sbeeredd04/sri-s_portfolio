"use client";
import { Suspense, useMemo } from "react";
import { useGLTF } from "@react-three/drei";

function Fitting({part}) {
  const {scene}=useGLTF("/models/islands/finish-"+part+".glb");
  const model=useMemo(()=>scene.clone(true),[scene]);
  return <primitive object={model} dispose={null}/>;
}
export default function FittedSurface({part,...placement}) {
  return <group {...placement}><Suspense fallback={null}><Fitting part={part}/></Suspense></group>;
}
