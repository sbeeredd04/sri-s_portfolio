"use client";
import {useEffect,useMemo} from "react";
import {useFrame,useThree} from "@react-three/fiber";
import {Vector3} from "three";
import {makeCoastWaterReflection} from "../../lib/coast-water-reflection.mjs";
import {cinemaQuay} from "../../lib/cinema-quay.mjs";
import {afterHoursGlazing} from "./afterHoursGlazing.mjs";

function palmBark(original) {
  const m=original.clone();
  m.roughness=.89;
  m.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 vScar;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nvScar=vec2(uv.x,1.-uv.y);");
    shader.fragmentShader="varying vec2 vScar;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      // The old leaf attachments form alternating shield-shaped rows.
      float row=vScar.y/.17+.07*sin(vScar.x*25.13+vScar.y);
      float shoulder=abs(fract(vScar.x*9.+.5*floor(row))-.5)*2.;
      float seam=abs(fract(row)-.32-.35*shoulder);
      float aa=fwidth(row);
      float crease=(1.-smoothstep(.025,.13+aa*.38,seam))*(1.-smoothstep(.25,1.,aa));
      float fibres=sin(vScar.x*534.+1.8*sin(vScar.y*4.2))*(1.-smoothstep(.1,.48,fwidth(vScar.x)*85.));
      diffuseColor.rgb*=(.94+.055*fibres)*(1.-.42*crease);
    `);
  };
  m.customProgramCacheKey=()=>"after-hours-palm-leaf-scars";
  return m;
}

function acousticOak(original,height) {
  const material=original.clone();
  material.onBeforeCompile=shader=>{
    shader.uniforms.panelHeight={value:height};
    shader.vertexShader="varying vec2 veneer;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nveneer=vec2(uv.x,1.-uv.y);");
    shader.fragmentShader="uniform float panelHeight; varying vec2 veneer;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        // Routed 3 mm slots at a 32 mm pitch, returning to their average
        // coverage once the camera can no longer resolve the individual cuts.
        float pitch=veneer.x/.032;
        float footprint=max(fwidth(pitch),.001);
        float ridge=abs(fract(pitch+.5)-.5);
        float slot=(1.-smoothstep(.038-footprint*.5,.053+footprint*.5,ridge));
        slot=mix(slot,.094,smoothstep(.24,.85,footprint));
        float grainPhase=veneer.x*115.+.6*sin(veneer.y*1.8+veneer.x*4.2);
        float grain=.045*sin(grainPhase)*(1.-smoothstep(.5,3.14,fwidth(grainPhase)));
        diffuseColor.rgb*=(1.+grain)*(1.-.76*slot);
      `).replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        float below=max(0.,panelHeight-veneer.y);
        float spill=.15+1.28*exp(-below*1.55);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.73,.52)*spill;
      `);
  };
  material.customProgramCacheKey=()=>"after-hours-acoustic-oak";
  return material;
}

// Slabs are cut in 1.20 × 0.60 m courses. The broken rain film leaves the
// flamed stone exposed at high spots and pools along the crossfall.
function basalt(original,reflection,weather,rain) {
  const m=original.clone();
  m.roughness=.48;
  m.metalness=.07;
  m.envMapIntensity=.88;
  m.customProgramCacheKey=()=>reflection?"quay-basalt-mirror-2":"quay-basalt-2";
  m.onBeforeCompile=shader=>{
    shader.uniforms.quayCloud=weather.cloud;
    shader.uniforms.quayRain=rain;
    shader.vertexShader="varying vec3 vQuay;\n"+shader.vertexShader.replace("#include <project_vertex>",
      "vQuay=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>");
    shader.fragmentShader=`
      varying vec3 vQuay;
      uniform float quayCloud,quayRain;
      float stoneRandom(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1013,.1031,.11369));
        q+=dot(q,q.yzx+17.68); return fract((q.x+q.y)*q.z);
      }
      float stoneNoise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(stoneRandom(i),stoneRandom(i+vec2(1.,0.)),f.x),
                   mix(stoneRandom(i+vec2(0.,1.)),stoneRandom(i+vec2(1.)),f.x),f.y);
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 stoneP=vQuay.xz;
      vec2 course=stoneP/vec2(1.2,.60);
      course.x+=.5*mod(floor(course.y),2.);
      vec2 rim=min(fract(course),1.-fract(course))*vec2(1.2,.60);
      float pixel=max(.0007,max(length(dFdx(stoneP)),length(dFdy(stoneP))));
      float face=smoothstep(.002-pixel*.24,.006+pixel*.46,min(rim.x,rim.y));
      face=mix(face,.982,smoothstep(.09,.36,pixel));
      float grit=stoneNoise(stoneP*139.)-.5;
      float resolved=1.-smoothstep(.002,.018,pixel);
      float bed=stoneNoise(stoneP*vec2(.70,.93))*.55+stoneNoise(stoneP*2.76)*.29+stoneNoise(stoneP*7.30)*.16;
      float film=smoothstep(.30,.73,bed+quayCloud*.085+quayRain*.24)*face;
      diffuseColor.rgb*=mix(.34,1.,face)*(.88+.23*stoneRandom(floor(course))+grit*.55*resolved)*(1.-.34*film);
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.67,.17,film);
    `);
    if(reflection){
      Object.assign(shader.uniforms,reflection.uniforms);
      shader.fragmentShader="uniform mat4 coastProjection; uniform sampler2D coastReflection; uniform float coastReflectionReady;\n"+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
        vec4 proj=coastProjection*vec4(vQuay,1.);
        if(coastReflectionReady>.5 && proj.w>0.){
          vec2 uv=proj.xy/proj.w;
          if(all(greaterThan(uv,vec2(0.))) && all(lessThan(uv,vec2(1.)))){
            vec2 ripple=vec2(stoneNoise(stoneP*4.71),stoneNoise(stoneP.yx*5.49))-.5;
            uv+=ripple*.0025;
            vec4 mirror=texture2D(coastReflection,uv)*.50
                       +texture2D(coastReflection,uv+vec2(.0017,.0024))*.25
                       +texture2D(coastReflection,uv-vec2(.0017,.0024))*.25;
            float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
            float weight=(.09+.83*pow(grazing,2.))*film*mirror.a;
            outgoingLight=mix(outgoingLight,mirror.rgb/max(.14,mirror.a),clamp(weight,0.,.89));
          }
        }
        #include <opaque_fragment>
      `);
    }
  };
  return m;
}

export default function CinemaQuayFinish({root,active,water,rain,sunDirection,low,ready}){
  const invalidate=useThree(s=>s.invalidate);
  const rainUniform=useMemo(()=>({value:0}),[]);
  rainUniform.value=rain;
  const sky=useMemo(()=>new Vector3(),[]);
  const mirror=useMemo(()=>active?makeCoastWaterReflection("court",low,
    (cinemaQuay.innerTop+cinemaQuay.outerTop)/2):null,[active,low]);
  useEffect(()=>()=>mirror?.dispose(),[mirror]);
  useEffect(()=>{
    const glass=root.getObjectByName("AfterHours_Pavilion_SmokedGlass");
    const liner=root.getObjectByName("AfterHours_Pavilion_AcousticLining");
    const trunks=root.getObjectByName("AfterHours_Palm_Trunks");
    const restore=[];
    for(const [mesh,finish] of [[glass,m=>afterHoursGlazing(m,water.daylight,.22)],[trunks,palmBark],
      [liner,m=>acousticOak(m,liner.userData.panelHeight)]]){
      if(!mesh)continue;
      const original=mesh.material, replacement=finish(original);
      mesh.material=replacement;
      restore.push(()=>{mesh.material=original;replacement.dispose();});
    }
    invalidate();
    return ()=>restore.forEach(reset=>reset());
  },[root,water.daylight,invalidate]);
  useEffect(()=>{
    const stones=["AfterHours_QuayPromenade","AfterHours_QuayBenchCourt"].map(name=>root.getObjectByName(name)).filter(Boolean);
    if(!stones.length)return;
    const originals=stones.map(mesh=>mesh.material);
    const finish=basalt(originals[0],mirror,water,rainUniform);
    for(const mesh of stones)mesh.material=finish;
    invalidate();
    return ()=>{stones.forEach((mesh,i)=>{mesh.material=originals[i];});finish.dispose();};
  },[root,mirror,water,rainUniform,invalidate]);
  sky.fromArray(sunDirection).normalize();
  useFrame(({gl,scene,camera})=>{
    if(ready && mirror)mirror.update(gl,scene,camera,water.daylight.value,sky);
  });
  return null;
}
