import {Vector4} from "three";
import vat from "../../lib/paper-vat.json" with {type:"json"};
import maker from "../../lib/fieldnotes-papermaker.json" with {type:"json"};

const {center,size}=vat.frontRail;
const railY=center[1]-size[1]/2-maker.hinge[1];
const railZ=center[2]+size[2]/2-maker.hinge[2];
const height=angle=>maker.hinge[1]+Math.cos(angle)*railY-Math.sin(angle)*railZ;
export function mouldTouchesSlurry(progress) {
  return height(.11-.81*progress)<=vat.surfaceHeight;
}

// The mould's forward rail dips into the suspension at the bottom of its arc.
// Use metres from the exported mesh so the wave has the same wavelength on phone.
export function paperVatSurface(mesh) {
  const material=mesh.material.clone();
  const wake={value:2};
  const frame={value:new Vector4(mesh.scale.x,mesh.scale.z,mesh.position.x,mesh.position.z)};
  material.roughness=.24;
  material.onBeforeCompile=shader=>{
    shader.uniforms.vatFrame=frame;
    shader.uniforms.vatWake=wake;
    shader.vertexShader="uniform vec4 vatFrame; varying vec2 vatPoint;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\n vatPoint=position.xz*vatFrame.xy+vatFrame.zw;");
    shader.fragmentShader="uniform float vatWake; varying vec2 vatPoint;\n"+shader.fragmentShader
      .replace("#include <color_fragment>",`#include <color_fragment>
        // The slurry is deeper in the centre. Wet fibres retain the pale stock
        // colour, with more sediment visible along the shallow steel rim.
        vec2 vatEdge=vec2(.605,.375)-abs(vatPoint-vec2(.18,.3355));
        float toRim=min(vatEdge.x,vatEdge.y);
        float fibre=sin(vatPoint.x*113.+sin(vatPoint.y*53.))*sin(vatPoint.y*97.-vatPoint.x*18.);
        fibre*=1.-smoothstep(.003,.016,max(fwidth(vatPoint.x),fwidth(vatPoint.y)));
        diffuseColor.rgb*=mix(vec3(.90,.88,.82),vec3(.65,.77,.77),smoothstep(.012,.15,toRim))*(1.+.043*fibre);
      `)
      .replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
        float radius=length(vec2(vatPoint.x-clamp(vatPoint.x,${center[0]-size[0]/2},${center[0]+size[0]/2}),vatPoint.y-${center[2]}));
        float phase=radius-.41*vatWake;
        float height=.0017*exp(-abs(phase)*14.-2.3*vatWake)*sin(phase*109.)*
          smoothstep(0.,.035,vatWake)*(1.-smoothstep(1.3,1.9,vatWake));
        height+=.0014*exp(-160.*max(0.,toRim));
        vec3 vx=dFdx(-vViewPosition),vy=dFdy(-vViewPosition);
        vec3 tx=cross(vy,normal),ty=cross(normal,vx);
        float det=dot(vx,tx);
        normal=normalize(normal-sign(det)*(tx*dFdx(height)+ty*dFdy(height))/max(abs(det),1e-9));
      `);
  };
  material.customProgramCacheKey=()=>"paper-vat-meniscus-v1";
  return {material,wake};
}
