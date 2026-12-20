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
  diffuseColor.rgb *= mix(vec3(1.25,1.21,.93),vec3(.67,.82,.84),shelter);
  diffuseColor.rgb *= 1. + upperTip*.18 + .097*coastFlutter;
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
  // Storm spray climbs above the slowly changing datum. A pale mineral
  // line marks the drying edge and the tide darkens the material below.
  float bank = coastPoint.y+5.-coastTide + .55*(sampledDiffuseColor.r-.35) - .39*coastRough;
  wet *= .51 + .49*max(0.,coastSlope);
  float wetStone = 1.-smoothstep(.17,.92,bank);
  float splash = 1.-smoothstep(.04,.32,abs(bank-.96));
  float upward = max(0.,coastSlope);
  float lichen = smoothstep(.26,.84,upward) * smoothstep(.2,.8,cover.g+.28*cover.r);
  diffuseColor.rgb *= mix(vec3(1.38,1.32,1.22),vec3(.86,1.17,.65),lichen);
  diffuseColor.rgb *= 1.-.31*cover.r-.22*cover.g;
  diffuseColor.rgb *= mix(vec3(1.),vec3(.55,.68,.80),wetStone);
  diffuseColor.rgb += vec3(.033,.029,.022)*splash;
  wet = max(wet,wetStone*.91);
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
  wet = max(wet,.74*(1.-smoothstep(-4.9,-4.02,coastPoint.y-coastTide)));
`;
const groundColour = `
  wet *= (1.-.51*cover.g) * (.64+.36*max(0.,coastSlope));
  diffuseColor.rgb *= (1.-.41*cover.r)*mix(vec3(1.),vec3(.60,.69,.76),cover.g);
`;

function finishShader(shader, kind, canopy, u, detailed) {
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
    if (kind === "ridge") {
      material.map = ridge;
      material.normalMap = ridges;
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
      "|coast-pass-v2-" +
      kind +
      (detailed ? "-folds" : "");
    material.onBeforeCompile = (shader, renderer) => {
      // The original leaf hook applies a second, independent wind offset.
      // Keep the original sedge clearance and marine haze hooks instead.
      if (kind !== "leaf") original.onBeforeCompile(shader, renderer);
      finishShader(shader, kind, canopy, water.u, detailed);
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
