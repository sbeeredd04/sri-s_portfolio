import { NoColorSpace, RepeatWrapping, SRGBColorSpace } from "three";

import { gustGLSL } from "./bay-gust.mjs";
export { gustGLSL };

export const landscapeURLs = [
  "/tide/study/landscape/canopy.webp",
  "/tide/study/landscape/ridge.webp",
  "/tide/study/landscape/ridge-normal.webp",
  "/tide/study/landscape/bark.webp",
  "/tide/study/landscape/granite.webp",
  "/materials/granite-cliff/color.webp",
  "/materials/granite-cliff/normal.webp",
  "/tide/study/landscape/granite-normal.webp",
  "/tide/study/landscape/sedge.webp",
];

// One material is shared by three different UV layouts in the optimised GLB.
// Select by authored node name, before GLTFLoader's name sanitisation.
const finishes = new Map([
  ["Salt fractured granite", "shore"],
  ["Far ridges", "ridge"],
  ["Mainland waterfront", "ridge"],
  ["Wind trained cypresses", "bark"],
  ["Walnut cambium", "bark"],
  ["Gale shaped sprays", "leaf"],
  ["Coast live oak", "leaf"],
  ["Silky shore sedge", "sedge"],
  ["Decomposed granite", "gravel"],
  ["Dressed granite", "ground"],
  ["Leaf litter", "ground"],
  ["Oiled walnut", "path"],
]);

// Move branch wood and its attached sprays in the same low frequency field.
// The second bending mode is rooted in each branch card. Distances are in
// metres, not the quantised mesh's coordinates. Maximum travel is <12 cm.
function bendPlant(kind) {
  const weight =
    kind === "sedge"
      ? "smoothstep(.024,.98,1.-uv.y)"
      : kind === "leaf"
        ? "smoothstep(.01,.99,1.-fract(uv.y*2.))"
        : "0.";
  return `
  float tipWeight = ${weight};
  float gust = bayGust(coastPoint.xz, coastTravel, coastTime);
  vec2 axisWind = coastWind / (3.5 + length(coastWind));
  float canopyLoad = ${kind === "sedge" ? "0." : "smoothstep(1.65,9.5,coastPoint.y)"};
  float twig = sin(dot(coastPoint,vec3(1.8,.81,-2.21))-coastTime*3.73);
  float trunkFlex = canopyLoad * (.007+.029*gust);
  float leafFlex = tipWeight * (.011+.043*gust+.013*twig);
  vec2 offsetWind = axisWind*(trunkFlex+leafFlex) +
    vec2(-axisWind.y,axisWind.x)*tipWeight*twig*.011;
  vec3 deflection = vec3(offsetWind.x,-.26*length(offsetWind),offsetWind.y);
  transformed += deflection / length(modelMatrix[0].xyz);
  coastPoint += deflection;
  coastFlutter = twig * length(axisWind) * tipWeight;
`;
}

// Crown height and density are from the actual placed foliage. Thin tips
// transmit sunlight. The same sky direction and cloud cover shade the bay.
const leafColour = `
  float upperTip = smoothstep(-2.25,.4,coastPoint.y - (cover.b*18.-1.));
  float shelter = cover.g*(1.-upperTip);
  // Slate-green blades in the understory and lighter dry tips on the coast.
  float straw = smoothstep(.015,.18,diffuseColor.r-diffuseColor.b);
  float value = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
  vec3 sage = mix(vec3(.63,.95,.73),vec3(1.19,1.02,.74),upperTip);
  diffuseColor.rgb=mix(diffuseColor.rgb,value*sage,.58*straw);
  diffuseColor.rgb *= mix(vec3(1.01,1.02,.97),vec3(.57,.78,.74),shelter);
  diffuseColor.rgb *= 1. + upperTip*.08 + .097*coastFlutter;
  wet *= (1.-.65*shelter) * (.74+.26*upperTip);
`;
const transmission = `
  vec3 sunView = (viewMatrix * vec4(coastSun,0.)).xyz;
  float againstLight = max(0.,-dot(normalize(vViewPosition),sunView));
  float back = max(0.,-dot(normal,sunView));
  float scatter = (.23 + .77 * againstLight*againstLight) * (.39 + back);
  scatter *= (1.-coastDark) * (1.-.88*coastCloud) * (1.-.74*shelter);
  totalEmissiveRadiance += vec3(1.22,1.06,.62)*diffuseColor.rgb*scatter;
`;
const stoneColour = `
  wet *= .51 + .49*max(0.,coastSlope);
  float upward = max(0.,coastSlope);
  float lichen = smoothstep(.26,.84,upward) * smoothstep(.2,.8,cover.g+.28*cover.r);
  diffuseColor.rgb *= mix(vec3(1.38,1.32,1.22),vec3(.86,1.17,.65),lichen);
  diffuseColor.rgb *= 1.-.31*cover.r-.22*cover.g;
`;
const tideBand = `
  // Let the high-water stain climb irregularly along the light granite
  // veins. The damp zone and the rim of dry salts move with the live tide.
  float datum = coastPoint.y+5.-coastTide-.46*coastRough;
  float pore = sampledDiffuseColor.g-.39;
  float bank = datum+.94*pore+.27*rockRelief.y;
  float wetStone = 1.-smoothstep(.52,1.55,bank);
  float splash = 1.-smoothstep(.04,.40,abs(bank-1.61));
  diffuseColor.rgb *= mix(vec3(1.),vec3(.34,.49,.59),wetStone);
  diffuseColor.rgb += vec3(.067,.069,.059)*splash*(1.+pore);
  wet = max(wet,wetStone*.9);
`;
const ridgeColour = `
  // Baked relief follows each watershed's unwrap. Exposed cliff faces lose
  // the vegetation tint, and the sheltered slopes hold deeper green.
  float exposure = smoothstep(2.,31.,coastPoint.y);
  float heightTint = sampledDiffuseColor.r-sampledDiffuseColor.g;
  float cliff = 1.-smoothstep(.22,.78,coastSlope-.24*heightTint);
  float glen = smoothstep(-.13,.14,-heightTint)*smoothstep(.0,.5,coastSlope);
  float sunlight = max(0., coastAspect)*(1.-coastCloud)*(1.-coastDark);
  diffuseColor.rgb *= mix(vec3(.78,.92,.91),vec3(1.32,1.10,.87),sunlight);
  diffuseColor.rgb *= mix(vec3(1.),vec3(.72,.93,.86),glen);
  diffuseColor.rgb *= .95+.22*exposure;
  wet *= .62+.38*glen;
  float luminance = dot(diffuseColor.rgb,vec3(.21,.72,.07));
  vec3 outcrop = luminance*vec3(1.03,1.10,1.21);
  diffuseColor.rgb = mix(diffuseColor.rgb*vec3(.90,1.28,1.16),outcrop,.15+.69*cliff);
  diffuseColor.rgb *= mix(1.,.64+.72*sampledDiffuseColor.g,cliff);

`;
const groundColour = `
  wet *= (1.-.51*cover.g) * (.64+.36*max(0.,coastSlope));
  diffuseColor.rgb *= (1.-.41*cover.r)*mix(vec3(1.),vec3(.60,.69,.76),cover.g);
`;

// The mainland UVs combine height with both horizontal coordinates. On
// steep cuts these can cancel out, stretching one texel over an entire
// cliff. Project the two most face-on planes in metres instead. Explicit
// derivatives keep filtering continuous when neighbouring faces change axis.
const granitePlanes = `
  vec3 cliffAxis(vec3 slope) {
    if (slope.x >= max(slope.z,slope.y)) return vec3(1.,0.,0.);
    if (slope.y >= slope.z) return vec3(0.,1.,0.);
    return vec3(0.,0.,1.);
  }
  void cliffLayer(vec3 axis, vec3 p, vec3 dx, vec3 dy, out vec4 paint, out vec3 relief) {
    mat2x3 basis = mat2x3(axis.y+axis.z,0.,axis.x, 0.,-axis.x-axis.z,axis.y);
    vec2 uvRock=p*basis, u=dx*basis, v=dy*basis;
    paint=textureGrad(map,uvRock,u,v);
    vec2 fold=textureGrad(normalMap,uvRock,u,v).xy*2.-1.;
    relief=basis*(fold*normalScale);
  }
`;
const graniteSample = `
  vec3 rockNormal=inverseTransformDirection(normalize(vNormal),viewMatrix);
  vec3 slope=abs(rockNormal);
  vec3 firstPlane=cliffAxis(slope);
  vec3 secondPlane=cliffAxis(slope*(1.-firstPlane));
  float ratio=dot(secondPlane,slope)/dot(firstPlane,slope);
  float blend=.5*smoothstep(.42,1.,ratio);
  vec3 pRock=coastPoint*.13, dxRock=dFdx(pRock), dyRock=dFdy(pRock);
  vec4 rockA, rockB;
  vec3 chipA, chipB;
  cliffLayer(firstPlane,pRock,dxRock,dyRock,rockA,chipA);
  cliffLayer(secondPlane,pRock,dxRock,dyRock,rockB,chipB);
  vec4 sampledDiffuseColor=mix(rockA,rockB,blend);
  vec3 rockRelief=mix(chipA,chipB,blend);
  rockRelief-=dot(rockRelief,rockNormal)*rockNormal;
  diffuseColor*=sampledDiffuseColor;
`;
function finishShader(shader, kind, canopy, u, detailed, granite) {
  const leaves = kind === "leaf" || kind === "sedge";
  const plant = leaves || kind === "bark";
  // Base positions and companion branch tips use identical wind parameters.
  shader.vertexShader =
    `
    varying vec3 coastPoint;
    varying float coastSlope, coastAspect, coastFlutter;
    uniform vec2 coastWind, coastTravel;
    uniform vec3 coastSun;
    ${plant ? gustGLSL : ""}
    uniform float coastTime;
  ` +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      `
    coastPoint = (modelMatrix*vec4(transformed,1.)).xyz;
    vec3 coastNormal = inverseTransformDirection(transformedNormal,viewMatrix);
    coastSlope = coastNormal.y;
    coastAspect = dot(coastNormal,coastSun);
    coastFlutter = 0.;
    ${plant ? bendPlant(kind) : ""}
    #include <project_vertex>
  `,
    );
  Object.assign(shader.uniforms, {
    coastTime: u.elapsed,
    coastWind: u.wind,
    coastTravel: u.windTravel,
    coastRough: u.roughSea,
    coastSun: u.dir,
    coastDark: u.dark,
    coastCloud: u.cover,
    coastRain: u.rain,
    coastTide: u.tide,
    coastAtlas: { value: canopy },
  });
  if (granite) {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <normalmap_pars_fragment>",
        "#include <normalmap_pars_fragment>\n" + granitePlanes,
      )
      .replace("#include <map_fragment>", graniteSample)
      .replace(
        "#include <normal_fragment_maps>",
        "normal=normalize(normal+mat3(viewMatrix)*rockRelief);",
      );
  }
  // The cutout and the light-catching folds share one fetch. map and
  // normalMap share the same atlas, transform and mip chain. Three supplies
  // the per-triangle tangent frame including the back side of the spray.
  if (detailed) {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <map_fragment>",
        `
        #include <map_fragment>
        diffuseColor.rgb = diffuse * sampledDiffuseColor.b;
      `,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `
        vec2 fold = sampledDiffuseColor.rg*2.-1.;
        fold.x += .14*coastFlutter;
        normal = normalize(tbn*vec3(fold,1.));
      `,
      );
  }
  shader.fragmentShader =
    `
    varying vec3 coastPoint;
    varying float coastSlope, coastAspect, coastFlutter;
    uniform float coastRough;
    uniform sampler2D coastAtlas;
    uniform vec3 coastSun;
    uniform float coastDark, coastCloud, coastRain, coastTide;
  ` +
    shader.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        `
      #include <roughnessmap_fragment>
      float wet = coastRain * ${leaves ? ".51" : ".73"};
      ${kind === "ridge" ? "" : "vec3 cover = texture2D(coastAtlas,(coastPoint.xz+vec2(112.,104.))/224.).rgb;"}
      ${leaves ? leafColour : kind === "ridge" ? ridgeColour : kind === "shore" ? stoneColour : groundColour}
      ${granite ? tideBand : ""}
      diffuseColor.rgb *= 1.-.23*wet;
      roughnessFactor = mix(roughnessFactor,.28,wet);
    `,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `
      #include <emissivemap_fragment>
      ${leaves ? transmission : ""}
    `,
      );
}

// TextureLoader's cache and the original glTF scenes are also used by the
// control. Clone only sampler settings and materials. The source pixels,
// culling buffers, shadow passes and node transforms remain shared.
export function finishLandscape(
  coast,
  gardens,
  maps,
  small,
  anisotropy,
  water,
) {
  const owned = [],
    restore = [];
  function plate(index, colour = false, repeat = 1) {
    const texture = maps[index].clone();
    texture.flipY = false;
    texture.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
    if (index !== 0) {
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.repeat.setScalar(repeat);
      texture.anisotropy = Math.min(anisotropy, small ? 2 : 4);
    }
    texture.needsUpdate = true;
    owned.push(texture);
    return texture;
  }
  const canopy = plate(0);
  const ridge = plate(1, true, 0.25),
    ridges = plate(2, false, 0.25);
  const bark = plate(3, true),
    gravel = plate(4, true);
  // The original 512 px cliff textures already occupy VRAM on small devices.
  const stone = small ? null : plate(5, true),
    striation = small ? null : plate(6);
  const grit = small ? null : plate(7);
  function foliage(offset, height) {
    if (small) return null;
    const atlas = plate(8, true);
    atlas.repeat.y = height / 1024;
    atlas.offset.y = offset / 1024;
    return atlas;
  }
  const sedge = foliage(0, 192);
  const oak = foliage(192, 416);
  const cypress = foliage(608, 416);
  const cambium = gardens.getObjectByProperty("name", "Walnut_cambium")
    ?.material.normalMap;
  function finish(mesh) {
    if (!mesh.isMesh) return;
    const kind = finishes.get(
      mesh.userData.name ?? mesh.name.replaceAll("_", " "),
    );
    if (!kind) return;
    const original = mesh.material;
    const material = original.clone();
    const detailed = kind === "leaf" && !small;
    const mainland = mesh.name === "Mainland_waterfront";
    const granite = mainland || kind === "shore";
    if (kind === "ridge") {
      // The 1:4 ridge map suits the far horizon. At the waterline that
      // stretches one outcrop over a city block. Share the shore's granite
      // pair instead, projected in world metres.
      material.map = mainland ? (stone ?? original.map) : ridge;
      material.normalMap = mainland
        ? (striation ?? original.normalMap)
        : ridges;
      material.normalScale.set(0.79, -0.79);
    } else if (kind === "shore") {
      material.map = stone ?? original.map;
      material.normalMap = striation ?? original.normalMap;
      material.normalScale.set(0.89, -0.89);
    } else if (kind === "gravel") {
      material.map = gravel;
      material.normalMap = grit ?? original.normalMap;
      material.normalScale.set(0.56, -0.56);
    } else if (detailed) {
      material.map = original.name === "Coast live oak" ? oak : cypress;
      material.normalMap = material.map;
    } else if (kind === "sedge" && sedge) {
      material.map = sedge;
    } else if (kind === "bark") {
      material.map = bark;
      material.normalMap = original.normalMap ?? cambium ?? null;
      material.normalScale.set(1.36, -1.36);
      material.color.setRGB(1.18, 1.15, 1.09);
    }
    material.customProgramCacheKey = () =>
      original.customProgramCacheKey() +
      "|coast-pass-v3-" +
      kind +
      (granite ? "-granite" : "") +
      (detailed ? "-folds" : "");
    material.onBeforeCompile = (shader, renderer) => {
      // The original leaf hook applies a second, independent wind offset.
      // Keep the original sedge clearance and marine haze hooks instead.
      if (kind !== "leaf") original.onBeforeCompile(shader, renderer);
      finishShader(shader, kind, canopy, water.u, detailed, granite);
    };
    mesh.material = material;
    owned.push(material);
    restore.push(() => {
      mesh.material = original;
    });
  }
  coast.traverse(finish);
  gardens.traverse(finish);
  return () => {
    for (const reset of restore) reset();
    for (const resource of owned) resource.dispose();
    restore.length = owned.length = 0;
  };
}
