"use client";
import {useEffect,useLayoutEffect,useMemo} from "react";
import {DistantGrove} from "./FieldworkCanopy";
import {useThree} from "@react-three/fiber";
import {useGLTF} from "@react-three/drei";
import {orbitCoasts,orbitPierFrontage,orbitWetRoom} from "../../lib/orbit-coast-sources.mjs";

// The orbit mesh uses the same district origin and assets as the walkable version.
function OrbitModel({source,night}) {
  const invalidate=useThree(s=>s.invalidate);
  const {scene}=useGLTF(source);
  const coast=useMemo(()=>{
    const root=scene.clone(true);
    const panes=[],fixtures=[];
    root.traverse(node=>{
      if(!node.isMesh || !["Glazing","PierFixtures"].includes(node.material.name)) return;
      node.material=node.material.clone();
      if(node.material.name==="PierFixtures"){
        node.material.emissive.set("#ffffff");
        node.material.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace("#include <emissivemap_fragment>",
            "#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;");
        };
        fixtures.push(node.material);
        return;
      }
      node.material.emissive.set("#e4a366");
      panes.push(node.material);
    });
    return {root,panes,fixtures};
  },[scene]);
  useEffect(()=>()=>[...coast.panes,...coast.fixtures].forEach(m=>m.dispose()),[coast]);
  useLayoutEffect(()=>{
    for(const mat of coast.panes) mat.emissiveIntensity=night ? .33 : .015;
    for(const mat of coast.fixtures) mat.emissiveIntensity=night ? 1.42 : .47;
    invalidate();
  },[coast,night,invalidate]);
  return <primitive object={coast.root} dispose={null}/>;
}
export function DistantWetRoom({night}) {
  return <OrbitModel source={orbitWetRoom} night={night}/>;
}
export default function OrbitCoast({district,night=false,withPierFrontage=false}) {
  return <><OrbitModel source={orbitCoasts[district]} night={night}/>
    {district==="trail" && <DistantGrove/>}
    {district==="court" && withPierFrontage && <OrbitModel source={orbitPierFrontage} night={night}/>}
  </>;
}
