import { DoubleSide, SRGBColorSpace, TextureLoader } from "three";
import { useEffect, useRef } from "react";

// Wait on the small shared atlas independently of the 3D model. Late-loaded
// groves and current groves use the same map, including Three's shadow pass.
export function useHomeOakLeaves(invalidate) {
  const finish = useRef({ atlas: null, materials: new Set() });
  useEffect(() => {
    const state = finish.current;
    let mounted = true;
    const texture = new TextureLoader().load("/materials/home-oak-leaves.webp", (atlas) => {
      if (!mounted) return;
      atlas.flipY = false;
      atlas.colorSpace = SRGBColorSpace;
      atlas.needsUpdate = true;
      state.atlas = atlas;
      for (const material of state.materials) {
        material.map = atlas;
        material.needsUpdate = true;
      }
      invalidate();
    });
    return () => {
      mounted = false;
      state.atlas = null;
      texture.dispose();
    };
  }, [invalidate]);
  return finish.current;
}

export function finishHomeOak(mesh, state) {
  const material = mesh.material;
  if (state.materials.has(material)) return;
  state.materials.add(material);
  const dispose = () => {
    state.materials.delete(material);
    material.removeEventListener("dispose", dispose);
  };
  material.addEventListener("dispose", dispose);
  material.map = state.atlas;
  material.alphaTest = .40;
  material.side = DoubleSide;
  material.roughness = .92;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = "varying vec3 vOakBark; varying float vOakWood;\n" +
      shader.vertexShader.replace("#include <project_vertex>", `
        vOakWood = step(.75,uv.x)*step(.50,uv.y);
        vOakBark = (modelMatrix * vec4(transformed,1.)).xyz;
        #include <project_vertex>
      `);
    shader.fragmentShader = "varying vec3 vOakBark; varying float vOakWood;\n" +
      shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        if (vOakWood > .5) {
          float groove = sin(21.*vOakBark.x+27.*vOakBark.z + 1.3*sin(vOakBark.y*2.1));
          float filterWidth = max(length(dFdx(vOakBark)),length(dFdy(vOakBark)));
          diffuseColor.rgb *= 1.+.13*groove*(1.-smoothstep(.02,.14,filterWidth));
        }
      `);
  };
  material.customProgramCacheKey = () => "home-coast-oak-sprays-v2";
}
