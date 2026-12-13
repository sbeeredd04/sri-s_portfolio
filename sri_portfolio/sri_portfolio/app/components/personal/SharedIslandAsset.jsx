"use client";
import useIslandPaving from "./useIslandPaving";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Vector3 } from "three";
import { prepareIslandDistanceVariants, selectIslandDistanceVariants } from "../../lib/island-distance-variants.mjs";

export function lightVertexPalette(material) {
  material.emissive.set("#ffffff");
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;");
  };
  material.customProgramCacheKey = () => "listening-gallery-fixtures";
}

function homeStreetLampMaterial(original) {
  const material = original.clone();
  material.name = "Home_PromenadeLensPalette";
  material.emissive.set("#ffbb78");
  // The decoded lamp mesh batches dark metal and warm lens glass. Its
  // linear red channel separates the lens palette from the graphite.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n totalEmissiveRadiance *= step(0.7, vColor.r);",
    );
  };
  material.customProgramCacheKey = () => "home-promenade-lens-v1";
  return material;
}

export default function SharedIslandAsset({
  source,
  children,
  onClick,
  onPointerMove,
  onPointerOut,
  configure,
  batchStaticMeshes,
  night = false,
  pavingDistrict,
  detailVisibility,
  distanceVariants,
  nearDistance = false,
  restoreDistance = 18,
}) {
  const { scene } = useGLTF(source);
  const invalidate = useThree((state) => state.invalidate);
  const asset = useMemo(() => {
    const root = scene.clone(true),
      materials = new Map(),
      configured = new Set();
    const prepare = (original) => {
      if (materials.has(original)) return materials.get(original);
      const m = original.clone();
      m.envMapIntensity = 0.45;
      if (/glass|glaz/i.test(m.name)) {
        m.transmission = 0;
        m.transparent = true;
        m.opacity = m.name === "AfterHours_LowReflectionGlass" ? 0.18 : 0.27;
        m.depthWrite = false;
        m.roughness = 0.2;
      }
      if (m.name === "AfterHours_ArchiveRibbon") {
        lightVertexPalette(m);
      }
      materials.set(original, m);
      return m;
    };
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material)
        ? o.material.map(prepare)
        : prepare(o.material);
      o.castShadow = !/glaz|glass|water/i.test(o.name);
      o.receiveShadow = true;
      configure?.(o);
      if (o.name === "Home_HarborPromenadeLamps") {
        o.material = homeStreetLampMaterial(o.material);
      }
      for (const material of [o.material].flat()) configured.add(material);
    });
    return {
      root,
      materials: [...new Set([...materials.values(), ...configured])],
      geometries: batchStaticMeshes?.(root) ?? [],
      variants: distanceVariants ? prepareIslandDistanceVariants(root, distanceVariants) : [],
      localCamera: new Vector3(),
    };
  }, [scene, configure, batchStaticMeshes, distanceVariants]);
  useIslandPaving(asset.root, pavingDistrict);
  useLayoutEffect(() => {
    if (!detailVisibility) return;
    for (const [name, visible] of Object.entries(detailVisibility)) {
      const mesh = asset.root.getObjectByName(name);
      if (mesh) mesh.visible = visible;
    }
    invalidate();
  }, [asset, detailVisibility, invalidate]);
  useLayoutEffect(() => {
    if (asset.variants.length) invalidate();
  }, [asset, nearDistance, invalidate]);
  useEffect(() => () => {
    asset.materials.forEach((material) => material.dispose());
    asset.geometries.forEach((geometry) => geometry.dispose());
  }, [asset]);
  useFrame(({ camera }) => {
    if (asset.variants.length) {
      selectIslandDistanceVariants(asset.root, asset.variants, camera.position,
        nearDistance, restoreDistance, asset.localCamera);
    }
    for (const material of asset.materials) {
      if (material.name === "Home_PromenadeLensPalette") {
        material.emissiveIntensity = night ? 1.55 : 0;
      } else if (material.name === "AfterHours_ArchiveRibbon") {
        material.emissiveIntensity = night ? 2.5 : .46;
      } else if (/AmberEave/i.test(material.name)) {
        material.emissive.set("#ffb65b");
        material.emissiveIntensity = night ? 2.3 : 0.18;
      }
    }
  });
  return (<>
    <primitive
      object={asset.root}
      {...{ onClick, onPointerMove, onPointerOut }}
    />
    {children?.(asset.root)}
  </>);
}
