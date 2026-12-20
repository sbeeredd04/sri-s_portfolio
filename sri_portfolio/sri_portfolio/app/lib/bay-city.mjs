import {
  DynamicDrawUsage,
  MeshLambertMaterial,
  Uint8BufferAttribute,
} from "three";
import { marineLayer } from "./tide-lighting.mjs";

// At map height the vertical tree cards are seen edge-on. Fan out only
// the crowns, keeping their roots and both windings of each plane together.
// The diffuse response follows the top of the canopy in the overhead view.
function aerialCrowns(shader, city) {
  const varying = "varying float overheadCrown;\n";
  shader.vertexShader =
    varying +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      `
    overheadCrown = smoothstep(28.,83.,cameraPosition.y);
    ${city ? "if (uv.x<=.24 || uv.x>=.51) overheadCrown=0.;" : ""}
    if (overheadCrown>0.) {
      vec2 across = normal.xz;
      across *= sign(abs(across.x) > .5 ? across.x : across.y);
      float tip = clamp((.994-uv.y)/.986,0.,1.);
      transformed.xz += across*(1.58*overheadCrown*tip/length(modelMatrix[0].xyz));
    }
    #include <project_vertex>
    `,
    );
  shader.fragmentShader =
    varying +
    shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      `#include <normal_fragment_begin>
    if (overheadCrown>0.) {
      vec3 zenith=mat3(viewMatrix)*vec3(0.,1.,0.);
      normal=normalize(mix(normal,zenith,.82*overheadCrown));
    }`,
    );
  if (!city)
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <alphatest_fragment>",
      `diffuseColor.a*=1.+.29*overheadCrown;
    diffuseColor.rgb*=1.+.43*overheadCrown;
    #include <alphatest_fragment>`,
    );
}

// One opaque distant batch, no point lights or per-frame animation work.
// The fourth color channel stores the fraction of each light left on at night.
export function createCity(water, small, cityScene, coast) {
  const group = cityScene.clone();
  const fabric = new MeshLambertMaterial({
    name: "Embarcadero stone",
    map: coast?.getObjectByName("Embarcadero_stone")?.material.map ?? null,
    vertexColors: true,
  });
  marineLayer(fabric, water.u);
  const fog = fabric.onBeforeCompile;
  fabric.customProgramCacheKey = () => "bay-district-v4";
  fabric.onBeforeCompile = (shader) => {
    fog(shader);
    aerialCrowns(shader, true);
    shader.uniforms.bayDark = water.u.dark;
    shader.uniforms.cypress = {
      value: coast?.getObjectByName("Wooded_ridgelines")?.material.map,
    };
    shader.uniforms.peninsula = {
      value: coast?.getObjectByName("Mainland_waterfront")?.material.map,
    };
    // UV islands select from three already resident maps. Keep the exact
    // UVs of the stone at the joins and leave the downtown batch untextured.
    shader.fragmentShader =
      `uniform sampler2D cypress, peninsula;\n` +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
        if(vMapUv.x>.24 && vMapUv.x<.51){
          vec4 leaf = texture2D(cypress, vec2(4.*(vMapUv.x-.25),vMapUv.y));
          if(leaf.a<.34-.076*overheadCrown) discard;
          diffuseColor.rgb*=leaf.rgb*(1.+.43*overheadCrown);
        } else if(vMapUv.x>.51 && vMapUv.x<.70){
          vec2 land=vec2((vMapUv.x-.52)*1024.+12.,vMapUv.y*192.-112.);
          diffuseColor.rgb*=texture2D(peninsula,land*.098).rgb;
        } else if (vMapUv.y > .01) {
          #include <map_fragment>
        }
       #endif`,
      );
    shader.fragmentShader =
      "uniform float bayDark;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
     #include <color_fragment>
     diffuseColor.a=1.;
     totalEmissiveRadiance+=vColor.a*smoothstep(.02,.86,bayDark)*vec3(1.40,.71,.275);
   `,
      );
  };
  group.traverse((mesh) => {
    if (!mesh.isMesh) return;
    mesh.material = fabric;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
  });
  const masks = group.getObjectByName("Telegraph_Hill")?.userData.masks;
  const restore = Object.entries(masks ?? {}).map(([name, mask]) =>
    clearLots(coast?.getObjectByName(name), mask),
  );
  return {
    group,
    dispose() {
      for (const revert of restore) revert?.();
      group.removeFromParent();
      fabric.dispose();
    },
  };
}

// The renderer repacks indices for visibility culling. Mask by the
// original vertex indices so whole tree cards, cottages and lit windows
// switch together without altering the shared geometry in Original.
function clearLots(mesh, { count, runs }) {
  if (!mesh || count !== mesh.geometry.attributes.position.count) return;
  const base = mesh.material,
    screened = base.clone();
  const occupied = new Uint8Array(count);
  for (let i = 0; i < runs.length; i += 2)
    occupied.fill(1, runs[i], runs[i + 1]);
  const attr = new Uint8BufferAttribute(occupied, 1);
  const geo = mesh.geometry;
  geo.setAttribute("occupiedLot", attr);
  screened.customProgramCacheKey = () =>
    base.customProgramCacheKey() + "|occupied-lots-v3-" + mesh.name;
  screened.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer);
    if (mesh.name === "Wooded_ridgelines") aerialCrowns(shader, false);
    shader.vertexShader =
      "attribute float occupiedLot;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
   #include <project_vertex>
   if(occupiedLot > .5) gl_Position=vec4(2.,2.,2.,1.);
  `,
      );
  };
  mesh.material = screened;
  return () => {
    if (mesh.material === screened) mesh.material = base;
    // The renderer disposes its culling wrapper immediately afterwards.
    // Keep the mask bound there until Three releases the GPU buffer.
    if (
      geo.index?.usage !== DynamicDrawUsage &&
      geo.attributes.occupiedLot === attr
    )
      geo.deleteAttribute("occupiedLot");
    screened.dispose();
  };
}
