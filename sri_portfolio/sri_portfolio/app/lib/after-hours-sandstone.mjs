import coveSite from "./tidal-cove-site.json" with {type:"json"};
import { worldPoint } from "./world-layout.mjs";

const beachOffset = worldPoint("court", coveSite.beachCenter).sub(worldPoint("court",[25,0,66]));
const coveDatum = worldPoint("court",[25,0,66]);

// The court's continuous landform also carries the grass, paths and distant
// beaches. Restrict the exposed beds to the steep rock behind the practice boat.
export function finishRowingCove(mesh) {
  if (mesh.name !== "AfterHours_ContinuousCoast") return;
  const material = mesh.material.clone();
  material.onBeforeCompile = shader => {
    shader.uniforms.coveDatum = { value:coveDatum };
    shader.uniforms.beachOffset = { value:beachOffset };
    shader.vertexShader = "uniform vec3 coveDatum; varying vec3 vCoveMetres;\n" +
      shader.vertexShader.replace("#include <project_vertex>", `
        vCoveMetres = (modelMatrix * vec4(transformed,1.)).xyz - coveDatum;
        #include <project_vertex>
      `);
    shader.fragmentShader = `
      varying vec3 vCoveMetres;
      uniform vec3 beachOffset;
      float coveHash(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      float coveNoise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(coveHash(i),coveHash(i+vec2(1.,0.)),f.x),
                   mix(coveHash(i+vec2(0.,1.)),coveHash(i+1.),f.x),f.y);
      }
    ` + shader.fragmentShader.replace("#include <color_fragment>", `
      #include <color_fragment>
      vec3 p=vCoveMetres;
      vec3 dx=dFdx(p), dy=dFdy(p);
      float slope=abs(normalize(cross(dx,dy)).y);
      vec3 beach=p-beachOffset;
      float pocket=(1.-smoothstep(.69,1.12,length(beach.xz/vec2(10.6,9.0))))*(1.-smoothstep(1.65,2.65,beach.y));
      if(pocket>.001){
        float px=max(length(dx),length(dy));
        float tidal=coveNoise(beach.xz*.47);
        float damp=1.-smoothstep(.16,.48,beach.y+.15*(tidal-.5));
        float bank=coveNoise(beach.xz*.62);
        float sand=coveNoise(beach.xz*77.)-.5;
        float sandRipples=.5+.5*sin(22.*beach.z+8.*beach.x+2.7*bank);
        float shell=coveNoise(beach.xz*16.);
        vec3 dry=vec3(.87,.66,.40)*(.92+.11*bank);
        vec3 wet=vec3(.49,.36,.21)*(.92+.14*bank);
        vec3 pigment=mix(dry,wet,damp);
        pigment*=1.+.12*sand*(1.-smoothstep(.006,.030,px));
        pigment+=vec3(.075,.060,.036)*sandRipples*damp*(1.-smoothstep(.03,.12,px));
        pigment+=vec3(.14,.12,.077)*smoothstep(.81,.93,shell)*(1.-smoothstep(.018,.065,px));
        diffuseColor.rgb=mix(diffuseColor.rgb,pigment,pocket);
      }
      float cove=1.-smoothstep(.76,1.,length(p.xz/vec2(10.5,10.)));
      cove*=1.-smoothstep(.73,.91,slope);
      if(cove>.001) {
        float along=p.z+.28*p.x;
        vec2 cut=vec2(along,p.y);
        float lens=max(length(dx),length(dy));
        float fold=coveNoise(vec2(along*.55,p.y*.30));
        float bedY=p.y+.085*along+.17*fold+.040*coveNoise(cut*2.8);
        float beds=bedY*2.63+.27*sin(3.15*bedY+.46);
        float bed=floor(beds), phase=fract(beds), edge=min(phase,1.-phase);
        float worn=coveNoise(vec2(along*.77,bed*2.17+8.));
        float groove=(1.-smoothstep(.027,.067+lens*2.6,edge))*(.30+.70*worn);
        float lip=smoothstep(.025,.11,phase)*(1.-smoothstep(.13,.29,phase));
        float silt=coveNoise(cut*vec2(3.4,8.6));
        float grain=(silt-.50)*.11*(1.-smoothstep(.025,.08,lens));
        float ochre=coveHash(vec2(bed,11.5));
        vec3 rock=diffuseColor.rgb*mix(vec3(.83,.82,.81),vec3(1.14,1.02,.86),ochre);
        rock*=1.+grain+.15*(fold-.5);
        rock*=1.+(.16*lip-.41*groove)*(1.-smoothstep(.065,.19,lens));
        // Salt pockets gather in short seams. Separate grain and pocket sizes
        // keep them readable beside the skiff as well as from the stairs.
        vec2 cell=cut*vec2(2.05,4.3);
        vec2 id=floor(cell), pos=fract(cell)-.5;
        pos-=.38*(vec2(coveHash(id+13.),coveHash(id+41.))-.5);
        float rim=abs(pos.x)*.78+abs(pos.y)*1.52+.035*(silt-.5);
        float salt=smoothstep(.59,.84,coveHash(id+7.))*(1.-smoothstep(.03,.095,lens));
        float hollow=(1.-smoothstep(.122,.207+lens,rim))*salt;
        rock*=1.-hollow*.25;
        // Broken cross-joints terminate at softer beds. Their shaded fissure
        // and sun-worn edge break up the long sediment ledges.
        float joint=(along+.12*p.y+.125*coveNoise(cut*vec2(.75,2.1)))/1.94;
        float split=fract(joint)-(.23+.53*coveHash(vec2(floor(joint),6.)));
        float fissure=1.-smoothstep(.001,.010+.45*lens,abs(split));
        float arris=1.-smoothstep(.002,.015+.45*lens,abs(split-.014));
        float breakage=smoothstep(.34,.68,coveNoise(vec2(floor(joint)*1.77,p.y*1.44)));
        rock*=1.+(.10*arris-.30*fissure)*breakage*(1.-smoothstep(.04,.12,lens));
        float lichen=smoothstep(.68,.81,coveNoise(cut*2.28)+.16*(silt-.5));
        lichen*=smoothstep(.76,1.24,p.y)*.33;
        rock=mix(rock,rock*vec3(.88,1.07,.80),lichen);
        float waterline=.30+.10*coveNoise(vec2(along*1.6,9.));
        float damp=1.-smoothstep(waterline-.07,waterline+.15,p.y);
        rock*=mix(vec3(1.),vec3(.45,.54,.57),damp);
        diffuseColor.rgb=mix(diffuseColor.rgb,rock,cove);
      }
    `);
  };
  material.customProgramCacheKey = () => "after-hours-sandstone-and-beach-v2";
  mesh.material = material;
}
