"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { cove } from "../../lib/tidal-cove.mjs";
import { worldPoint } from "../../lib/world-layout.mjs";
import { createShorelineRibbons } from "../../lib/shoreline-ribbons.mjs";

// One transparent draw over the shared sea. Streaks advance toward the actual
// coast, break along its length and fade before the open navigation channels.
export default function ShorelineWater({ water }) {
  const geometry = useMemo(createShorelineRibbons, []);
  const uniforms = water;
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: "#d3e3db",
      roughness: 0.44,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uBeachCenter = {value:worldPoint("court",cove.beachCenter)};
      shader.uniforms.uShoreTime = uniforms.time;
      shader.uniforms.uShoreWind = uniforms.wind;
      shader.vertexShader =
        "attribute float shorePerimeter; varying vec3 vShore; varying float vBeach; uniform vec3 uBeachCenter;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvShore=vec3(uv,shorePerimeter);vBeach=1.-smoothstep(8.,19.,distance(position.xz,uBeachCenter.xz));",
        );
      shader.fragmentShader =
        `varying vec3 vShore; varying float vBeach; uniform float uShoreTime,uShoreWind;
float coastPhase(float frequency) {
  return vShore.y/vShore.z*6.28318530718*max(1.,floor(vShore.z*frequency/6.28318530718+.5));
}
` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
        #include <color_fragment>
        float across=vShore.x;
        float bend=.13*sin(coastPhase(.62))+.07*sin(coastPhase(1.79)+uShoreTime*.3);
        float speed=.32+uShoreWind*.24;
        float phase=(across+bend+uShoreTime*speed)/1.63;
        float dist=abs(fract(phase)-.5)*1.63;
        float aa=max(.009,fwidth(across)*.7);
        float lace=.013*sin(coastPhase(7.8)+across*8.+uShoreTime)+.009*sin(coastPhase(16.3)-uShoreTime*.7);
        float line=1.-smoothstep(.021+.007*vBeach,.068+.019*vBeach+aa,abs(dist+lace));
        float cells=.5+.5*sin(coastPhase(5.7)+1.3*sin(coastPhase(2.8))+across*4.+uShoreTime*.7);
        line*=mix(1.,smoothstep(.08,.71,cells),vBeach*.84);
        float broken=smoothstep(-.48,.42,sin(coastPhase(.39)+sin(coastPhase(.11))*2.4-uShoreTime*.24));
        broken*=.55+.45*sin(coastPhase(1.83)+uShoreTime*.4)*sin(coastPhase(.71)-uShoreTime*.21);
        float contact=(1.-smoothstep(.0,.32,across))*(.13+.10*sin(coastPhase(.9)+uShoreTime));
        float edge=smoothstep(-.12,.05,across)*(1.-smoothstep(1.3,3.1,across));
        diffuseColor.a=clamp((line*mix(broken,.24+.76*broken,vBeach)*.8+contact)*edge,0.,.79);
        if(diffuseColor.a<.006) discard;
      `,
      );
    };
    m.customProgramCacheKey = () => "coast-waterline-v3";
    return m;
  }, [uniforms]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return (
    <mesh
      geometry={geometry}
      material={material}
      receiveShadow
      renderOrder={1}
    />
  );
}
