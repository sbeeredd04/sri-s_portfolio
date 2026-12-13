import {Color,Vector3} from "three";
import layout from "./home-transit-lantern-layout.json" with {type:"json"};
export const transitLantern = layout;

// Both ends consume the table's actual yaw. An interruption holds the amber
// service state, and either green lock appears only at its mechanical stop.
const transfer = `
  uniform float uTransitYaw, uTransitDrive, uTransitDusk;
  vec3 serviceLamp(float east, float sequence) {
    float angle=clamp(uTransitYaw/1.57079633,0.,1.);
    float lock=mix(1.-smoothstep(.002,.012,angle),smoothstep(.988,.998,angle),east);
    float underWay=step(.01,abs(uTransitDrive));
    float leading=1.-smoothstep(.02,.21,abs(sequence-angle));
    vec3 unlit=mix(vec3(.104,.023,.040),vec3(.045,.041,.13),east);
    vec3 locked=mix(vec3(1.47,.235,.043),vec3(.06,1.12,.81),east);
    return mix(mix(unlit,locked,lock),mix(vec3(.26,.105,.16),vec3(1.10,.52,.12),leading),underWay);
  }
`;
export function prismMaterial(mesh, controls) {
  const material=mesh.material.clone();
  const barn=mesh.name==="Transit_BarnPrisms";
  const frame=mesh.matrixWorld.clone();
  const mount=barn?layout.east:layout.ferry;
  const eastAxis=new Vector3(...mount.fromSouthToEast);
  const center=new Vector3(...(barn?mount.origin:mount.center));
  material.depthWrite=false;
  material.roughness=.24;
  material.envMapIntensity=.30;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,{
      uTransitFrame:{value:frame},uTransitAxis:{value:eastAxis},uTransitCenter:{value:center},uTransitYaw:controls.yaw,uTransitDrive:controls.drive,uTransitDusk:controls.dusk,
      uSouthSeam:{value:new Color("#f49b68")},uEastSeam:{value:new Color("#aa91ea")},
    });
    shader.vertexShader="varying vec3 vTransit; uniform mat4 uTransitFrame;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nvTransit=(uTransitFrame*vec4(position,1.)).xyz;");
    shader.fragmentShader=transfer+"varying vec3 vTransit; uniform vec3 uSouthSeam,uEastSeam,uTransitAxis,uTransitCenter;\n"+shader.fragmentShader.replace(
      "#include <color_fragment>",`#include <color_fragment>
        float east=step(0.,dot(vTransit-uTransitCenter,uTransitAxis));
        float sequence=${barn?"clamp(1.-abs(vTransit.z-29.)/5.25,0.,1.)":`clamp((${layout.ferry.lampOffsets[1]}-abs(vTransit.x-uTransitCenter.x))/${layout.ferry.lampOffsets[1]-layout.ferry.lampOffsets[0]},0.,1.)`};
        float seam=1.-smoothstep(.02,.055,min(distance(vColor.rgb,uSouthSeam),distance(vColor.rgb,uEastSeam)));
        vec3 signal=serviceLamp(east,sequence);
        float turn=clamp(uTransitYaw/1.57079633,0.,1.);
        float litLock=mix(1.-smoothstep(.002,.012,turn),smoothstep(.988,.998,turn),east);
        litLock*=1.-step(.01,abs(uTransitDrive));
        float peak=(1.-smoothstep(.022,.20,abs(sequence-turn)))*step(.01,abs(uTransitDrive));
        vec3 filament=mix(vec3(2.65,1.17,.24),vec3(.27,2.01,1.39),east)*litLock+vec3(2.2,.86,.15)*peak;
        // Pressed ribs resolve at arm's length and filter down to a glazed
        // highlight at the landing. The interior stays tinted between cells.
        float rib=${barn?"vTransit.z":"vTransit.y"}*22.6+vTransit.x*6.3;
        float fine=(.5+.5*cos(rib*6.28318))*(1.-smoothstep(.13,.66,fwidth(rib)));
        diffuseColor.rgb=mix(mix(vec3(.096,.034,.067),vec3(.065,.115,.23),east),signal,.36)+fine*.035;
        diffuseColor.a=.77+seam*.22;`).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
        totalEmissiveRadiance+=signal*(.31+fine*.055)*mix(.8,1.51,uTransitDusk)
          +filament*(.12+seam*1.37)*mix(.76,2.0,uTransitDusk);`);
  };
  material.customProgramCacheKey=()=>barn?"east-junction-channel-glass-v1":"folded-ferry-signal-v1";
  return material;
}

export function finishTransitDeck(mesh, controls, origin) {
  const material=mesh.material.clone();
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      uTransitOrigin:{value:origin},uTransitYaw:controls.yaw,uTransitDrive:controls.drive,uTransitDusk:controls.dusk,
    });
    shader.vertexShader="varying vec3 vDeckMetres; uniform vec3 uTransitOrigin;\n"+shader.vertexShader.replace(
      "#include <project_vertex>","vDeckMetres=(modelMatrix*vec4(transformed,1.)).xyz-uTransitOrigin;\n#include <project_vertex>");
    shader.fragmentShader=transfer+"varying vec3 vDeckMetres;\n"+shader.fragmentShader.replace(
      "#include <color_fragment>",`#include <color_fragment>
        vec3 p=vDeckMetres;
        // The gangway is cross-boarded. The broad landing is laid at 90 degrees
        // on separate joists and its boards stand 12 mm higher.
        float head=step(67.70,p.z)*step(p.z,71.30)*step(.90,p.x)*step(p.x,10.95);
        float lane=step(55.60,p.z)*step(p.z,70.87)*step(4.,p.x)*step(p.x,8.);
        float top=(1.-smoothstep(.004,.021,abs(p.y-mix(1.350,1.362,head))))*max(head,lane);
        vec2 wood=mix(p.xz,p.zx,head);
        float pitch=.402;
        float board=(wood.y-mix(55.8,1.1,head))/pitch;
        float row=floor(board+.5);
        float tint=fract(sin(row*41.191)*14531.931);
        float line=abs(fract(board+.5)-.5);
        float growth=wood.y*121.+4.1*sin(wood.x*.58+row)+1.9*sin(wood.x*1.67-tint*8.);
        float filtered=1.-smoothstep(.012,.048,fwidth(wood.y));
        float grain=.5+.5*cos(growth+.85*sin(growth*.24))*filtered;
        float edge=smoothstep(.39,.49,line);
        float walking=1.-smoothstep(.44,1.49,abs(p.x-6.));
        float fibres=.5+.5*sin(wood.x*.44+tint*7.+1.4*sin(wood.y*18.));
        vec3 salt=mix(vec3(.20,.143,.104),vec3(.29,.256,.210),.31+.47*tint);
        vec3 wharf=salt*(.78+.25*grain+.12*fibres);
        float damp=clamp(.21+.31*tint+.18*fibres+.19*edge-.19*walking,.04,.88);
        wharf*=1.-.38*damp;
        diffuseColor.rgb=mix(diffuseColor.rgb,wharf,top);
        vec2 joists=mix(vec2(4.34,7.66),vec2(68.12,70.90),head);
        float nailX=min(abs(wood.x-joists.x),abs(wood.x-joists.y));
        float nailZ=abs(fract(board+.5)-.5)*pitch;
        float fastener=(1.-smoothstep(.018,.028+fwidth(wood.y)*.45,length(vec2(nailX,nailZ))))*top;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.074,.081,.082),fastener*.86);
        // Only the front fascia reaches the timber at the edge of the waiting deck.
        float centre=${layout.ferry.center[0]};
        float laneEast=step(centre,p.x);
        float across=abs(p.x-centre);
        float span=clamp(across,${layout.ferry.lampOffsets[0]},${layout.ferry.lampOffsets[1]});
        float glaze=exp(-pow((across-span)/.58,2.))*exp(-pow((p.z-${layout.ferry.center[2]})/1.75,2.));
        vec3 pool=serviceLamp(laneEast,clamp((${layout.ferry.lampOffsets[1]}-span)/${layout.ferry.lampOffsets[1]-layout.ferry.lampOffsets[0]},0.,1.))*glaze*top;
        diffuseColor.rgb += pool*.047;`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,mix(.68,.23,damp)+.045*grain,top);`).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
          // A water film catches the marine sky at grazing incidence. Its
          // reflection falls away beneath the side canopy and at night.
          float grazing=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),3.);
          float skyAccess=smoothstep(4.45,5.50,p.x);
          totalEmissiveRadiance+=vec3(.105,.135,.15)*grazing*damp*top*skyAccess*(1.-.87*uTransitDusk);
          float ripple=.5+.5*sin(p.z*22.+.68*sin(p.x*3.1));
          totalEmissiveRadiance+=pool*(.11+1.08*uTransitDusk)*(.70+.30*ripple);`);
  };
  material.customProgramCacheKey=()=>"home-saltwater-timber-transit-v3";mesh.material=material;
}
