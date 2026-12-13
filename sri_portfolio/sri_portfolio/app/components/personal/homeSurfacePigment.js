"use client";
import { useEffect, useMemo } from "react";
import { RepeatWrapping, TextureLoader } from "three";
import { useThree } from "@react-three/fiber";

// Only marked faces carry measured pigment UVs. Zero is reserved for glass,
// joinery, metal hardware and print paper, which retain their authored colors.
export function useHomePigment(name, visible) {
  const invalidate = useThree(state => state.invalidate);
  const uniforms = useMemo(() => ({tile:{value:null},active:{value:0}}),[]);
  useEffect(()=>{
    if(!visible)return;
    let live=true;
    const tile=new TextureLoader().load(`/station-materials/mobile/${name}/color.webp`,texture=>{
      if(!live)return;
      texture.wrapS=texture.wrapT=RepeatWrapping;
      texture.anisotropy=4;
      uniforms.tile.value=texture;
      uniforms.active.value=1;
      invalidate();
    });
    return ()=>{
      live=false;
      uniforms.tile.value=null;
      uniforms.active.value=0;
      tile.dispose();
      invalidate();
    };
  },[name,visible,uniforms,invalidate]);
  return uniforms;
}
export function finishHomePigment(material,uniforms) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.homePigment=uniforms.tile;
    shader.uniforms.homePigmentActive=uniforms.active;
    shader.vertexShader="varying vec2 vHomePigment;\n"+shader.vertexShader.replace("#include <uv_vertex>",
      "#include <uv_vertex>\nvHomePigment=uv;");
    shader.fragmentShader="varying vec2 vHomePigment; uniform sampler2D homePigment; uniform float homePigmentActive;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        if(vHomePigment.x>1.01 && homePigmentActive>.5) {
          vec3 ink=texture2D(homePigment,vHomePigment).rgb;
          vec3 avg=texture2D(homePigment,vHomePigment,7.).rgb;
          float grain=dot(ink-avg,vec3(.2126,.7152,.0722));
          diffuseColor.rgb*=1.+.12*tanh(3.*grain);
        }
      `);
  };
  material.customProgramCacheKey=()=>"home-authored-pigment-v2";
}
