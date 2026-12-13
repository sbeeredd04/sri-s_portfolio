"use client";
import WaterfrontStreet from "./WaterfrontStreet";
import PlateResident from "./PlateResident";
import { additionalCrew,crewHost } from "../../lib/resident-visits.mjs";
import { waterfrontFor,waterfrontSelection } from "../../lib/waterfront-workshops.mjs";
import { woodlandViews } from "../../lib/out-there-fieldworks.mjs";
import { batchCableCourtCoast } from "../../lib/cable-coast-batches.mjs";
import { atGallerySightline } from "../../lib/after-hours-gallery-sightline.mjs";
import {cinemaQuayHardware} from "../../lib/cinema-quay-source.mjs";
import SceneryLoft from "./SceneryLoft";
import CinemaQuayFinish from "./CinemaQuayFinish";
import { finishRowingCove } from "../../lib/after-hours-sandstone.mjs";
import AfterHoursLandingSign from "./AfterHoursLandingSign";
import { listeningJoinerySource } from "../../lib/after-hours-listening-source.mjs";
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { addAfterEffect, Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, useGLTF, useProgress } from "@react-three/drei";
import { observeCameraDraw } from "../../lib/camera-draw.mjs";
import { isHomeInterior } from "../../lib/world-lighting-sites.mjs";
import { destinationFramePainted, entranceDistricts, sampleSceneStartup } from "../../lib/scene-startup.mjs";
import { worldLoading } from "../../lib/world-loading.mjs";
import * as THREE from "three";
import {
  regions,
  WORLD_RADIUS,
  surfaceHeight,
} from "../../lib/world-layout.mjs";
import GraphicsHealth, { GraphicsGate } from "./GraphicsHealth";
import MaterialLighting from "./MaterialLighting";
import {isIslandOverview} from "../../lib/island-overview-frame.mjs";
import {reflectedCoast} from "../../lib/coast-water-reflection.mjs";
import OrbitCoast from "./OrbitCoast";
import CalibrationHall from "./CalibrationHall";
import WorldLighting from "./WorldLighting";
import WorldSurfaceFinishes from "./WorldSurfaceFinishes";
import SolarSky from "./SolarSky";
import WorldResidents from "./WorldResidents";
import LiveVisitors from "./LiveVisitors";
import { RoomMaterialProvider } from "./RoomMaterials";
import PlanetSurface from "./PlanetSurface";
import CoveBoats from "./CoveBoats";
import ShorelineWater from "./ShorelineWater";
import { Stars } from "./WorldDetails";
import Walkways from "./Walkways";
import StreetViewMarkers from "./StreetViewMarkers";
import VisitorWalker from "./VisitorWalker";
import WalkingPaths from "./WalkingPaths";
import CameraRig from "./CameraRig";
import ScenePointer from "./ScenePointer";
import UiIcon from "./UiIcon";
import HomeRegion from "./HomeRegion";
import { APARTMENT_LEVEL } from "../../lib/studio-layout.mjs";
import { Court } from "./BiomeScenes";
import OutThereRegion from "./OutThereRegion";
import { Grove } from "./Landscape";
import { Box } from "./ScenePrimitives";
import TerrainPlanting from "./TerrainPlanting";
import MadeCampusRegion from "./MadeCampusRegion";
import SharedIslandAsset from "./SharedIslandAsset";
import SharedTransitFittings from "./SharedTransitFittings";
import {homeDockViews,sharedRideViews,transferQuayViews} from "../../lib/shared-improvement-visits.mjs";
import BayTransport from "./BayTransport";
import DistantIslets from "./DistantIslets";
import {
  afterHoursCoastSource,
  legacyContentLift,
} from "../../lib/authored-island-sites.mjs";
import AfterHours from "./AfterHours";
import FutureStudio from "./FutureStudio";
import PreparedGroup from "./PreparedGroup";
import PostEffects from "./PostEffects";
import GlobeChart from "./GlobeChart";
import {globeCenter,globeRadius,globePoint} from "../../lib/globe-chart.mjs";
import WeatherRain from "./WeatherRain";
import AtmosphereSky from "./AtmosphereSky";
import GrassField from "./GrassField";
import { QualityProvider, useQuality } from "./Quality";
import { exposureFrameReady } from "../../lib/out-there-photo.mjs";
import { createBayWaterState, advanceBayWaterState } from "../../lib/bay-water-state.mjs";
import { tierSettings } from "../../lib/device-tier.mjs";



// Warm the real render path, including late textures and environment lighting,
// behind the entrance. Stop scheduling as soon as it is ready.
function FirstFrame({ onReady, surfaceRef, assembled, world, stop, districts }) {
  const sample = useRef(null);
  const done = useRef(false);
  const painted = useRef(false);

  const state = useThree();
  useLayoutEffect(() => {
    if (done.current) return;
    painted.current = false;
    const { scene, camera } = state;
    const unsubscribe = observeCameraDraw(scene, camera, list => {
      if (destinationFramePainted(world, stop, list, districts.current)) {
        painted.current = true;
        unsubscribe();
      }
    });
    return unsubscribe;
  }, [state.scene, state.camera, world, stop, districts]);
  useEffect(() => {
    if (process.env.NODE_ENV === "development") window.__sriScene = state;
    const resume = () => {
      if (!document.hidden && !done.current) state.invalidate();
    };
    document.addEventListener("visibilitychange", resume);
    return () => document.removeEventListener("visibilitychange", resume);
  }, [state]);
  useFrame(() => {
    if (done.current || document.hidden) return;
    sample.current = sampleSceneStartup(sample.current, {
      now: performance.now(),
      pending: !assembled || !painted.current,
      surface: Boolean(surfaceRef.current),
      lighting: Boolean(state.scene.environment),
    });
    if (sample.current.ready) {
      done.current = true;
      worldLoading.report({ ready: true });
      onReady?.();
    } else state.invalidate();
  });
  return null;
}
function AnimationDriver({ animate }) {
  const { fps } = useQuality();
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!animate) return;
    let frame,
      previous = 0;
    const tick = (now) => {
      // Leave GPU headroom on 120 Hz displays instead of rendering twice as
      // many ambient frames. Camera controls still request frames as needed.
      if (now - previous >= 1000 / fps - 0.5) {
        invalidate();
        previous = now;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [animate, invalidate, fps]);
  return null;
}

function ConnectedWorld({
  onReady,
  entered,
  introBottom,
  world,
  stop,
  keynoteIndex,
  night,
  solar,
  visitorColor,
  residentClock,
  reset,
  roomReset,
  radar,
  cableWindow, launch,
  photoPaper, onPickup, dispatchPhase, onDelivered, sailPull, onSailDone, onSailPull, loftMotion, turntable, onTurntableDone, onTurntable, plateExposed, folio, album, ticket, onTicketVisit,
  animate,
  pointerEnabled,
  compactExhibit,
  onScreenClick,
  onHover,
  onBiomeSelect,
  onProjectOpen,
  onContentOpen,
  onStopSelect,
  onCue,
  exhibitValues,
  onExhibitChange,
  channel,
  onChannelChange,
  ballRequests,
  onCourtActivity,
  onCourtPlay,
  onWalkerStatus,
  onWalkExit,
}) {
  const { tier } = useQuality();
  const movingRide=sharedRideViews[stop]?.ride || stop;
  const lowCableView = tier === "low" && world === "studio" && movingRide === "cable-car";
  const lowLaunchView = tier === "low" && world === "studio" && ["pilot-launch", "ferry-deck","meet-deck-officer"].includes(movingRide);
  const lowPierView = tier === "low" && ((world === "court" && stop === "arrival")
    || (world === "entertainment" && ["arrival", "cinema", "projector", "rowing-gallery", "rowing-float"].includes(stop)));
  const lowPlateView = tier === "low" && world === "trail" && stop === "plate-wide";
  const lowHomeRoom = tier === "low" && world === "studio" && (isHomeInterior(stop) || stop === "summit-door");
  const lowWorkshopView = tier === "low" &&
    ((world === "future" && (stop === "paper-mill" || stop === "meet-papermaker")) || (world === "entertainment" && ["scenery-shop","scenery-press"].includes(stop)));
  const lowFoundryOverview = tier === "low" && world === "projects" && stop === "foundry-overlook";
  const hostStop=crewHost(world,stop);
  const lowWoodland = tier === "low" && world === "trail" && Object.hasOwn(woodlandViews,hostStop);
  const lowWaterfront = tier === "low" && (waterfrontSelection(world,hostStop) || stop==="roam:waterfront");
  const overview = world === "planet";
  const islandOverview = isIslandOverview(world,stop);
  const compactNeighbors=islandOverview || (world==="court" && stop==="arrival") || ["survey-lodge","fern-press","paper-mill","wet-room","scenery-shop","scenery-press",
    "cinema","projector","winding-room","listening","record-archive","water-landing","bridge-bearing","calibration-hall","calibration-glaze","gauge-room","calibration-bench"].includes(stop);
  const distantBay = islandOverview || overview || lowWaterfront || lowWoodland || lowCableView || lowPierView || lowLaunchView || lowWorkshopView || lowFoundryOverview;
  const planet = useRef(),
    lastNear = useRef("");
  const districtGroups = useRef({});
  const waterState = useMemo(() => createBayWaterState(solar.weather, solar.daylight), []);
  // Run before surface and late-loaded transport consumers; one phase survives
  // asynchronous asset assembly and pauses without a boat/water time offset.
  useFrame((_, dt) => advanceBayWaterState(waterState, dt, animate, solar.weather, solar.daylight), -2);
  // Globe labels only need horizon occlusion. Raycasting the 272k-triangle
  // contact terrain for every label, every frame is wasted main-thread work.
  const labelOccluder = useMemo(() => {
    const object = new THREE.Object3D();
    const sphere = new THREE.Sphere(globeCenter, globeRadius);
    const point = new THREE.Vector3();
    object.raycast = (raycaster, hits) => {
      if (!raycaster.ray.intersectSphere(sphere, point)) return;
      const distance = raycaster.ray.origin.distanceTo(point);
      if (distance >= raycaster.near && distance <= raycaster.far)
        hits.push({ distance, point: point.clone(), object });
    };
    return { current: object };
  }, []);
  // The entrance needs its destination and shared paths. Populate the wider
  // bay in settled batches after the visitor can use that first district.
  const [first] = useState(() => entranceDistricts(world, stop));
  const [districtOrder] = useState(() => {
    return [...regions].sort((a, b) => {
      const priority = (region) => first.includes(region.id) ? first.indexOf(region.id) : first.length;
      return priority(a) - priority(b);
    });
  });
  const [entranceAssembly] = useState(() => world === "planet"
    ? regions.length + 2
    : first.length + 1);
  const [assembly, setAssembly] = useState(0);
  const assemblyFrame = useRef(0);
  const cancelDeferredAssembly = useRef(null);
  const [destinationReady,setDestinationReady] = useState(false);
  const finishEntrance = useCallback(() => {
    setDestinationReady(true);
    onReady?.();
  }, [onReady]);
  const assemblyLimit = entered && (destinationReady || !districtOrder.slice(0,entranceAssembly-1).some(r=>r.id===world))
    ? regions.length + 2 : entranceAssembly;
  const invalidateWorld = useThree((state) => state.invalidate);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelDeferredAssembly.current?.();
        cancelDeferredAssembly.current = null;
      } else {
        invalidateWorld();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      cancelDeferredAssembly.current?.();
      cancelDeferredAssembly.current = null;
    };
  }, [invalidateWorld]);

  useFrame(({ scene, invalidate }) => {
    if (assembly >= assemblyLimit || document.hidden || cancelDeferredAssembly.current) return;
    // Continue on demand even if the visitor paused motion or lowered effects.
    invalidate();
    if (!planet.current || !scene.environment || (assembly >= entranceAssembly && useProgress.getState().active)) return;
    if (++assemblyFrame.current < 3) return;
    assemblyFrame.current = 0;
    if (assembly < entranceAssembly) {
      worldLoading.report({ surface: true, assembly, total: entranceAssembly });
      setAssembly(assembly + 1);
      return;
    }

    // Let input and painting run before mounting another background district.
    // A bounded wait keeps the overview usable even during continuous input.
    const advance = () => {
      cancelDeferredAssembly.current = null;
      if (document.hidden) return;
      setAssembly(assembly + 1);
      invalidate();
    };
    if (typeof window.requestIdleCallback === "function") {
      const request = window.requestIdleCallback(advance, { timeout: 250 });
      cancelDeferredAssembly.current = () => window.cancelIdleCallback(request);
    } else {
      const request = window.setTimeout(advance, 50);
      cancelDeferredAssembly.current = () => window.clearTimeout(request);
    }
  });
  const cameraDirection = useMemo(() => new THREE.Vector3(), []);
  const [near, setNear] = useState({
    studio: false,
    court: false,
    trail: false,
  });
  const [visitedHouse, setVisitedHouse] = useState(false);
  // The lamps establish the summit silhouette. Its books, paintings and chair
  // first load at a viewpoint that can actually see the room.
  const visitFurnishedHome = world === "studio" &&
    !["arrival", "promenade", "print-window", "dispatch", "radar", "pilot-launch", "winding-house", "east-landing", "east-junction"].includes(stop);
  const [hasFurnishedHome, setHasFurnishedHome] = useState(false);
  useEffect(() => {
    if (world === "studio") setVisitedHouse(true);
    if (visitFurnishedHome) setHasFurnishedHome(true);
  }, [world, visitFurnishedHome]);
  useFrame(({ camera }) => {
    const horizon = Math.acos(
      Math.min(1, WORLD_RADIUS / camera.position.length()),
    );
    cameraDirection.copy(camera.position).normalize();
    const galleryBackdrop = lowPierView && stop === "rowing-gallery" && atGallerySightline(camera);
    const next = { galleryBackdrop };
    for (const r of regions) {
      const group = districtGroups.current[r.id];
      const visible = world === "planet" || !(galleryBackdrop && r.id === "future") &&
        cameraDirection.dot(r.normal) >
        Math.cos(horizon + (r.outer + 9) / WORLD_RADIUS);
      if (group) group.visible = visible;
      const detailDistance = r.id === "projects" ? 38 : 30;
      next[r.id] =
        !(world==="court" && islandOverview) && (r.id === world ||
        (visible && camera.position.distanceToSquared(r.center) < detailDistance ** 2));
    }
    const signature = Object.values(next).join(":");
    if (signature !== lastNear.current) {
      lastNear.current = signature;
      setNear(next);
      if (next.studio) setVisitedHouse(true);
    }
  });
  return (
    <>
      <FirstFrame
        onReady={finishEntrance}
        world={world}
        stop={stop}
        districts={districtGroups}
        surfaceRef={planet}
        assembled={assembly >= entranceAssembly}
      />
      <AnimationDriver animate={animate} />
      <WorldSurfaceFinishes world={world}/>
      <MaterialLighting solar={solar} world={world} animate={animate} />
      <WorldLighting
        {...{ world, stop, night, animate, solar, residentClock }}
      />
      <SolarSky world={world} solar={solar} />
      <AtmosphereSky world={world} solar={solar} animate={animate} />
      <WeatherRain weather={solar.weather} animate={animate} />
      <Stars world={world} daylight={solar.daylight} weather={solar.weather} />
      <Suspense fallback={null}>
        <PlanetSurface
          surfaceRef={planet}
          overview={world==="planet"}
          sunDirection={solar.direction}
          reflectDistrict={reflectedCoast(world,stop)}
          reflectionReady={destinationReady}
          low={tier==="low"}
          water={waterState}
        />
      </Suspense>
      <GlobeChart active={world==="planet"}>
      <ShorelineWater water={waterState} />
      {assembly >= 1 && (
        <Walkways overview={overview} distantTimber={distantBay} daylight={solar.daylight} animate={animate} wind={solar.weather?.wind}/>
      )}
      {assembly >= regions.length+2 && <Suspense fallback={null}>
        <DistantIslets />
      </Suspense>}
      {(assembly >= regions.length+2 || (world === "studio" && ["cable-car", "radar", "pilot-launch", "ferry-deck","meet-deck-officer"].includes(movingRide))) && (
        <Suspense fallback={null}><BayTransport water={waterState} officerClose={world==="studio" && stop==="meet-deck-officer"}
          ridingCable={world === "studio" && movingRide === "cable-car"}
          seatDown={Boolean(exhibitValues["ferry-seat-down"])}
          ridingFerry={world === "studio" && movingRide === "ferry-deck"}
          detailedLaunch={world === "studio" && ["radar", "pilot-launch"].includes(movingRide)}
          onCompass={world === "studio" && stop === "pilot-launch" ? launch.onCompass : undefined}
          headingReadout={launch.heading}/></Suspense>
      )}
      {!overview && assembly >= regions.length + 2 && (
        <WorldResidents
          {...{ animate, visitorColor, onHover, onCue }}
          clock={residentClock}
        />
      )}

      {districtOrder.slice(0, Math.max(0, assembly - 1)).map((region) => {
        // An establishing shot needs the neighboring shores and roofs, without
        // streaming their interiors, operators and near-resolution tool props.
        if(compactNeighbors && region.id!==world && !(world==="court" && region.id==="entertainment") && !(world==="entertainment" && region.id==="court")){
          if(region.id==="entertainment")return null;
          return <group key={region.id} position={region.center} quaternion={region.rotation}>
            <Suspense fallback={null}><OrbitCoast district={region.id} night={night} withPierFrontage/>
              {region.id==="projects" && <CalibrationHall night={night} aligned={false} animate={false} visit={id=>{onBiomeSelect("projects");onStopSelect(id);}}/>}
            </Suspense>
          </group>;
        }
        return <group
          key={region.id}
          name={"WorldDistrict_"+region.id}
          userData={{district:region.id}}
          ref={(node) => {
            districtGroups.current[region.id] = node;
          }}
          position={region.center}
          quaternion={region.rotation}
        >
          {region.id===world && region.id==="studio" && (near.studio || homeDockViews[stop]) && <Suspense fallback={null}><SharedTransitFittings part="HomeFerryShelterDetails" daylight={solar.daylight}/></Suspense>}
          {region.id===world && region.id==="projects" && (near.projects || transferQuayViews[stop]) && <Suspense fallback={null}><SharedTransitFittings part="FoundryTransferQuay" daylight={solar.daylight}/></Suspense>}
          {region.id===world && additionalCrew.filter(person=>person.world===world).map(person=>
            <group key={person.id} position={person.site} rotation-y={person.siteYaw}>
              <PlateResident district={person.district} number={person.number} position={person.feet} rotation-y={person.facing}
                detailed={stop===person.id} streamDistance={20} nearDistance={6.5} />
            </group>)}
          {waterfrontFor(region.id) && <WaterfrontStreet region={region.id} world={world} stop={hostStop} playing={animate} working={Boolean(exhibitValues["edition-"+region.id])}/>}
          {overview && ["studio","projects"].includes(region.id) ? (
            <Suspense fallback={null}>
              <OrbitCoast district={region.id} night={night}/>
              {region.id==="projects" && <CalibrationHall night={night} aligned={false} animate={false}
                visit={id=>{onBiomeSelect("projects");onStopSelect(id);}}/>}
            </Suspense>
          ) : region.id === "studio" ? (
            <HomeRegion
              animate={animate && near.studio}
              night={night}
              dispatchPhase={dispatchPhase} onDelivered={onDelivered}
              turntable={turntable} onTurntableDone={onTurntableDone} onTurntable={onTurntable}
              atEastLanding={world === "studio" && stop === "east-landing"}
              atEastTable={world === "studio" && stop === "east-junction"}
              sailPull={sailPull} onSailDone={onSailDone} onSailPull={onSailPull} loftMotion={loftMotion}
              atSailLoft={world === "studio" && stop === "sail-loft"} atCableWindow={world === "studio" && stop === "cable-car"}
              radar={radar}
              water={waterState}
              lowCableView={distantBay}
              lowLaunchView={lowLaunchView}
              batchShoreWindows={lowLaunchView || lowFoundryOverview || lowWoodland}
              lowRidgeView={tier === "low" && world === "studio" && ["overview", "winding-house"].includes(stop) ? stop : null}
              viewedFromPier={lowPierView || lowFoundryOverview || lowWoodland}
              viewedFromPlate={lowPlateView}
              photoPaper={photoPaper} onPickup={onPickup} atPrintWindow={world === "studio" && stop === "print-window"}
              atRadar={world === "studio" && stop === "radar"}
              atSummitEntrance={world === "studio" && stop === "summit-door"}
              atHouseRoom={world === "studio" && isHomeInterior(stop)}
              clockIso={solar.iso}
              daylight={solar.daylight}
              visited={visitedHouse}
              furnished={visitFurnishedHome || hasFurnishedHome}
              detailed={near.studio}
              reset={roomReset}
              onStopSelect={onStopSelect}
              {...{ onScreenClick, onCue, onHover }}
            />
          ) : region.id === "court" ? (
            <>
              <Suspense fallback={null}>
                {overview ? <OrbitCoast district="court" night={night}/> : <SharedIslandAsset source={afterHoursCoastSource} configure={finishRowingCove} batchStaticMeshes={distantBay ? batchCableCourtCoast : undefined} pavingDistrict="court" night={night}>
                  {root=>(world==="court" || world==="entertainment") && <CinemaQuayFinish root={root}
                    active={stop==="arrival" || stop==="roam:cinema-quay" || stop==="cinema"}
                    water={waterState} rain={solar.weather?.rain??0} sunDirection={solar.direction} low={tier==="low"} ready={destinationReady}/>}
                </SharedIslandAsset>}
                {!overview && <Suspense fallback={null}><SceneryLoft active={world==="court" && stop==="scenery-loft"}
                  raised={Boolean(exhibitValues["scenery-loft"])} animate={animate} night={night}
                  onVisit={()=>{onBiomeSelect("court");onStopSelect("scenery-loft");}}
                  onOperate={()=>onExhibitChange("scenery-loft",!exhibitValues["scenery-loft"])}/></Suspense>}
                {!overview && (world==="court" || world==="entertainment") && <Suspense fallback={null}>
                  <SharedIslandAsset source={cinemaQuayHardware} night={night}/>
                </Suspense>}
                {(near.entertainment || (world === "court" && stop === "arrival")) &&
                  <Suspense fallback={null}><SharedIslandAsset source={listeningJoinerySource} night={night}/></Suspense>}
                <AfterHoursLandingSign />
                <Suspense fallback={null}><CoveBoats water={waterState}/></Suspense>
              </Suspense>
              <group position={[0, legacyContentLift.court, 0]}>
                <Court
                  authoredCoast
                  animate={animate && near.court}
                  detailed={near.court}
                  ballRequests={ballRequests}
                  onCourtActivity={onCourtActivity}
                  onCourtPlay={onCourtPlay}
                  onHover={onHover}
                  onCue={onCue}
                  activeCourt={world === "court" ? stop : null}
                />
              </group>
            </>
          ) : region.id === "trail" ? (
            <Suspense fallback={null}>
              <OutThereRegion
                overview={overview}
                lodgeProof={Boolean(exhibitValues["survey-lodge"])}
                onLodgePrint={() => onExhibitChange("survey-lodge", !exhibitValues["survey-lodge"])}
                plateExposed={plateExposed} onFieldCamera={onStopSelect}
                cableForest={lowCableView || lowLaunchView || lowHomeRoom || lowFoundryOverview}
                foundryBackdrop={tier === "low" && world === "projects" && stop === "arrival"}
                pierBackdrop={lowPierView || lowWorkshopView}
                galleryBackdrop={near.galleryBackdrop}
                animate={animate && near.trail}
                detailed={near.trail}
                night={night}
                stop={world === "trail" ? hostStop : null}
                onJournalOpen={() => onContentOpen("notes")}
                wind={solar.weather?.wind}
              />
            </Suspense>
          ) : region.id === "projects" ? (
            <Suspense fallback={null}>
              <MadeCampusRegion
                solar={solar} daylight={solar.daylight}
                lowCableView={distantBay || lowHomeRoom}
                lowLaunchView={lowLaunchView || lowHomeRoom || lowWoodland}
                lowOverview={lowFoundryOverview}
                viewedFromPier={lowPierView || lowLaunchView || lowWorkshopView || lowHomeRoom || lowWoodland}
                keynoteIndex={keynoteIndex}
                galleryBackdrop={near.galleryBackdrop}
                activeProject={world === "projects" ? hostStop : null}
                folio={folio}
                exhibitValues={exhibitValues}
                onExhibitChange={onExhibitChange}
                onVisit={(id) => {
                  onBiomeSelect("projects");
                  onStopSelect(id);
                }}
                onWorld={() => onBiomeSelect("planet")}
                detailed={near.projects}
                websiteEnabled={pointerEnabled && world === "projects"}
                compactExhibit={compactExhibit}
                animate={animate && near.projects}
                night={night}
                onProjectOpen={onProjectOpen}
                onToolsOpen={() => onContentOpen("skills")}
                onHover={onHover}
              />
            </Suspense>
          ) : region.id === "entertainment" ? (
            <group position={[0, legacyContentLift.entertainment, 0]}>
              <AfterHours
                atScenery={world === "entertainment" && stop === "scenery-press"}
                sceneryPainted={Boolean(exhibitValues["scenery-shop"])}
                onSceneryVisit={() => { onBiomeSelect("entertainment"); onStopSelect(stop === "scenery-shop" ? "scenery-press" : "scenery-shop"); }}
                onPaintScenery={() => onExhibitChange("scenery-shop", !exhibitValues["scenery-shop"])}
                authoredCoast
                ticket={ticket} atTicket={world === "entertainment" && stop === "ticket-cart"} onTicketVisit={onTicketVisit}
                atRowingFloat={world === "entertainment" && stop === "rowing-float"}
                squared={exhibitValues?.["rowing-blade"] === "squared"}
                onTurnBlade={() => onExhibitChange("rowing-blade", exhibitValues?.["rowing-blade"] === "squared" ? "feathered" : "squared")}
                onRowingVisit={() => {
                  onBiomeSelect("entertainment");
                  onStopSelect("rowing-gallery");
                }}
                listeningFromPier={islandOverview || lowPierView || lowFoundryOverview || lowWoodland}
                channel={channel}
                onChannelChange={onChannelChange}
                detailed={near.entertainment}
                animate={animate && near.entertainment}
                night={night}
                onContentOpen={onContentOpen}
                onHover={onHover}
                onCue={onCue}
                onStopSelect={onStopSelect}
              />
            </group>
          ) : (
            <FutureStudio
              overview={overview}
              atPaperMill={world === "future" && (stop === "paper-mill" || stop === "meet-papermaker")}
              paperRaised={Boolean(exhibitValues["paper-mill"])}
              onPaperMillVisit={() => { onBiomeSelect("future"); onStopSelect("paper-mill"); }}
              onLiftPaper={() => onExhibitChange("paper-mill", !exhibitValues["paper-mill"])}
              album={album}
              atFieldnotes={world === "future"} proofRolled={exhibitValues.broadside === "note"}
              onWindProof={() => onExhibitChange("broadside", exhibitValues.broadside === "note" ? "print" : "note")}
              panorama={(distantBay || lowHomeRoom || lowFoundryOverview) && world !== "future"}
              stop={stop}
              detailed={near.future}
              animate={animate && near.future}
              onStopSelect={onStopSelect}
              onHover={onHover}
              onCue={onCue}
              night={night}
              onContentOpen={onContentOpen}
            />
          )}
          {world === "planet" &&
            region.id !== "entertainment" &&
            !near[region.id] && (
              <Html
                position={globePoint(region.center.clone().add(new THREE.Vector3(0,region.id==="studio"?APARTMENT_LEVEL+7.5:7.5,0))).sub(region.center)}
                center
                occlude={[labelOccluder]}
                zIndexRange={[5, 1]}
              >
                <button
                  className="planet-label"
                  data-district={region.id}
                  aria-label={`Explore ${region.label}`}
                  onClick={() => onBiomeSelect(region.id)}
                >
                  <span className="planet-label-full">{region.label}</span>
                  <span className="planet-label-number" aria-hidden="true">
                    {
                      {
                        studio: "01",
                        projects: "02",
                        entertainment: "03",
                        court: "03",
                        trail: "04",
                        future: "05",
                      }[region.id]
                    }
                  </span>
                  <span className="planet-label-short">
                    {
                      {
                        studio: "Home",
                        court: "After hours",
                        trail: "Outdoors",
                        projects: "Foundry",
                        entertainment: "After hours",
                        future: "Fieldnotes",
                      }[region.id]
                    }
                  </span>
                  <UiIcon />
                </button>
              </Html>
            )}
        </group>;
      })}
      {assembly >= regions.length + 2 && <WalkingPaths />}
      </GlobeChart>
      <PostEffects world={world} daylight={solar.daylight} />
      <LiveVisitors active={entered && world !== "planet"} stop={stop} animate={animate} />
      {stop.startsWith("roam") && (
        <VisitorWalker
          key={`${stop}:${reset}`}
          world={world}
          roof={stop === "roam:roof"}
          entry={stop.startsWith("roam:") ? stop.slice(5) : undefined}
          enabled={animate}
          color={visitorColor}
          onStatus={onWalkerStatus}
          onExit={onWalkExit}
        />
      )}
      <StreetViewMarkers
        world={world}
        stop={stop}
        onSelect={onStopSelect}
        onHover={onHover}
      />
      <CameraRig
        tier={tier}
        water={waterState}
        cableWindow={cableWindow} launchView={launch.view}
        residentClock={residentClock}
        introBottom={introBottom}
        world={world}
        stop={stop}
        reset={reset}
        animate={animate}
        onArrive={onBiomeSelect}
      />
    </>
  );
}
// Read the completed frame before WebGL releases its drawing buffer. The
// shutter wakes a paused canvas for one render, including its normal effects.
function PhotoShutter({ cameraRef, stop, onLensReady }) {
  const scene = useThree(state => state.scene);
  const camera = useThree(state => state.camera);
  const gl = useThree(state => state.gl);
  const invalidate = useThree(state => state.invalidate);
  useLayoutEffect(() => {
    let pending = null;
    let ready = false;
    let wake = 0;
    let timeout = 0;
    function cancel() {
      clearTimeout(timeout);
      pending?.resolve(null);
      pending = null;
    }
    onLensReady(null);
    cameraRef.current = () => new Promise((resolve, reject) => {
      cancel();
      pending = { resolve, reject };
      timeout = window.setTimeout(cancel, 20000);
      invalidate();
    });
    let subjectDrawn = false;
    const stopWatching = observeCameraDraw(scene, camera, list => {
      if ((!ready || pending) && exposureFrameReady(list)) subjectDrawn = true;
    });
    const unsubscribe = addAfterEffect(() => {
      const frameReady = subjectDrawn;
      subjectDrawn = false;
      if (ready && !pending) return;
      if (!frameReady) {
        if (!wake && !document.hidden) {
          wake = requestAnimationFrame(() => { wake = 0; invalidate(); });
        }
        return;
      }
      if (!ready) {
        ready = true;
        onLensReady(stop);
      }
      if (pending) {
        const shot = pending;
        pending = null;
        clearTimeout(timeout);
        try { gl.domElement.toBlob(shot.resolve, "image/jpeg", .92); }
        catch (error) { shot.reject(error); }
      }
    });
    invalidate();
    return () => {
      unsubscribe();
      stopWatching();
      cancelAnimationFrame(wake);
      cancel();
      cameraRef.current = null;
      onLensReady(null);
    };
  }, [cameraRef, stop, onLensReady, gl, scene, camera, invalidate]);
  return null;
}

export function clearFailedModel(source) {
  useGLTF.clear(source);
}

export default function WorldScene(props) {
  const [activeTier, setActiveTier] = useState(props.tier);
  const [activeDpr, setActiveDpr] = useState(null);
  const { onTier } = props;
  const reportTier = useCallback(
    (tier, dpr) => {
      setActiveTier(tier);
      setActiveDpr(dpr);
      onTier?.(tier);
    },
    [onTier],
  );
  return (
    <GraphicsGate onUnavailable={props.onUnavailable}>
      <Canvas
        shadows={activeTier !== "low"}
        dpr={activeDpr || tierSettings[activeTier]?.dpr || 1}
        frameloop="demand"
        camera={{
          position: [0, WORLD_RADIUS * 2.1, WORLD_RADIUS * 0.9],
          fov: 45,
          near: 0.22,
          far: 1200,
        }}
        gl={{
          // Native edge AA also covers the low tier, which skips the composer.
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          stencil: false,
        }}
        fallback={
          <p className="scene-fallback-message">
            The index and reading view work without 3D.
          </p>
        }
      >
        <GraphicsHealth onUnavailable={props.onUnavailable} />
        {props.photoCamera && <PhotoShutter cameraRef={props.photoCamera} stop={props.stop} onLensReady={props.onPhotoLensReady} />}
        <ScenePointer
          enabled={props.pointerEnabled}
          animate={props.animate}
          cursor={props.hoverCursor}
          onHover={props.onHover}
        />
        <QualityProvider
          ceiling={props.tier}
          preference={props.graphicsMode}
          onTier={reportTier}
          active={props.animate}
        >
          <RoomMaterialProvider>
            <ConnectedWorld {...props} />
          </RoomMaterialProvider>
        </QualityProvider>
      </Canvas>
    </GraphicsGate>
  );
}
