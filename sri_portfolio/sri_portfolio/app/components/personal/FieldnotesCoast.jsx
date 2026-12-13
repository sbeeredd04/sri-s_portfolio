"use client";
import useIslandPaving from "./useIslandPaving";

import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useWorkshopMap } from "./WorkshopStock";
import { createFieldnotesDistantDrifts } from "../../lib/fieldnotes-distant-drifts.mjs";
import { useGLTF } from "@react-three/drei";
import { fieldnotesCoastSource } from "../../lib/fieldnotes-coast-site.mjs";

const shadowCasters = new Set(["Fieldnotes_Cypress", "Fieldnotes_Pier"]);

function ignoreRaycast() {}

export default function FieldnotesCoast({ panorama = false }) {
  const { scene } = useGLTF(fieldnotesCoastSource);
  const aggregate=useWorkshopMap(panorama ? null : "press-shell-walk");
  const gravel=useMemo(()=>({map:{value:null},ready:{value:0}}),[]);
  const invalidate=useThree(state=>state.invalidate);
  useEffect(()=>{
    gravel.map.value=aggregate;
    gravel.ready.value=aggregate ? 1 : 0;
    invalidate();
  },[gravel,aggregate,invalidate]);
  const coast = useMemo(() => {
    const root = scene.clone(true);
    const materials = new Map();
    // The timber fog-bell now occupies the signal footing. The source coast
    // stays available to the shoreline/paving checks and the cached GLTF.
    root.getObjectByName("Fieldnotes_SignalBlade")?.removeFromParent();
    root.getObjectByName("Fieldnotes_AmberSlot")?.removeFromParent();
    root.traverse((object) => {
      if (!object.isMesh) return;
      const original = object.material;
      if (!materials.has(original)) {
        const material = original.clone();
        material.roughness = 0.9;
        material.metalness = 0;
        material.envMapIntensity = 0.35;
        materials.set(original, material);
      }
      object.material = materials.get(original);
      if(!panorama && object.name==="Fieldnotes_LandSurface" && object.geometry.hasAttribute("_wetbed")){
        const ground=object.material.clone();
        materials.set(object,ground);
        object.material=ground;
        ground.customProgramCacheKey=()=>"fieldnotes-wet-room-gravel-v1";
        ground.onBeforeCompile=shader=>{
          shader.uniforms.wetGravel=gravel.map;
          shader.uniforms.wetGravelReady=gravel.ready;
          shader.vertexShader="attribute float _wetbed; varying float vGardenBed; varying vec2 vGardenUv;\n"+shader.vertexShader.replace(
            "#include <project_vertex>",
            "#include <project_vertex>\nvGardenBed=_wetbed; vGardenUv=(modelMatrix*vec4(transformed,1.)).xz;"
          );
          shader.fragmentShader="varying float vGardenBed; varying vec2 vGardenUv; uniform sampler2D wetGravel; uniform float wetGravelReady;\n"+shader.fragmentShader.replace(
            "#include <roughnessmap_fragment>",`
            #include <roughnessmap_fragment>
            if(wetGravelReady>.5 && vGardenBed>.005){
              // Plate 29 shell aggregate, damp in the iris pockets. Retain the
              // fine stone structure over the washed olive-grey soil below.
              float stone=dot(texture2D(wetGravel,vGardenUv/.65).rgb,vec3(.27,.59,.14));
              diffuseColor.rgb*=mix(1.,clamp(.55+stone*1.45,.60,1.53),vGardenBed);
              roughnessFactor=mix(roughnessFactor,.80,vGardenBed);
            }`
          );
        };
      }
      object.receiveShadow = true;
      object.castShadow = shadowCasters.has(object.name);
      // These static meshes have no actions. Skip their rays so close plant
      // and terrain triangles do not intercept writing or lounge controls.
      object.raycast = ignoreRaycast;
    });
    return { root, materials, drifts: createFieldnotesDistantDrifts(root, panorama) };
  }, [scene, panorama, gravel]);
  useIslandPaving(coast.root, "fieldnotes");

  useFrame(({ camera, size, gl }) => {
    coast.drifts.update(camera, size.height * gl.getPixelRatio());
  });

  useEffect(
    () => () => {
      coast.drifts.dispose();
      for (const material of coast.materials.values()) material.dispose();
    },
    [coast],
  );

  return <primitive object={coast.root} />;
}
