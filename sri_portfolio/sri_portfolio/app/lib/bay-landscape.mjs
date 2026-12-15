import { NoColorSpace, RepeatWrapping, SRGBColorSpace } from "three";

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

// Sedge quads share a high-V root. Bend in metres, accounting for the
// uniform decode scale of the quantised GLB. Even at full gale the tip
// moves less than 9 cm, inside tide-culling's existing 12 cm envelope.
const bendSedge = `
  float sprig = smoothstep(.025,.96,1.0-uv.y);
  float phase = dot(coastPoint.xz,vec2(.93,-.69));
  float ripple = sin(phase*3.2 + coastTime*3.86);
  float bow = .59 + .32*sin(phase + coastTime*1.81) + .15*ripple;
  vec2 offsetWind = coastWind * (sprig*bow*.078/(4.0+length(coastWind)));
  transformed += vec3(offsetWind.x,-.28*length(offsetWind),offsetWind.y) / length(modelMatrix[0].xyz);
`;

// Crown height and density are from the actual placed foliage. Thin tips
// transmit sunlight. The same sky direction and cloud cover shade the bay.
const leafColour = `
  float upperTip = smoothstep(-2.25,.4,coastPoint.y - (cover.b*18.-1.));
  float shelter = cover.g*(1.-upperTip);
  diffuseColor.rgb *= mix(vec3(1.25,1.21,.93),vec3(.67,.82,.84),shelter);
  diffuseColor.rgb *= 1. + upperTip*.18;
`;
const transmission = `
  vec3 sunView = (viewMatrix * vec4(coastSun,0.)).xyz;
  float againstLight = max(0.,-dot(normalize(vViewPosition),sunView));
  float back = max(0.,-dot(normal,sunView));
  float scatter = (.14 + .86 * againstLight*againstLight) * (.37 + back);
  scatter *= (1.-coastDark) * (1.-.88*coastCloud) * (1.-.74*shelter);
  totalEmissiveRadiance += vec3(1.22,1.06,.62)*diffuseColor.rgb*scatter;
`;
const stoneColour = `
  // Storm spray climbs above the slowly changing datum. A pale mineral
  // line marks the drying edge and the tide darkens the material below.
  float bank = coastPoint.y+5.-coastTide + .48*(sampledDiffuseColor.r-.35);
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
  float cliff = 1.-smoothstep(.2,.74,coastSlope);
  float luminance = dot(diffuseColor.rgb,vec3(.21,.72,.07));
  vec3 outcrop = luminance*vec3(1.26,1.09,.93);
  diffuseColor.rgb = mix(diffuseColor.rgb*vec3(1.09,1.32,1.02),outcrop,.68*cliff);
  wet = max(wet,.74*(1.-smoothstep(-4.9,-4.02,coastPoint.y-coastTide)));
`;
const groundColour = `
  diffuseColor.rgb *= (1.-.41*cover.r)*mix(vec3(1.),vec3(.60,.69,.76),cover.g);
`;

function finishShader(shader, kind, canopy, u) {
  const leaves = kind === "leaf" || kind === "sedge";
  // Do not replace the foliage sway, near-camera fade or height fog.
  shader.vertexShader =
    `
    varying vec3 coastPoint;
    varying float coastSlope;
    uniform vec2 coastWind;
    uniform float coastTime;
  ` +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      `
    coastPoint = (modelMatrix*vec4(transformed,1.)).xyz;
    coastSlope = inverseTransformDirection(transformedNormal,viewMatrix).y;
    ${kind === "sedge" ? bendSedge : ""}
    #include <project_vertex>
  `,
    );
  Object.assign(shader.uniforms, {
    coastTime: u.elapsed,
    coastWind: u.wind,
    coastSun: u.dir,
    coastDark: u.dark,
    coastCloud: u.cover,
    coastRain: u.rain,
    coastTide: u.tide,
    coastAtlas: { value: canopy },
  });
  shader.fragmentShader =
    `
    varying vec3 coastPoint;
    varying float coastSlope;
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
  const sedge = small ? null : plate(8, true);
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
    } else if (kind === "sedge" && sedge) {
      material.map = sedge;
    } else if (kind === "bark") {
      material.map = bark;
      material.normalMap = original.normalMap ?? cambium ?? null;
      material.normalScale.set(1.36, -1.36);
      material.color.setRGB(1.18, 1.15, 1.09);
    }
    material.customProgramCacheKey = () =>
      original.customProgramCacheKey() + "|coast-pass-v1-" + kind;
    material.onBeforeCompile = (shader, renderer) => {
      original.onBeforeCompile(shader, renderer);
      finishShader(shader, kind, canopy, water.u);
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
