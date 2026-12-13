"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { createTerrainGeometry, visibleSeaIndexCount } from "../../lib/terrain-geometry.mjs";
import {globeCenter,globeRadius} from "../../lib/globe-chart.mjs";
import { cove } from "../../lib/tidal-cove.mjs";
import { worldPoint } from "../../lib/world-layout.mjs";
import {makeCoastWaterReflection} from "../../lib/coast-water-reflection.mjs";
import { seaHeightGLSL } from "../../lib/sea-motion.mjs";

// One continuous bay uses crossed swell normals and the shared sky probe.
// Separate coast ribbons add whitewater at decoded island waterlines.
export default function PlanetSurface({ surfaceRef, water, overview, sunDirection, reflectDistrict, reflectionReady, low }) {
  const geometry = useMemo(()=>overview
    ? new THREE.SphereGeometry(globeRadius,128,64).translate(0,globeCenter.y,0)
    : createTerrainGeometry(),[overview]);
  const eye = useMemo(() => new THREE.Vector3(), []);
  const { time, wind, cloud, daylight } = water;
  const reflection=useMemo(()=>reflectDistrict?makeCoastWaterReflection(reflectDistrict,low):null,[reflectDistrict,low]);
  useEffect(()=>()=>reflection?.dispose(),[reflection]);
  const diffuseDirection = useMemo(() => ({value:new THREE.Vector3()}), []);
  diffuseDirection.value.fromArray(sunDirection).normalize();
  diffuseDirection.value.y = Math.max(.20, diffuseDirection.value.y) + cloud.value * .65;
  diffuseDirection.value.normalize();
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: "#357d85",
      roughness: 0.32,
      envMapIntensity: 0.9,
    });

    m.onBeforeCompile = (s) => {
      if(reflection) Object.assign(s.uniforms,reflection.uniforms);
      s.uniforms.uBayTime = time;
      s.uniforms.uBayWind = wind;
      s.uniforms.uBayCloud = cloud;
      s.uniforms.uBayDay = daylight;
      s.uniforms.uBayDiffuse = diffuseDirection;
      s.uniforms.uCoveMooring = {value:worldPoint("court",cove.kayak)};

      s.vertexShader =
        "varying vec3 vBay;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvBay=position;",
        );
      s.fragmentShader =
        `varying vec3 vBay; uniform float uBayTime,uBayWind,uBayCloud,uBayDay; uniform vec3 uBayDiffuse,uCoveMooring;\n` +
        seaHeightGLSL + s.fragmentShader;
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        // Coastal whitewater follows decoded waterlines in ShorelineWater.
        // The open bay has no circular per-island color halos.
        vec2 bayChart=vBay.xz;
        ${overview ? `
          vec3 radial=normalize(vBay-vec3(0.,${globeCenter.y.toFixed(1)},0.));
          float arc=acos(clamp(radial.y,-1.,1.))*${globeRadius.toFixed(1)};
          bayChart=radial.xz*(arc/max(length(radial.xz),.0001));
          diffuseColor.rgb=mix(vec3(.034,.32,.33),vec3(.014,.14,.24),smoothstep(0.,2.5,arc/${globeRadius.toFixed(1)}));
        ` : "diffuseColor.rgb=vec3(.027,.208,.222);"}
        float footprint=max(length(dFdx(bayChart)),length(dFdy(bayChart)));
        float swell=bayWave(bayChart,uBayTime,vec2(.24,.17),.69,.4);
        float crossing=bayWave(bayChart,uBayTime,vec2(-.39,.28),.91,2.3);
        float crest=smoothstep(.64,.79,swell)*(1.-smoothstep(.83,.91,swell))*smoothstep(.04,.64,crossing);
        ${overview ? "" : `
          vec2 berth=bayChart-uCoveMooring.xz;
          float shallow=1.-smoothstep(4.,17.,length(berth*vec2(.85,1.1)));
          float fine=bayWave(bayChart,uBayTime,vec2(2.47,1.73),2.43,3.2);
          float ripple=sin(dot(bayChart,vec2(2.7,5.2))+4.2*fine-uBayTime*1.57);
          float glints=smoothstep(.72,.96,ripple)*smoothstep(.18,.82,swell+.38*crossing);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.048,.292,.258),shallow*.89);
          diffuseColor.rgb+=vec3(.063,.099,.083)*glints*(.25+.75*shallow)*(1.-smoothstep(.035,.23,footprint));
          // Contact under the moored hull remains readable on tiers without
          // shadow maps. The paint ends at the actual length and beam.
          vec2 reflection=berth+vec2(.04*fine,.045*ripple);
          float hull=1.-smoothstep(.77,1.27,length(reflection/vec2(2.20,.40)));
          diffuseColor.rgb*=1.-hull*.57;
        `}
        diffuseColor.rgb+=vec3(.027,.079,.075)*crest*(1.-smoothstep(2.,8.,footprint));
      `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        #include <normal_fragment_maps>
        vec2 q=bayChart;
        float px=footprint;
        float waterWaves=bayHeight(q,uBayTime,uBayWind,px);
        vec3 bayX=dFdx(-vViewPosition),bayY=dFdy(-vViewPosition);
        vec3 bayA=cross(bayY,normal),bayB=cross(normal,bayX);
        float bayDet=dot(bayX,bayA)*faceDirection;
        if(abs(bayDet)>.00000001)normal=normalize(abs(bayDet)*normal-sign(bayDet)*(dFdx(waterWaves)*bayA+dFdy(waterWaves)*bayB));
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\nroughnessFactor=.29+uBayCloud*.13+uBayWind*.07+.05*smoothstep(.2,1.6,max(length(dFdx(vBay)),length(dFdy(vBay))));",
        );
      if(reflection) {
        s.fragmentShader="uniform sampler2D coastReflection; uniform mat4 coastProjection; uniform float coastReflectionReady;\n"+s.fragmentShader;
        s.fragmentShader=s.fragmentShader.replace("#include <opaque_fragment>", `
          vec4 clip=coastProjection*vec4(vBay,1.);
          if(coastReflectionReady>.5 && clip.w>0.){
            vec2 mirrorUv=clip.xy/clip.w;
            float distanceToEye=length(vViewPosition);
            vec2 rippleSlope=vec2(swell+.48*crossing,crossing-.46*swell);
            mirrorUv+=rippleSlope*vec2(.005,.013)*(.60+uBayWind)*smoothstep(.3,3.,distanceToEye);
            float smallWave=sin(dot(bayChart,vec2(.93,2.42))+.74*crossing-uBayTime*1.1);
            float crossWave=sin(dot(bayChart,vec2(-2.64,3.17))+1.86*swell+uBayTime*.82);
            float resolved=1.-smoothstep(.16,1.25,footprint);
            mirrorUv+=vec2(.0018*crossWave,.0045*smallWave+.004*crossWave)*resolved;
            vec2 spread=vec2(.0008,.0019+.0012*uBayWind);
            vec4 reflectionInk=.50*texture2D(coastReflection,clamp(mirrorUv,.002,.998))
              +.25*texture2D(coastReflection,clamp(mirrorUv-spread,.002,.998))
              +.25*texture2D(coastReflection,clamp(mirrorUv+spread,.002,.998));
            vec2 border=smoothstep(vec2(0.),vec2(.018),mirrorUv)*smoothstep(vec2(0.),vec2(.018),1.-mirrorUv);
            float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
            float weight=reflectionInk.a*border.x*border.y*(.34+.49*grazing);
            outgoingLight=mix(outgoingLight,reflectionInk.rgb/max(reflectionInk.a,.08),weight);
          }
          #include <opaque_fragment>`);
      }
      if (overview) {
        s.fragmentShader=s.fragmentShader.replace("#include <opaque_fragment>", `
          float limb=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5);
          // The sky stays soft on an overcast day. Preserve the long diffuse
          // falloff of a rounded ocean and the cooler grazing reflection.
          float body=clamp(dot(normalize(vBay-vec3(0.,${globeCenter.y.toFixed(1)},0.)),uBayDiffuse),0.,1.);
          outgoingLight*=mix(.55,1.13,body);
          outgoingLight=mix(outgoingLight,vec3(.053,.31,.42),(.05+.28*uBayDay)*limb);
          #include <opaque_fragment>`);
      }
    };
    m.customProgramCacheKey = () => overview ? "spherical-bay-v1" : reflection ? "coastal-reflection-v1" : "crossed-bay-v5";
    return m;
  }, [time, wind, cloud, daylight, overview, diffuseDirection, reflection]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useEffect(()=>()=>material.dispose(),[material]);
  return (
    <mesh
      ref={surfaceRef}
      geometry={geometry}
      material={material}
      onBeforeRender={(_renderer, _scene, camera) => {
        if (reflectionReady) reflection?.update(_renderer,_scene,camera,daylight.value,diffuseDirection.value);
        const count = !overview && camera.isPerspectiveCamera
          ? visibleSeaIndexCount(eye.setFromMatrixPosition(camera.matrixWorld))
          : geometry.index.count;
        geometry.setDrawRange(0, count);
      }}
      receiveShadow
    />
  );
}
