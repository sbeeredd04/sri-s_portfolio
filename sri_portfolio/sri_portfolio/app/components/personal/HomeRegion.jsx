"use client";
import { finishHomeOak, useHomeOakLeaves } from "./homeOakMaterial.mjs";
import { bluffSurfaceShader } from "../../lib/home-bluff-material.mjs";
import { junctionIndicatorFunctions } from "../../lib/home-east-indicator.mjs";
import { tableTurnSeconds } from "../../lib/home-east-junction.mjs";
import { Suspense, useRef, useCallback, useLayoutEffect, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, Object3D, Vector3 } from "three";
import { dressHomeWaterfront, usePhotoSillFinish } from "./homeWaterfrontMaterials.mjs";
import HarborRadar from "./HarborRadar";
import SharedIslandAsset from "./SharedIslandAsset";
import HomeDispatch from "./HomeDispatch";
import HomeTransitLantern from "./HomeTransitLantern";
import {finishTransitDeck} from "../../lib/home-transit-lantern.mjs";
import HomeWindingHouse from "./HomeWindingHouse";
import HomeSummitHouse from "./HomeSummitHouse";
import { Workspace } from "./BiomeScenes";
import { apartmentPoint, APARTMENT_YAW } from "../../lib/studio-layout.mjs";
import { homePedestrians } from "../../lib/home-waterfront.mjs";
import { homeHouseSightline } from "../../lib/home-house-sightlines.mjs";
import { homeSite } from "../../lib/home-site.mjs";
import { workshopWalkEnd } from "../../lib/street-view.mjs";
import { clockHandRadians } from "../../lib/sf-landmarks.mjs";
import { worldPoint } from "../../lib/world-layout.mjs";
import PreparedGroup from "./PreparedGroup";
import SoftHuman from "./SoftHuman";
import { useHomeCameraOcclusion } from "./CameraOcclusion";
import HomePrintmaker from "./HomePrintmaker";
import PhotoPickup from "./PhotoPickup";
import HomeRoomFixtures from "./HomeRoomFixtures";
import { useQuality } from "./Quality";
import { batchCableHomeCoast } from "../../lib/cable-coast-batches.mjs";
import { batchPierWindows } from "../../lib/pier-skyline.mjs";
import { batchRidgePlanting } from "../../lib/home-ridge-planting.mjs";
import { batchHomeOaks } from "../../lib/home-oak-batches.mjs";

// Retain the tree crowns, shrubs and terrain colour from across the bay.
// The small flower heads and leaf mats matter once the visitor is on Home.
const groundPlanting = { Home_FlowerDrifts: true, Home_SlopeLeafMats: true };
const ridgePlanting = {...groundPlanting,Home_BranchedShrubs_Distant:false,Home_CoastalUnderstory_Distant:false};
const hiddenDeskPlanting = {Home_FlowerDrifts:false,Home_SlopeLeafMats:false,Home_BranchedShrubs:false,Home_CoastalUnderstory:false,Home_BranchedShrubs_Distant:false,Home_CoastalUnderstory_Distant:false};
const aerialPlanting = { Home_FlowerDrifts: true, Home_SlopeLeafMats: false };
const distantPlanting = { Home_FlowerDrifts: false, Home_SlopeLeafMats: false };
// From the fixed wide plate, the summit's walls hide its interior furnishings.
// Keep the shell, roof, planted shore and window lights in the exposure.
const streetAddresses = Array.from({length:15},(_,i)=>i+1);
const districtVisible = Object.fromEntries(streetAddresses.map(i => [`Rowhouse_${String(i).padStart(2,"0")}_Root`,true]));
const fullSummit = {...districtVisible,Summit_Root:true,Summit_CraftAndInteriors:true};
const plateSummit = {...fullSummit,Summit_CraftAndInteriors:false};
// From these two fixed public treads, the car house and controller block
// screen the entire back row. The lower ramp still sees the western street.
const junctionFront = {...fullSummit,Summit_Root:false,
  ...Object.fromEntries(streetAddresses.filter(i=>i>=10).map(i=>[`Rowhouse_${i}_Root`,false]))};
const junctionInside = {...junctionFront,...Object.fromEntries(streetAddresses.filter(i=>i<=6).map(i=>[`Rowhouse_${String(i).padStart(2,"0")}_Root`,false]))};
const ridgeTrail = {...fullSummit,...Object.fromEntries(Object.keys(districtVisible).map(key=>[key,false]))};
const homePlantingVariants = ["Home_BranchedShrubs", "Home_CoastalUnderstory"]
  .map((name) => [name, `${name}_Distant`]);

// Clone per house: an occupied window must not illuminate every mesh that
// happens to share the export's glass palette. Balcony glass remains unlit.
function tuneHouseGlazing(mesh, night) {
  if (!/glazing/i.test(mesh.name)) return;
  const number = Number(mesh.name.match(/Rowhouse_(\d+)/)?.[1] || 0);
  const summit = mesh.name.startsWith("Summit_");
  const occupied = summit || number % 5 !== 3;
  const annex = [4, 6, 7].includes(number);
  mesh.updateMatrix();
  mesh.material = [mesh.material].flat().map((source) => {
    const material = source.clone();
    material.color.set(night ? "#657d83" : "#627e7f");
    // Thin clear summit glazing preserves the real bay view from the desk.
    // Warm rooms are supplied by interior practicals, not a glowing glass veil.
    material.envMapIntensity = summit ? .035 : .12;
    material.opacity = summit ? (night ? .065 : .09) : night && occupied ? .42 : .28;
    material.emissive.set(number === 9 ? "#58bcc7" : number % 3 === 0 ? "#efa05c" : "#ffc284");
    material.emissiveIntensity = night && occupied && !summit ? .78 : 0;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uHomePaneMatrix = { value: mesh.matrix.clone() };
      shader.vertexShader = "uniform mat4 uHomePaneMatrix; varying vec3 vHomePane;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", `
          #include <begin_vertex>
          vHomePane = (uHomePaneMatrix * vec4(position, 1.)).xyz;
        `);
      shader.fragmentShader = "varying vec3 vHomePane;\n" +
        shader.fragmentShader.replace("#include <emissivemap_fragment>", `
          #include <emissivemap_fragment>
          ${summit ? `
            float facade = min(abs(vHomePane.z-4.8), min(abs(vHomePane.z-3.),abs(vHomePane.z-2.1)));
            float pane = 1.-step(.035,facade);
          ` : `
            float pane = 1.-step(6.85,vHomePane.z);
            float storey = floor(max(0.,vHomePane.y-1.02)/2.66);
            pane *= step(.5,mod(storey+${(number * 3) % 4}.0,4.));
          `}
          totalEmissiveRadiance *= pane;
          ${number === 5 ? `
            // Keep the bay clear enough to see the work inside, at any hour.
            float workshopPane = step(6.04, vHomePane.z)
              * step(1.5, vHomePane.y) * (1. - step(3.3, vHomePane.y));
            totalEmissiveRadiance *= 1. - workshopPane;
            diffuseColor.a *= mix(1., .22, workshopPane);
          ` : "" }
          ${number === 9 ? `totalEmissiveRadiance = vec3(.07,.37,.46) * step(6.4,vHomePane.y) * ${night ? "1.3" : ".16"};` : ""}
          ${annex ? `
            float bayGlass = step(6.08,vHomePane.z) * (1. - step(3.13,vHomePane.y));
            totalEmissiveRadiance *= 1. - bayGlass;
            diffuseColor.a *= mix(1., .34, bayGlass);
          ` : ""}

        `);
    };
    material.customProgramCacheKey = () => `home-windows-${summit ? "summit" : number}-v3`;
    return material;
  });
  if (mesh.material.length === 1) mesh.material = mesh.material[0];
}

function lightRetrofitSignals(mesh, night, daylight) {
  const house = /^Rowhouse_(\d{2})_Shell$/.exec(mesh.name);
  const width = mesh.parent?.userData.width;
  if (!house || !Number.isFinite(width)) return;
  const index = Number(house[1]);
  const material = mesh.material.clone();
  const civic = [3, 4, 6, 7, 8, 12].includes(index);
  mesh.updateMatrix();
  material.onBeforeCompile = (shader) => {
    const fixture = homeSite.anchors[`Home_Annex_${house[1]}_Worklight`];
    shader.uniforms.uAnnexLamp = { value: fixture
      ? new Vector3(...fixture).sub(mesh.parent.position)
      : new Vector3() };
    shader.uniforms.uAnnexStrength = { value: fixture ? .31 + (1 - daylight) * .54 : 0 };
    shader.uniforms.uSignalColor = { value: new Color("#70c5c7") };
    shader.uniforms.uSignalStrength = { value: night ? 2.2 : civic ? 0.16 + (1 - daylight) * 1.2 : 0.12 };
    shader.uniforms.uWorkshopLamp = { value: index === 5 ? (night ? 1 : Math.min(1,(1-daylight)*1.8)) : 0 };
    shader.uniforms.uMachineShop = { value: index === 6 ? (night ? 1 : Math.min(1,(1-daylight)*1.8)) : 0 };
    shader.uniforms.uExchangeWindowColor = { value: new Color("#b98452") };
    shader.uniforms.uExchangeDialColor = { value: new Color("#e4d9ba") };
    shader.uniforms.uExchangeWindowStrength = { value: civic ? 0.18 + (1 - daylight) * 1.1 : 0 };
    shader.uniforms.uStoopTransform = { value: mesh.matrix.clone() };
    shader.uniforms.uDoorX = { value: (index % 2 ? 1 : -1) * width * .32 };
    shader.uniforms.uStoopColor = { value: new Color(index % 3 === 0 ? "#e8af77" : "#6bc4c5") };
    shader.uniforms.uStoopStrength = { value: night ? 0.48 : 0 };
    shader.vertexShader = `uniform mat4 uStoopTransform;
      varying vec3 vStoopMetres;
      ${shader.vertexShader}`.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      vStoopMetres = (uStoopTransform * vec4(position, 1.)).xyz;
    `);
    shader.fragmentShader = `uniform vec3 uAnnexLamp;
      uniform float uAnnexStrength;
      uniform vec3 uSignalColor;
      uniform float uSignalStrength;
      uniform float uWorkshopLamp, uMachineShop;
      uniform vec3 uExchangeWindowColor;
      uniform vec3 uExchangeDialColor;
      uniform float uExchangeWindowStrength;
      uniform vec3 uStoopColor;
      uniform float uStoopStrength;
      uniform float uDoorX;
      varying vec3 vStoopMetres;
      ${shader.fragmentShader}`.replace("#include <emissivemap_fragment>", `
      #include <emissivemap_fragment>
      float signal = 1. - smoothstep(.018, .035, distance(vColor.rgb, uSignalColor));
      float isDoorFixture = 1. - step(.16, abs(vStoopMetres.y - 3.48));
      totalEmissiveRadiance += mix(uSignalColor, uStoopColor, isDoorFixture) * uSignalStrength * signal;
      // Only the transit signal lenses, inset warm panes and the porcelain
      // dial receive light. Masonry and the shadowing brackets remain matte.
      float windowTint = 1. - smoothstep(.008, .022, distance(vColor.rgb, uExchangeWindowColor));
      float dialTint = 1. - smoothstep(.008, .022, distance(vColor.rgb, uExchangeDialColor));
      totalEmissiveRadiance += uExchangeWindowColor * uExchangeWindowStrength * windowTint;
      totalEmissiveRadiance += vec3(.56,.38,.18) * uExchangeWindowStrength * dialTint * .66;
      vec3 workBayOffset = vStoopMetres - uAnnexLamp;
      float workBayPool = 1. - smoothstep(.18,1.78,length(workBayOffset * vec3(.82,1.,1.34)));
      workBayPool *= step(6.11,vStoopMetres.z) * (1. - step(7.57,vStoopMetres.z))
        * (1. - step(.04,workBayOffset.y));
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.,.58,.27) * workBayPool * uAnnexStrength;
      // Warm pool from the modeled lamp, bounded to the workshop interior.
      vec3 fromLamp = vStoopMetres - vec3(-.52, 2.56, 4.92);
      float workLight = 1. - smoothstep(.09, 1.15, length(fromLamp * vec3(1., 1.25, 1.4)));
      workLight *= step(3.7, vStoopMetres.z) * (1. - step(5.72, vStoopMetres.z));
      totalEmissiveRadiance += vec3(.74, .36, .13) * uWorkshopLamp * workLight;
      // Inside No. 5 the upper work ledge and its copper-shaded lamp were
      // already modelled. The lamp lights the real shelf, paper and back wall.
      vec3 bench = vStoopMetres-vec3(.17,5.05,5.16);
      float roomReach=exp(-dot(bench*vec3(.63,.75,.55),bench*vec3(.63,.75,.55)));
      float interior=step(3.37,vStoopMetres.z)*(1.-step(5.77,vStoopMetres.z))*step(3.68,vStoopMetres.y);
      float hotShade=1.-smoothstep(.045,.20,length(bench*vec3(.62,2.3,.76)));
      totalEmissiveRadiance+=uWorkshopLamp*interior*(vec3(.98,.41,.11)*roomReach
        *(.40+diffuseColor.rgb)+vec3(1.74,.82,.30)*hotShade);
      // The No. 6 machine-shop pendant is in its surveyed annex. Gentle
      // reflected light reveals the bench and rear wall behind the sash.
      vec3 offset=workBayOffset*vec3(.50,.65,.40);
      float insideShop=step(3.38,vStoopMetres.z)*(1.-step(8.20,vStoopMetres.z))*
        step(-.82,vStoopMetres.x)*(1.-step(4.01,vStoopMetres.x))*step(1.01,vStoopMetres.y)*(1.-step(3.13,vStoopMetres.y));
      float reflection=exp(-dot(offset,offset)*.72);
      totalEmissiveRadiance+=uMachineShop*insideShop*reflection*vec3(1.22,.47,.13)*(.40+diffuseColor.rgb);
      // Baked spill beneath the hood. Clip it to the exterior recess and
      // first stair run so the glow stays attached to a real light source.
      float belowHood = 3.48 - vStoopMetres.y;
      float doorFalloff = 1. - smoothstep(.34, .64 + max(0., belowHood) * .08,
        abs(vStoopMetres.x - uDoorX));
      float zFalloff = smoothstep(5.62, 5.85, vStoopMetres.z)
        * (1. - smoothstep(7., 8.95, vStoopMetres.z));
      float vertical = smoothstep(0., .22, belowHood)
        * (1. - smoothstep(.32, 3.24, belowHood));
      totalEmissiveRadiance += uStoopColor * uStoopStrength * doorFalloff * zFalloff * vertical;
    `);
  };
  material.customProgramCacheKey = () => "home-retrofit-signal-v7";
  mesh.material = material;
}

function dressJunction(mesh, night, indicator) {
  const hall = mesh.name === "Rowhouse_09_Shell";
  if (!hall && mesh.name !== "East_Junction_Carriage") return;
  const material = hall ? mesh.material : mesh.material.clone();
  const previous = material.onBeforeCompile;
  mesh.updateMatrix();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material,shader,renderer);
    shader.uniforms.uJunctionLocal = { value:mesh.matrix.clone() };
    if (hall) {
      shader.uniforms.uJunctionYaw = indicator.yaw;
      shader.uniforms.uJunctionDrive = indicator.drive;
    }
    shader.uniforms.uJunctionFinish = { value:new Color(hall ? "#b6b2a4" : "#aa5645") };
    shader.uniforms.uJunctionLight = { value:new Color("#74d9d1") };
    shader.uniforms.uJunctionAmber = { value:new Color("#ffb547") };
    shader.uniforms.uJunctionDusk = { value:night ? 1 : 0 };
    shader.vertexShader = `varying vec3 vJunctionLocal;
      uniform mat4 uJunctionLocal;
      ${shader.vertexShader}`.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      vJunctionLocal = (uJunctionLocal * vec4(position,1.)).xyz;`);
    shader.fragmentShader = `varying vec3 vJunctionLocal;
      uniform vec3 uJunctionFinish, uJunctionLight, uJunctionAmber;
      uniform float uJunctionDusk;
      ${hall ? junctionIndicatorFunctions : ""}
      ${shader.fragmentShader}`.replace("#include <color_fragment>", `
      #include <color_fragment>
      float finish = 1.-smoothstep(.01,.04,distance(vColor.rgb,uJunctionFinish));
      ${hall ? `
        // Each 26 cm running-bond brick is measured in the actual wall plane.
        vec2 bond = vec2(abs(vJunctionLocal.x)>4.05 ? vJunctionLocal.z : vJunctionLocal.x,
          vJunctionLocal.y) / vec2(.26,.091);
        bond.x += mod(floor(bond.y),2.)*.5;
        vec2 edge = .5-abs(fract(bond)-.5);
        vec2 joint = smoothstep(vec2(.008),max(fwidth(bond)*.75,vec2(.035)),edge);
        float pigment = fract(sin(dot(floor(bond),vec2(12.9898,78.233)))*4328.27);
        float resolvable = 1.-smoothstep(.28,.78,max(fwidth(bond.x),fwidth(bond.y)));
        float mortar = (1.-joint.x*joint.y)*resolvable;
        diffuseColor.rgb *= 1.-finish*(.07*pigment*resolvable+.23*mortar);
      ` : `
        // Quarter-sawn panels are separate geometry. The varnish grain follows the car along its side.
        float grain = sin(vJunctionLocal.z*18. + 1.6*sin(vJunctionLocal.y*68.));
        diffuseColor.rgb *= 1.-finish*(.025+.022*grain);
      `}
      `).replace("#include <emissivemap_fragment>", `
      #include <emissivemap_fragment>
      float lens = 1.-smoothstep(.013,.032,distance(vColor.rgb,uJunctionLight));
      float lamp = 1.-smoothstep(.013,.032,distance(vColor.rgb,uJunctionAmber));
      totalEmissiveRadiance += uJunctionLight*lens*(.18+1.75*uJunctionDusk)
        + uJunctionAmber*lamp*(.14+2.6*uJunctionDusk);
      ${hall ? `
        // The screen has its own planar face inside the stepped copper lip.
        // Keep the permanent screen-printed legends and mounting bolts untouched.
        if (abs(vJunctionLocal.x-4.51) < .0035 && abs(vJunctionLocal.z-2.43)<1.095 &&
            abs(vJunctionLocal.y-3.93)<.512) {
          vec3 ink=junctionDiagram(vec2(2.43-vJunctionLocal.z,vJunctionLocal.y-3.93));
          totalEmissiveRadiance += ink*(.99+.25*uJunctionDusk);
        }
        // The mounted crane lights wash the rear inspection wall and the old copper jambs.
        vec2 local = vJunctionLocal.xy - vec2(0.,4.85);
        float wash = exp(-dot(local*vec2(.29,.75),local*vec2(.29,.75)))
          * (1.-smoothstep(.07,1.67,abs(vJunctionLocal.z+5.75)));
        totalEmissiveRadiance += diffuseColor.rgb*vec3(.72,.39,.18)*uJunctionDusk*wash;
      ` : ""}
      `);
  };
  material.customProgramCacheKey = () => hall ? "home-east-carhouse-instrument-v2" : "home-east-car-varnish-v1";
  mesh.material = material;
}

const homeOrigin = worldPoint("studio", [0, 0, 0]);

function dressRetrofitPavement(mesh) {
  const material = mesh.material.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHomeOrigin = { value: homeOrigin };
    shader.vertexShader = `uniform vec3 uHomeOrigin;
      varying vec2 vPromenade;
      ${shader.vertexShader}`.replace("#include <project_vertex>", `
      vPromenade = ((modelMatrix * vec4(transformed, 1.)).xyz - uHomeOrigin).xz;
      #include <project_vertex>
    `);
    shader.fragmentShader = `varying vec2 vPromenade;
      ${shader.fragmentShader}`
      .replace("#include <color_fragment>", `
      #include <color_fragment>
      // Keep the stone shoulders and end junctions of the promenade.
      float block = step(-51., vPromenade.x) * (1. - step(46., vPromenade.x));
      float roadEdge = abs(vPromenade.y - 44.3);
      float edgeAA = max(fwidth(roadEdge), .03);
      float asphalt = block * (1. - smoothstep(2.85-edgeAA, 2.85+edgeAA, roadEdge));
      vec2 surface = vPromenade * vec2(.63, 1.18);
      float drainage = sin(surface.x + sin(surface.y * 1.7))
        + .6 * cos(surface.y - surface.x * .71);
      float gutter = smoothstep(1.9, 2.55, roadEdge);
      float wet = smoothstep(.15, 1.12, drainage + .36 * gutter) * asphalt;
      float grain = sin(vPromenade.x * 105. + sin(vPromenade.y * 68.))
        * cos(vPromenade.y * 91.);
      float footprint = max(length(dFdx(vPromenade)), length(dFdy(vPromenade)));
      vec3 aggregate = vec3(.105, .119, .130) * (1. + .16 * grain
        * (1. - smoothstep(.012, .06, footprint)));
      diffuseColor.rgb = mix(diffuseColor.rgb, aggregate, asphalt * .9);
      diffuseColor.rgb *= 1. - wet * .18;
    `).replace("#include <roughnessmap_fragment>", `
      #include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, .26, wet * .82);
    `);
  };
  material.customProgramCacheKey = () => "home-retrofit-pavement-v2";
  mesh.material = material;
}

const homeGroundOrigin = worldPoint("studio", [0,0,0]);

function dressHomeSurface(mesh) {
  if (mesh.name === "Home_HarborPromenade") {
    dressRetrofitPavement(mesh);
    return;
  }
  if (mesh.name !== "Home_ContinuousHill" && mesh.parent?.name !== "Home_ContinuousHill") return;
  const material = mesh.material.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHomeGroundOrigin = { value: homeGroundOrigin };
    shader.vertexShader = "varying vec3 vHomeGround;\n" +
      shader.vertexShader.replace("#include <project_vertex>", `
        vHomeGround = (modelMatrix * vec4(transformed, 1.)).xyz;
        #include <project_vertex>
      `);
    shader.fragmentShader = "uniform vec3 uHomeGroundOrigin;\nvarying vec3 vHomeGround;\n" + bluffSurfaceShader +
      shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        diffuseColor.rgb = homeBluffFinish(diffuseColor.rgb, vHomeGround-uHomeGroundOrigin);
        vec2 soil = vHomeGround.xz;
        float field = sin(soil.x*.68 + sin(soil.y*.5)*1.6)*cos(soil.y*.43);
        float footprint = max(length(dFdx(soil)), length(dFdy(soil)));
        float grain = sin(soil.x*32. + sin(soil.y*23.))*sin(soil.y*37. + soil.x*14.);
        diffuseColor.rgb *= 1. + .092*field + .048*grain*(1.-smoothstep(.018,.12,footprint));
      `);
  };
  material.customProgramCacheKey = () => "home-bluff-v2";
  mesh.material = material;
}

function Beacon({ animate, night }) {
  const light = useRef(),
    phase = useRef(0);
  useFrame((_, dt) => {
    if (animate) phase.current += Math.min(0.05, dt);
    light.current.emissiveIntensity = night
      ? 1.65 + Math.sin(phase.current * 1.55) * 0.55
      : 0.28;
  });
  return (
    <mesh position={homeSite.anchors.Summit_BeaconAnchor} raycast={() => null}>
      <cylinderGeometry args={[0.28, 0.28, 0.48, 8]} />
      <meshStandardMaterial ref={light} color="#d4a364" emissive="#ffad47" />
    </mesh>
  );
}

function PromenadeWalker({ animate, lane, phase, color }) {
  const group = useRef(null);
  const elapsed = useRef(phase);
  const motion = useRef({ speed: 0 });
  useFrame((_, delta) => {
    if (!group.current) return;
    if (animate) elapsed.current += Math.min(delta, .05);
    const t = elapsed.current * .0625;
    const dx = homePedestrians.rangeX * .0625 * Math.cos(t);
    const dz = -homePedestrians.rangeZ * .0625 * Math.sin(t);
    motion.current.speed = animate ? Math.hypot(dx, dz) : 0;
    group.current.position.set(homePedestrians.centerX + homePedestrians.rangeX * Math.sin(t),
      homePedestrians.ground, lane + homePedestrians.rangeZ * Math.cos(t));
    group.current.rotation.y = Math.atan2(dx, dz);
  });
  return (
    <group ref={group} position={[homePedestrians.centerX, homePedestrians.ground, lane]}>
      <SoftHuman animate={animate} motion={motion} color={color} />
    </group>
  );
}
function HomeExchangeClock({ iso }) {
  const hands = useRef(null);
  const invalidate = useThree((state) => state.invalidate);
  const anchor = homeSite.anchors.Home_ExchangeClockAnchor;
  useLayoutEffect(() => {
    if (!hands.current) return;
    const { hour, minute } = clockHandRadians(iso ? new Date(iso) : new Date());
    const pose = new Object3D();
    [[hour,.59,.083],[minute,.87,.052]].forEach(([angle,length,width],index) => {
      pose.position.set(-Math.sin(angle)*length*.36,Math.cos(angle)*length*.36,index*.019);
      pose.rotation.z=angle;
      pose.scale.set(width,length,.024);
      pose.updateMatrix();
      hands.current.setMatrixAt(index,pose.matrix);
    });
    hands.current.instanceMatrix.needsUpdate=true;
    hands.current.computeBoundingSphere();
    invalidate();
  }, [iso,invalidate]);
  if (!anchor) return null;
  return <instancedMesh ref={hands} args={[undefined, undefined, 2]} position={anchor} raycast={() => null}>
    <boxGeometry args={[1,1,1]} />
    <meshStandardMaterial color="#26343a" roughness={0.6} metalness={0.22} />
  </instancedMesh>;
}

export default function HomeRegion({
  animate,
  night,
  clockIso,
  daylight=0,
  visited,
  furnished,
  radar,
  water,
  atRadar, atSummitEntrance, atHouseRoom,
  photoPaper, onPickup, atPrintWindow, dispatchPhase, onDelivered, sailPull, onSailDone, onSailPull, turntable, onTurntableDone, onTurntable, atEastTable, atEastLanding, atSailLoft, atCableWindow, loftMotion,
  lowCableView, lowRidgeView, lowLaunchView=false, batchShoreWindows=false,
  viewedFromPier = false,
  viewedFromPlate = false,
  detailed,
  reset,
  onScreenClick,
  onStopSelect,
  onCue,
  onHover,
}) {
  const { tier } = useQuality();
  const configureOcclusion = useHomeCameraOcclusion(visited && detailed, atSummitEntrance);
  const exchangeDaylight = Math.round(daylight * 4) / 4;
  const eastLow = tier === "low" && (atEastLanding || atEastTable);
  const ridgeClose = lowRidgeView === "winding-house";
  const ridgeOverview = lowRidgeView === "overview";
  const [houseFrame,setHouseFrame]=useState(null);
  const lastHouseFrame=useRef(null);
  useFrame(({camera})=>{
    const current=tier==="low" && (atSummitEntrance || atHouseRoom) ? homeHouseSightline(camera) : null;
    if(current!==lastHouseFrame.current){lastHouseFrame.current=current;setHouseFrame(current);}
  });
  const porchFrame=atSummitEntrance && houseFrame==="porch";
  const deskFrame=atHouseRoom && houseFrame==="desk";
  const hideDock=porchFrame || deskFrame;
  const architectureVisibility = ridgeClose || porchFrame ? ridgeTrail : eastLow ? atEastTable ? junctionInside : junctionFront : viewedFromPlate ? plateSummit : fullSummit;
  const nearbyPlanting = detailed || tier !== "low" ? groundPlanting : distantPlanting;
  const invalidate = useThree((state) => state.invalidate);
  const photoSill = usePhotoSillFinish(atPrintWindow, invalidate);
  const oakLeaves = useHomeOakLeaves(invalidate);
  const indicator = useRef({ yaw:{value:0}, drive:{value:0}, dusk:{value:0} });
  const finishGround = useCallback(mesh => {
    if (mesh.name === "Home_HarborPierAndStairs") { finishTransitDeck(mesh,indicator.current,homeGroundOrigin);return; }
    if (mesh.material.name === "Home_CoastOakBarkAndLeaf") finishHomeOak(mesh, oakLeaves);
    else dressHomeSurface(mesh);
  }, [oakLeaves]);
  const farWindows=useCallback(root=>batchPierWindows(root,night),[night]);
  useLayoutEffect(()=>{ indicator.current.dusk.value=1-exchangeDaylight; invalidate(); },[exchangeDaylight,invalidate]);
  const turnPivot = useRef(null), turnProgress = useRef(0);
  useLayoutEffect(() => {
    indicator.current.drive.value = turntable?.working ? loftMotion ? 1 : -1 : 0;
    invalidate();
  }, [turntable,loftMotion,invalidate]);
  useFrame((_,delta) => {
    if (!turnPivot.current || !turntable) return;
    const target = turntable.bridge ? 1 : 0;
    if (turnProgress.current === target) return;
    if (turntable.instant) turnProgress.current = target;
    else if (loftMotion) {
      const change = Math.min(.08,delta) / tableTurnSeconds;
      turnProgress.current = target ? Math.min(1,turnProgress.current+change) : Math.max(0,turnProgress.current-change);
    } else return;
    const t = turnProgress.current;
    turnPivot.current.rotation.y = t*t*(3-2*t)*Math.PI/2;
    indicator.current.yaw.value = turnPivot.current.rotation.y;
    if (t !== target) invalidate();
    else if (turntable.working) onTurntableDone?.();
  });
  const loftShell = useRef(null), sailPosition = useRef(0);
  useLayoutEffect(() => { invalidate(); }, [sailPull,loftMotion,invalidate]);
  useFrame((_,delta) => {
    if (!loftShell.current || !sailPull) return;
    const goal = sailPull.taut ? 1 : 0;
    if (sailPosition.current === goal) return;
    if (sailPull.instant) sailPosition.current = goal;
    else if (loftMotion) {
      const change = Math.min(.08,delta)/2.2;
      sailPosition.current = goal ? Math.min(1,sailPosition.current+change) : Math.max(0,sailPosition.current-change);
    } else return;
    loftShell.current.morphTargetInfluences[0] = sailPosition.current;
    if (sailPosition.current !== goal) invalidate();
    else if (sailPull.working) onSailDone?.();
  });
  const configureHouse = useCallback((mesh) => {
    if (mesh.name === "East_Junction_Carriage") {
      turnPivot.current = mesh.parent;
      const t = turnProgress.current;
      turnPivot.current.rotation.y = t*t*(3-2*t)*Math.PI/2;
    }
    if (mesh.name === "Rowhouse_10_Shell" && mesh.morphTargetInfluences?.length) {
      loftShell.current = mesh;
      mesh.morphTargetInfluences[0] = sailPosition.current;
    }
    tuneHouseGlazing(mesh, night);
    lightRetrofitSignals(mesh, night, exchangeDaylight);
    dressHomeWaterfront(mesh, night, photoSill);
    dressJunction(mesh, night, indicator.current);
    configureOcclusion(mesh);
  }, [night, exchangeDaylight, configureOcclusion, photoSill]);
  return (
    <group>
      <Suspense fallback={null}>
        <SharedIslandAsset source={homeSite.landform} pavingDistrict={detailed && !lowCableView ? "home" : undefined} configure={finishGround} night={night}
          batchStaticMeshes={ridgeClose ? batchRidgePlanting : lowCableView || viewedFromPlate ? batchCableHomeCoast : batchHomeOaks} detailVisibility={deskFrame ? hiddenDeskPlanting : ridgeClose ? ridgePlanting : viewedFromPier ? distantPlanting : lowCableView || eastLow ? aerialPlanting : nearbyPlanting}
          distanceVariants={ridgeClose || deskFrame ? undefined : homePlantingVariants}
          nearDistance={detailed && !lowCableView && !eastLow && !ridgeOverview} restoreDistance={lowCableView || eastLow || ridgeOverview ? -1 : 18} />
        <SharedIslandAsset
          source={homeSite.architecture}
          batchStaticMeshes={viewedFromPier || viewedFromPlate || ridgeOverview || batchShoreWindows ? farWindows : undefined}
          detailVisibility={architectureVisibility}
          configure={configureHouse}
          onClick={(event) => {
            if (event.delta > 4) return;
            for (let n = event.object; n; n = n.parent) {
              if (n.name.startsWith("Summit_")) {
                event.stopPropagation();
                onStopSelect("desk");
                break;
              }
              if (n.name === "East_Junction_Carriage" || /^Rowhouse_0[89]_/.test(n.name)) {
                event.stopPropagation();
                if (!atEastTable) onStopSelect(atEastLanding ? "east-junction" : "east-landing");
                else if (n.name === "East_Junction_Carriage") onTurntable?.();
                else if (n.name === "Rowhouse_09_Shell") {
                  const at = n.parent.worldToLocal(event.point.clone());
                  if (Math.abs(at.x-4.51)<.04 && Math.abs(at.y-3.93)<.53 && Math.abs(at.z-2.43)<1.095) onTurntable?.();
                }
                break;
              }
              if (n.name === "Rowhouse_10_Root") {
                event.stopPropagation();
                if (!atSailLoft) onStopSelect(atCableWindow ? "sail-loft" : "promenade");
                else {
                  const at = n.worldToLocal(event.point.clone());
                  if (at.x < -3.32 && at.y > 3.85 && at.y < 8.68 && at.z > -4.98 && at.z < 3.58) onSailPull?.();
                }
                break;
              }
              if (n.name.startsWith("Rowhouse_07_")) {
                event.stopPropagation();
                onStopSelect("quay-studio");
                break;
              }
              if (n.name.startsWith("Rowhouse_") && !n.name.startsWith("Rowhouse_10_")) {
                event.stopPropagation();
                onStopSelect(n.name.startsWith("Rowhouse_04") ? "print-window" : n.name.startsWith("Rowhouse_05") ? `street:${workshopWalkEnd}` : "promenade");
                break;
              }
            }
          }}
        />
        <Suspense fallback={null}>
          {!hideDock && <HomeWindingHouse water={water} daylight={exchangeDaylight} distant={lowLaunchView || (!detailed && tier === "low")}
            onVisit={() => onStopSelect("winding-house")} />}
        </Suspense>
        <HomeExchangeClock iso={clockIso} />
        <Beacon {...{ animate, night }} />
        <group visible={!lowCableView}><HomeRoomFixtures night={night} /></group>
      </Suspense>
      {detailed && !hideDock && <Suspense fallback={null}>
        <HomePrintmaker water={water} />
        <PhotoPickup paper={photoPaper} onPick={onPickup} />
      </Suspense>}
      {detailed && !lowCableView && !hideDock && <Suspense fallback={null}>
        <HomeTransitLantern indicator={indicator.current} atEastTable={atEastTable} onStopSelect={onStopSelect} onTurntable={onTurntable}/>
      </Suspense>}
      {detailed && !lowCableView && !hideDock && <Suspense fallback={null}>
        <HomeDispatch water={water} animate={animate} night={night} phase={dispatchPhase}
          onDelivered={onDelivered} onVisit={onStopSelect} />
      </Suspense>}
      {detailed && (
        <Suspense fallback={null}>
          <HarborRadar water={water} active={atRadar} instrument={radar} onEnter={onStopSelect} />
        </Suspense>
      )}
      {(atSummitEntrance || atHouseRoom) && <Suspense fallback={null}>
        <HomeSummitHouse exterior={atSummitEntrance} water={water} onEnter={onStopSelect} />
      </Suspense>}
      {visited && (
        <group position={apartmentPoint([0, 0, 0])} rotation={[0, APARTMENT_YAW, 0]}>
          <PreparedGroup visible={detailed && !lowCableView && !atSummitEntrance}>
            <Workspace
              summit
              {...{ furnished, animate, night, reset, onScreenClick, onCue, onHover }}
            />
          </PreparedGroup>
        </group>
      )}
      {detailed && (
        <Suspense fallback={null}>
          <PromenadeWalker animate={animate} lane={homePedestrians.lanes[0]} phase={1.8} color="#cba9a1" />
          <PromenadeWalker animate={animate} lane={homePedestrians.lanes[1]} phase={23} color="#bfb49a" />
        </Suspense>
      )}
    </group>
  );
}
