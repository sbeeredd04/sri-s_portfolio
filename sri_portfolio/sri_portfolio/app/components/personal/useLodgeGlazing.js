"use client";
import {useLayoutEffect} from "react";
import {useTexture} from "@react-three/drei";
import {Matrix3, Matrix4, RepeatWrapping, SRGBColorSpace} from "three";
import {regions} from "../../lib/world-layout.mjs";

const region = regions.find(r => r.id === "trail");
const worldToIsland = new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(region.rotation)).transpose();

export default function useLodgeGlazing(root) {
  const trees = useTexture("/station-materials/closework/survey-lodge-window.webp");
  useLayoutEffect(() => {
    const window = root.getObjectByName("Lodge_ObservationWindow");
    const original = window.material;
    const glass = original.clone();
    trees.colorSpace = SRGBColorSpace;
    trees.wrapS = RepeatWrapping;
    trees.needsUpdate = true;
    glass.metalness = 0;
    glass.depthWrite = false;
    glass.customProgramCacheKey = () => "lodge-forest-glass";
    glass.onBeforeCompile = shader => {
      shader.uniforms.lodgeLandscape = {value: trees};
      shader.uniforms.lodgeFrame = {value: worldToIsland};
      shader.fragmentShader = "uniform sampler2D lodgeLandscape; uniform mat3 lodgeFrame;\n" +
        shader.fragmentShader.replace("#include <opaque_fragment>", `
          vec3 sight = normalize(vViewPosition);
          vec3 reflection = lodgeFrame * inverseTransformDirection(reflect(-sight, normal), viewMatrix);
          vec2 uv = vec2(.5 + atan(reflection.x, -reflection.z) / (2. * PI),
                         .5 + asin(clamp(reflection.y, -1., 1.)) / PI);
          vec4 landscape = texture2D(lodgeLandscape, uv);
          vec3 skyReflection = outgoingLight;
          #ifdef USE_ENVMAP
            skyReflection = getIBLRadiance(sight, normal, .15);
          #endif
          vec3 forestLight = vec3(1.);
          #if NUM_HEMI_LIGHTS > 0
            forestLight = .64 * hemisphereLights[0].skyColor + .36 * hemisphereLights[0].groundColor;
          #endif
          vec3 reflectedColor = mix(skyReflection, landscape.rgb * forestLight, landscape.a);
          float edge = pow(1. - clamp(dot(normal, sight), 0., 1.), 5.);
          outgoingLight = reflectedColor;
          // Two glass interfaces across the sealed sash, plus the edge reflection.
          diffuseColor.a = mix(.095, .88, edge);
          #include <opaque_fragment>`);
    };
    window.castShadow = false;
    window.material = glass;
    return () => {
      window.material = original;
      glass.dispose();
    };
  }, [root, trees]);
}
