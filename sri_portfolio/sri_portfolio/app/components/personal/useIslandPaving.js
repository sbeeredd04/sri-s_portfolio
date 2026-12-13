"use client";
import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { RepeatWrapping, TextureLoader } from "three";

// One metre-based pigment map per district. Apply to named walking surfaces
// only; planting, glass, door hardware and signs keep their own finishes.
const finishes = {
  home: { set: "home-paving", metres: 1.48, meshes: /^Home_(HarborPromenade|SummitDoorWalk)$/ },
  foundry: { set: "foundry-street-course", metres: 2.4, meshes: /^(Made_(NorthStudioWalk|FilmPlazaPaving|AlleePlazaJoin|AetherToPlaza)|Agentex_Approach)$/ },
  court: { set: "cobblestone", metres: 1.55, meshes: /^AfterHours_WestLandingWalk$/ },
  trail: { set: "dirt-trail", metres: 1.15, meshes: /^terrain$/ },
  fieldnotes: { set: "sand", metres: 1.3, meshes: /^Fieldnotes_LandSurface$/ },
};

export default function useIslandPaving(root, district) {
  const invalidate = useThree(state => state.invalidate);
  useEffect(() => {
    const finish = finishes[district];
    if (!root || !finish) return;
    const meshes = [];
    root.traverse(node => {
      if (node.isMesh && !Array.isArray(node.material) && finish.meshes.test(node.name)) {
        meshes.push([node,node.material]);
      }
    });
    if (!meshes.length) return;
    let active = true;
    const copies = new Map();
    const pigment = new TextureLoader().load('/station-materials/mobile/' + finish.set + '/color.webp', texture => {
      if (!active) return;
      texture.wrapS = texture.wrapT = RepeatWrapping;
      for (const [mesh, original] of meshes) {
        if (!copies.has(original)) {
          const material = original.clone();
          const originalKey = original.customProgramCacheKey();
          material.customProgramCacheKey = () => originalKey + ':walking-surface-v1';
          material.onBeforeCompile = (shader, renderer) => {
            original.onBeforeCompile.call(material, shader, renderer);
            shader.uniforms.pathPigment = {value: texture};
            shader.uniforms.pathMetres = {value: finish.metres};
            shader.vertexShader = 'varying vec2 vPathMetres;\n' + shader.vertexShader.replace('#include <project_vertex>',
              'vPathMetres=(modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>');
            shader.fragmentShader = 'varying vec2 vPathMetres; uniform sampler2D pathPigment; uniform float pathMetres;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
              #include <color_fragment>
              vec3 ink = texture2D(pathPigment, vPathMetres / pathMetres).rgb;
              vec3 paper = texture2D(pathPigment, vPathMetres / pathMetres, 8.0).rgb;
              ${district === "foundry" ? "diffuseColor.rgb = mix(diffuseColor.rgb, pow(ink, vec3(2.2)), .77);" : "diffuseColor.rgb *= clamp(1.0 + 1.8*(ink - paper), vec3(.60), vec3(1.34));"}
            `);
          };
          copies.set(original, material);
        }
        mesh.material = copies.get(original);
      }
      invalidate();
    });
    return () => {
      active = false;
      for (const [mesh, original] of meshes) if (copies.get(original) === mesh.material) mesh.material = original;
      for (const material of copies.values()) material.dispose();
      pigment.dispose();
    };
  }, [root, district, invalidate]);
}
