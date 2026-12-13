"use client";
import {useEffect} from "react";
import {useThree} from "@react-three/fiber";
import {RepeatWrapping, TextureLoader, SRGBColorSpace} from "three";
import {WORLD_RADIUS} from "../../lib/world-layout.mjs";

const surfaceColor = set => "/station-materials/mobile/"+set+"/color.webp";
const palettes = {
  home: [surfaceColor("pier-teal")],
  trail: ["wild-trail","forest-duff","wild-fescue","redwood-bark","granite-cliff","forest-floor"].map(surfaceColor),
  foundry: [surfaceColor("foundry-ceramic"),"/station-materials/closework/foundry-quay-granite.webp"],
};
const usedSlots = {trailBed:[0,5],tread:[0],soil:[1,2,4],bark:[3],ceramic:[0],quayBank:[1],quayFlags:[1],enamel:[0]};
const pooled = new Map();
function acquire(url){
  let entry=pooled.get(url);
  if(!entry){
    entry={references:0};
    entry.ready=new Promise((resolve,reject)=>{
      entry.map=new TextureLoader().load(url,texture=>{
        texture.colorSpace=SRGBColorSpace;
        texture.wrapS=texture.wrapT=RepeatWrapping;
        texture.anisotropy=2;
        resolve(texture);
      },undefined,reject);
    });
    pooled.set(url,entry);
  }
  entry.references++;
  return {ready:entry.ready,release(){
    if(--entry.references===0){
      entry.map.dispose();
      pooled.delete(url);
    }
  }};
}
function substrate(node, district, authoredBank) {
  if (district === "home") return node.name === "Dispatch_DocksAndCable" ? "enamel" : null;
  if (district === "trail") {
    const feature = node.userData.islandFeature;
    if (feature === "trail_continuous" && node.geometry.hasAttribute("trailOffset")) return "trailBed";
    if (feature === "trail_continuous" || node.name==="Trail_LodgeApproach") return "tread";
    if (feature === "terrain" && !authoredBank) return "soil";
    if (/^(redwood|pine)/.test(feature)) return "bark";
  } else if (/^Made_(Promenade|PierApproach|PlazaToPromenade|Platform95x80_SeawallCoping)$/.test(node.name)) {
    return "quayFlags";
  } else if (/^Made_(EastFacetedRockBluff|ReceivingQuayGarden|GalleryGardenSoil)$/.test(node.name)) {
    return "quayBank";
  } else if (/^(ProjectExchange_Structure|(?:Aether|Agentex|GitCue|Mesa|csDNA|SoDA|ThisWorld)_(?:Architecture|MetalDetails|PlantedRoof|SedumHVAC|RoofKit|Landscaping))$/.test(node.name)) {
    return "ceramic";
  }
  return null;
}
const finishes = {
  quayFlags: `
    // The promenade continues across the pier branch. Both meshes share the
    // same metre grid so the staggered stones meet at the overlapping edge.
    vec3 n = abs(normalize(stationNormal));
    bool wall = n.y < .6;
    float height = stationWorld.y - ${WORLD_RADIUS.toFixed(1)};
    vec2 bay = wall ? vec2(1.60, .48) : vec2(1.18, .62);
    vec2 ground = wall ? vec2(n.z > n.x ? stationWorld.x : stationWorld.z, height) : stationWorld.xz;
    vec2 grid = ground / bay;
    grid.x += mod(floor(grid.y), 2.) * .5;
    vec2 dist = (.5 - abs(fract(grid) - .5)) * bay;
    vec2 aa = max(fwidth(ground), vec2(.001));
    vec2 edge = (1. - smoothstep(vec2(.002), .006 + aa, dist)) * min(vec2(1.), .012 / aa);
    float seam = max(edge.x, edge.y);
    vec2 tile = floor(grid);
    float course = fract(sin(dot(tile, vec2(12.93, 47.31))) * 43758.54);
    float fleck = texture2D(district1, ground / .68 + vec2(course)).r;
    float mottling = texture2D(district1, ground / 3.1).r;
    vec3 granite = mix(vec3(.20,.205,.195), vec3(.32,.318,.29), course);
    granite *= clamp(.73 + .84 * fleck + .40 * mottling, .70, 1.26);
    vec3 finished = mix(granite, vec3(.080,.091,.089), seam * .84);
    if(wall){
      float damp = 1. - smoothstep(.29,.88,height + .25 * (mottling-.5));
      finished *= mix(vec3(.93), vec3(.41,.55,.49), damp);
    }
    // Keep the existing metal outlet and its dark mortar beads readable.
    diffuseColor.rgb = mix(diffuseColor.rgb, finished, smoothstep(.07,.24,vColor.r));
  `,
  quayBank: `
    // Weathered granite grain sampled from the boulder in Foundry plate 08.
    // Green foliage retains its satin cuticle and the body colour of each leaf.
    float mineral=smoothstep(.006,.037,vColor.r-vColor.g);
    if(mineral>.01){
      vec3 n=abs(normalize(stationNormal));
      vec2 plane=n.y>max(n.z,n.x)?stationWorld.xz:n.x>n.z?stationWorld.zy:stationWorld.xy;
      float fleck=texture2D(district1,plane/vec2(.47,.32)).r;
      float seam=texture2D(district1,plane/vec2(1.51,.86)+.37).r;
      diffuseColor.rgb*=mix(1.,clamp(.42+1.75*fleck+.85*seam,.50,1.52),mineral);
    }
  `,
  enamel: `
    vec3 n=abs(normalize(stationNormal));
    vec2 uv=n.y>max(n.x,n.z)?stationWorld.xz:n.x>n.z?stationWorld.zy:stationWorld.xy;
    vec3 coating=texture2D(district0,uv*.94).rgb;
    float grain=dot(coating,vec3(.24,.64,.12));
    float painted=smoothstep(.005,.034,vColor.g-vColor.r);
    diffuseColor.rgb*=mix(1.,.78+grain*1.35,painted);
  `,
  tread: `
    vec3 earth=texture2D(district0, stationWorld.xz*.77).rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,clamp(earth*1.27,vec3(.028),vec3(.58)),.80);
  `,
  trailBed: `
    vec2 m=stationWorld.xz;
    vec3 gravel=texture2D(district0,m/1.30).rgb;
    vec3 needles=texture2D(district5,m/1.65).rgb;
    float bankTone=.53*sin(m.x*.24+m.y*.19)+.37*sin(m.y*.31-m.x*.11);
    float dry=smoothstep(-.64,.70,bankTone+.35*sin(dot(m,vec2(.12,.09))));
    float grit=clamp(dot(needles,vec3(.25,.57,.18))*2.2+.50,.52,1.55);
    vec3 shoulder=mix(vec3(.14,.166,.093),vec3(.28,.29,.16),.25+.58*dry)*grit;
    // The extra 42 cm in the Blender grading strip receives forest litter.
    // The worn centre follows each bend and widens at the public two-way trail.
    float fromEdge=trailSection.y-abs(trailSection.x);
    float wear=smoothstep(.03,.71,fromEdge+.11*bankTone+.12*(grit-.9));
    // The pale grit in the compacted centre picks up skylight. Keep the
    // photographed dirt variation visible beneath the lighter dry surface.
    float dust=clamp(.70+1.4*dot(gravel,vec3(.32,.54,.14)),.72,1.40);
    vec3 soil=mix(gravel*vec3(1.62,1.52,1.39),vec3(.31,.245,.16)*dust,.58);
    diffuseColor.rgb=mix(shoulder,soil,wear);
  `,
  soil: `
    vec2 metres=stationWorld.xz;
    vec3 litter=texture2D(district1,metres*.62).rgb;
    vec3 turf=texture2D(district2,metres*.54).rgb;
    float woods=smoothstep(-.44,.38,sin(metres.x*.22+metres.y*.15)+.63*sin(metres.y*.41-metres.x*.09));
    float stone=smoothstep(.10,.79,vBankStone);
    vec3 bed=mix(litter,turf,woods*.76);
    vec3 n=abs(normalize(stationNormal));
    vec3 w=pow(n,vec3(3.)); w/=max(.001,w.x+w.y+w.z);
    vec3 rock=texture2D(district4,stationWorld.zy*.34).rgb*w.x+
              texture2D(district4,stationWorld.xz*.34).rgb*w.y+
              texture2D(district4,stationWorld.xy*.34).rgb*w.z;
    vec3 lichen=mix(rock*vec3(1.28,1.18,1.02),bed*1.24,.16);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(bed*1.36,lichen,stone),.79);
  `,
  bark: `
    if(vColor.r>vColor.g){
      vec3 normalDir=abs(normalize(stationNormal));
      float circ=mix(stationWorld.x,stationWorld.z,step(normalDir.z,normalDir.x));
      vec3 furrow=texture2D(district3,vec2(circ*.83,stationWorld.y*.46)).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,furrow*vec3(1.32,.94,.82),.52);
    }
  `,
  ceramic: `
    vec3 n=abs(normalize(stationNormal));
    vec2 plate=n.y>max(n.x,n.z)?stationWorld.xz:n.x>n.z?stationWorld.zy:stationWorld.xy;
    // Only the fired blue and bone-white enamel receives glaze. Structural
    // wood, copper, glazing, signage and the four controls retain their inks.
    float blue=1.-smoothstep(.022,.085,distance(vColor.rgb,vec3(.015,.078,.184)));
    float bone=1.-smoothstep(.040,.145,distance(vColor.rgb,vec3(.738,.694,.508)));
    float weight=max(blue,bone);
    if(weight>.01){
      vec3 glaze=texture2D(district0,plate*.69).rgb;
      float grain=dot(glaze,vec3(.26,.61,.13));
      diffuseColor.rgb*=mix(1.,.68+.64*grain,weight);
    }
  `,
};

export default function useDistrictPigment(root,district,enabled,authoredBank=false) {
  const invalidate=useThree(s=>s.invalidate);
  useEffect(()=>{
    if(!enabled||!root)return;
    const mounts=[];
    root.traverse(node=>{
      if(!node.isMesh||Array.isArray(node.material))return;
      const kind=substrate(node,district,authoredBank);
      if(kind && node.geometry.hasAttribute("color"))mounts.push({node,kind,original:node.material});
    });
    if(!mounts.length)return;
    let active=true;
    const textures=[],variants=new Map();
    const slots=[...new Set(mounts.flatMap(item=>usedSlots[item.kind]))];
    const handles=slots.map(i=>acquire(palettes[district][i]));
    Promise.all(handles.map((handle,j)=>handle.ready.then(map=>{textures[slots[j]]=map;}))).then(()=>{
      if(!active)return;
      for(const item of mounts){
        const {original,kind,node}=item;
        const id=original.uuid+kind;
        if(!variants.has(id)){
          const material=original.clone();
          const key=original.customProgramCacheKey();
          material.customProgramCacheKey=()=>key+"-station-material-"+kind+"-v2";
          material.onBeforeCompile=(shader,renderer)=>{
            original.onBeforeCompile.call(material,shader,renderer);
            const trail=kind==="trailBed";
            const vary="varying vec3 stationWorld; varying vec3 stationNormal;\n"+(trail?"varying vec2 trailSection;\n":"");
            shader.vertexShader=(trail?"attribute float trailOffset;\n":"")+vary+shader.vertexShader.replace("#include <project_vertex>",
              (trail?"trailSection=vec2(trailOffset,abs(trailOffset))/64.;\n":"")+
              "stationWorld=(modelMatrix*vec4(transformed,1.)).xyz; stationNormal=mat3(modelMatrix)*normal;\n#include <project_vertex>");
            textures.forEach((texture,i)=>{shader.uniforms["district"+i]={value:texture};});
            shader.fragmentShader=vary+textures.map((_,i)=>"uniform sampler2D district"+i+";").join("\n")+"\n"+shader.fragmentShader.replace(
              "#include <alphatest_fragment>","{\n"+finishes[kind]+"\n}\n#include <alphatest_fragment>");
          };
          variants.set(id,material);
        }
        item.applied=variants.get(id);
        node.material=item.applied;
      }
      invalidate();
    }).catch(()=>{}); // The locally authored vertex pigments also stand alone.
    return ()=>{
      active=false;
      for(const {node,original,applied} of mounts)if(node.material===applied)node.material=original;
      for(const material of variants.values())material.dispose();
      for(const handle of handles)handle.release();
    };
  },[root,district,enabled,authoredBank,invalidate]);
}
