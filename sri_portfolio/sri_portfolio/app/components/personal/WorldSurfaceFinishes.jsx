"use client";
import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { Color, Matrix4, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3 } from "three";
import files from "../../lib/world-surface-files.json";
import { finishesForMesh } from "../../lib/world-surface-finishes.mjs";
import { observeCameraDraw } from "../../lib/camera-draw.mjs";

function pigmentTest(hex) {
  const c = new Color(hex);
  return `distance(sPigment,vec3(${c.r.toFixed(6)},${c.g.toFixed(6)},${c.b.toFixed(6)}))<.014`;
}

function finishMaterial(mesh, rules, textures) {
  const original = mesh.material;
  const material = original.clone();
  const authored = rules.some(rule => rule.uv === "sAuthoredUV");
  const metric = new Matrix4();
  if (!rules.some(rule => rule.geometrySpace)) {
    mesh.updateMatrix();
    metric.copy(mesh.matrix);
  }
  const key = rules.map(r => r.id).join("/");
  material.userData.worldFinishes = rules.map(r => r.id);
  material.customProgramCacheKey = () => original.customProgramCacheKey()+"/finishes/"+mesh.name+"/"+key;
  material.onBeforeCompile = (shader, renderer) => {
    original.onBeforeCompile.call(original,shader,renderer);
    shader.uniforms.studioFinishMetric = {value:metric};
    const vary = "varying vec3 sp; varying vec3 sn; varying vec3 sPigment;"+(authored?" varying vec2 sAuthoredUV;":"");
    shader.vertexShader = shader.vertexShader.replace("#include <common>","#include <common>\nuniform mat4 studioFinishMetric;\n"+vary);
    const assign = `sp=(studioFinishMetric*vec4(position,1.)).xyz;
      sn=normalize(mat3(studioFinishMetric)*normal);
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      sPigment=color.rgb;
      #else
      sPigment=vec3(1.);
      #endif
      ${authored?"sAuthoredUV=uv;":""}`;
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n"+assign+"\n");
    const declare = rules.map((_,i)=>`uniform sampler2D swatch${i}; uniform vec3 swatchMean${i};`).join("\n");
    const helper = `bool within(vec3 p,vec3 a,vec3 b){return all(greaterThanEqual(p,a)) && all(lessThanEqual(p,b));}`;
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>","#include <common>\n"+vary+"\n"+declare+"\n"+helper);
    const body = rules.map(({id,metres,uv,tint=.35,relief=.83,pigments,where},i)=>{
      shader.uniforms["swatch"+i]={value:textures[i]};
      shader.uniforms["swatchMean"+i]={value:new Vector3(...files[id].mean)};
      const terms=[where || "true"];
      if (pigments) terms.push("("+pigments.map(pigmentTest).join(" || ")+")");
      const projection=uv || "(abs(sn.y)>max(abs(sn.x),abs(sn.z)) ? sp.xz : abs(sn.x)>abs(sn.z) ? sp.zy : sp.xy)";
      return `if(${terms.join(" && ")}) {
        vec3 a=texture2D(swatch${i},(${projection})/${metres.toFixed(4)}).rgb;
        vec3 grain=clamp(a/max(swatchMean${i},vec3(.006)),vec3(.38),vec3(2.20));
        diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.),grain,${relief.toFixed(3)}),a,${tint.toFixed(3)});
      }`;
    }).join("\n");
    shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\n"+body);
  };
  return material;
}

export default function WorldSurfaceFinishes({world}) {
  const {scene,camera,gl,invalidate}=useThree();
  useEffect(()=>{
    const loader=new TextureLoader();
    const loaded=new Map(), bindings=new Map();
    let active=true, last=-Infinity;
    const fetchMap = ({id,one}) => {
      if (loaded.has(id)) return loaded.get(id);
      const texture=loader.load("/station-materials/world-finishes/"+id+".webp?v="+files[id].hash,() => { if(active) invalidate(); });
      texture.colorSpace=SRGBColorSpace;
      if (!one) texture.wrapS=texture.wrapT=RepeatWrapping;
      texture.anisotropy=Math.min(4,gl.capabilities.getMaxAnisotropy());
      loaded.set(id,texture);
      return texture;
    };
    const unsubscribe=observeCameraDraw(scene,camera,list=>{
      const now=performance.now();
      if (now-last<180) return;
      last=now;
      for (const item of list.opaque) {
        const mesh=item.object, rules=finishesForMesh(world,mesh.name);
        if (!rules || Array.isArray(mesh.material) || bindings.has(mesh)) continue;
        const original=mesh.material;
        if (!original.isMeshStandardMaterial) continue;
        const material=finishMaterial(mesh,rules,rules.map(fetchMap));
        bindings.set(mesh,{original,material});
        mesh.material=material;
        invalidate();
      }
      // Three may unmount streamed rooms during exploration of the same island.
      for (const [mesh,{original,material}] of bindings) {
        let ancestor=mesh;
        while(ancestor && ancestor!==scene) ancestor=ancestor.parent;
        if (ancestor) continue;
        if (mesh.material===material) mesh.material=original;
        material.dispose();
        bindings.delete(mesh);
      }
    });
    invalidate();
    return ()=>{
      active=false;
      unsubscribe();
      for (const [mesh,{original,material}] of bindings) {
        if (mesh.material===material) mesh.material=original;
        material.dispose();
      }
      for (const texture of loaded.values()) texture.dispose();
    };
  },[world,scene,camera,gl,invalidate]);
  return null;
}
