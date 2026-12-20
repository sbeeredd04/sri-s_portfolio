import {
  DynamicDrawUsage,
  MeshLambertMaterial,
  Uint8BufferAttribute,
} from "three";
import { marineLayer } from "./tide-lighting.mjs";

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
  fabric.customProgramCacheKey = () => "bay-district-v2";
  fabric.onBeforeCompile = (shader) => {
    fog(shader);
    shader.uniforms.bayDark = water.u.dark;
    // Only the two quay returns have nonzero UVs. Reuse the coast texture
    // without tinting the skyline or submitting another draw.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#ifdef USE_MAP
        if (vMapUv.y > .01) {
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
  const release = clearLots(
    coast,
    group.getObjectByName("Telegraph_Hill")?.userData,
  );
  return {
    group,
    dispose() {
      release?.();
      group.removeFromParent();
      fabric.dispose();
    },
  };
}

// The renderer repacks the woodland index buffer when the camera moves.
// The bake records whole cards by vertex index so culling stays untouched.
// Only Studio's material reads the mask. Switching to Original restores the
// original card shader through the same material bindings as the terrain.
function clearLots(coast, survey) {
  const woods = coast?.getObjectByName("Wooded_ridgelines");
  if (
    !woods ||
    survey?.treeVertices !== woods.geometry.attributes.position.count
  )
    return;
  const base = woods.material;
  const screened = base.clone();
  const occupied = new Uint8Array(survey.treeVertices);
  for (const index of survey.vacate) occupied[index] = 1;
  const attr = new Uint8BufferAttribute(occupied, 1);
  const geo = woods.geometry;
  geo.setAttribute("occupiedLot", attr);
  screened.customProgramCacheKey = () =>
    base.customProgramCacheKey() + "|occupied-lots-v1";
  screened.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer);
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
  woods.material = screened;
  return () => {
    if (woods.material === screened) woods.material = base;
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
