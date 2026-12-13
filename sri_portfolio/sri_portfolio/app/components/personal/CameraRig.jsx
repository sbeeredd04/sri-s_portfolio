"use client";
import {islandOverviewFrame} from "../../lib/island-overview-frame.mjs";
import {globeCenter,globeFrame,globeFov,globePoint} from "../../lib/globe-chart.mjs";
import { surveyPressView } from "../../lib/out-there-survey-lodge.mjs";
import { sceneryViews } from "../../lib/scenery-paint-site.mjs";
import { residentCamera, residentInteriorDepth } from "../../lib/resident-visits.mjs";
import { waterfrontCamera, waterfrontInteriorDepth, waterfrontSelection } from "../../lib/waterfront-workshops.mjs";
import { woodlandViews } from "../../lib/out-there-fieldworks.mjs";
import {studioFronts} from "../../lib/foundry-studio-fronts.mjs";
import {quaySubjects} from "../../lib/foundry-sample-quay.mjs";
import {foundryStudyByStop} from "../../lib/foundry-improvements.mjs";
import {homeDockViews,sharedRideViews,transferQuayViews} from "../../lib/shared-improvement-visits.mjs";
import { ferryDeckView, passengerFerry, launchSeatView, newVesselPose, pilotLaunch, sampleVesselPose } from "../../lib/launch-ride.mjs";
import { dispatchView } from "../../lib/home-dispatch.mjs";
import { newCablePose, sampleCableCar, cableWindowView, summitLaneIndex } from "../../lib/home-cables.mjs";
import { chartView } from "../../lib/fieldnotes-chart-view.mjs";
import { fieldnotesBindingView } from "../../lib/fieldnotes-binding-view.mjs";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CameraControls, CameraControlsImpl } from "@react-three/drei";
import * as THREE from "three";
import { streetStop } from "../../lib/street-view.mjs";
import { beginBridgeWalk, bridgeEyeHeight, bridgeRouteBetween, sampleBridgeWalk } from "../../lib/bridge-walk.mjs";
import { beginRowingWalk, sampleRowingWalk } from "../../lib/after-hours-rowing-walk.mjs";
import { placeStops } from "../../lib/place-stops.mjs";
import {
  studioArrival,
  APARTMENT_LEVEL,
  apartmentPoint,
  studioDeskView,
  studioBookView,
  studioInteriorPolarLimits,
} from "../../lib/studio-layout.mjs";
import { cameraLimits } from "../../lib/camera-limits.mjs";
import { createCameraGroundIndex, keepCameraAboveGround, exteriorOrbitMaxPolar } from "../../lib/camera-ground-clearance.mjs";
import { courtViews } from "../../lib/court-layout.mjs";
import { trailView } from "../../lib/valley-layout.mjs";
import { outTherePhotoViews } from "../../lib/out-there-photo.mjs";
import { outThereArrival, outThereStop } from "../../lib/out-there-site.mjs";
import { workbenchOrbitLimits } from "../../lib/made-workbench.mjs";
import { madeStop, madeSites, madeGalleryOrbitLimits } from "../../lib/made-campus-views.mjs";
import { homeCrossingView } from "../../lib/home-crossing.mjs";
import { homeArrival, homePromenade, homeHarbor } from "../../lib/home-site.mjs";
import { photoCounterView } from "../../lib/home-photo-window.mjs";
import { eastLandingView, eastTableView } from "../../lib/home-east-junction.mjs";
import { windingHouseView } from "../../lib/home-winding.mjs";
import { sailLoftView } from "../../lib/home-sail-loft.mjs";
import { summitEntranceView } from "../../lib/home-summit-entrance.mjs";
import { radarView } from "../../lib/home-harbor-radar.mjs";
import { homeDockArrival, quayStudioView } from "../../lib/home-waterfront.mjs";
import {
  afterHoursArrival,
  raisedContentPoint,
  legacyContentLift,
} from "../../lib/authored-island-sites.mjs";
import { campusArrival } from "../../lib/campus-layout.mjs";
import { fieldnotesArrival } from "../../lib/fieldnotes-layout.mjs";
import { wandererCamera } from "../../lib/resident-motion.mjs";
import {
  WORLD_RADIUS,
  regions,
  worldPoint,
  safeCameraPoint,
  surfaceHeight,
} from "../../lib/world-layout.mjs";

// Arrival cinematic: a longer flight that lifts with the distance covered
// and swings about the destination's up axis before it settles.
function arrivalShot(from, to, arrival) {
  if (!arrival) return { arrival: false, duration: 2.8, lift: 0, swing: 0 };
  const angle = from
    .clone()
    .normalize()
    .angleTo(to.position.clone().normalize());
  return {
    arrival: true,
    duration: 3.6 + Math.min(1.2, angle),
    lift: Math.min(140, angle * WORLD_RADIUS * 0.28),
    swing: 0.5,
  };
}

export default function CameraRig({
  introBottom = 0,
  tier,
  world,
  stop = "arrival",
  reset,
  animate,
  onArrive,
  residentClock,
  cableWindow, launchView,
  water,
}) {
  const controls = useRef(),
    flight = useRef(null),
    initialized = useRef(false);
  const [controlsReady, setControlsReady] = useState(false);
  const attachControls = useCallback((value) => {
    controls.current = value;
    setControlsReady(Boolean(value));
  }, []);
  const focused = useRef("planet"),
    lastRequest = useRef(null),
    exitDistance = useRef(75);
  const { camera, invalidate, size, gl, scene } = useThree();
  const vesselPose = useMemo(newVesselPose, []);
  const cabinPose = useMemo(newCablePose, []);
  const groundIndex = useMemo(() => createCameraGroundIndex(scene), [scene]);
  const nextGroundRefresh = useRef(0);
  const scratch = useMemo(
    () => ({
      position: new THREE.Vector3(),
      target: new THREE.Vector3(),
      direction: new THREE.Vector3(),
      up: new THREE.Vector3(),
      offset: new THREE.Vector3(),
      rotation: new THREE.Quaternion(),
    }),
    [],
  );
  // Any key, click or scroll during an arrival skips straight to the shot.
  useEffect(() => {
    const skip = () => {
      const f = flight.current;
      if (f?.arrival && f.elapsed < f.duration) {
        f.elapsed = f.duration;
        invalidate();
      }
    };
    const element = gl.domElement;
    element.addEventListener("pointerdown", skip);
    element.addEventListener("wheel", skip, { passive: true });
    window.addEventListener("keydown", skip);
    return () => {
      element.removeEventListener("pointerdown", skip);
      element.removeEventListener("wheel", skip);
      window.removeEventListener("keydown", skip);
    };
  }, [gl, invalidate]);

  const street = streetStop(world, stop);
  const roaming = stop.startsWith("roam");
  const phone = size.width < 560;
  const portraitFrame = phone || size.width < size.height;
  const mapFrame=globeFrame(size.width,size.height,introBottom);
  const overviewFrame = useMemo(() => islandOverviewFrame(world,stop,size.width,size.height), [world,stop,size.width,size.height]);
  const mapNear=mapFrame.distance*.84, mapFar=mapFrame.distance*1.28;
  const shortPhone = phone && size.height <= 730;
  const followingWanderer = world === "studio" && stop === "walk";
  const landscape = size.width >= 600 && size.height < 560;
  const keepAboveGround = (point) => keepCameraAboveGround(point, groundIndex);
  const homeShot = world === "studio"
    ? { "winding-house": windingHouseView, "quay-studio": quayStudioView, "east-landing": eastLandingView, "east-junction": eastTableView, "summit-door": summitEntranceView, "sail-loft": sailLoftView, "print-window": photoCounterView, dispatch: dispatchView, radar: radarView, arrival: homeDockArrival, overview: homeArrival, promenade: homePromenade, harbor: homeHarbor, viaduct: homeCrossingView }[stop]
    : null;
  const interiorShot = world === "studio"
    ? { desk: studioDeskView, bookshelf: studioBookView }[stop]
    : null;
  const gallerySite = world === "projects" && ["agentex", "gitcue", "mesa", "csdna", "soda"].includes(stop)
    ? madeSites.find(site => site.id === stop) : null;
  function constrainInteriorOrbit(c) {
    if (world === "projects" && stop === "workbench" && focused.current === "projects" && !flight.current && !street && !roaming) {
      const origin=worldPoint("projects",[0,0,0]);
      const targetHeight=c.getTarget(scratch.target).sub(origin).dot(camera.up);
      const limits=workbenchOrbitLimits(c.distance,targetHeight);
      c.minDistance=limits.minDistance;c.maxDistance=limits.maxDistance;
      c.minPolarAngle=limits.minPolar;c.maxPolarAngle=limits.maxPolar;
      c.minAzimuthAngle=limits.minAzimuth;c.maxAzimuthAngle=limits.maxAzimuth;
      const distance=THREE.MathUtils.clamp(c.distance,limits.minDistance,limits.maxDistance);
      const polar=THREE.MathUtils.clamp(c.polarAngle,limits.minPolar,limits.maxPolar);
      const azimuth=THREE.MathUtils.clamp(c.azimuthAngle,limits.minAzimuth,limits.maxAzimuth);
      if(Math.abs(distance-c.distance)>.00001||Math.abs(polar-c.polarAngle)>.00001||Math.abs(azimuth-c.azimuthAngle)>.00001){
        c.dollyTo(distance,false);c.rotateTo(azimuth,polar,false);c.update(0);invalidate();
      }
      return;
    }
    if (gallerySite && focused.current === "projects" && !flight.current && !street && !roaming) {
      const origin = worldPoint("projects", gallerySite.center);
      const targetHeight = c.getTarget(scratch.target).sub(origin).dot(camera.up);
      const limits = madeGalleryOrbitLimits(gallerySite, c.distance, targetHeight);
      c.minDistance = limits.minDistance;
      c.maxDistance = limits.maxDistance;
      c.minPolarAngle = limits.minPolar;
      c.maxPolarAngle = limits.maxPolar;
      c.minAzimuthAngle = limits.minAzimuth;
      c.maxAzimuthAngle = limits.maxAzimuth;
      const distance = THREE.MathUtils.clamp(c.distance, limits.minDistance, limits.maxDistance);
      const polar = THREE.MathUtils.clamp(c.polarAngle, limits.minPolar, limits.maxPolar);
      const azimuth = THREE.MathUtils.clamp(c.azimuthAngle, limits.minAzimuth, limits.maxAzimuth);
      if (Math.abs(distance-c.distance) > .00001 || Math.abs(polar-c.polarAngle) > .00001 || Math.abs(azimuth-c.azimuthAngle) > .00001) {
        c.dollyTo(distance, false);
        c.rotateTo(azimuth, polar, false);
        c.update(0);
        invalidate();
      }
      return;
    }
    if (!interiorShot || focused.current !== "studio" || flight.current || street || roaming) return;
    const origin = worldPoint("studio", apartmentPoint([0, 0, 0]));
    const targetHeight = c.getTarget(scratch.target).sub(origin).dot(camera.up);
    const limits = studioInteriorPolarLimits(c.distance, targetHeight);
    c.minPolarAngle = limits.min;
    c.maxPolarAngle = limits.max;
    // Re-clamp after dolly too: a fixed angle range would pierce a slab when
    // the orbit radius grows. CameraControls also clamps the drag end angle.
    const polar = THREE.MathUtils.clamp(c.polarAngle, limits.min, limits.max);
    if (Math.abs(polar-c.polarAngle) > .00001) {
      c.rotateTo(c.azimuthAngle, polar, false);
      c.update(0);
      invalidate();
    }
  }
  const photoShot = world === "trail" && (stop === "field-camera" || Object.hasOwn(outTherePhotoViews, stop));
  const officerFrame=world==="studio" && stop==="meet-deck-officer" ? residentCamera(world,stop,portraitFrame) : null;
  const rideDetail=world==="studio" ? sharedRideViews[stop] : null;
  const movingRide=rideDetail?.ride || stop;
  const onFerry = world === "studio" && (movingRide === "ferry-deck" || Boolean(officerFrame));
  const onLaunch = world === "studio" && (movingRide === "pilot-launch" || onFerry);
  const ridingCable = world === "studio" && movingRide === "cable-car";
  const printWindowShot = world === "studio" && stop === "print-window";
  const junctionView = homeShot === eastLandingView || homeShot === eastTableView;
  const closeFar = tier !== "low" ? null
    : (world==="projects" && quaySubjects[stop] ? (stop==="receiving-warehouse" ? 96 : 32) : null) ?? residentInteriorDepth(world,stop) ?? waterfrontInteriorDepth(world,stop) ?? (world==="projects" && ["calibration-bench","gauge-room","calibration-glaze"].includes(stop) ? 48 : world==="projects" && stop==="calibration-hall" ? 132 : null) ?? (world==="projects" && foundryStudyByStop[stop] ? 34
    : stop === "sail-loft" && world === "studio" ? 85
    : world === "trail" && stop === "bark-shelter" ? 14
    : world === "trail" && (stop === "redwood-bough" || stop === "redwood-roots") ? 70
    : world === "trail" && stop === "stone-overlook-rail" ? 34
    : world === "trail" && stop === "stone-overlook" ? 105
    : world === "trail" && ["redwood-grove","forestry-station","field-jetty"].includes(stop) ? 170
    : null);
  const ticketShot = world === "entertainment" && stop === "ticket-cart";
  const exchangeShot = world === "projects" && ["water-landing","bridge-bearing","calibration-hall","calibration-glaze","gauge-room","calibration-bench","signal-yard","sample-quay","optics-counter","optics-seated","sample-launch"].includes(stop);
  const rowingShot = world === "entertainment" && (stop === "rowing-gallery" || stop === "rowing-float");
  const fixedPierShot = Boolean(rideDetail) || homeShot === windingHouseView || onLaunch || rowingShot || ticketShot || exchangeShot || junctionView || world === "studio" && (stop === "radar" || stop === "dispatch" || stop === "sail-loft");
  const technicianShot = world === "projects" && stop === "technician";
  const bookstallShot = world === "future" && stop === "broadside";
  const readingWorkbench = world === "projects" && stop === "workbench-folio";
  const aetherTableShot = world === "projects" && stop === "aether";
  const aetherMonitorShot = world === "projects" && stop === "aether-monitor";
  const aetherWindowShot = world === "projects" && stop === "aether-window";
  const bindingShot = world === "future" && ["binding", "chart", "field-album"].includes(stop);
  const readingCamera = stop === "chart" ? chartView : fieldnotesBindingView;
  const streetFov = portraitFrame ? street?.portraitFov ?? street?.fov : street?.fov;
  const transferShot=world==="studio"?homeDockViews[stop]:world==="projects"?(studioFronts[stop] || quaySubjects[stop] || transferQuayViews[stop] || foundryStudyByStop[stop]?.view):null;
  const printView = world === "trail" && stop === "fern-press" ? surveyPressView : world === "entertainment" && sceneryViews[stop];
  const printLens = printView && (portraitFrame ? printView.portrait : printView);
  const workshopShot = officerFrame ? null : (printLens && {...printLens,position:raisedContentPoint(world,printLens.position),target:raisedContentPoint(world,printLens.target)}) || (transferShot && (portraitFrame?transferShot.portrait:transferShot)) || residentCamera(world,stop,portraitFrame) || waterfrontCamera(world,stop,portraitFrame);
  const fieldOfView = world==="planet" ? globeFov : (rideDetail ? rideDetail.fov+(portraitFrame?11:0) : null) ?? officerFrame?.fov ?? workshopShot?.fov ?? streetFov ?? (
    bookstallShot && shortPhone && !landscape ? 94 :
    exchangeShot ? (portraitFrame ? placeStops.projects.find(s => s.id === stop).portrait.fov : placeStops.projects.find(s => s.id === stop).fov) :
    rowingShot || ticketShot ? (portraitFrame ? placeStops.entertainment.find(s => s.id === stop).portrait.fov : placeStops.entertainment.find(s => s.id === stop).fov) :
    onLaunch ? (launchView === "compass" ? (portraitFrame ? 55 : 37) : (portraitFrame ? 75 : 60)) :
    ridingCable ? (portraitFrame ? 74 : 64) : bindingShot ? (portraitFrame ? readingCamera.portrait : readingCamera).fov : interiorShot
      ? (portraitFrame ? interiorShot.portrait : interiorShot).fov || 45
      : world === "future" && stop === "arrival"
      ? (portraitFrame ? fieldnotesArrival.portrait : fieldnotesArrival).fov
      : homeShot
      ? (portraitFrame ? homeShot.portrait : homeShot).fov
      : world === "court" && stop === "arrival"
        ? portraitFrame
          ? afterHoursArrival.portrait.fov
          : afterHoursArrival.fov
        : world === "projects" && madeStop(stop)
          ? (portraitFrame
              ? madeStop(stop).portrait?.fov
              : madeStop(stop).fov) || 55
          : world === "trail" && outThereStop(stop)
            ? (portraitFrame
                ? outThereStop(stop).portrait?.fov
                : outThereStop(stop).fov) || 55
            : portraitFrame
              ? (world === "court" && stop === "arrival"
                  ? courtViews.arrival.portrait.fov
                  : world === "studio" && stop === "arrival"
                    ? studioArrival.portrait.fov
                    : world === "projects" && stop === "arrival"
                      ? campusArrival.portrait.fov
                      : world === "trail" && stop === "arrival"
                        ? outThereArrival.portrait.fov
                        : placeStops[world]?.find((s) => s.id === stop)
                            ?.portrait?.fov) || 60
              : landscape
                ? 50
                : placeStops[world]?.find((s) => s.id === stop)?.fov || 45);
  function lookFromVehicle(position, target) {
    if (rideDetail) {
      const pose=ridingCable?cabinPose:vesselPose;
      if(ridingCable)sampleCableCar(summitLaneIndex,water.time.value,water.wind.value*15,pose);
      else sampleVesselPose(onFerry?passengerFerry:pilotLaunch,water.time.value,water.wind.value*15,pose);
      position.fromArray(rideDetail.position).applyQuaternion(pose.rotation).add(pose.position);
      target.fromArray(rideDetail.target).applyQuaternion(pose.rotation).add(pose.position);
      position.y+=WORLD_RADIUS;target.y+=WORLD_RADIUS;
      return;
    }
    if (onLaunch) {
      sampleVesselPose(onFerry ? passengerFerry : pilotLaunch, water.time.value, water.wind.value * 15, vesselPose);
      if (onFerry) ferryDeckView(vesselPose, launchView, position, target,officerFrame);
      else launchSeatView(vesselPose, launchView, position, target);
      return;
    }
    sampleCableCar(summitLaneIndex, water.time.value, water.wind.value*15, cabinPose);
    cableWindowView(cabinPose, cableWindow, position, target);
  }
  function destination(id) {
    if (overviewFrame && id === world) return {position:worldPoint(id,overviewFrame.position),target:worldPoint(id,overviewFrame.target),up:new THREE.Vector3(0,1,0)};
    if (workshopShot && id === world) return {position:worldPoint(id,workshopShot.position),target:worldPoint(id,workshopShot.target),up:regions.find(r=>r.id===id).normal.clone()};
    if (id === "studio" && (ridingCable || onLaunch)) {
      const position = new THREE.Vector3(), target = new THREE.Vector3();
      lookFromVehicle(position,target);
      return {position,target,up:new THREE.Vector3(0,1,0)};
    }
    if (street && id !== "planet") {
      if (street.worldPosition) {
        const up = new THREE.Vector3(...street.up);
        return {
          position: new THREE.Vector3(...street.worldPosition).addScaledVector(
            up,
            bridgeEyeHeight,
          ),
          target: new THREE.Vector3(...street.worldLook).addScaledVector(
            up,
            bridgeEyeHeight,
          ),
          up,
        };
      }
      const [x, z] = street.point;
      const y =
        (id === "studio"
          ? APARTMENT_LEVEL + 0.15
          : (street.height ?? surfaceHeight(id, x, z))) +
        1.68 +
        (legacyContentLift[id] || 0);
      return {
        position: worldPoint(
          id,
          id === "studio"
            ? apartmentPoint([x, y - APARTMENT_LEVEL, z])
            : [x, y, z],
        ),
        target: worldPoint(id, [
          street.look[0] + (id === "studio" ? -3.5 : 0),
          street.lookHeight != null ? street.lookHeight + 1.53 : y - 0.15,
          street.look[1] + (id === "studio" ? -23.4 : 0),
        ]),
        up: regions.find((r) => r.id === id).normal.clone(),
      };
    }
    if (id === "studio" && followingWanderer)
      return wandererCamera(residentClock.elapsed);
    if (id === "studio" && homeShot) {
      const view = portraitFrame ? homeShot.portrait : homeShot;
      return {
        position: worldPoint(id, view.position),
        target: worldPoint(id, view.target),
        up: regions.find((r) => r.id === id).normal.clone(),
      };
    }
    // A higher phone elevation opens the water channels between islands while
    // retaining the complete cluster; moving closer clipped the outer shores.
    if (id === "planet") {
      return {
        position: new THREE.Vector3(.10,.94,.32).normalize().multiplyScalar(mapFrame.distance).add(globeCenter),
        target: globeCenter.clone(),
        up: new THREE.Vector3(0,1,0),
      };
    }
    const region = regions.find((r) => r.id === id);
    const closeStop =
      id === "studio" && stop === "desk"
        ? studioDeskView
        : id === "studio" && stop === "bookshelf"
          ? studioBookView
          : id === "projects"
        ? madeStop(stop)
        : id === "trail"
          ? outThereStop(stop)
          : id === "court" && stop === "arrival"
            ? afterHoursArrival
            : id === "studio" && stop === "arrival"
              ? studioArrival
              : id === "projects" && stop === "arrival"
                ? campusArrival
                : id === "future" && stop === "arrival"
                  ? fieldnotesArrival
                  : placeStops[id]?.find((s) => s.id === stop);
    const portrait = portraitFrame
      ? closeStop?.portrait ||
        (id === "trail" && stop === "arrival" ? outThereArrival.portrait : null)
      : null;
    const local =
      portrait?.position ||
      closeStop?.position ||
      (id === "studio"
        ? [2.7, 2.85, 4.4]
        : id === "court"
          ? courtViews.arrival.position
          : id === "projects"
            ? [18, 17, 29]
            : id === "entertainment"
              ? [11, 8, 17]
              : id === "future"
                ? fieldnotesArrival.position
                : id === "trail"
                  ? outThereArrival.position
                  : [9, 10, 19]);
    const localTarget =
      portrait?.target ||
      closeStop?.target ||
      (id === "studio"
        ? [-0.4, 1.75, -1.15]
        : id === "court"
          ? courtViews.arrival.target
          : id === "trail"
            ? outThereArrival.target
            : id === "entertainment"
              ? [2, 1.6, 0]
              : [0, 1, 0]);
    const target = worldPoint(
      id,
      id === "studio"
        ? apartmentPoint(localTarget)
        : raisedContentPoint(id, localTarget),
    );
    const position = worldPoint(
      id,
      id === "studio" ? apartmentPoint(local) : raisedContentPoint(id, local),
    );
    if (phone && !portrait) {
      const frameScale = THREE.MathUtils.clamp(
        0.9 / (size.width / size.height),
        1.15,
        2.2,
      );
      position.sub(target).multiplyScalar(frameScale).add(target);
    }
    return {
      position,
      target,
      up: closeStop?.up
        ? new THREE.Vector3(...closeStop.up).normalize()
        : region.normal.clone(),
    };
  }

  function begin(id, immediate = false, previousStreet, onRowingStairs = false) {
    if (!controls.current) return;
    const to = destination(id);
    // Arriving at a new place from elsewhere plays as a short cinematic.
    const arrival = focused.current !== id && id !== "planet" && !street;
    exitDistance.current = Math.max(
      75,
      to.position.distanceTo(to.target) * 1.8,
    );
    focused.current = id;
    controls.current.minDistance = 0.2;
    const limits = cameraLimits(destination("planet").position.length());
    controls.current.maxDistance = id === "planet" ? mapFar : limits.maxDistance;
    camera.far = closeFar ?? limits.far;
    camera.updateProjectionMatrix();
    controls.current.minAzimuthAngle = -Infinity;
    controls.current.maxAzimuthAngle = Infinity;
    controls.current.minPolarAngle = 0.04;
    controls.current.maxPolarAngle = id === "planet"
      ? Math.PI / 2.15
      : interiorShot || gallerySite || street || photoShot || aetherMonitorShot ? Math.PI - 0.04 : exteriorOrbitMaxPolar;
    controls.current.setFocalOffset(0, 0, 0, false);
    if (immediate) {
      camera.up.copy(to.up);
      controls.current.updateCameraUp();
      controls.current.setLookAt(
        ...to.position.toArray(),
        ...to.target.toArray(),
        false,
      );
      controls.current.update(0);
      controls.current.minDistance = id === "planet" ? mapNear : workshopShot || street || bookstallShot || readingWorkbench || aetherTableShot || technicianShot || bindingShot || fixedPierShot || (world === "entertainment" && stop === "projector") ? .2 : 3.2;
      flight.current = null;
      constrainInteriorOrbit(controls.current);
    } else {
      const from = camera.position.clone();
      const bridgeWalk = beginBridgeWalk(previousStreet, street, flight.current?.bridgeWalk,
        camera.getWorldDirection(scratch.direction));
      flight.current = {
        bridgeWalk,
        rowingWalk: onRowingStairs ? beginRowingWalk(from,to.position,
          controls.current.getTarget(new THREE.Vector3()),to.target,stop === "rowing-float") : null,
        from,
        to: to.position,
        fromTarget: controls.current.getTarget(new THREE.Vector3()),
        target: to.target,
        fromUp: camera.up.clone(),
        up: to.up,
        rotation: new THREE.Quaternion().setFromUnitVectors(
          from.clone().normalize(),
          to.position.clone().normalize(),
        ),
        elapsed: 0,
        ...arrivalShot(from, to, arrival),
      };
    }
    invalidate();
  }
  useLayoutEffect(() => {
    if (roaming) {
      flight.current = null;
      lastRequest.current = null;
      return;
    }
    // Drei creates its control after the parent effect. A missing ref is not
    // an initialized camera; wait for attachment before consuming navigation.
    if (!controlsReady || !controls.current) return;
    camera.fov = overviewFrame?.fov ?? fieldOfView;
    camera.near = world === "planet" ? 2 : (onLaunch || rideDetail) ? .07 : .22;
    camera.far = closeFar ?? cameraLimits(destination("planet").position.length()).far;
    camera.clearViewOffset();
    const wideHeading = stop === "arrival" || (world === "future" && stop === "garden-overview");
    if (world === "planet") {
      camera.setViewOffset(size.width,size.height,mapFrame.offsetX,mapFrame.offsetY,size.width,size.height);
    } else if (overviewFrame) {
      camera.setViewOffset(size.width,size.height,overviewFrame.offsetX,overviewFrame.offsetY,size.width,size.height);
    } else if (street || workshopShot || rideDetail || homeShot === windingHouseView || onLaunch || rowingShot || ticketShot || exchangeShot || junctionView || homeShot === summitEntranceView || homeShot === sailLoftView) {
      // Eye-level exploration keeps the optical center in the middle of the view.
    } else if (readingWorkbench && !landscape) {
      // Clear the printed lower edge above the stacked controls on a short phone.
      const offset = phone
        ? Math.min(54, Math.max(0, (730 - size.height) * .36)) - .025 * size.height
        : Math.min(28, size.height * .035);
      camera.setViewOffset(size.width, size.height, 0, offset, size.width, size.height);
    } else if (landscape) {
      // The compact layout puts project exhibit controls on the right.
      const showBesideExhibitControls = gallerySite && size.width <= 1000 && size.height <= 500;
      camera.setViewOffset(
        size.width,
        size.height,
        size.width * (showBesideExhibitControls ? 0.04 : -0.15),
        0,
        size.width,
        size.height,
      );
    } else if (size.width < 900) {
      const offset = world === "projects" && stop === "keynote" && size.width < 560
            ? -size.height * 0.1
            : world === "trail" && stop === "overlook" && size.width < 560
              ? size.height * 0.045
              : -size.height *
                (wideHeading ? size.width < 560 ? 0.035 : 0.065 : 0.025);
      camera.setViewOffset(
        size.width,
        size.height,
        0,
        offset,
        size.width,
        size.height,
      );
    } else
      camera.setViewOffset(
        size.width,
        size.height,
        wideHeading ? -size.width * 0.1 : 0,
        0,
        size.width,
        size.height,
      );
    camera.updateProjectionMatrix();
    const key = `${world}:${reset}:${size.width}:${size.height}:${stop}:${world === "planet" ? introBottom : 0}`;
    if (lastRequest.current === key) return;
    const alreadyArrived =
      initialized.current &&
      focused.current === world &&
      lastRequest.current?.split(":").slice(1).join(":") ===
        key.split(":").slice(1).join(":");
    const prior = lastRequest.current?.split(":");
    lastRequest.current = key;
    const previousStop = prior?.slice(4, -1).join(":");
    // A responsive reflow changes the map projection in this frame. Keep
    // the visitor's orbit angle and relative zoom while fitting the new box.
    if (world === "planet" && prior?.[0] === world && prior[1] === String(reset) && previousStop === stop) {
      if (flight.current) {
        begin(world, true);
      } else {
        const oldFrame = globeFrame(Number(prior[2]), Number(prior[3]), Number(prior.at(-1)));
        const orbit = controls.current;
        const distance = orbit.distance * mapFrame.distance / oldFrame.distance;
        orbit.minDistance = mapNear;
        orbit.maxDistance = mapFar;
        orbit.dollyTo(THREE.MathUtils.clamp(distance, mapNear, mapFar), false);
        orbit.update(0);
        invalidate();
      }
      return;
    }
    // Fit the newly available rectangle immediately when rotating a device.
    // A flight from the former aspect can crop both ends of the island.
    if (overviewFrame && prior?.[0] === world && previousStop === stop &&
        (Number(prior[2]) !== size.width || Number(prior[3]) !== size.height)) {
      begin(world, true);
      return;
    }
    const galleryStops = [
      "aether", "agentex", "gitcue", "mesa", "csdna", "soda", "workbench", "workbench-folio",
      "hackathons", "prototype-bench", "hall-shore", "signal-yard",
    ];
    // The entrance and interior are separated by a façade. Blending between
    // their camera targets can look through the wall during the move.
    const cutAtThreshold =
      (world === "projects" && ["water-landing","bridge-bearing"].includes(stop)) ||
      (prior?.[0] === "projects" && ["water-landing","bridge-bearing"].includes(previousStop)) ||
      (world === "entertainment" && ["record-archive","winding-room"].includes(stop)) ||
      (prior?.[0] === "entertainment" && ["ticket-cart","record-archive","winding-room"].includes(previousStop)) ||
      (prior?.[0] === "projects" && previousStop === "signal-yard") ||
      (world === "projects" && stop === "agentex-entrance") ||
      (prior?.[0] === "projects" && prior[4] === "agentex-entrance");
    // The pier is below the dock and separated by real stairs. An exterior
    // camera interpolation between these two independent viewpoints cuts
    // through the treads before the guided promenade route begins.
    const previousStreet = streetStop(prior?.[0], previousStop);
    const enteringCrossing = (street?.crossing || street?.shoreWalk) && !bridgeRouteBetween(previousStreet, street);
    const sameLanding = previousStreet?.crossing && previousStreet.crossing === street?.crossing &&
      previousStreet.crossingT === street.crossingT;
    const wasWorkshopWalk = previousStreet?.group === "workshop";
    const cutAtWorkshopPier = (street?.group === "workshop" && !wasWorkshopWalk) ||
      (world === "studio" && stop === "arrival" && wasWorkshopWalk);
    const cutAtTrailOverview = world === "trail" && (Object.hasOwn(woodlandViews,stop) || Object.hasOwn(woodlandViews,previousStop) || ["island-overview","nurse-log","granite-shore","granite-ridge","survey-lodge"].includes(stop) || ["island-overview","nurse-log","granite-shore","granite-ridge","survey-lodge"].includes(previousStop));
    const cutAtPhoto = photoShot || (prior?.[0] === "trail" && (previousStop === "field-camera" || Object.hasOwn(outTherePhotoViews, previousStop)));
    const cutInterior = workshopShot || residentCamera(prior?.[0],previousStop,portraitFrame) || waterfrontSelection(prior?.[0],previousStop) || homeShot === summitEntranceView ||
      cutAtThreshold || ridingCable || (prior?.[0] === "studio" && previousStop === "cable-car") || printWindowShot || fixedPierShot || bookstallShot || (prior?.[0] === "studio" && ["print-window","radar","pilot-launch","winding-house","dispatch","east-junction","east-landing"].includes(previousStop)) || technicianShot || (prior?.[0] === "projects" && previousStop === "technician") || aetherWindowShot || aetherMonitorShot || (prior?.[0] === "projects" && ["aether-window", "aether-monitor"].includes(previousStop)) || bindingShot || (prior?.[0] === "future" && ["binding", "chart", "broadside", "field-album"].includes(previousStop)) ||
      (world === "projects" && galleryStops.includes(stop)) ||
      (prior?.[0] === "projects" && galleryStops.includes(prior[4])) ||
      (world === "studio" && ["desk", "bookshelf"].includes(stop)) ||
      (prior?.[0] === "studio" && ["desk", "bookshelf"].includes(prior[4]));
    if (!alreadyArrived) {
      const onRowingStairs = rowingShot && prior?.[0] === "entertainment" && previousStop !== stop &&
        (previousStop === "rowing-float" || previousStop === "rowing-gallery");
      begin(world, !initialized.current || !animate || (!onRowingStairs && (enteringCrossing || sameLanding || cutInterior || cutAtWorkshopPier || cutAtPhoto || cutAtTrailOverview)),
        previousStreet,onRowingStairs);
    }
    initialized.current = true;
  }, [
    world,
    stop,
    reset,
    introBottom,
    closeFar,
    fieldOfView,
    size.width,
    size.height,
    camera,
    invalidate,
    controlsReady,
  ]);

  useEffect(() => {
    if (!street) return;
    const canvas = gl.domElement;
    let pointer = null;
    const look = (dx, dy) => {
      const walk = flight.current?.bridgeWalk;
      if (!walk) flight.current = null;
      const eye = walk ? camera.position.clone() : destination(world).position;
      const up = street.up
        ? new THREE.Vector3(...street.up)
        : regions.find((r) => r.id === world).normal;
      const frame = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        up,
      );
      const direction = camera
        .getWorldDirection(new THREE.Vector3())
        .applyQuaternion(frame.clone().invert());
      const angles = new THREE.Spherical().setFromVector3(direction);
      angles.theta -= dx * 0.003;
      angles.phi = THREE.MathUtils.clamp(
        angles.phi + dy * 0.003,
        0.22,
        Math.PI - 0.22,
      );
      direction.setFromSpherical(angles).applyQuaternion(frame);
      if (walk) walk.manualHeading = direction.clone();
      direction.multiplyScalar(5).add(eye);
      controls.current.setLookAt(
        ...eye.toArray(),
        ...direction.toArray(),
        false,
      );
      controls.current.update(0);
      invalidate();
    };
    const down = (e) => {
      if (e.button !== 0) return;
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
      if (!pointer || pointer.id !== e.pointerId) return;
      look(e.clientX - pointer.x, e.clientY - pointer.y);
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };
    const up = () => {
      pointer = null;
    };
    const keyboardLook = (event) => {
      const { x = 0, y = 0 } = event.detail || {};
      look(
        THREE.MathUtils.clamp(x, -1, 1) * 130,
        THREE.MathUtils.clamp(y, -1, 1) * 90,
      );
    };
    window.addEventListener("sri:look", keyboardLook);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("sri:look", keyboardLook);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    };
  }, [world, stop, gl, camera, invalidate]);

  useFrame((state, delta) => {
    // Authored islands mount progressively. Index their actual world matrices
    // after loading, without traversing or raycasting every mesh every frame.
    if (state.clock.elapsedTime >= nextGroundRefresh.current) {
      groundIndex.refresh();
      nextGroundRefresh.current = state.clock.elapsedTime + 0.75;
    }
    const c = controls.current;
    if (!c) return;
    if ((ridingCable || onLaunch) && !flight.current) {
      lookFromVehicle(scratch.position,scratch.target);
      c.setLookAt(scratch.position.x,scratch.position.y,scratch.position.z,
        scratch.target.x,scratch.target.y,scratch.target.z,false);
      c.update(0);
      return;
    }
    if (roaming) {
      camera.getWorldDirection(scratch.direction);
      scratch.target
        .copy(camera.position)
        .addScaledVector(scratch.direction, 5);
      c.updateCameraUp();
      c.setLookAt(
        ...camera.position.toArray(),
        ...scratch.target.toArray(),
        false,
      );
      c.update(0);
      return;
    }
    if (flight.current) {
      const f = flight.current;
      if ((f.bridgeWalk || f.rowingWalk) && !animate) return;
      f.elapsed += animate ? Math.min(delta, 0.05) : 3;
      const t = Math.min(f.elapsed / (f.rowingWalk?.duration ?? f.bridgeWalk?.duration ?? (street ? 1.15 : f.duration)), 1),
        ease = f.arrival
          ? t * t * t * (t * (t * 6 - 15) + 10)
          : t * t * (3 - 2 * t);
      if (f.rowingWalk) {
        sampleRowingWalk(f.rowingWalk, ease, scratch.position, scratch.target);
      } else if (f.bridgeWalk) {
        sampleBridgeWalk(f.bridgeWalk, ease, scratch.position, scratch.target);
      } else {
        scratch.rotation.identity().slerp(f.rotation, ease);
        scratch.direction
          .copy(f.from)
          .normalize()
          .applyQuaternion(scratch.rotation);
        scratch.position
          .copy(scratch.direction)
          .multiplyScalar(
            THREE.MathUtils.lerp(f.from.length(), f.to.length(), ease),
          );
        scratch.target.lerpVectors(f.fromTarget, f.target, ease);
        if (f.arrival) {
          // Climb over the curve of the world, then swing round the place as
          // it comes into view and settle on the framed shot.
          scratch.position.addScaledVector(
            scratch.direction,
            f.lift * Math.sin(Math.PI * ease) ** 1.3,
          );
          const swing =
            f.swing * (1 - ease) ** 2 * THREE.MathUtils.smoothstep(t, 0.3, 0.65);
          scratch.offset
            .copy(scratch.position)
            .sub(f.target)
            .applyAxisAngle(f.up, swing);
          scratch.position.copy(f.target).add(scratch.offset);
        }
        keepAboveGround(scratch.position);
      }
      camera.up.lerpVectors(f.fromUp, f.up, ease).normalize();
      c.updateCameraUp();
      c.setLookAt(
        ...scratch.position.toArray(),
        ...scratch.target.toArray(),
        false,
      );
      c.update(0);
      if (t === 1) {
        flight.current = null;
        c.minDistance = focused.current === "planet" ? mapNear : workshopShot || rideDetail || street || bookstallShot || readingWorkbench ? .2 : 3.2;
        constrainInteriorOrbit(c);
      } else invalidate();
      return;
    }
    constrainInteriorOrbit(c);
    if (street) {
      const eye = destination(world).position;
      camera.getWorldDirection(scratch.direction);
      scratch.target.copy(eye).addScaledVector(scratch.direction, 5);
      c.setLookAt(...eye.toArray(), ...scratch.target.toArray(), false);
      c.update(0);
      return;
    }
    // The camera cannot dip under the continuous terrain while orbiting a place.
    if (followingWanderer) {
      const to = wandererCamera(residentClock.elapsed);
      const blend = animate ? 1 - Math.exp(-Math.min(delta, 0.05) * 5) : 1;
      scratch.position.copy(camera.position).lerp(to.position, blend);
      scratch.target.copy(c.getTarget(scratch.target)).lerp(to.target, blend);
      camera.up.lerp(to.up, blend).normalize();
      c.updateCameraUp();
      c.setLookAt(
        ...safeCameraPoint(scratch.position).toArray(),
        ...scratch.target.toArray(),
        false,
      );
      c.update(0);
      return;
    }
    if (rowingShot) return;
    if (focused.current === "planet") {
      // At the close limit, descend to the district directly beneath the eye.
      if (!c.active || c.distance > mapNear + .15) return;
      const normal = scratch.direction.copy(camera.position).sub(globeCenter).normalize();
      let destination = null, alignment = Math.cos(.42);
      for (const region of regions) {
        const facing = globePoint(region.center, scratch.position).sub(globeCenter).normalize().dot(normal);
        if (facing > alignment) { destination = region; alignment = facing; }
      }
      if (destination) {
        begin(destination.id);
        onArrive?.(destination.id);
      }
      return;
    }
    const safe = keepAboveGround(scratch.position.copy(camera.position));
    if (safe.distanceToSquared(camera.position) > 0.0001) {
      c.setPosition(...safe.toArray(), false);
      c.update(0);
      invalidate();
    }
    if (!c.active) return;
    if (
      c.distance > exitDistance.current
    ) {
      begin("planet");
      onArrive?.("planet");
    }
  });
  return roaming ? null : (
    <CameraControls
      ref={attachControls}
      enabled={!workshopShot && homeShot !== summitEntranceView && !ridingCable && !printWindowShot && !fixedPierShot && !technicianShot && !bookstallShot && !readingWorkbench && !aetherTableShot && !aetherMonitorShot && !aetherWindowShot && !bindingShot && !photoShot && !followingWanderer && !street && !roaming}
      makeDefault
      smoothTime={0.22}
      draggingSmoothTime={0.1}
      dollySpeed={0.85}
      mouseButtons={{
        left: CameraControlsImpl.ACTION.ROTATE,
        middle: CameraControlsImpl.ACTION.DOLLY,
        right: CameraControlsImpl.ACTION.NONE,
        wheel: street
          ? CameraControlsImpl.ACTION.NONE
          : CameraControlsImpl.ACTION.DOLLY,
      }}
      touches={{
        one: CameraControlsImpl.ACTION.TOUCH_ROTATE,
        two: CameraControlsImpl.ACTION.TOUCH_DOLLY_ROTATE,
        three: CameraControlsImpl.ACTION.NONE,
      }}
      onControlStart={() => {
        flight.current = null;
        if (controls.current)
          controls.current.minDistance =
            focused.current === "planet" ? mapNear : (rideDetail || transferShot) ? .20 : 3.2;
      }}
      onControl={() => {
        flight.current = null;
        if (controls.current)
          controls.current.minDistance =
            focused.current === "planet" ? mapNear : (rideDetail || transferShot) ? .20 : 3.2;
      }}
    />
  );
}
