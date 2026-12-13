"use client";
import { residentVisits } from "../../lib/resident-visits.mjs";
import PlateResident from "./PlateResident";
import { useQuality } from "./Quality";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Color, DoubleSide, Float32BufferAttribute } from "three";
import { shopWalkGeometry } from "../../lib/shore-workshop-walk.mjs";
import { printCourtReflection } from "./printCourtReflection.mjs";
import { afterHoursGlazing } from "./afterHoursGlazing.mjs";
import { mouldTouchesSlurry, paperVatSurface } from "./paperVatSurface.mjs";
import { sceneryShop } from "../../lib/scenery-paint-site.mjs";
import { paperMill } from "../../lib/paper-maker-site.mjs";
import { sceneryShopSource } from "../../lib/scenic-print-shop-source.mjs";
import { useWorkshopMap } from "./WorkshopStock";
import { paperMillSource } from "../../lib/fieldnotes-paper-mill-source.mjs";

const workshops = {
  scenery: {
    source: sceneryShopSource,
    site: sceneryShop,
    prefix: "Scenery",
    root: "SceneryShop_Root",
    walk: "scenic-forecourt",
    stock: "pier-teal",
    pigments: ["#285b60", "#397d79", "#244446"],
    stone: "#a88058",
  },
  paper: {
    source: paperMillSource,
    site: paperMill,
    prefix: "PaperMill",
    root: "PaperMill_Root",
    walk: "press-shell-walk",
    stock: "press-birch",
    pigments: ["#c2ae93", "#a38a70", "#a48d75", "#766252"],
    stone: "#c6c1b2",
  },
};
function grainFinish(mesh, palette) {
  const source = mesh.geometry;
  const geom = source.clone();
  const pos = geom.getAttribute("position"),
    normal = geom.getAttribute("normal"),
    color = geom.getAttribute("color");
  const uvs = [],
    tints = [],
    swatches = palette.map((hex) => new Color(hex));
  mesh.updateMatrix();
  for (let i = 0; i < pos.count; i++) {
    // Meshopt stores positions in a quantized box with a decoded node scale.
    const x = pos.getX(i) * mesh.scale.x + mesh.position.x,
      y = pos.getY(i) * mesh.scale.y + mesh.position.y,
      z = pos.getZ(i) * mesh.scale.z + mesh.position.z;
    const nx = Math.abs(normal.getX(i)),
      ny = Math.abs(normal.getY(i)),
      nz = Math.abs(normal.getZ(i));
    uvs.push(
      (nx > nz && nx > ny ? z : x) / 1.16,
      (ny > nx && ny > nz ? z : y) / 1.16,
    );
    tints.push(
      swatches.some(
        (s) =>
          Math.abs(s.g / s.r - color.getY(i) / Math.max(.001, color.getX(i))) +
            Math.abs(s.b / s.r - color.getZ(i) / Math.max(.001, color.getX(i))) < .035,
      )
        ? 1
        : 0,
    );
  }
  geom.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geom.setAttribute("stockMask", new Float32BufferAttribute(tints, 1));
  const m = mesh.material.clone();
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float stockMask; varying float vStockMask;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvStockMask=stockMask;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vStockMask;",
      )
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
      vec3 stock=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb *= mix(vec3(1.),vec3(.64)+.93*stock, vStockMask);
      #endif`,
      );
  };
  return { geom, m };
}

export default function WorkingShoreShop({
  kind,
  active,
  operated = false,
  animate,
  night,
  onVisit,
  onOperate,
}) {
  const { source, site, prefix, root, stock, walk, pigments } = workshops[kind];
  const { scene } = useGLTF(source);
  const invalidate = useThree((s) => s.invalidate);
  const model = useMemo(
    () => {
      const copy = scene.getObjectByName(root).clone(true);
      copy.traverse(node => {
        if (node.isMesh) {
          node.castShadow = !(node.material.transparent && node.material.opacity < .65);
          node.receiveShadow = true;
        }
      });
      return copy;
    },
    [scene, root],
  );
  const hardware = useMemo(
    () => ({
      hinge: model.getObjectByName(prefix + "_ToolHinge"),
      ink: model.getObjectByName("Scenery_SecondSail"),
      house: model.getObjectByName(prefix + "_House"),
      lit: model.getObjectByName(prefix + "_PracticalPanels"),
    }),
    [model, prefix],
  );
  const finish = useMemo(
    () => kind === "scenery" ? null : grainFinish(hardware.house, pigments),
    [hardware, pigments, kind],
  );
  const vat=useMemo(()=>{
    const surface=model.getObjectByName("PaperMill_PulpWater");
    return surface ? {surface,...paperVatSurface(surface)} : null;
  },[model]);
  useLayoutEffect(()=>{
    if(!vat)return;
    const previous=vat.surface.material;
    vat.surface.material=vat.material;
    return ()=>{vat.surface.material=previous;vat.material.dispose();};
  },[vat]);
  const shopDaylight = useMemo(() => ({ value: 1 }), []);
  useLayoutEffect(() => {
    shopDaylight.value = night ? 0 : 1;
    invalidate();
  }, [night, shopDaylight, invalidate]);
  useLayoutEffect(() => {
    if (kind !== "scenery") return;
    const pane = model.getObjectByName("Scenery_ClerestoryGlass");
    const original = pane.material;
    const coating = afterHoursGlazing(original, shopDaylight);
    pane.material = coating;
    invalidate();
    return () => {
      pane.material = original;
      coating.dispose();
    };
  }, [kind, model, shopDaylight, invalidate]);
  const glass = useMemo(() => {
    const material = hardware.lit.material.clone();
    if (kind === "scenery") {
      // glTF carries a single emissive factor. The three diffuser colors live
      // in COLOR_0 and must tint emitted as well as reflected light.
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;",
        );
      };
    }
    return material;
  }, [hardware, kind]);
  const lane = useMemo(() => shopWalkGeometry(kind), [kind]);
  const courtShader = useMemo(() => kind === "scenery"
    ? printCourtReflection(model.getObjectByName("Scenery_ProofRoomWalls").material.map) : null, [kind, model]);
  const ink = useMemo(() => {
    if (!hardware.ink) return null;
    const mesh = hardware.ink,
      geo = mesh.geometry;
    geo.computeBoundingBox();
    const m = mesh.material.clone(),
      low = geo.boundingBox.min.y,
      span = geo.boundingBox.max.y - low;
    const coverage = { value: operated ? 1 : 0 };
    m.onBeforeCompile = (shader) => {
      shader.uniforms.coverage = coverage;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying float sailHeight;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nsailHeight=(position.y-(" +
            low +
            "))/" +
            span +
            ";",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying float sailHeight;uniform float coverage;",
        )
        .replace(
          "#include <alphatest_fragment>",
          "#include <alphatest_fragment>\nif(sailHeight>coverage) discard;",
        );
    };
    return { material: m, coverage };
  }, [hardware]);
  useLayoutEffect(() => {
    if (ink) hardware.ink.material = ink.material;
  }, [hardware, ink]);
  useEffect(() => () => ink?.material.dispose(), [ink]);
  const quality = useQuality();
  const concrete = kind === "scenery" ? walk : null;
  const fullSize = Boolean(concrete) && quality.tier === "high";
  const map = useWorkshopMap(kind === "scenery" ? null : stock);
  const paving = useWorkshopMap(walk, "color", fullSize);
  const normal = useWorkshopMap(concrete, "normal", fullSize);
  const finishMap = useWorkshopMap(concrete, "arm", fullSize);
  useLayoutEffect(() => {
    if (finish) {
      hardware.house.geometry = finish.geom;
      hardware.house.material = finish.m;
      finish.m.map = map;
      finish.m.needsUpdate = true;
    }
    hardware.lit.material = glass;
    glass.emissiveIntensity = kind === "scenery" ? (night ? 4.6 : 2.4) : (night ? .92 : .11);
    invalidate();
  }, [hardware, finish, map, glass, night, kind, invalidate]);
  useEffect(
    () => () => {
      lane.dispose();
      finish?.geom.dispose();
      finish?.m.dispose();
      glass.dispose();
    },
    [lane, finish, glass],
  );
  const progress = useRef(operated ? 1 : 0),
    prior = useRef(operated);
  function pose(t) {
    if (kind === "scenery") {
      hardware.hinge.rotation.z = 0.58 * Math.sin(Math.PI * t);
      hardware.ink.visible = t > 0.002;
      ink.coverage.value = t;
    } else hardware.hinge.rotation.x = 0.11 - 0.81 * t;
  }
  useLayoutEffect(() => {
    if (prior.current !== operated && !animate)
      progress.current = operated ? 1 : 0;
    prior.current = operated;
    pose(progress.current);
    invalidate();
  }, [model, operated, animate, invalidate]);
  useFrame((_, dt) => {
    if (!animate) return;
    if(vat && vat.wake.value<2){
      vat.wake.value=Math.min(2,vat.wake.value+Math.min(.06,dt));
      invalidate();
    }
    const goal = operated ? 1 : 0;
    const t = progress.current;
    if (t === goal) return;
    progress.current =
      goal > t
        ? Math.min(1, t + Math.min(0.06, dt) / 1.35)
        : Math.max(0, t - Math.min(0.06, dt) / 1.35);
    if(vat && mouldTouchesSlurry(t)!==mouldTouchesSlurry(progress.current))vat.wake.value=0;
    pose(progress.current);
    invalidate();
  });
  const pick = (e) => {
    if (e.delta > 4) return;
    e.stopPropagation();
    if (active) {
      onOperate?.();
      document
        .getElementById(kind === "paper" ? "paper-lift" : "scenery-paint")
        ?.focus({ preventScroll: true });
    } else onVisit?.();
  };
  return (
    <>
      <mesh name={prefix + "_EntryWalk"} geometry={lane} receiveShadow>
        <meshStandardMaterial
          side={DoubleSide}
          vertexColors
          map={paving}
          normalMap={normal}
          roughnessMap={finishMap}
          aoMap={finishMap}
          roughness={concrete ? .33 : .9}
          {...(courtShader ? {onBeforeCompile: courtShader} : {})}
        />
      </mesh>
      <group
        position={site.position}
        rotation={[0, site.yaw, 0]}
        onClick={pick}
      >
        <primitive object={model} />
        <PlateResident district={kind === "paper" ? "fieldnotes" : "after-hours"}
          number={kind === "paper" ? 10 : 13} detailed={active} hideForearms hideTool
          position={kind === "paper" ? residentVisits["meet-papermaker"].feet : [.53, .143, -.065]}
          rotation={[0, kind === "paper" ? residentVisits["meet-papermaker"].facing : -.90, 0]}
          streamDistance={38} nearDistance={8} />
      </group>
    </>
  );
}
