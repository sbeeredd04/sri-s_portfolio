import { WORLD_RADIUS, worldPoint } from "./world-layout.mjs";
import { outThereFall } from "./out-there-water.mjs";

const pool = worldPoint("trail",outThereFall.impact);

// These are two impressions of the same relief print. The key block leaves
// the darkest shape, the second block cuts wider marks out of its lit face.
// Derivative-based coverage keeps a distant impression from shimmering.
const localVertex = `varying vec3 vPrintMetres;
varying vec3 vPrintNormal;
`;
const signedCut = `
float printCut(float wave, float edge) {
  float footprint = max(fwidth(wave), 0.018);
  float coverage = smoothstep(edge-footprint, edge+footprint, wave);
  return coverage * (1.0-smoothstep(0.40,1.25,footprint));
}
`;

function applyRelief(material, key, impression) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = localVertex + shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
      vPrintMetres = (modelMatrix * vec4(transformed,1.0)).xyz;
      vPrintNormal = normalize(mat3(modelMatrix) * normal);`,
    );
    shader.fragmentShader = localVertex + signedCut + shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\n" + impression,
    );
  };
  material.customProgramCacheKey = () => key;
}

export function prepareConiferPigment(material) {
  material.name = "Field Station conifer pigment";
  applyRelief(material, "pacific-conifer-two-block-v2", `
    vec3 p = vPrintMetres;
    vec3 n = normalize(vPrintNormal);
    float exposure = clamp(dot(n, normalize(vec3(-.42,.32,.85))) * .5 + .5, 0., 1.);
    float lightFace = smoothstep(.43,.55,exposure);
    float leaf = step(vColor.r, vColor.g);
    float timber = dot(p.xz, vec2(12.8, -9.4)) + .53*sin(p.y*.77 + p.x*1.82);
    float timber2 = dot(p.xz,vec2(-6.5,8.7)) + .36 * sin(p.y*.86 + p.z);
    float split = printCut(sin(timber),.65) * (.26+.74*printCut(sin(timber2+p.y*.35),-.24));
    float slash = dot(p,vec3(6.2,11.8,-4.7))+.45*sin(dot(p.xz,vec2(2.8,1.45)));
    float fan = printCut(sin(slash),.58) * smoothstep(-.30,.38,sin(dot(p,vec3(3.1,-2.2,-1.1))));
    float localTone = dot(diffuseColor.rgb, vec3(.32,.53,.15));
    vec3 cedar = mix(vec3(.075,.025,.022), vec3(.405,.125,.061), .16 + .84*lightFace);
    cedar = mix(cedar,vec3(.78,.38,.16), split*(.40+.46*lightFace));
    vec3 needles = mix(vec3(.020,.086,.079),vec3(.112,.255,.171),lightFace);
    needles = mix(needles,vec3(.34,.45,.245),fan*(.35+.43*lightFace));
    diffuseColor.rgb = mix(cedar,needles,leaf) * clamp(.78 + localTone*.75,.81,1.22);
  `);
}

export function prepareGroundPigment(material, cliff, bank = false, litter = null, shoreStone = null) {
  applyRelief(material, cliff ? "pacific-bedrock-key-block-v2" : "pacific-granite-and-moss-v4", cliff ? `
    vec3 p = vPrintMetres;
    vec3 n = normalize(vPrintNormal);
    float face = dot(n,normalize(vec3(-.63,.49,.60))) * .5 + .5;
    float wrinkle = sin(p.x*.27+p.z*.39) + .44*sin(p.x*1.06-p.z*.62);
    float strata = p.y*3.76 + p.x*.78 - p.z*.43 + wrinkle;
    float breakUp = smoothstep(-.80,.35, sin(dot(p,vec3(.66,.44,-.75))+wrinkle));
    float seam = printCut(sin(strata),.46)*breakUp;
    float score = printCut(sin(dot(p,vec3(8.1,5.6,-3.5))+wrinkle),.80)
      * smoothstep(-.4,.48,sin(strata+1.25));
    vec3 litho = mix(vec3(.075,.142,.143),vec3(.40,.40,.27),smoothstep(.35,.63,face));
    litho = mix(litho,vec3(.095,.155,.151),seam*.78);
    litho = mix(litho,vec3(.69,.57,.365),score*.57);
    diffuseColor.rgb = litho*clamp(.68+dot(diffuseColor.rgb,vec3(.48,.69,.23)),.73,1.33);
  ` : `
    vec3 p = vPrintMetres;
    vec3 n = normalize(vPrintNormal);
    float slope = dot(n,normalize(vec3(-.55,.54,.64)))*.5+.5;
    float bank = .53*sin(p.x*.24+p.z*.19) + .37*sin(p.z*.31-p.x*.11);
    float contour = p.y*4.3+p.x*.45-p.z*.34+bank;
    float edge = printCut(sin(contour),.75)*smoothstep(-.32,.57,sin(p.x*.67 + p.z*.47+bank));
    float tone = clamp(.3 + .75*slope + .24*bank,0.,1.);
    vec3 moss = mix(vec3(.13,.175,.107),vec3(.348,.388,.205),tone);
    moss = mix(moss,vec3(.64,.55,.31),edge*.5);
    // Blender marks the exposed planes of the western sandstone bench in
    // ochre. Its inclined bedding pinches out into moss at the terrace.
    float sandstone = ${bank ? "vBankStone" : "smoothstep(.13,.32,(vColor.r-vColor.g)/max(vColor.r,.001))"};
    float strata = p.y*3.2 + p.z*.29 - p.x*.31 + .5*sin(p.z*.43-p.x*.21);
    float bedding = printCut(sin(strata), .18);
    float cuts = printCut(sin(strata*2.17+p.z*.85),.58);
    vec3 ochre = mix(vec3(.112,.095,.079),vec3(.38,.29,.176),.45+.54*slope);
    ochre = mix(ochre,vec3(.49,.385,.255),.18*bedding);
    ochre *= 1.0 - cuts*.085;
    // Moss occupies the shelves. Water-darkened granite shows on the scarps.
    float rockExposure = 1.0 - smoothstep(.59,.93,n.y + .065*bank);
    float fissure = printCut(sin(strata*1.6+bank),.72);
    vec3 granite = mix(vec3(.085,.112,.108),vec3(.355,.355,.312),tone);
    ${litter ? `
    float maritime = 1.0-smoothstep(.15,2.2,p.y-${WORLD_RADIUS.toFixed(1)}+.23*bank);
    granite *= mix(1.0,.55,maritime);
    ` : ""}
    granite *= 1.0 - .17*fissure;
    ${litter ? `
    // One cut of the actual needle-litter plate spans 1.65 metres. Rotate the
    // wider impression to break the repeat across the long slopes.
    vec2 floorUV = p.xz / 1.65;
    vec3 needles = texture2D(bankLitter, floorUV).rgb;
    vec3 humus = texture2D(bankLitter, mat2(.8,-.6,.6,.8)*floorUV*.29).rgb;
    granite *= .88+.32*humus.g;
    float dry = smoothstep(-.64,.7, bank + .35*sin(dot(p.xz,vec2(.12,.09))));
    vec3 earth = mix(vec3(.13,.11,.073),vec3(.32,.29,.17),dry);
    float needleTone = dot(needles,vec3(.25,.57,.18));
    vec3 litterColor=mix(vec3(needleTone),needles,.74);
    float duff=smoothstep(.15,.68,dry)*smoothstep(.60,.91,n.y);
    moss=mix(moss, earth, .22+.21*dry)*(.67+.78*sqrt(needleTone));
    moss=mix(moss,litterColor*(1.24+.45*humus.g),.48*duff);
    ` : ""}
    ${shoreStone ? `
    float localHeight=p.y-${WORLD_RADIUS.toFixed(1)};
    float upland=smoothstep(8.,18.,localHeight+bank*1.7);
    float coastalFace=(1.-smoothstep(5.,11.,p.y-${WORLD_RADIUS.toFixed(1)}))*rockExposure;
    // Project the same 1.65 m granite plate across vertical strike faces.
    // The lateral projection keeps the shoreline grain upright on steep cuts.
    vec2 faceWeight=abs(n.xz);
    faceWeight/=max(.001,faceWeight.x+faceWeight.y);
    vec3 bedrock=texture2D(bankGranite,vec2(p.z,p.y)/1.65).rgb*faceWeight.x
       + texture2D(bankGranite,vec2(p.x,p.y)/1.65).rgb*faceWeight.y;
    float salt=dot(bedrock,vec3(.26,.57,.17));
    vec3 graniteFace=mix(vec3(salt),bedrock,.68)*mix(.57,1.13,1.-maritime);
    // Exposed upland faces continue the same geology into the pass. Moss
    // and needles remain on shallow shelves between the joints.
    float exposed=max(coastalFace,upland*rockExposure);
    granite=mix(granite,graniteFace,exposed*.92);
    sandstone*=1.-exposed;
    ` : ""}
    moss = mix(moss,granite,rockExposure);
    moss = mix(moss,ochre,sandstone);
    ${shoreStone && litter ? `
    // The bank immediately around the plunge pool collects reddish needles.
    // Project the same granite plate upslope, so wet rock can emerge through
    // the litter across the whole bank without following triangle boundaries.
    float toPool=length((p.xz-vec2(${pool.x.toFixed(2)},${pool.z.toFixed(2)}))*vec2(.82,1.));
    float shore=1.-smoothstep(16.,31.,toPool);
    float wetLine=1.-smoothstep(.14,1.21,p.y-${pool.y.toFixed(3)}+.12*bank);
    float seams=clamp((humus.g-.09)*1.2,-.16,.17);
    float exposedRock=(1.-smoothstep(.48,.88,n.y+seams))*.89+wetLine*.19;
    // The horizontal projection retains actual grit on the shallower shelves
    // where the two vertical granite projections become edge-on.
    vec3 bedTop=texture2D(bankGranite,p.xz*.44).rgb;
    vec3 shoreRock=mix(bedrock,bedTop,smoothstep(.38,.96,n.y))*vec3(1.03,1.06,1.);
    vec3 shoreFloor=litterColor*vec3(1.17,1.24,1.07)*(.90+.55*humus.g);
    vec3 shoreSurface=mix(shoreFloor,shoreRock,clamp(exposedRock,.04,.96));
    moss=mix(moss,shoreSurface*(1.-.26*wetLine),shore*.90);
    ` : ""}
    diffuseColor.rgb = moss*clamp(.73+dot(diffuseColor.rgb,vec3(.38,.65,.2)),.8,1.36);
  `);
  if (bank) {
    const pigment=material.onBeforeCompile;
    material.onBeforeCompile=shader=>{
      pigment(shader);
      if(litter) {
        shader.uniforms.bankLitter={value:litter};
        shader.fragmentShader="uniform sampler2D bankLitter;\n"+shader.fragmentShader;
      }
      if(shoreStone){
        shader.uniforms.bankGranite={value:shoreStone};
        shader.fragmentShader="uniform sampler2D bankGranite;\n"+shader.fragmentShader;
      }
      shader.vertexShader="attribute float bankStone; varying float vBankStone;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\nvBankStone=bankStone;");
      shader.fragmentShader="varying float vBankStone;\n"+shader.fragmentShader;
    };
    material.customProgramCacheKey=()=>shoreStone?"pacific-shore-and-ridge-granite-v3":litter?"pacific-west-bank-forest-floor-v1":"pacific-west-bank-granite-v2";
  }
}
