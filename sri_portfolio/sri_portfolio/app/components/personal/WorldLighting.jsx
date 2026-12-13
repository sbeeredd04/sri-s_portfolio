"use client";
import {calibrationHallLighting} from "../../lib/calibration-hall-lighting.mjs";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useQuality } from "./Quality";
import { waterfrontPractical } from "../../lib/waterfront-workshops.mjs";
import { illumination } from "../../lib/world-lighting.mjs";
import {
  afterHoursPracticals, printBenchLightTarget,
  practicalLocalPosition,
  closeShadowProjection,
  homeStreetPracticals, photoCounterWorklight, dispatchWorklights,
  homeWorkspacePracticals,
  homeInteriorPracticals,
  isHomeInterior,
  lightingShadowSubject,
  shadowFit,
} from "../../lib/world-lighting-sites.mjs";
import { biomeMoods } from "../../lib/world-time.mjs";
import { worldPoint, WORLD_RADIUS, regions } from "../../lib/world-layout.mjs";
import {
  residentRoutePose,
  localWandererIndex,
} from "../../lib/resident-motion.mjs";

import { workspacePoint, studioFloorLampBulb } from "../../lib/studio-layout.mjs";
import { outThereCamp } from "../../lib/out-there-site.mjs";
import { outTherePracticals } from "../../lib/out-there-lighting.mjs";
import { madeWorkbench } from "../../lib/made-workbench.mjs";
import { madeRoomPracticals, madeRoomFixtures, madeStreetPracticals } from "../../lib/made-lighting.mjs";
import { agentexInterior } from "../../lib/agentex-interior.mjs";
import { madeSites, madeSitePoint } from "../../lib/made-campus-views.mjs";
import { courtLamps } from "../../lib/court-layout.mjs";
import { projectGallerySites } from "../../lib/project-town-layout.mjs";
import { campusCenter } from "../../lib/campus-layout.mjs";
import {
  fieldnotesLamp,
  fieldnotesDeskLamp,
  fieldnotesFire,
} from "../../lib/fieldnotes-layout.mjs";

import {studioFronts} from "../../lib/foundry-studio-fronts.mjs";
import { foundryQuayStops, sampleQuay } from "../../lib/foundry-sample-quay.mjs";
import { surveyLodgePractical, surveyCounterLight, surveyCounterTarget } from "../../lib/out-there-survey-lodge.mjs";
import { paperMillPractical } from "../../lib/paper-maker-site.mjs";

const practicals = {
  // The campfire only burns at night, and flickers.
  trail: outTherePracticals,
  future: [
    [
      [
        fieldnotesLamp.position[0] + 0.38 * fieldnotesLamp.scale,
        fieldnotesLamp.position[1] + 2.5 * fieldnotesLamp.scale,
        fieldnotesLamp.position[2],
      ],
      "#ead2b6",
      8,
      8,
    ],
    [fieldnotesDeskLamp.bulb, "#ffd29c", 4.6, 6],
    [[fieldnotesFire.x, .72, fieldnotesFire.z], "#ffb064", 5.2, 6, "fire"],
    [[-2.45, 2.72, 2.1], "#ffd9a4", 5, 6],
    [[2.55, 1.95, -7.3], "#ffcf8e", 3.4, 4],
  ],
};
const exhibits = {
  aether: [-5, -2.2],
  agentex: [0, -4.8],
  gitcue: [5.5, -2.2],
  mesa: [-6, 3.4],
  csdna: [6, 3.4],
  soda: [0, 7.5],
  mobile: [
    projectGallerySites.mobile.position[0],
    projectGallerySites.mobile.position[2],
  ],
  workbench: [-7, 10],
  hackathons: [
    projectGallerySites.hackathons.position[0],
    projectGallerySites.hackathons.position[2],
  ],
  ring: [campusCenter.x, campusCenter.z],
  campus: [campusCenter.x, campusCenter.z - 6],
};

// One key, six point practicals and one room downlight remain mounted for the whole journey, and
// no component mounts a light of its own. three.js compiles the light count
// into every lit shader, so a light appearing or being culled with its biome
// recompiled every material in the world (a multi-second freeze). Moving or
// dimming a pooled light only changes uniforms.
const POOL = 6;
// Exposure of the surroundings under the live night sky. A ceramic works and
// its open sheds return more light to the quay than the unoccupied cedar bank.
const nightExterior = {
  studio: [.89,"#c2d1e4","#68737e"], projects: [1.10,"#cbd7e5","#7f766b"],
  entertainment: [1.00,"#adcbf4","#555c7a"], court: [1.00,"#adcbf4","#555c7a"],
  trail: [.63,"#bad1dc","#5a655c"], future: [.88,"#c7d5e4","#747774"],
  planet: [.82,"#c8d6e5","#667587"],
};
const moonDirection = [-0.5, 0.8, 0.5];
export default function WorldLighting({
  world,
  stop,
  night,
  animate,
  solar,
  residentClock,
}) {
  const quality = useQuality();
  const mood = biomeMoods[world];
  const daylight = solar.daylight;

  const valley = world === "trail";
  const cinemaQuarter = world === "court" || world === "entertainment";
  const foundry = world === "projects";
  const fieldnotes = world === "future";
  // Inside the apartment the room should be lit by its lamps and screens;
  // sky fill through the glass is kept low so night reads warm, not blue.
  const interior = world === "studio" && isHomeInterior(stop);
  const [bounce, skyColor, groundColor] = nightExterior[world] || nightExterior.planet;
  const nightFill = interior ? 0 : bounce * (1-daylight);
  const light = illumination(solar, interior);
  const skyFill = useRef();
  const key = useRef(),
    roomDownlight = useRef(),
    points = useRef([]),
    time = useRef(0),
    shadowFrame = useRef(0);
  const target = useMemo(() => new THREE.Object3D(), []);
  const roomTarget = useMemo(() => new THREE.Object3D(), []);
  const waterfrontFixture=useMemo(()=>waterfrontPractical(world,stop),[world,stop]);
  const dispatchLamp = world === "studio" && ["arrival","dispatch"].includes(stop);
  const printBench = world === "entertainment" && (stop === "scenery-shop" || stop === "scenery-press");
  const hallLighting = calibrationHallLighting(world,stop);
  const lodgeLighting = valley && ["arrival","survey-lodge","fern-press","meet-ranger","redwood-grove","roam:survey-lodge","roam:fern-press","roam:redwood-grove","roam:arrival","roam:meet-ranger"].includes(stop);
  const selectedRoom = lodgeLighting || hallLighting || printBench || dispatchLamp || Boolean(waterfrontFixture?.target) || world === "projects" && madeRoomFixtures.some(f=>f.id===stop);
  const scratch = useMemo(
    () => ({
      position: new THREE.Vector3(),
      direction: new THREE.Vector3(),
      target: new THREE.Vector3(),
      up: new THREE.Vector3(),
      color: new THREE.Color(),
    }),
    [],
  );
  const direction = daylight > 0.05 ? solar.direction : moonDirection;
  const framing = useMemo(() => {
    const subject = lightingShadowSubject(world, stop);
    return subject ? shadowFit(subject, direction) : null;
  }, [world, stop, direction]);
  const lights = useMemo(() => {
    if(waterfrontFixture) {
      const {position,color,intensity,distance}=waterfrontFixture;
      return [[position,color,intensity,distance,"region",world]];
    }
    if (world === "planet") {
      // Keep the same six-light budget in overview. Each light remains at an
      // actual room, court lamp or campfire, rather than vanishing on exit.
      return [
        [workspacePoint(studioFloorLampBulb), "#ffc181", 18, 12, "region", "studio"],
        madeRoomPracticals[0],
        afterHoursPracticals("court")[courtLamps.length],
        [courtLamps[1], "#f6dfbd", 92, 26, "", "court"],
        outTherePracticals[4],
        [fieldnotesDeskLamp.bulb, "#ffc181", 12, 12, "", "future"],
      ];
    }
    if (world === "projects") {
      if (hallLighting) return hallLighting.lights;
      if (Object.hasOwn(foundryQuayStops,stop) || stop === "roam:sample-quay") {
        const local = (offset) => offset.map((v,i)=>v+sampleQuay.center[i]);
        return [
          ...sampleQuay.practicals.map((p,i)=>[local([p[0],p[1]-.065,p[2]]),"#ffd49b",i===4 ? 23 : 10,8,"region","projects"]),
          [local([.03,1.428,-1.055]),"#ffe0ac",3.4,3.7,"region","projects"],
        ];
      }
      if (stop === "workbench") return [
        ...madeWorkbench.lamps.map(({bulb})=>[bulb,"#ffd7a1",11,7,"lamp"]),
        [[30,3.2,41.2],"#ffcf9d",9,8],
      ];
      const site = madeSites.find((s) => s.id === (studioFronts[stop]?.studio || stop));
      // Arrival shows occupied studios instead of five isolated pools on the
      // pavement. All six points sit under existing, visible room fixtures.
      if (!site && (stop === "arrival" || stop === "campus" || !stop)) return madeRoomPracticals;
      const room = madeRoomPracticals[madeRoomFixtures.findIndex(f=>f.id===site?.id)] || madeRoomPracticals[0];
      return [
        room,
        site?.id === "agentex"
          ? [madeSitePoint(site,agentexInterior.lamp.light),"#ffe1b2",8,4.6,"region","projects"]
          : madeStreetPracticals[10],
        ...madeStreetPracticals.slice(0,4),
      ];
    }
    if (world === "studio" && ["arrival","dispatch"].includes(stop)) return [...dispatchWorklights,...homeStreetPracticals(stop)];
    if (world === "studio" && stop === "print-window") return [photoCounterWorklight, ...homeStreetPracticals(stop)];
    if (world === "studio" && !interior) {
      return [homeWorkspacePracticals[0], homeWorkspacePracticals[2], ...homeStreetPracticals(stop)];
    }
    if (interior) return homeInteriorPracticals;
    if (world === "court" || world === "entertainment") {
      return afterHoursPracticals(world, stop);
    }
    if (lodgeLighting)
      return [surveyCounterLight, surveyLodgePractical, ...outTherePracticals.slice(0,3), outTherePracticals.at(-1)];
    // The opal pendant is visible from the court as well as beside the vat.
    if (world === "future" && (!stop || ["arrival","wet-room","paper-mill","meet-papermaker"].includes(stop)))
      return [...practicals.future, paperMillPractical];
    return practicals[world] || [];
  }, [world, stop, interior, waterfrontFixture, hallLighting, lodgeLighting]);
  useFrame((_, dt) => {
    const step = Math.min(dt, 0.05),
      close = world !== "planet";
    // Mid-tier devices redraw every shadow caster on alternate frames only;
    // the pass is ~40% of their draw calls and a one-frame lag is invisible.
    const keyShadow = key.current.shadow;
    keyShadow.autoUpdate = quality.shadowEvery <= 1;
    if (
      !keyShadow.autoUpdate &&
      ++shadowFrame.current % quality.shadowEvery === 0
    )
      keyShadow.needsUpdate = true;
    if (animate) time.current += step;
    scratch.target.copy(
      close
        ? worldPoint(
            world,
            framing?.focus ??
              (valley
                ? [0, 2, -12]
                : foundry
                  ? [-7, 1, -14]
                  : [0, 0, 0]),
          )
        : new THREE.Vector3(0, WORLD_RADIUS, 0),
    );
    if (world === "studio" && stop === "walk") {
      const { pose } = residentRoutePose(
        residentClock.elapsed,
        localWandererIndex,
      );
      scratch.target.copy(pose.position);
    }
    // Directional light is a vector from its target, not an absolute world
    // coordinate. A low sun at y=6 was below Home's 26m summit; in overview
    // it was even below the 450m bay plane. Keep the solar angle at every
    // camera/terrain height and centre the shadow volume on the subject.
    scratch.direction.set(...direction).normalize();
    const lightRegion = regions.find((r) => r.id === world);
    if (lightRegion) scratch.direction.applyQuaternion(lightRegion.rotation);
    scratch.position.copy(scratch.target).addScaledVector(scratch.direction, close ? closeShadowProjection.offset : WORLD_RADIUS * 2);
    const blend = animate ? 1 - Math.exp(-step * 5) : 1;
    key.current.position.lerp(scratch.position, blend);
    target.position.lerp(scratch.target, blend);
    if (lightRegion) skyFill.current.position.copy(lightRegion.normal);
    else skyFill.current.position.set(0, 1, 0);
    key.current.intensity = THREE.MathUtils.lerp(
      key.current.intensity,
      (light.direct + .80 * nightFill) * (close ? mood.exposure : 0.9),
      blend,
    );
    scratch.color.set(daylight > 0.05 ? mood.sun : "#c6d3ed");
    if (solar.warmth && daylight > 0.05)
      scratch.color.lerp(new THREE.Color("#ffb67c"), solar.warmth * (1 - (solar.weather?.cloud ?? 0) * 0.8) * 0.5);
    key.current.color.lerp(scratch.color, blend);
    const fallbackSpan = close
      ? foundry ? 42 : valley ? 37 : 15
      : WORLD_RADIUS + 20;
    const following = world === "studio" && stop === "walk";
    const width = following ? 20 : framing?.width ?? fallbackSpan;
    const height = following ? 20 : framing?.height ?? fallbackSpan;
    const shadow = keyShadow.camera;
    const shadowUp = framing && lightRegion ? lightRegion.normal : scratch.up.set(0, 1, 0);
    if (!shadow.up.equals(shadowUp)) {
      shadow.up.copy(shadowUp);
      keyShadow.needsUpdate = true;
    }
    if (shadow.right !== width || shadow.top !== height) {
      shadow.left = -width;
      shadow.right = width;
      shadow.top = height;
      shadow.bottom = -height;
      shadow.near = close ? closeShadowProjection.near : 20;
      shadow.far = close ? closeShadowProjection.far : WORLD_RADIUS * 4;
      shadow.updateProjectionMatrix();
      keyShadow.needsUpdate = true;
    }
    for (let i = 0; i < POOL; i++) {
      const lamp = points.current[i];
      const item = lights[i];
      if (item) {
        const lampWorld = item[5] || world;
        lamp.position.lerp(
          worldPoint(
            lampWorld,
            practicalLocalPosition(world, lampWorld, item),
          ),
          blend,
        );
        scratch.color.set(item[1]);
        lamp.color.lerp(scratch.color, blend);
        const kind = item[4];
        const level =
          kind === "fire"
            ? (night ? 1 : 0) * (0.85 + Math.sin(time.current * 17) * 0.1)
            : kind === "worklight" ? (night ? 1 : .70)
            : kind === "lamp"
              ? night
                ? 1
                : 0.4
              : kind === "exterior"
                ? 1 - (cinemaQuarter ? .72 : 1) * THREE.MathUtils.smoothstep(daylight, 0.2, 0.75)
                : Math.max(cinemaQuarter ? .48 : 0,light.practical) * (interior ? 1.8 : 1);
        const intensity = item[2] * (waterfrontFixture ? 1 : level);
        lamp.decay = waterfrontFixture?.decay ?? 2;
        if (i === 0) {
          // A recessed ceiling fixture throws light into the room. An
          // omnidirectional point here scorched the slab directly above it.
          roomDownlight.current.position.copy(lamp.position);
          roomTarget.position.copy(lamp.position);
          if (hallLighting) roomTarget.position.copy(worldPoint("projects",hallLighting.target));
          else if(printBench) roomTarget.position.copy(worldPoint(world,printBenchLightTarget));
          else if(lodgeLighting) roomTarget.position.copy(worldPoint(world,surveyCounterTarget));
          else if(dispatchLamp) roomTarget.position.copy(worldPoint("studio",[2.24,2.37,59.85]));
          else if(waterfrontFixture?.target) roomTarget.position.copy(worldPoint(world,waterfrontFixture.target));
          else roomTarget.position.y -= 1;
          roomDownlight.current.angle=waterfrontFixture?.angle ?? hallLighting?.angle ?? (lodgeLighting ? 1.08 : printBench ? .81 : dispatchLamp ? .98 : 1.38);
          roomDownlight.current.penumbra=waterfrontFixture?.penumbra ?? hallLighting?.penumbra ?? (lodgeLighting ? .72 : .45);
          roomTarget.updateMatrixWorld();
          roomDownlight.current.color.copy(lamp.color);
          roomDownlight.current.distance = item[3];
          roomDownlight.current.intensity = selectedRoom ? intensity : 0;
        }
        lamp.intensity = THREE.MathUtils.lerp(
          lamp.intensity,
          i === 0 && selectedRoom ? 0 : intensity,
          blend,
        );
        lamp.distance = item[3];
      } else {
        lamp.intensity = THREE.MathUtils.lerp(lamp.intensity, 0, blend);
        if (i === 0) roomDownlight.current.intensity = 0;
      }
    }
  });
  return (
    <>
      <ambientLight intensity={light.ambient + .13 * nightFill} />
      <hemisphereLight
        ref={skyFill}
        args={[
          daylight < 0.4 ? skyColor : cinemaQuarter ? "#abc9f5" : (solar.weather?.cloud ?? 0) > .7 ? "#edf0ec" : "#d2e3ed",
          daylight < 0.4 ? groundColor : cinemaQuarter ? "#536a85" : valley ? "#8c936e" : "#ac9b84",
          light.sky + 1.15 * nightFill,
        ]}
      />
      <primitive object={target} />
      <primitive object={roomTarget} />
      <spotLight ref={roomDownlight} target={roomTarget} intensity={0}
        angle={1.38} penumbra={.45} decay={2} distance={14}/>
      <directionalLight
        ref={key}
        target={target}
        position={[-80, 120, 85]}
        intensity={night ? 1.4 : 2.2}
        color="#cadcf4"
        castShadow={quality.shadows && world!=="planet"}
        shadow-mapSize={[quality.shadowMap, quality.shadowMap]}
        shadow-normalBias={0.025}
        shadow-bias={-0.00025}
      />
      {Array.from({ length: POOL }, (_, i) => (
        <pointLight
          key={i}
          ref={(node) => {
            points.current[i] = node;
          }}
          intensity={0}
          distance={9}
          decay={2}
        />
      ))}
    </>
  );
}
