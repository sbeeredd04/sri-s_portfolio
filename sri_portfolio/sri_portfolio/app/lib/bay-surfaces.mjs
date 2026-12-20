import { islands } from "./tide-survey.mjs";
import {
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

// Physical width of one repeat, in metres. The board scan contains nine planks.
// The ceramic finish is a two by four repeat of 1000 × 500 mm press-room tiles.
const widths = {
  boards: 1.7,
  walnut: 1.5,
  concrete: 2,
  porcelain: 2,
  granite: 1.8,
  lime: 2,
  linen: 0.27,
  brush: 0.48,
};
const tiles = Object.keys(widths).flatMap((name) =>
  (name === "brush"
    ? ["normal", "roughness"]
    : ["color", "normal", "roughness"]
  ).map((channel) => name + "-" + channel),
);
export const surfaceURLs = tiles.map(
  (key) => "/tide/study/surfaces/" + key + ".webp",
);

// Reuse roughness maps already smaller than 512 px. The other mobile maps
// have half the linear resolution, with identical ordering and metre scales.
const shared = new Set([
  "walnut-roughness",
  "granite-roughness",
  "lime-roughness",
  "linen-roughness",
  "brush-roughness",
]);
export const smallSurfaceURLs = tiles.map((key, index) =>
  shared.has(key)
    ? surfaceURLs[index]
    : "/tide/study/surfaces/mobile/" + key + ".webp",
);

// [finish, metres per UV repeat in the Blender export, roughness multiplier,
// metalness, relief]. Preserve each mesh's baked colour, shadows and occlusion.
// The press room's Glulam slot is satin alloy in tide_publication.py.
const surfaces = {
  "Waxed timber": ["boards", 1.49, 0.86, 0, 0.86],
  "Oiled walnut": ["walnut", 1.28, 0.92, 0.02, 0.69],
  "Dressed granite": ["granite", 0.9, 1, 0, 0.86],
  "Lime render": ["lime", 1.68, 1, 0, 0.7],
  "Brushed titanium": ["brush", 2.15, 0.43, 0.6, 0.47],
  "Etched skin": ["brush", 2.38, 0.45, 0.56, 0.66],
  Mineral: ["concrete", 2.8, 1.26, 0.02, 0.86],
  Glulam: ["walnut", 1.37, 1.16, 0.018, 0.67],
  "Soft goods": ["linen", 0.32, 0.99, 0.015, 0.85],
  "Window linen": ["linen", 1, 0.97, 0, 0.86],
  "Graphite and joinery": ["brush", 1, 0.61, 0.13, 0.49],
  "Black oxide": ["brush", 1, 0.53, 0.32, 0.56],
  "Spun brass": ["brush", 1, 0.37, 0.73, 0.78],
  "Rubbed brass": ["brush", 1, 0.35, 0.78, 0.69],
};
const floors = {
  foundry: ["concrete", 3.13, 0.85, 0.025, 0.76],
  "after-hours": ["boards", 3.13, 1.16, 0.025, 0.82],
  fieldnotes: ["porcelain", 3.13, 0.91, 0.04, 0.84],
};
const silver = ["brush", 1.72, 0.59, 0.23, 0.62];

// A horizontal brushing pass spreads a reflection across the grooves (V).
// Desktop hardware already computes a tangent frame for its normal map.
// Use it for Three's anisotropic BRDF as well, without another texture lookup.
const brushed = {
  "Rubbed brass": 0.26,
  "Spun brass": 0.33,
  "Brushed titanium": 0.36,
  "Etched skin": 0.24,
  "Black oxide": 0.21,
  Glulam: 0.28, // Only the silver Fieldnotes variant uses a brushed finish.
};

function layerFinish(material, finish, small) {
  const grain = finish === "brush" && brushed[material.name];
  if (small || (!grain && finish !== "linen")) return material.clone();

  // The glTF imports standard materials. Copy the common fields only, so
  // physical-only settings get Three's defaults rather than undefined values.
  const next = new MeshPhysicalMaterial();
  const defines = next.defines;
  MeshStandardMaterial.prototype.copy.call(next, material);
  next.defines = defines;
  if (grain) {
    next.anisotropy = grain;
    next.anisotropyRotation = Math.PI / 2;
  } else {
    next.sheen = 0.21;
    next.sheenColor.setHex(0xe6d8c2);
    next.sheenRoughness = 0.79;
  }
  return next;
}

// Some static hardware has no UVs at all. Project once per vertex in building
// metres, accounting for Meshopt's per-mesh quantization transform. This keeps
// the original interleaved geometry and avoids a second copy of its GPU buffers.
function projectFittings(next, material, inverse, mesh) {
  const local = inverse.clone().multiply(mesh.matrixWorld);
  const key = material.customProgramCacheKey();
  next.customProgramCacheKey = () => key + "-fittings-v1";
  next.onBeforeCompile = function (shader, renderer) {
    material.onBeforeCompile.call(this, shader, renderer);
    shader.uniforms.bayBuildingFrame = { value: local };
    shader.vertexShader =
      "uniform mat4 bayBuildingFrame;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        `
      vec3 bayP = (bayBuildingFrame * vec4(position, 1.)).xyz;
      vec3 bayN = abs(mat3(bayBuildingFrame) * normal);
      vec2 bayUV = bayN.y >= max(bayN.x, bayN.z)
        ? bayP.xz : vec2(bayN.x > bayN.z ? bayP.z : bayP.x, -bayP.y);
      #undef NORMALMAP_UV
      #define NORMALMAP_UV bayUV
      #undef ROUGHNESSMAP_UV
      #define ROUGHNESSMAP_UV bayUV
      #ifdef USE_MAP
        #undef MAP_UV
        #define MAP_UV bayUV
      #endif
      #include <uv_vertex>`,
      );
  };
}

// Call after groundFloor and filterSurface. Clones with different repeat
// factors share the same texture source and sampler settings on the GPU.
export function finishSurfaces(buildings, maps, small, anisotropy) {
  const originals = [],
    samplers = new Map();
  function sample(key, repeat) {
    const id = key + "/" + repeat;
    if (!samplers.has(id)) {
      const tx = maps[tiles.indexOf(key)].clone();
      tx.colorSpace = key.endsWith("-color") ? SRGBColorSpace : NoColorSpace;
      tx.anisotropy = Math.min(anisotropy, small ? 2 : 4);
      tx.wrapS = tx.wrapT = RepeatWrapping;
      tx.flipY = false;
      tx.repeat.setScalar(repeat);
      tx.needsUpdate = true;
      samplers.set(id, tx);
    }
    return samplers.get(id);
  }
  buildings.forEach((building, index) => {
    const district = islands[index % islands.length].id;
    building.updateWorldMatrix(true, true);
    const inverse = building.matrixWorld.clone().invert();
    building.traverse((mesh) => {
      if (!mesh.isMesh || !mesh.material.isMeshStandardMaterial) return;
      const { material, geometry } = mesh;
      const name = material.name;
      const profile =
        name === "Floor"
          ? floors[district]
          : name === "Glulam" && district === "fieldnotes"
            ? silver
            : surfaces[name];
      if (!profile) return;
      const unwrapped = geometry.hasAttribute("uv");
      if (!unwrapped && small) return;
      const [finish, span, roughness, metalness, strength] = profile;
      const repeat = (unwrapped ? span : 1) / widths[finish];
      const next = layerFinish(material, finish, small);
      // Three's Material.copy deliberately omits shader hooks. In particular
      // the wax highlight must still broaden under grazing light at night.
      next.customProgramCacheKey = material.customProgramCacheKey;
      next.onBeforeCompile = material.onBeforeCompile;
      if (finish !== "brush") next.map = sample(finish + "-color", repeat);
      next.normalMap = sample(finish + "-normal", repeat);
      next.normalScale.set(strength, -strength);
      next.roughnessMap = sample(finish + "-roughness", repeat);
      next.roughness = roughness;
      next.metalnessMap = null;
      next.metalness = metalness;
      if (!unwrapped) projectFittings(next, material, inverse, mesh);
      mesh.material = next;
      originals.push({ mesh, material, next });
    });
  });
  return () => {
    for (const { mesh, material, next } of originals) {
      mesh.material = material;
      next.dispose();
    }
    originals.length = 0;
    samplers.forEach((texture) => texture.dispose());
    samplers.clear();
  };
}
