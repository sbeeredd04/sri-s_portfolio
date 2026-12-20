import { globalPoint, localPoint } from "./tide-survey.mjs";

const surfaceMaps = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "aoMap",
];
export function filterSurface(material, small, limit) {
  if (material.name === "Waxed timber") {
    // At grazing angles the moon reflected as a solid white pane. Keep
    // the plank variations but give the wax a broad dielectric highlight.
    material.metalness = 0;
    material.customProgramCacheKey = () => "satin-wax-v1";
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
         roughnessFactor = 0.355 + 0.54 * roughnessFactor;`,
      );
    };
  }
  const lettering =
    material.name === "Studio prints" ||
    material.name === "Night console" ||
    material.name === "Letterpress" ||
    material.name === "Instrument scales";
  for (const key of surfaceMaps) {
    const map = material[key];
    if (!map) continue;
    const detail = lettering && key === "map" ? 8 : 4;
    const samples = Math.min(
      limit,
      small ? (lettering && key === "map" ? 4 : 2) : detail,
    );
    // Shared GLTF maps (including packed roughness/metalness) upload once.
    if (map.anisotropy === samples) continue;
    map.anisotropy = samples;
    map.needsUpdate = true;
  }
}

// The shadow map covers the whole head when the sun is behind it. Reuse
// the sky and ground irradiance so facial planes and the swept hair remain
// legible in shade without a camera light or another shadow pass.
export function travellerLight(material) {
  if (material.name === "Lashes") {
    // The feathered cards sit over the lid. Preserve a soft lash line
    // even when the sun lights the pale skin beneath it.
    material.opacity = 0.56;
    return;
  }
  if (material.name === "Eyes") {
    // The two small corneal glints have their own mipmapped mask. Recover
    // them in the shadow of the brow without lifting the whole eyeball.
    material.emissiveIntensity = 3.5;
    material.customProgramCacheKey = () => "traveller-iris-3";
    material.onBeforeCompile = (shader) => {
      // The source iris has a strong red bias. Keep the brush detail
      // in the red channel while balancing it toward umber in linear
      // space. The pupil, sclera and separate window glint stay intact.
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
         float irisPigment = max(0., diffuseColor.r - diffuseColor.g)
           * (1. - smoothstep(.08, .23, diffuseColor.g));
         diffuseColor.rgb += irisPigment * vec3(-.21, .32, .19);
         diffuseColor.rgb *= vec3(1.09,1.10,1.11);`,
      );
    };
    return;
  }
  const locks = material.name === "Espresso waves";
  const hair = material.name === "Hair" || locks;
  if (!hair && material.name !== "Skin") return;
  material.customProgramCacheKey = () =>
    locks ? "traveller-wave-3" : hair ? "traveller-hair-4" : "traveller-skin-2";
  material.onBeforeCompile = (shader) => {
    if (locks) {
      // The longitudinal grooves are already in the filtered colour map.
      // Let them shape the sheen too. Mip filtering keeps individual fibres
      // from flashing in and out at normal walking distance.
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
         float fibre = smoothstep(.001, .007, diffuseColor.r);
         diffuseColor.rgb *= vec3(1.72,1.60,1.53);
         roughnessFactor = mix(.82, .46, fibre);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
         // Lean the reflected highlight across the ridges of each lock.
         // Use the filtered height already sampled above, fading out at
         // normal walking distance so fine grooves do not shimmer.
         vec2 slope = vec2(dFdx(fibre), dFdy(fibre));
         float nearLock = 1. - smoothstep(.90, 2.35, vViewPosition.z);
         normal = normalize(normal - vec3(slope * (.41 * nearLock), 0.));`,
        );
    }
    const response = hair
      ? `float grazing = 1. - saturate(dot(geometryNormal, geometryViewDir));
         reflectedLight.indirectSpecular += irradiance * vec3(.024,.022,.020)
           * (.16 + grazing * grazing + dimSky * (.43 + 1.2 * grazing));`
      : `float shade = 1. - smoothstep(.02,.27,reflectedLight.directDiffuse.r);
         reflectedLight.indirectDiffuse *= 1. + shade *
           (vec3(.51,.50,.48) + dimSky * vec3(2.85,2.1,1.7));`;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>
       #ifdef RE_IndirectDiffuse
         // Keep a cool edge and some bounce from the waterfront at night.
         float dimSky = 1. - smoothstep(.18, .46, irradiance.r);
         ${response}
       #endif`,
    );
  };
}

export function aimShadow(sun, dir, place, view, body, reset) {
  const target = sun.target.position;
  if (view === "walk" || view === "desk") {
    // The driver moves the body to the exhibit stand even when the avatar
    // is hidden or the inspection lens is high above the bay.
    const dx = body.x - target.x;
    const dz = body.z - target.z;
    if (!reset && dx * dx + dz * dz <= (view === "desk" ? 0 : 64)) return;
    target.set(body.x, 0, body.z);
  } else {
    if (!reset) return;
    target.set(...globalPoint(place, [0, 0, 5.55]));
  }
  sun.position.copy(target).addScaledVector(dir, 49);
  sun.shadow.needsUpdate = true;
}

export function nextDpr(meter, fps, dpr, width, height, desktop, native) {
  // Require two fast two-second windows. Keep the lower budget on touch
  // devices, and back off before a demanding shot falls below 30 fps.
  if (!desktop || fps < 38) meter.fast = 0;
  else if (fps > 51) meter.fast = Math.min(2, meter.fast + 1);
  else if (meter.fast < 2) meter.fast = 0;
  const boost = meter.fast === 2;
  const max = Math.min(
    boost ? 1.85 : 1.5,
    Math.max(1, native),
    Math.sqrt((boost ? 4200000 : 2600000) / Math.max(1, width * height)),
  );
  const target =
    fps < 27 ? dpr - 0.16 : fps > 51 ? dpr + (boost ? 0.18 : 0.09) : dpr;
  // A 4K viewport can exceed the pixel budget even at the usual DPR floor.
  return Math.min(max, Math.max(0.8, target));
}

// Foundry and the two western wings use rotated or mirrored local axes.
export function wingDistance(site, view, body) {
  if (view !== "walk" && view !== "desk") return 0;
  const [x] = localPoint(site, [body.x, 0, body.z]);
  return site.wing * x;
}

// Keep the chase lens clear when it sweeps past the grass outside a railing.
// Dither only the near blades so cutouts keep their depth writes and shadows.
// Full zoom-out at the Foundry rail sweeps through blades as far as
// 2.48 metres along the view ray. Retain a 90 cm feather beyond that.
export const sedgeClearance = 2.55;

export function coastalLeaves(material, water) {
  if (material.name === "Silky shore sedge") {
    material.customProgramCacheKey = () => "tide-sedge-v2";
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <alphatest_fragment>",
        `#include <alphatest_fragment>
        if (vViewPosition.z < 3.45) {
          float coverage = smoothstep(${sedgeClearance}, 3.45, vViewPosition.z);
          float grain = fract(52.982 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
          if (coverage <= grain) discard;
        }`,
      );
    };
    return;
  }
  // Both botanical atlases contain two rows of branches, rooted at the high V
  // edge of each tile. Share the water clock so pause and reduced motion apply
  // to the spray and swell together, even when the weather changes.
  if (!["Gale shaped sprays", "Coast live oak"].includes(material.name)) return;
  material.customProgramCacheKey = () => "tide-boughs-v1";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = water.wind;
    shader.uniforms.branchTime = water.elapsed;
    shader.vertexShader =
      `uniform vec2 breeze;
uniform float branchTime;
` +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        float tip = smoothstep(0.01, 0.99, 1.0 - fract(uv.y * 2.0));
        vec3 base = (modelMatrix * vec4(transformed, 1.0)).xyz;
        // Each gust crosses several crowns. Faster ripples break up their tips.
        float phase = dot(base, vec3(0.81, 0.31, -0.55));
        float gust = 0.62 + 0.35 * sin(phase + branchTime * 1.81)
                      + 0.17 * sin(phase * 3.13 + branchTime * 3.52);
        vec2 lean = tip * gust * breeze * (0.065 / (6.0 + length(breeze)));
        vec3 shift = vec3(lean.x, -0.32 * length(lean), lean.y);
        mvPosition += viewMatrix * vec4(shift, 0.0);
        gl_Position = projectionMatrix * mvPosition;`,
      );
  };
}

// The waterline holds more haze than the ridge crests. Resolve the column
// between the eye and each vertex, so panning the camera no longer changes
// the density at the edge of the screen. The live fog and map view retain
// their own visibility ranges. Keep the effect on the backdrop alone.
export function marineLayer(material, water) {
  if (
    !/^(Far ridges|Wooded ridgelines|Hillside windows|Downtown glass|Office lights|Amber windows|Crown lights|Bridge foundations|Vermilion span|Beacon red|Studio lights|Embarcadero stone)$/.test(
      material.name,
    )
  )
    return;
  material.customProgramCacheKey = () => "bay-marine-layer-v1";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bayMist = water.mist;
    shader.uniforms.bayAerial = water.aerial;
    shader.uniforms.baySun = water.dir;
    shader.vertexShader =
      `
      uniform float bayMist, bayAerial;
      uniform vec3 baySun;
    ` +
      shader.vertexShader.replace(
        "#include <fog_vertex>",
        `#include <fog_vertex>
       #if defined(USE_FOG) && defined(FOG_EXP2)
         vec3 bayRay = (modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;
         float bayDistance = max(.001,length(bayRay));
         float height = cameraPosition.y + bayRay.y*.55;
         float clearance = smoothstep(1.,29.,height);
         float facing = max(0.,dot(bayRay/bayDistance,baySun));
         float density = .90 - .32*clearance + .14*facing*facing;
         vFogDepth = mix(bayDistance*density,vFogDepth,max(bayAerial,smoothstep(.08,.65,bayMist)));
       #endif`,
      );
  };
}
