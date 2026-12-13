import { Matrix4 } from "three";
import { sceneryShop } from "../../lib/scenery-paint-site.mjs";

// Trace the two lit elevations into the wet paving. The shop has a fixed foundation
// and the viewer moves, so a plane intersection gives parallax without rendering
// the island into a second framebuffer on a phone.
export function printCourtReflection(texture) {
  const toShop = new Matrix4().makeRotationY(-sceneryShop.yaw)
    .multiply(new Matrix4().makeTranslation(...sceneryShop.position.map(n => -n)));
  return shader => {
    shader.uniforms.proofRoom = { value: texture };
    shader.uniforms.toPrintShop = { value: toShop };
    const vary = "varying vec3 courtPoint; varying vec3 courtEye;";
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n"+vary+"\nuniform mat4 toPrintShop;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        courtPoint=(toPrintShop*vec4(position,1.)).xyz;
        courtEye=(toPrintShop*inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n"+vary+"\nuniform sampler2D proofRoom;")
      .replace("#include <opaque_fragment>", `
        vec3 eyeRay=normalize(courtPoint-courtEye);
        vec3 ray=reflect(eyeRay,vec3(0.,1.,0.));
        vec2 tile=courtPoint.xz/vec2(.62,.92);
        tile.x+=.5*mod(floor(tile.y),2.);
        vec2 seam=abs(fract(tile+.5)-.5)/max(fwidth(tile),vec2(.0001));
        float face=smoothstep(.25,1.40,min(seam.x,seam.y));
        outgoingLight*=mix(.52,.86,face);
        float grain=sin(courtPoint.x*86.+sin(courtPoint.z*49.))*cos(courtPoint.z*117.);
        ray.xz+=vec2(.008,.0025)*grain;
        vec3 courtLight=vec3(0.);
        if(ray.z<-.001 && courtPoint.z>1.03){
          vec3 hit=courtPoint+ray*((1.03-courtPoint.z)/ray.z);
          float along=(hit.x+3.87)/5.74;
          if(along>0. && along<1. && hit.y>2.68 && hit.y<4.32){
            float bay=min(5.,floor(along*6.));
            vec2 coord=vec2(mod(bay,4.),floor(bay/4.))+
              vec2(clamp(fract(along*6.),.02,.98),clamp((4.32-hit.y)/1.64,.02,.98));
            courtLight=texture2D(proofRoom,coord/vec2(4.,2.)).rgb*1.25;
          }
          if(abs(hit.x+.68)<1.70 && hit.y>.15 && hit.y<2.4)
            courtLight+=vec3(.32,.15,.055)*(1.-smoothstep(.45,1.39,abs(hit.x+.26)));
        }
        if(ray.x>.001 && courtPoint.x < -4.18){
          vec3 hit=courtPoint+ray*((-4.23-courtPoint.x)/ray.x);
          float lamp=exp(-18.*abs(hit.y-2.23))*(1.-smoothstep(.66,.99,abs(hit.z+.27)));
          courtLight+=vec3(2.6,.07,.66)*lamp;
        }
        outgoingLight+=face*courtLight*(.24+.75*pow(1.-abs(eyeRay.y),3.));
        #include <opaque_fragment>`);
  };
}
