import { Color } from "three";

const profiles = {
  Made_CampusGroundTop: "yard",
  Made_OliveAllee: "stone",
  Made_L5ToAllee: "stone",
  Made_NorthLandingJoin: "stone",
  Made_WestBoardwalk: "wood",
};
const plinth = new Color("#ada58d").toArray().map(v=>v.toFixed(6)).join(",");

// The station coordinate was surveyed on both physical edges of the filleted
// ribbons in Blender. Pigment is evaluated in metres, independent of UV scale,
// camera movement or the orientation of the island on the planet.
export function foundryQuayFinish(mesh) {
  const profile = profiles[mesh.name];
  if (!profile) return null;
  const material = mesh.material.clone();
  mesh.updateMatrix();
  material.customProgramCacheKey = () => "foundry-west-quay-v1-" + profile;
  material.onBeforeCompile = shader => {
    shader.uniforms.quayDecode = {value:mesh.matrix};
    shader.vertexShader = 'uniform mat4 quayDecode; varying vec3 vQuay; varying vec2 vStation; varying float vYard;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vQuay=(quayDecode*vec4(transformed,1.)).xyz;
        vStation=${profile==="yard"?"vec2(0.)":"uv"};
        vYard=1.-smoothstep(.004,.009,distance(color.rgb,vec3(${plinth})));
      `);
    shader.fragmentShader = `
      varying vec3 vQuay; varying vec2 vStation; varying float vYard;
      float quayHash(vec2 p) {
        vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
      }
      float quayNoise(vec2 p) {
        vec2 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);
        return mix(mix(quayHash(i),quayHash(i+vec2(1,0)),t.x),
          mix(quayHash(i+vec2(0,1)),quayHash(i+1.),t.x),t.y);
      }
      float quayJoint(vec2 uv,vec2 period,float groove){
        vec2 d=abs(fract(uv/period+.5)-.5)*period;
        vec2 aa=max(fwidth(uv)*.70,vec2(.0006));
        vec2 joint=1.-smoothstep(vec2(groove)-aa,vec2(groove)+aa,d);
        joint*=1.-smoothstep(period*.13,period*.42,aa);
        return max(joint.x,joint.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 ground=vQuay.xz;
      float quayNear=1.-smoothstep(42.,78.,length(vViewPosition));
      float coast=(1.-smoothstep(-18.,-15.,ground.x))*(1.-smoothstep(5.,9.,ground.y));
      ${profile==="yard"?`float approach=smoothstep(31.5,35.,ground.x)*(1.-smoothstep(46.,48.,ground.x))
          *smoothstep(22.,27.,ground.y)*(1.-smoothstep(37.,39.,ground.y));
        coast=max(coast,approach);`:""}
      float quayMask=quayNear*coast*${profile==="yard"?"vYard":"1."};
      if(quayMask>.001){
        float detail=1.-smoothstep(.009,.032,max(length(dFdx(ground)),length(dFdy(ground))));
        float salt=quayNoise(ground*.87)+.46*quayNoise(ground*2.8)-.73;
        vec3 wearing=diffuseColor.rgb;
        ${profile==="yard"?`
          // Dowelled concrete yard panels; longitudinal aggregate marks and
          // compressed, dark saw cuts. Drips collect around the west catchpit.
          vec2 runs=ground-vec2(-47.5,-32.);
          float course=floor(runs.y/1.72);
          vec2 p=runs+vec2(mod(course,2.)*1.32,0.);
          float cut=quayJoint(p,vec2(2.64,1.72),.0075);
          float coarse=quayHash(floor(p/vec2(2.64,1.72)));
          float chips=(quayNoise(ground*84.)-.5)*detail;
          wearing*=vec3(.90,.92,.94)*(.94+.105*coarse+.145*salt+.18*chips);
          wearing*=mix(vec3(1.),vec3(.75,.80,.88),approach);
          wearing*=1.-.42*cut;
          float damp=1.-smoothstep(.12,.73,length((ground-vec2(-42.72,-28.35))*vec2(1.,.64)));
          wearing*=1.-.12*damp;
        `:profile==="wood"?`
          // Boards cross the full promenade; staggered board-end and drainage joints.
          vec2 p=vec2(vStation.x,vStation.y*3.5);
          float kerf=quayJoint(p,vec2(.154,1.75),.0035);
          float fibre=quayNoise(vec2(p.y*.94,p.x*64.))-.5;
          float plank=quayHash(vec2(floor(p.x/.154),floor(p.y/1.75)));
          wearing*=vec3(.86,.86,.83)*(.94+.13*plank+.22*fibre*detail+.12*salt);
          wearing*=1.-.50*kerf;
        `:`
          // 760 × 340 mm split granite runners, narrow transverse stagger,
          // full-size border stones and one broad bearing at the timber end.
          float w=2.4;
          float across=vStation.y*w;
          float edge=min(across,w-across), margin=.18;
          bool border=edge<margin;
          float band=floor((across-margin)/.34);
          vec2 p=vec2(vStation.x+(border?0.:mod(band,2.)*.38),across-margin);
          vec2 period=vec2(border?.88:.76,.34);
          float line=quayJoint(p,period,.006);
          if(border)line=quayJoint(vec2(p.x,0.5),vec2(.88,1.),.006);
          float crossAA=max(fwidth(across),.001);
          line=max(line,1.-smoothstep(.003-crossAA,.008+crossAA,abs(edge-margin)));
          float block=quayHash(vec2(floor(p.x/period.x),border?-1.:band));
          float grit=quayNoise(ground*91.)-.5;
          wearing*=vec3(.87,.92,.97)*(.87+.17*block+.16*salt+.24*grit*detail);
          if(border)wearing*=.83;
          ${mesh.name==="Made_OliveAllee"?"if(vStation.x<.68){wearing=diffuseColor.rgb*(.94+.14*grit*detail);line=quayJoint(vec2(across,vStation.x),vec2(.80,.68),.006);}":""}
          wearing*=1.-.48*line;
        `}
        diffuseColor.rgb=mix(diffuseColor.rgb,wearing,quayMask);
      }
    `);
  };
  return material;
}
