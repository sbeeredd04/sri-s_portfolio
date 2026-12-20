import {
  AnimationMixer,
  AnimationClip,
  Box3,
  MathUtils,
  Quaternion,
  Vector2,
  Vector3,
  Raycaster,
  Plane,
} from "three";
import {
  bridges,
  islands,
  survey,
  globalPoint,
  localPoint,
} from "./tide-survey.mjs";
import {
  arrival,
  districts,
  walls,
  rails,
  width as bridgeWidth,
  terraceFront,
  nearest,
  onDeck,
} from "./tide-plan.mjs";
import {
  folio,
  displayPoint,
  quarterScreens,
  printDepth,
} from "./tide-quarters.mjs";
import { deskReader, writingPoint } from "./tide-places.mjs";
import { readingList } from "./tide-items.mjs";
import { stops, stopAt } from "./tide-stops.mjs";
import { listenerGust } from "./bay-gust.mjs";
import { listenerPosition, waterfrontListener } from "./tide-listener.mjs";
import { gardens } from "./tide-gardens.mjs";
import { selectedObject } from "./tide-gallery.mjs";
import { createMarkers } from "./tide-waypoints.mjs";
import { idleAttention, travellerMotion } from "./tide-clothing.mjs";
import { bootPlant, stancePhase } from "./tide-grounding.mjs";
import { passers } from "./tide-passers.mjs";
import { walkingRoute, locationOf } from "./tide-tour.mjs";
import { maxTurnRate, move, walkingInput } from "./line-driver.mjs";
import { makeWalk, clamp } from "./night-walk.mjs";
import {
  cameraClearance,
  chaseSpring,
  railLift,
  shoulderSpace,
} from "./tide-chase.mjs";
const { damp, lerp, smoothstep } = MathUtils;
const vec = (i, a) => new Vector3(...globalPoint(i, a));
const stopTargets = new Map(
  islands.flatMap((place) =>
    stops[place.id].map((stop) => [stop, vec(place, stop.target)]),
  ),
);
const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
// Horizontal span of each object relative to the uncropped close-up.
// Offset the dual displays toward the portrait monitor in the home studio.
const deskSpan = {
  home: 0.61,
  fieldnotes: 0.71,
  "after-hours": 0.7,
  foundry: 0.64,
};
const exhibitSpan = {
  bindery: 0.413,
  workshop: 0.58,
  systems: 0.64,
  photos: 0.67,
  experience: 0.65,
  college: 0.65,
};
const ground = new Plane(new Vector3(0, 1, 0), 0);

// Granite rises above the forward rail on the right of each bridge mouth.
// Ease the lens over the bank, keeping the same pivot on the walker.
function bankHeight(site, eye) {
  const [x, , z] = localPoint(site, [eye.x, 0, eye.z]);
  const out = z - terraceFront;
  const edge = bridgeWidth / 2;
  return (
    Math.max(0, 2.88 - eye.y) *
    smoothstep(x, edge - 1, edge + 2) *
    (1 - smoothstep(x, 10, 14)) *
    smoothstep(out, -1.85, 1.25) *
    (1 - smoothstep(out, 3, 6))
  );
}

// Reading desk, in the local coordinates of the Fieldnotes model. Use
// separate body and barrel bounds so the film is still a distinct target.
const deskPoint = (a) => vec(survey.fieldnotes, writingPoint("camera", ...a));
const cameraBody = new Box3().setFromPoints([
  deskPoint([-1.105, 0.83, -3.253]),
  deskPoint([-0.549, 1.198, -2.945]),
]);
const cameraLens = new Box3().setFromPoints([
  deskPoint([-0.92, 0.851, -2.945]),
  deskPoint([-0.638, 1.133, -2.701]),
]);
// Pick the actual page or screen, including the folio's tilt.
function displayHit(site, face, depth = 0) {
  const at = (u, v, d = 0) => vec(site, displayPoint(face, u, v, depth + d));
  const center = at(0, 0),
    right = at(1, 0).sub(center),
    up = at(0, 1).sub(center);
  const plane = new Plane().setFromNormalAndCoplanarPoint(
    at(0, 0, 1).sub(center),
    center,
  );
  return (ray, p) => {
    if (!ray.intersectPlane(plane, p)) return false;
    p.sub(center);
    return (
      Math.abs(p.dot(right)) <= face.width / 2 &&
      Math.abs(p.dot(up)) <= face.height / 2
    );
  };
}
const hitsReader = displayHit(survey.fieldnotes, deskReader);
const hitsPage = displayHit(survey.fieldnotes, folio);
const cinema = quarterScreens.cinema;
const hitsScreen = displayHit(survey["after-hours"], cinema, printDepth);
const detailEye = deskPoint([-0.34, 1.36, -1.16]);
const detailTarget = deskPoint([-0.95, 0.947, -2.98]);

// The next turn limits pace before the walker reaches it. Keeping each
// original vertex means the capsule never takes a shortcut across a planter.
function routePace(p, [q, next], running) {
  const x = q.x - p.x,
    z = q.z - p.z;
  const distance = Math.hypot(x, z);
  let pace = 1.76;
  if (next) {
    const u = next.x - q.x,
      v = next.z - q.z;
    const length = Math.hypot(u, v);
    if (length > 0.2) {
      const cosine = (x * u + z * v) / (distance * length);
      pace = lerp(1.86, 3.62, smoothstep(cosine, 0, 0.94));
    }
  }
  return lerp(
    pace,
    running ? 4.85 : 3.62,
    smoothstep(distance, 0.4, running ? 2.35 : 1.58),
  );
}

export function tideDriver({
  root,
  studioDisplay,
  deck,
  R,
  assets,
  avatar,
  shadow,
  camera,
  ctl,
  stick,
  gl,
}) {
  const normal = new Vector3(0, 1, 0),
    up = normal.clone();
  const walkNear = camera.near,
    walkFar = camera.far;
  // Fit both sheets of glass, including the angled portrait monitor.
  // The model is static, so measure it once in world space.
  const glass = studioDisplay && new Box3().setFromObject(studioDisplay);
  const displayCenter = glass?.getCenter(new Vector3());
  const displaySpan = glass?.getSize(new Vector3());
  const projectMarks = createMarkers(avatar);
  const motor = makeWalk(R, false, { walls, rails });
  const mixer = new AnimationMixer(avatar);
  // One pair of eyelids, independent of the four looping gait clips.
  const head = avatar.getObjectByName("Human_HeadAndNeck");
  const blink = head?.morphTargetDictionary?.Blink;
  const lashes = avatar.getObjectByName("Lashes");
  const lashBlink = lashes?.morphTargetDictionary?.Blink;
  const spine = avatar.getObjectByName("Spine");
  const neck = avatar.getObjectByName("Neck");
  const spinePose = spine?.quaternion.clone();
  const neckPose = neck?.quaternion.clone();
  const lookAtExhibit = idleAttention();
  const leftBoot = bootPlant(avatar, "L", deck?.grade);
  const rightBoot = bootPlant(avatar, "R", deck?.grade);
  const hands = avatar.getObjectByName("Human_Hands");
  const curl = hands?.morphTargetDictionary?.Curl;
  // The traveller's upper arms swing about the local Z of each clavicle.
  // Allow for the coat and curled fingers as the wrist passes the thigh.
  const shoulders = [];
  for (const [side, sign] of [
    ["L", 1],
    ["R", -1],
  ]) {
    const arm = avatar.getObjectByName("UpperArm_" + side);
    if (arm?.parent?.name === "Clavicle_" + side)
      shoulders.push({ arm, sign, pose: arm.quaternion.clone() });
  }
  const outward = new Quaternion();
  const shoulderAxis = new Vector3(0, 0, 1);
  let nextBlink = 2.7;
  const idle = mixer
    .clipAction(AnimationClip.findByName(assets.animations, "Idle"))
    .play();
  const gait = (name) => {
    const clip = AnimationClip.findByName(assets.animations, name);
    return (
      clip &&
      mixer
        .clipAction(clip)
        .play()
        .setEffectiveWeight(0)
        .setEffectiveTimeScale(0)
    );
  };
  const walk = gait("Walk"),
    jog = gait("Jog"),
    run = gait("Run");
  const data = avatar.getObjectByName("NightWalker").userData;
  const walking =
    data.walkStride ?? data.metresPerSecond * walk.getClip().duration;
  const traffic = root && passers(root, assets, shadow, walking, deck?.grade);
  const jogging = data.jogStride ?? walking;
  const running = data.runStride ?? jogging;
  const cloth = travellerMotion(avatar);
  let phase = 0,
    j = 0,
    r = 0;
  const mixPace = (value, goal, dt) => {
    const next = damp(value, goal, 19, dt);
    return Math.abs(next - goal) < 0.0005 ? goal : next;
  };
  const ray = new Raycaster(),
    pointer = new Vector2(),
    point = new Vector3();
  const eye = new Vector3(),
    target = new Vector3();
  let place = survey[ctl.place],
    p = arrival(place),
    mode = ctl.mode,
    elapsed = 0,
    sequence = -1,
    progress = ctl.progress;
  const nearbyWalls = [];
  const paceLens = chaseSpring();
  const obstructionLens = chaseSpring();
  const tiltLens = chaseSpring();
  const railLens = chaseSpring();
  let freeRange = p.range,
    arriving = false,
    mapAngle = 0,
    inspectX = 0,
    inspectY = 0,
    zoom = 1,
    detail = 0,
    notesVisible = false,
    framing = 0;
  const readingDesk = () =>
    place === survey.fieldnotes && mode === "desk" && stop?.id === "desk";
  let lastRange,
    stop,
    lastNear,
    lastZone,
    lastPlace,
    cinematic = 1,
    tucked = false,
    looking = false,
    coffeeWide = false,
    transition = 0;
  let route = [],
    guide,
    tapWalking = false,
    guidedLens = 0,
    bankLift = 0,
    lead = 0,
    chaseRate = 0,
    chaseAge = 0,
    steerAge = 0,
    inputBearing = 0,
    sprint = 0,
    bank = 0,
    glance = 0,
    previousDistance = -1,
    idleTime = 0,
    gazeDelay = 0;
  // Keep the movement basis independent of the chase lens. Only a held
  // A/D steers it. Arrows and sticks still travel along a straight line.
  function inheritLens(steering = false) {
    p.yaw += lead;
    lead = chaseAge = steerAge = 0;
    if (!steering) chaseRate = 0;
  }
  function setTapWalking(active) {
    if (active === tapWalking) return;
    tapWalking = active;
    ctl.tapWalking?.(active);
  }
  function advanceRoute() {
    while (
      route.length &&
      Math.hypot(route[0].x - p.x, route[0].z - p.z) < 0.225
    )
      route.shift();
    return route.length > 0;
  }
  const resetGuide = () => {
    route = [];
    guide = null;
    ctl.trail = null;
    p.target = null;
    setTapWalking(false);
  };
  function takeControl() {
    if (!guide && !ctl.guide && !route.length) return;
    const cancel = guide || ctl.guide;
    resetGuide();
    if (cancel) ctl.detour?.();
  }
  ctl.cancelWalk = takeControl;
  function setView(command) {
    resetGuide();
    const { id, view, reset } = command;
    if (view === "walk" && mode === "desk" && !reset) {
      // A forward step from a fixed desk view should lead into the aisle.
      // Preserve intentional free look, backing up and normal inspector exits.
      const leaveDesk =
        stop.id === "desk" &&
        !inspectX &&
        !inspectY &&
        (["w", "arrowup"].some((k) => ctl.held.has(k) || ctl.taps.has(k)) ||
          stick.current.d > 0.06);
      p.yaw += leaveDesk ? Math.PI : inspectX;
      p.angle = p.yaw + Math.PI;
      p.range = 4.55;
      p.pitch = clamp(p.pitch + inspectY, -1.15, 1.24);
    }
    lastNear = lastRange = undefined;
    stop = stopAt(id, command.stop);
    if (reset || place.id !== id) p = arrival(survey[id]);
    freeRange = p.range;
    place = survey[id];
    mode = view;
    if (mode === "desk") {
      const [x, z] = stop.stand;
      [p.x, , p.z] = globalPoint(place, [x, 0, z]);
      p.yaw =
        place.yaw +
        Math.atan2(stop.eye[0] - stop.target[0], stop.eye[2] - stop.target[2]);
      p.angle = p.yaw + Math.PI;
      p.pitch = 0.12;
    }
    inspectX = inspectY = mapAngle = 0;
    detail = 0;
    zoom = 1;
    p.target = null;
    p.vx = p.vz = p.speed = 0;
    phase = j = r = 0;
    idle.setEffectiveWeight(1);
    cinematic = reset || (sequence === 0 && mode === "walk") ? 1 : 0;
    framing = guidedLens = lead = chaseAge = chaseRate = steerAge = 0;
    paceLens.reset();
    obstructionLens.reset();
    tiltLens.reset();
    railLens.reset();
    sprint = bank = glance = bankLift = 0;
    tucked = looking = false;
    gazeDelay = 0;
    transition = 1;
  }
  ctl.center = () => {
    if (arriving) return;
    inspectX = inspectY = 0;
    zoom = 1;
    if (mode === "walk") {
      p.yaw = place.yaw;
      p.pitch = 0.095;
      cinematic = lead = chaseAge = chaseRate = steerAge = 0;
    }
  };
  ctl.look = (dx, dy) => {
    if (arriving || (ctl.cameraDetail && readingDesk())) return;
    if (mode === "world") mapAngle -= dx * 0.005;
    if (mode === "desk") {
      inspectX -= dx * 0.0052;
      inspectY = clamp(inspectY + dy * 0.0038, -1.4, 1.4);
    }
    if (mode === "walk") {
      if (!dx && !dy) return;
      takeControl();
      inheritLens();
      p.yaw -= dx * 0.004;
      p.pitch = clamp(p.pitch + dy * 0.0038, -1.3, 1.32);
      p.target = null;
      gazeDelay = 1.6;
      looking = true;
    }
  };
  ctl.zoom = (amount) => {
    if (arriving || (ctl.cameraDetail && readingDesk())) return;
    zoom = clamp(
      zoom * Math.exp(amount * 0.0008),
      mode === "walk" && !ctl.firstPerson ? 0.37 : 0.62,
      1.36,
    );
  };
  // Hover and activation share one projection. Hover never detaches a
  // guided walk, turns a page or starts pathfinding on the ground.
  function targetAt(x, y) {
    if (arriving || mode === "world") return;
    const box = gl.domElement.getBoundingClientRect();
    pointer.set(
      (2 * (x - box.left)) / box.width - 1,
      1 - (2 * (y - box.top)) / box.height,
    );
    ray.setFromCamera(pointer, camera);
    if (
      (readingDesk() || (mode === "scroll" && place === survey.fieldnotes)) &&
      ctl.toggleCameraDetail &&
      (ray.ray.intersectsBox(cameraBody) || ray.ray.intersectsBox(cameraLens))
    )
      return { kind: "camera" };
    if (mode === "scroll" || ctl.cameraDetail) return;
    if (mode === "desk") {
      if (readingDesk() && hitsReader(ray.ray, point))
        return {
          kind: "item",
          index: ((ctl.item ?? 0) + 1) % readingList.length,
        };
      if (stop.id === "bindery" && hitsPage(ray.ray, point))
        return { kind: "proof" };
      if (stop.id === "cinema" && ctl.watchClip && hitsScreen(ray.ray, point))
        return { kind: "clip" };
      if (place.id === "home" && stop.id === "desk") {
        // The curved ultrawide and portrait glass share the same test.
        if (
          studioDisplay &&
          ctl.runStudioTest &&
          ray.intersectObject(studioDisplay, false).length
        )
          return { kind: "studio" };
        return;
      }
      const index = selectedObject(ray.ray, stop.id);
      if (index !== undefined) return { kind: "item", index };
      return;
    }
    for (const stop of stops[place.id]) {
      const focus = stopTargets.get(stop);
      if (
        focus.distanceTo(camera.position) < 17 &&
        ray.ray.distanceToPoint(focus) < (stop.id === "desk" ? 1.2 : 0.94)
      )
        return { kind: "stop", id: stop.id };
    }
  }
  ctl.hasTarget = (x, y) => !!targetAt(x, y);
  ctl.tap = (x, y) => {
    if (arriving || mode === "world") return;
    // A second ground tap replaces the destination without briefly hiding
    // the stop control. A guided tour must detach before a manual route.
    if (guide || ctl.guide) takeControl();
    const hit = targetAt(x, y);
    if (hit?.kind === "camera") return ctl.toggleCameraDetail();
    if (hit?.kind === "proof") return ctl.readProof?.();
    if (hit?.kind === "clip") return ctl.watchClip();
    if (hit?.kind === "studio") return ctl.runStudioTest();
    if (hit?.kind === "item") return ctl.select(hit.index);
    if (mode === "scroll" || ctl.cameraDetail) return;
    if (mode === "desk") {
      // Retain the background shortcut for paging through an exhibit.
      if (place.id !== "home" || stop.id !== "desk") ctl.select();
      return;
    }
    if (hit) {
      takeControl();
      return ctl.focusDesk(hit.id);
    }
    // Raycast the actual arch on a tap only. Interior floors share the datum.
    const deckHit =
      deck?.grade &&
      deck.floor &&
      ray.intersectObjects(
        deck.gardenFloor ? [deck.floor, deck.gardenFloor] : [deck.floor],
        false,
      )[0];
    if (deckHit) point.copy(deckHit.point);
    if (
      (!deckHit && !ray.ray.intersectPlane(ground, point)) ||
      point.distanceTo(camera.position) > 60
    )
      return takeControl();
    const landing = nearest(point);
    const [u, , v] = localPoint(landing, point.toArray());
    const [l, r, b, f] = (Math.abs(u) >= 38 ? gardens : districts)[landing.id]
      .bounds;
    if (
      onDeck(point.x, point.z) ||
      (u > l && u < r && v > b && v < f) ||
      (Math.abs(u) < 12 && Math.abs(v) < 8)
    ) {
      // Use the guide's surveyed route, including its animated inlays, for
      // a ground tap. Stop at the last safe cell if the hit is at a rail.
      route = walkingRoute(p, point);
      route.pop();
      if (!advanceRoute()) return resetGuide();
      setTapWalking(true);
      idleTime = gazeDelay = 0;
    } else takeControl();
  };
  function closeUp(i, k = 0, data = stops[i.id][0]) {
    const main = data.id === "desk",
      home = i.id === "home" && main;
    eye.copy(vec(i, data.eye));
    target.copy(vec(i, data.target));
    const narrow = clamp((1.08 - camera.aspect) * 1.5, 0, 1);
    if (home) {
      eye.x += narrow * 1.05;
      eye.y += narrow * 0.12;
      target.y += 0.07;
    }
    eye.lerp(
      target,
      -k * (main ? 0.96 : 0.32) - (home ? 0 : narrow * (main ? 0.42 : 0.105)),
    );
    eye.y += k * 0.18;
    const across = new Vector3()
      .subVectors(target, eye)
      .normalize()
      .cross(camera.up);
    eye.addScaledVector(across, -k * 0.48);

    const wide = home
      ? 0.8
      : data.id === "bindery"
        ? 0.77 - narrow * 0.303
        : main
          ? 0.968
          : data.id === "systems"
            ? 0.935
            : data.id === "workshop" && gl.domElement.clientWidth > 760
              ? 0.9
              : 0.811;
    return clamp(
      MathUtils.radToDeg(
        2 * Math.atan(wide / Math.max(main ? 0.735 : 0.61, camera.aspect)),
      ) * zoom,
      43,
      main ? 104 : 112,
    );
  }
  // At mid-crossing, look across the centre span toward the skyline.
  // Use the same surveyed joints as the walkway, including the doglegs.
  const crossings = islands.slice(0, -1).map(({ id }) => {
    const { path } = bridges.find(({ from }) => from === id);
    const middle = path.length / 2;
    const [x, z] = path[middle - 1];
    const [u, v] = path[middle];
    return new Vector3((x + u) / 2, 5.4, (z + v) / 2);
  });
  const spanEye = new Vector3(),
    spanAim = new Vector3(),
    bow = new Vector3();
  function shore(i, t) {
    const f = closeUp(i, 0.44 * smoothstep(t, 0, 0.28));
    const door = smoothstep(t, 0.09, 0.57);
    const rise = smoothstep(t, 0.56, 1);
    const wide = clamp(1.25 - camera.aspect, 0, 0.86);
    eye.lerp(vec(i, [0, 1.95, 11.85]), door);
    // Turn into the aisle before the threshold, clear of the fixed glazing.
    if (i.id === "home") eye.x *= 1 - smoothstep(t, 0.09, 0.39);
    target.lerp(vec(i, [0, 1.54, 1.6]), door);
    eye.lerp(vec(i, [-3 * i.wing, 16 + wide * 10, 33 + wide * 22]), rise);
    target.lerp(vec(i, [10 * i.wing, 1.8, 2.9]), rise);
    return lerp(f, clamp(62 / camera.aspect, 50, 77), smoothstep(t, 0, 1));
  }
  function scrollShot(value) {
    const j = Math.floor(value),
      t = value - j,
      i = islands[Math.min(3, j)],
      next = islands[Math.min(3, j + 1)];
    place = t < 0.5 ? i : next;
    if (j === 3) return closeUp(i, smoothstep(t, 0, 0.4) * 0.56);
    if (t <= 0.34) return shore(i, t / 0.34);
    if (t >= 0.66) return shore(next, (1 - t) / 0.34);
    shore(i, 1);
    spanEye.copy(eye);
    spanAim.copy(target);
    const f = shore(next, 1),
      blend = smoothstep(t, 0.34, 0.66);
    // Bow out over the water along the bisector of the two façades.
    // A fixed chord offset keeps our velocity through the halfway point.
    const arc = 4 * blend * (1 - blend);
    const crossing = crossings[j];
    bow.subVectors(spanEye, spanAim).add(eye).sub(target);
    bow.y = 0;
    bow.setLength(47 + 18 * Math.max(0, 1.25 - camera.aspect)).add(crossing);
    bow.y = eye.y + 3;
    bow.addScaledVector(eye, -0.5).addScaledVector(spanEye, -0.5);
    eye.lerp(spanEye, 1 - blend).addScaledVector(bow, arc);
    bow
      .copy(crossing)
      .addScaledVector(spanAim, -0.5)
      .addScaledVector(target, -0.5);
    target.lerp(spanAim, 1 - blend).addScaledVector(bow, arc);
    return f;
  }
  function frame(delta, props) {
    const dt = props.paused || !props.active ? 0 : Math.min(0.095, delta);
    if (!props.still) elapsed += dt;
    const changedView = sequence !== ctl.sequence;
    if (changedView) {
      sequence = ctl.sequence;
      setView(ctl);
    }
    arriving =
      props.explore &&
      mode === "walk" &&
      (props.arrival === "waiting" || props.arrival === "entering");
    let fov = 58,
      exhibitLift = null;
    const studioDesk =
      props.explore &&
      mode === "desk" &&
      place.id === "home" &&
      stop.id === "desk" &&
      displayCenter;
    avatar.visible = shadow.visible = false;
    let zone = "landing",
      nearestStop;
    if (!props.explore) {
      progress = props.still
        ? Math.round(ctl.progress)
        : damp(progress, ctl.progress, 17, dt);
      fov = scrollShot(progress);
      // The editorial crop only changes the lens. The physical eye still
      // follows the surveyed centre of each doorway.
      if (ctl.column < 1) {
        const distance = Math.abs(progress - Math.round(progress));
        const near = 1 - smoothstep(distance, 0.01, 0.19);
        const panorama = ctl.wideHome && place.id === "home";
        const fit = panorama
          ? 1.33
          : Math.max(
              1,
              (place.id === "fieldnotes" ? 1 : deskSpan[place.id]) / ctl.column,
            );
        const tangent = Math.tan(MathUtils.degToRad(fov / 2));
        const framed = panorama
          ? Math.max(0.635, fit / camera.aspect)
          : Math.max(tangent * fit, 0.51);
        fov = lerp(
          fov,
          Math.min(108, MathUtils.radToDeg(2 * Math.atan(framed))),
          near,
        );
      }
    } else if (mode === "world") {
      const portrait = clamp((1.3 - camera.aspect) * 1.6, 0, 1);
      const fit = Math.max(
        1,
        (gl.domElement.clientWidth <= 360 ? 0.86 : 0.92) / camera.aspect,
      );
      const centreX = lerp(-15, -28, portrait);
      const r = lerp(119, 89, portrait) * fit * zoom;
      eye.set(
        centreX + Math.sin(mapAngle) * r,
        Math.min(395, lerp(150, 143, portrait) * fit * zoom),
        lerp(17, 7, portrait) + Math.cos(mapAngle) * r,
      );
      target.set(centreX, 0, lerp(17, 7, portrait));
      fov = 58;
    } else if (mode === "desk") {
      if (dt) transition = props.still ? 0 : damp(transition, 0, 5.25, dt);
      if (stop.id === "cinema") {
        // Keep both axes parallel to the glass, including during the short
        // push down the aisle. A lens shift leaves the player rectangular.
        eye.copy(vec(place, stop.eye));
        target.copy(stopTargets.get(stop));
        const distance = eye.distanceTo(target) - printDepth;
        eye.lerp(target, -0.032 * transition);
        const width = gl.domElement.clientWidth;
        const height = width / camera.aspect;
        const { left = 0, right = 0, bottom = 0 } = ctl.deskMargins || {};
        const playing = !!ctl.projectExhibit;
        const top = Math.min(height * 0.26, clamp(height * 0.2, 118, 155));
        const free = height - top - Math.max(height * bottom, 65);
        const span = width * Math.max(0.2, 1 - left - right);
        const scale = playing ? 0.95 : width <= 760 ? 0.88 : 0.83;
        const size = Math.min(
          (span * scale * cinema.height) / cinema.width,
          height * (playing ? 0.65 : 0.54),
          Math.max(1, free) * (playing ? 0.98 : 0.9),
        );
        const middle = top + size / 2 + (free - size) * (playing ? 0.5 : 0.32);
        exhibitLift = (height / 2 - middle) / width;
        const tangent = (cinema.height * height) / (2 * distance * size);
        fov = MathUtils.radToDeg(2 * Math.atan(tangent * zoom));
      } else if (studioDesk) {
        closeUp(place, transition * 0.34, stop);
        target.copy(displayCenter);
        const width = gl.domElement.clientWidth;
        const height = width / camera.aspect;
        const { left = 0, right = 0, bottom = 0 } = ctl.deskMargins || {};
        const span = Math.max(0.18, 1 - left - right);
        // Keep the skyline above the desk. On phones, center the glass in
        // the space between the toolbar and the actual guide card instead.
        const top = Math.min(160, height * 0.23);
        const free = Math.max(height * 0.18, height * (1 - bottom) - top);
        if (bottom) exhibitLift = (height / 2 - top - free / 2) / width;
        else target.y += 0.17;
        const fit = Math.min(
          (width * span * 0.83) / displaySpan.z,
          (bottom ? free * 0.72 : height * 0.41) / displaySpan.y,
        );
        const distance = eye.distanceTo(displayCenter);
        const tangent = height / (2 * distance * fit);
        fov = MathUtils.radToDeg(2 * Math.atan(tangent * zoom));
      } else fov = closeUp(place, transition * 0.34, stop);
      const street = Boolean(stop.promenade && ctl.item === 0);
      if (street !== coffeeWide) {
        // Each lens has a different origin and heading. Do not carry a drag
        // from the promenade around behind the counter on a change of lens.
        coffeeWide = street;
        ctl.center();
      }
      if (street) {
        // The first Coffee view looks back along the shore. The next card
        // takes the visitor under the canopy at the actual standing position.
        const wide = stop.promenade;
        eye.fromArray(wide.eye);
        target.fromArray(wide.target);
        eye.z += transition * 0.42;
        // Keep the skyline above the roof without losing the paving. In
        // portrait the lower notes sheet already lifts the horizon.
        const landscape = smoothstep(camera.aspect, 0.82, 1.38);
        target.y += 2.07 * landscape;
        fov = clamp(
          MathUtils.radToDeg(2 * Math.atan(0.745 / camera.aspect)) * zoom,
          58,
          103,
        );
      }
      if (stop.id === "vista" && ctl.item === 1) {
        // Centre the two crowns together. Portrait's lower reading sheet
        // shifts the optical axis up, so aim higher to keep sky above them.
        const mobile = gl.domElement.clientWidth <= 760;
        const portrait = mobile && camera.aspect < 1;
        const short = gl.domElement.clientWidth / camera.aspect < 560;
        eye.set(47, 5.8 + gardens.home.height, 6);
        target.set(mobile ? 46.8 : 48.2, portrait ? 45 : short ? 42 : 38, -66);
        const span = (mobile ? 0.32 : 0.47) / camera.aspect;
        fov =
          clamp(
            MathUtils.radToDeg(2 * Math.atan(span)),
            portrait ? 56 : 47,
            98,
          ) * zoom;
      }
      if (stop.id === "lookout" && ctl.item > 0) {
        const gate = ctl.item === 1;
        // A separate lens above the open channel clears the music pavilion.
        eye.set(...(gate ? [-83, 12.8, -3] : [36, 41, 42]));
        target.set(...(gate ? [-154, 2.35, 12] : [-38, 0, 6]));

        fov = clamp(
          MathUtils.radToDeg(
            2 * Math.atan((gate ? 0.94 : 0.9) / camera.aspect),
          ) * zoom,
          37,
          105,
        );
      }
    } else {
      if (!arriving && ctl.guide && ctl.guide !== guide && dt > 0) {
        setTapWalking(false);
        guide = ctl.guide;
        route = walkingRoute(p, locationOf(guide.place, guide));
        previousDistance = -1;
        idleTime = gazeDelay = 0;
        if (!route.length) {
          resetGuide();
          ctl.detour?.();
        }
      }
      if (
        route.length &&
        ((guide && !ctl.guide) ||
          ctl.held.size > Number(ctl.held.has("shift")) ||
          ctl.taps.size > Number(ctl.taps.has("shift")) ||
          Math.hypot(stick.current.x, stick.current.d) > 0.06)
      )
        takeControl();
      if (route.length && dt > 0) {
        if (advanceRoute()) {
          p.target = route[0];
          ctl.trail = route;
          const remaining = Math.ceil(
            route.reduce((sum, q, j) => {
              const prev = route[j - 1] || p;
              return sum + Math.hypot(q.x - prev.x, q.z - prev.z);
            }, 0),
          );
          if (guide && remaining !== previousDistance) {
            ctl.remaining?.(remaining);
            previousDistance = remaining;
          }
          idleTime = p.speed < 0.04 ? idleTime + dt : 0;
          if (idleTime > 0.82) takeControl();
        } else {
          const dest = guide;
          resetGuide();
          if (dest) ctl.arrived?.(dest);
        }
      }
      const previousAngle = p.angle,
        previousX = p.x,
        previousZ = p.z;
      let steering = 0;
      if (!arriving && dt > 0) {
        const axes = walkingInput(ctl, stick.current);
        const moving = Math.hypot(axes.x, axes.f) > 0.06;
        const bearing = Math.atan2(axes.x, axes.f);
        const changed = Math.cos(bearing - inputBearing) < 0.82;
        const side = Number(ctl.held.has("a")) - Number(ctl.held.has("d"));
        const canFollow = !ctl.firstPerson && !props.still && !gazeDelay;
        const direction = canFollow && side * axes.x < 0 ? side : 0;
        const held = direction * steerAge > 0 ? Math.abs(steerAge) : 0;
        const tap = 0.16;
        // Preserve the curve when W joins or leaves a held turn. On key-up
        // hand the lens back to free movement without residual rotation.
        if (changed && held > tap) {
          const shift = bearing - inputBearing;
          p.yaw += shift;
          lead -= shift;
        }
        if (
          !moving ||
          ctl.firstPerson ||
          props.still ||
          (!held && Math.abs(steerAge) > tap) ||
          (!held &&
            changed &&
            Math.abs(lead) > 0.45 &&
            Math.abs(chaseRate) < 0.9)
        ) {
          // Let a reversal brake the previous turn before following the
          // opposite key. Releasing the keys or dragging still stops it.
          inheritLens(direction !== 0);
        }
        if (changed || !chaseAge) {
          inputBearing = bearing;
          if (held <= tap) chaseAge = 0;
        }
        if (moving && canFollow) chaseAge += dt;
        // Taps move immediately. Integrate the turn at the frame midpoint
        // so the radius stays consistent across render rates. The camera
        // catches up independently instead of feeding back into the turn.
        steerAge = direction * (held + dt);
        steering = direction * smoothstep(held + dt * 0.5, tap, 0.59);
        const arc = steering * (ctl.held.has("shift") ? 1.7 : 1.44) * dt;
        p.yaw += arc;
        lead -= arc;
        // A continuous run-up outside the thumb ring, on the same
        // acceleration curve as the keyboard and guided walk.
        const { x: stickX, d: stickZ, sprint: boost = 0 } = stick.current;
        const runningKey = ctl.held.has("shift");
        // The old digital rate (2.32 m/s) always selected the jog.
        // Let keyboard walkers take a normal heel-to-toe step. The outer
        // stick range still crosses the jog before reaching a full run.
        let pace;
        if (route.length) pace = routePace(p, route, runningKey);
        else if (moving && !runningKey)
          pace = stickX || stickZ ? lerp(2.32, 4.85, clamp(boost, 0, 1)) : 1.48;
        move(p, ctl, stick.current, dt, motor, pace, axes);
        // A rail can block travel, but the player can still turn away.
        if (steering)
          p.angle = turn(
            previousAngle,
            p.yaw + Math.PI - bearing,
            1 - Math.exp(-18 * dt),
          );
        // A reversal needs a planted pivot, not a one-frame half-turn.
        const maxTurn = maxTurnRate * dt;
        p.angle =
          previousAngle + clamp(p.angle - previousAngle, -maxTurn, maxTurn);
      }
      if (arriving) transition = 0;
      else if (dt) transition = props.still ? 0 : damp(transition, 0, 4.75, dt);
      place = nearest(p);
      nearestStop = listenerPosition(place, p);
      const { x, z } = nearestStop;
      ctl.nearestExhibit = nearestStop.stop.id;
      const key = place.id + "/" + nearestStop.stop.id;
      const metres = Math.round(nearestStop.distance);
      if (metres !== lastRange) {
        lastRange = metres;
        ctl.distance?.(metres);
      }
      if (key !== lastNear) {
        lastNear = key;
        ctl.nearby?.(nearestStop.stop.id);
      }
      if (x * place.wing >= 38) zone = "garden";
      else if (z < 8) zone = "inside";
      else if (x * place.wing < -12 || z > terraceFront + 0.05) zone = "bridge";
      if (p.speed > 0.08 || looking)
        cinematic = damp(cinematic, 0, looking ? 9 : 3, dt);
      gazeDelay = Math.max(0, gazeDelay - dt);
      // A centred chase camera hides a straight route behind the walker.
      // Ease over one shoulder while guided, then hand back the regular boom.
      guidedLens = damp(guidedLens, route.length ? 1 : 0, 6, dt);
      if (route.length && !gazeDelay) {
        p.pitch = damp(p.pitch, ctl.firstPerson ? 0.18 : 0.25, 5, dt);
        // Anticipate bends by a little over half a stride cycle. Turn the
        // camera independently of the feet as they brake at the last pin.
        let x = p.x,
          z = p.z,
          left = 1.6 + 0.39 * p.speed;
        for (const q of route) {
          const length = Math.hypot(q.x - x, q.z - z);
          if (!length) continue;
          const fraction = Math.min(1, left / length);
          x = lerp(x, q.x, fraction);
          z = lerp(z, q.z, fraction);
          left -= length;
          if (left <= 0) break;
        }
        if (Math.hypot(p.x - x, p.z - z) > 0.28) {
          const heading = Math.atan2(p.x - x, p.z - z);
          const next = turn(p.yaw, heading, 1 - Math.exp(-dt * 5));
          p.yaw += clamp(next - p.yaw, -Math.PI * dt, Math.PI * dt);
        }
      }
      const small = clamp((1.22 - camera.aspect) * 1.6, 0, 1);
      // At the inner end of a deliberate wheel or pinch zoom, bring the
      // optical axis up to eye level. Retracting at a wall never triggers it.
      const close = ctl.firstPerson ? 0 : 1 - smoothstep(zoom, 0.37, 0.66);
      if (dt) {
        framing = props.still ? close : damp(framing, close, 10, dt);
        const free =
          !ctl.firstPerson && !gazeDelay && !route.length && !props.still;
        const follow = smoothstep(p.speed, 0.28, 2.05) * (1 - framing);
        if (free && chaseAge > 0) {
          // Follow the actual turn (including sliding along a wall), not
          // the pressed key. Ramp up after a short tap, then brake gently
          // at the heading. Angular speed is bounded even on a reversal.
          const offset = turn(lead, p.angle - Math.PI - p.yaw, 1) - lead;
          const limit = steering
            ? 2.65
            : lerp(1.7, 2.5, smoothstep(p.speed, 1.2, 4.85));
          const weight =
            smoothstep(chaseAge, 0.13, 0.43) *
            (steering ? 1 : smoothstep(p.speed, 0.15, 1.15) * (1 - framing));
          const goal = clamp(offset * 4.8, -limit, limit) * weight;
          const previous = chaseRate;
          chaseRate = damp(previous, goal, 15, dt);
          // Integrate the whole frame instead of using its final speed.
          lead += goal * dt + (previous - chaseRate) / 15;
        }
        sprint = paceLens.step(
          free ? smoothstep(p.speed, 2.85, 4.7) * follow : 0,
          10,
          dt,
        );
        // Lean into a fast change of course, easing out as the feet align.
        const turnRate = clamp((p.angle - previousAngle) / dt, -3, 3);
        bank = damp(
          bank,
          props.still ? 0 : turnRate * 0.013 * smoothstep(p.speed, 1.35, 4),
          9,
          dt,
        );
        const strideYaw = Math.atan2(p.x - previousX, p.z - previousZ);
        const ahead = turn(p.angle, strideYaw, 1) - p.angle;
        glance = damp(
          glance,
          props.still
            ? 0
            : clamp(ahead, -0.5, 0.5) * smoothstep(p.speed, 0.1, 1.35),
          16,
          dt,
        );
      }
      const yaw = p.yaw + (ctl.firstPerson ? 0 : lead);
      const dx = Math.sin(yaw),
        dz = Math.cos(yaw);
      // A very wide vertical field shrinks the walker on tall phones.
      // Keep the wider, over-shoulder lens for viewing the guided trail.
      const tall = smoothstep(small, 0.35, 1) * (1 - guidedLens);
      // Give the floating marker room between the notes and the head
      // while approaching an exhibit. A deliberate zoom keeps priority.
      const headroom =
        tall * (1 - framing) * (1 - smoothstep(nearestStop.distance, 1, 5));
      const portrait = tall - 0.4 * headroom;
      const desired =
        (4.74 +
          0.22 * sprint +
          small * 0.88 -
          portrait * (1.5 + 0.28 * cinematic) +
          cinematic * (place.id === "foundry" ? 1.62 : 0.54) +
          transition * 1.2 * cinematic) *
          zoom +
        framing * 0.37;
      // Always cast along the unobstructed shoulder direction. Recomputing
      // it from the clipped arm made alternate frames hit and miss a jamb.
      freeRange = arriving ? desired : damp(freeRange, desired, 9, dt);
      const radius = freeRange * Math.cos(p.pitch);
      const extension = clamp((freeRange - 1.32) * 0.43, 0, 1) * (1 - framing);
      const shoulder = extension * cinematic * (1 - small * 0.75);
      // Include the full opening shoulder shift and the boom safety margin.
      const space = shoulderSpace(p, nearbyWalls, radius + 4);
      const walkingSide =
        extension *
        (1 - cinematic) *
        guidedLens *
        lerp(1.37, 1.14, small) *
        space;
      // A large sideways offset outside the guardrail hides the feet
      // on the rising Home and Fieldnotes approaches.
      const onSpan =
        deck?.grade && (place.id === "home" || place.id === "fieldnotes");
      const side =
        (onSpan ? 1.38 : 2.74 + transition * 0.68) * shoulder + walkingSide;
      const ex = dx * radius + dz * side;
      const ez = dz * radius - dx * side;
      const reach = Math.hypot(ex, ez);
      const clearance = cameraClearance(
        p,
        ex / reach,
        ez / reach,
        reach,
        nearbyWalls,
        guidedLens,
      );
      // Never smooth through a wall. Cap recovery speed so clearing a
      // narrow corner cannot fling the camera back several metres.
      const range = arriving
        ? desired
        : Math.min(p.range + 6.5 * dt, damp(p.range, desired, 9, dt));
      const fraction = Math.min(range / freeRange, clearance / reach);
      const safe = reach * fraction;
      p.range = Math.max(0.05, freeRange * fraction);
      // Visibility has hysteresis. The optics stay continuous through both
      // thresholds, even when squeezing the boom down to the eyes.
      tucked = safe < (tucked ? 1.38 : 1.16);
      const manualFirst = ctl.firstPerson || p.pitch < -0.22 || p.pitch > 0.86;
      const first = manualFirst || tucked;
      const outside = manualFirst ? 0 : smoothstep(safe, 0.06, 1.14);
      const arm = fraction * outside;
      const offset = shoulder * arm;
      const pivot = 1.48 + 0.078 * framing + 0.18 * headroom;
      // Keep the third-person eye above the rails and below the transoms.
      const height =
        pivot +
        0.085 * sprint +
        p.range * Math.sin(p.pitch) +
        transition * 0.6 * cinematic;
      eye.set(
        p.x + ex * arm,
        lerp(1.59, clamp(height, 1.34, 2.94), outside),
        p.z + ez * arm,
      );
      target.set(
        p.x - dx * 5 - dz * offset * 1.82,
        lerp(1.59, pivot, outside) -
          5 * Math.tan(p.pitch) +
          (place.id === "foundry" ? 0.68 : 0.12) * cinematic,
        p.z - dz * 5 + dx * offset * 1.82,
      );
      if (!first && !props.still) {
        bankLift = damp(
          bankLift,
          gazeDelay ? 0 : bankHeight(place, eye) * (1 - cinematic),
          22,
          dt,
        );
        const lift = Math.min(bankLift, 2.94 - eye.y) * extension;
        eye.y += lift;
        target.y -= (lift * 5) / safe;
      } else bankLift = 0;
      // Lift the camera on broadside views. Counter-tilt around the
      // traveller so their head and boots keep their place in the frame.
      // Guided and first-person views have their own sight lines.
      const lateral =
        first || arriving
          ? 0
          : (1 - cinematic) *
            (1 - guidedLens) *
            (1 - framing) *
            extension *
            (1 - smoothstep(Math.abs(p.pitch - 0.12), 0.14, 0.34));
      const rise = lateral ? lateral * railLift(p, eye, deck?.grade) : 0;
      if (!lateral || props.still) railLens.reset(rise);
      const adjustment = Math.min(2.94 - eye.y, railLens.step(rise, 16, dt));
      if (adjustment > 0 && safe > 0) {
        eye.y += adjustment;
        // Let a little more skyline into the top of a broadside shot.
        target.y -= ((adjustment * 5) / safe) * 0.63;
      }
      // Ease the optics independently. Position has to yield instantly to
      // a wall, but the lens need not pulse when brushing against a post.
      const naturalFov = lerp(
        lerp(55 + cinematic * 3, 77, small) -
          portrait * (18 + 2 * cinematic) +
          3.4 * sprint,
        lerp(31, 42, small),
        framing,
      );
      const firstFov = clamp(lerp(70, 87, small) * zoom, 42, 104);
      const fit =
        (1 - cinematic) *
        (1 - guidedLens) *
        (1 - smoothstep(Math.abs(p.pitch - 0.12), 0.04, 0.22)) *
        smoothstep(zoom, 0.74, 0.98) *
        smoothstep(safe, 0.65, 1.62) *
        (1 - smoothstep(safe, lerp(3.6, 2.45, small), 4.6));
      const pressure = lerp(
        firstFov - naturalFov,
        10 * (1 - smoothstep(safe, 1.32, 3)) * (1 - framing) + 8 * fit,
        outside,
      );
      const instant = manualFirst || arriving || (props.still && dt);
      if (instant) obstructionLens.reset(pressure);
      fov =
        naturalFov +
        obstructionLens.step(pressure, 21, dt) +
        adjustment * lerp(8.5, 5, small);
      // Keep the heels above the dock on a short boom inside the studio.
      // The horizon mustn't jump as the lens passes a post and returns.
      const length = Math.hypot(target.x - eye.x, target.z - eye.z);
      const opticalPitch = Math.atan2(eye.y - target.y, length);
      const slope =
        Math.atan2(eye.y, safe) -
        Math.atan(0.54 * Math.tan(MathUtils.degToRad(fov * 0.5)));
      const correction = manualFirst
        ? 0
        : fit * clamp(slope - opticalPitch, 0, 0.24);
      if (instant) tiltLens.reset(correction);
      const tilt = tiltLens.step(correction, 22, dt);
      if (tilt) target.y = eye.y - length * Math.tan(opticalPitch + tilt);
      if (arriving && !props.still && !first) {
        // Start just behind the walking camera. Keep its heading, lens and
        // landmark in frame, without an aerial turn or a second zoom.
        const progress =
          props.arrival === "waiting" ? 0 : ctl.arrivalProgress || 0;
        const settle = 1 - smoothstep(progress, 0, 1);
        eye.x += dx * 0.95 * settle;
        eye.z += dz * 0.95 * settle;
        eye.y += 0.52 * settle;
      }
      avatar.visible = shadow.visible = !first;
      const surface = deck?.grade?.(p.x, p.z, normal) ?? 0;
      eye.y += surface;
      target.y += surface;
      avatar.position.set(p.x, surface, p.z);
      avatar.rotation.set(0, p.angle, -bank * 0.25, "YXZ");
      shadow.position.set(p.x, surface + 0.012, p.z);
      shadow.quaternion.setFromUnitVectors(up, normal);
      shadow.rotateX(-Math.PI / 2);
      // All clips plant the left heel at 0 and the right at 0.5. One distance
      // clock keeps the feet and audio aligned through changes of gait.
      // Ease each level separately so a hard brake cannot exchange
      // an airborne running pose for a planted walk in a single frame.
      const blend = mixPace(
        1 - idle.weight,
        smoothstep(p.speed, 0.025, 1.06),
        dt,
      );
      if (dt) {
        j = jog ? mixPace(j, smoothstep(p.speed, 1.54, 2.26), dt) : 0;
        r = run ? mixPace(r, smoothstep(p.speed, 2.85, 4.35), dt) : 0;
      }
      const stride = walking * (1 - j) + jogging * (j - r) + running * r;
      phase = (phase + (p.speed * dt) / stride) % 1;
      idle.setEffectiveWeight(1 - blend);
      walk.setEffectiveWeight(blend * (1 - j)).time =
        phase * walk.getClip().duration;
      if (jog)
        jog.setEffectiveWeight(blend * (j - r)).time =
          phase * jog.getClip().duration;
      if (run)
        run.setEffectiveWeight(blend * r).time = phase * run.getClip().duration;
      // Save the sampled pose separately. The mixer skips identical writes
      // while paused, so additive turns must never build up on the last pose.
      leftBoot?.restore();
      rightBoot?.restore();
      if (spine) spine.quaternion.copy(spinePose);
      if (neck) neck.quaternion.copy(neckPose);
      for (const { arm, pose } of shoulders) arm.quaternion.copy(pose);
      if (changedView || !props.still || p.speed > 0 || blend > 0.001)
        mixer.update(dt);
      const stance = stancePhase(walking, jogging, running, j, r, stride);
      leftBoot?.fit(phase, stance, blend, sequence, dt);
      rightBoot?.fit((phase + 0.5) % 1, stance, blend, sequence, dt);
      const interest = lookAtExhibit(
        dt,
        nearestStop,
        p.angle - place.yaw,
        p.speed,
        changedView ||
          arriving ||
          props.still ||
          ctl.firstPerson ||
          Math.cos(yaw - p.angle) > 0.35,
      );
      const pitch = cloth(
        sequence,
        dt,
        p.speed,
        phase,
        bank,
        props.still,
        glance + interest.eye,
        elapsed,
        Math.cos(yaw - p.angle),
      );
      if (spine) {
        spinePose.copy(spine.quaternion);
        spine.rotateZ(-bank * 2.4).rotateX(pitch);
      }
      if (neck) {
        neckPose.copy(neck.quaternion);
        neck
          .rotateY(glance + interest.yaw)
          .rotateZ(bank * 1.7)
          .rotateX(interest.pitch - pitch * 0.58);
      }
      const opening = blend * (0.012 + j * 0.059 + r * 0.034);
      for (const { arm, sign, pose } of shoulders) {
        pose.copy(arm.quaternion);
        arm.quaternion.premultiply(
          outward.setFromAxisAngle(shoulderAxis, sign * opening),
        );
      }
      // Use the same weights as the shoulders. Fingers relax as the
      // visitor slows, including during a turn or a guided stop.
      if (curl !== undefined)
        hands.morphTargetInfluences[curl] = blend * lerp(0.53 * j, 1, r);
      if (blink !== undefined) {
        const age = elapsed - nextBlink;
        if (age >= 0.224)
          nextBlink = elapsed + 3.62 + 1.35 * Math.sin(elapsed * 2.18);
        // The lid closes more quickly than it opens. Both eyes rest open
        // when motion is reduced. The same scene clock freezes on pause.
        head.morphTargetInfluences[blink] = props.still
          ? 0
          : smoothstep(age, 0, 0.079) * (1 - smoothstep(age, 0.106, 0.224));
        if (lashBlink !== undefined)
          lashes.morphTargetInfluences[lashBlink] =
            head.morphTargetInfluences[blink];
      }
    }
    if (lastPlace !== place || zone !== lastZone) {
      lastZone = zone;
      lastPlace = place;
      ctl.location(place.id, zone);
    }
    // Keep the original desk framing underneath the close-up. A reversal
    // retraces the same path, including the notes offset in Explore.
    const canInspect = props.explore
      ? readingDesk()
      : place === survey.fieldnotes;
    const inspecting = canInspect && Boolean(ctl.cameraDetail);
    if (!inspecting) notesVisible = !ctl.hidden;
    const sideCard =
      props.explore && canInspect && notesVisible ? ctl.readingInset || 0 : 0;
    // Pull back along the original sight line to fit the near edge of the
    // film in the remaining width. Keep the perspective free of wide-angle stretch.
    if (sideCard) eye.lerp(target, -1.2 * sideCard);
    const margins = props.explore && mode === "desk" ? ctl.deskMargins : null;
    // The record jacket and the front of the amp sit at different depths.
    // Back away along the sightline before applying any user rotation.
    if (margins?.right && place.id === "after-hours" && stop.id === "desk")
      eye.lerp(target, -0.61);
    if (
      props.explore &&
      mode === "desk" &&
      stop.id === "desk" &&
      !margins?.right
    ) {
      // The vertical FOV is capped. Preserve a border around the equipment
      // on tall phones by moving the eye back instead of widening the lens.
      const span = place.id === "after-hours" ? 0.59 : canInspect ? 0.5 : 0;
      if (camera.aspect < span)
        eye.lerp(target, -Math.min(0.8, span / camera.aspect - 1));
    }
    detail =
      !canInspect || props.still
        ? Number(inspecting)
        : clamp(detail + (inspecting ? dt : -dt) / 0.68, 0, 1);
    const pull = smoothstep(detail, 0, 1);
    if (pull) {
      if (pull === 1) {
        eye.copy(detailEye);
        target.copy(detailTarget);
      } else {
        eye.lerp(detailEye, pull);
        target.lerp(detailTarget, pull);
      }
      // Fit the vase and camera horizontally on phones and keep the
      // contact sheet above the controls on wider displays.
      const ratio = props.explore ? 1 : ctl.column || 1;
      const tangent = Math.max(0.297 / (camera.aspect * ratio), 0.264);
      fov = lerp(fov, MathUtils.radToDeg(2 * Math.atan(tangent)), pull);
    }
    // Apply a prior drag as a rotation after moving the lens. Interpolating
    // opposite sight lines as points would flip the view mid-transition.
    if (
      props.explore &&
      mode === "desk" &&
      pull < 1 &&
      (inspectX || inspectY)
    ) {
      const axis = point.subVectors(eye, target);
      const yaw =
        Math.atan2(axis.x, axis.z) +
        (pull ? turn(inspectX, 0, pull) : inspectX);
      const pitch = clamp(
        Math.atan2(axis.y, Math.hypot(axis.x, axis.z)) + inspectY * (1 - pull),
        -1.44,
        1.44,
      );
      target.set(
        eye.x - Math.sin(yaw),
        eye.y - Math.tan(pitch),
        eye.z - Math.cos(yaw),
      );
    }
    // Frame exhibits in the space between the actual guide and previews.
    // In portrait, both panels sit below the view. Never move the optical
    // axis of the standalone detail lens or the walking camera.
    const offset = mode === "desk" && notesVisible ? 1 - pull : 0;
    let inset =
      margins && (margins.left || margins.right)
        ? ((margins.left - margins.right) * (1 - pull)) / 2
        : sideCard
          ? (offset * sideCard) / 2
          : gl.domElement.clientWidth > 760
            ? offset * Math.min(0.16, 153 / gl.domElement.clientWidth)
            : 0;
    if (margins?.right && pull < 1 && !studioDesk) {
      const fraction = Math.max(0.18, 1 - margins.left - margins.right);
      const main = stop.id === "desk";
      if (main && place.id === "after-hours") {
        inset += fraction * 0.034;
      }
      const fit = main ? deskSpan[place.id] : exhibitSpan[stop.id];
      if (fit) {
        const factor = clamp(fit / fraction, 1, 1.92);
        const tangent = Math.tan(MathUtils.degToRad(fov / 2));
        fov = MathUtils.radToDeg(
          2 * Math.atan(tangent * lerp(factor, 1, pull)),
        );
        if (main && place.id === "home") inset -= 0.056 / factor;
        if (main && place.id === "fieldnotes")
          inset -= (0.021 * (1 - pull)) / factor;
      }
    }
    // Clear the top-right controls in short landscape windows. Release
    // the shift as the reader moves to the separate camera detail lens.
    if (props.explore && canInspect && camera.aspect > 1 && offset) {
      const width = gl.domElement.clientWidth;
      const height = width / camera.aspect;
      const shift = clamp(102 - 0.16 * height, 0, 39);
      exhibitLift = (-shift * offset * (1 - smoothstep(height, 440, 520))) / width;
    }
    const lift =
      exhibitLift ??
      (!props.explore && ctl.wideHome && progress < 0.19
        ? (-0.115 / camera.aspect) * (1 - smoothstep(progress, 0.01, 0.19))
        : !sideCard && gl.domElement.clientWidth <= 760 && camera.aspect < 1
          ? (offset * 0.122) / camera.aspect
          : 0);
    if (
      (inset || lift) &&
      (camera.view?.offsetX !== -inset ||
        camera.view?.offsetY !== lift ||
        !camera.view?.enabled ||
        camera.view?.fullHeight !== 1 / camera.aspect)
    ) {
      camera.setViewOffset(
        1,
        1 / camera.aspect,
        -inset,
        lift,
        1,
        1 / camera.aspect,
      );
    } else if (!inset && !lift && camera.view?.enabled)
      camera.clearViewOffset();
    camera.position.copy(eye);
    camera.lookAt(target);
    // The portrait map sees past the walking frustum. Move both planes
    // out together to retain depth precision at distant rooflines.
    const near = mode === "world" ? 1 : walkNear;
    const far = mode === "world" ? 960 : walkFar;
    if (
      Math.abs(fov - camera.fov) > 0.001 ||
      camera.far !== far ||
      camera.near !== near
    ) {
      camera.near = near;
      camera.far = far;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    traffic?.update(
      camera,
      props.explore && mode === "walk" ? p : null,
      dt,
      props.economy,
      props.still,
    );
    ctl.projectExhibit?.(camera, place, stop, mode);
    if (mode === "walk" && ctl.marks) {
      const { x: u, z: v } = nearestStop ?? listenerPosition(place, p);
      const w = gl.domElement.clientWidth;
      projectMarks(
        ctl.marks,
        camera,
        p,
        place,
        u,
        v,
        w,
        w / camera.aspect,
        guide,
        ctl.hidden,
      );
    }
    if (mode === "world")
      for (const i of islands) {
        const pin = ctl.pins[i.id];
        if (!pin) continue;
        point.set(i.x, 6, i.z).project(camera);
        const margin = gl.domElement.clientWidth <= 760 ? 72 : 82;
        pin.style.left =
          "clamp(" +
          margin +
          "px," +
          (point.x + 1) * 50 +
          "%,calc(100% - " +
          margin +
          "px))";
        pin.style.top = (1 - point.y) * 50 + "%";
      }
    props.drive?.({
      dt,
      studyGust: listenerGust(ctl.studyWind, mode === "walk" ? p : eye),
      view: mode === "desk" ? "studio" : mode,
      speed: p.speed,
      distance: p.speed * dt,
      phase,
      ride: false,
      tramZ: 0,
      x: eye.x,
      z: eye.z,
      yaw: p.yaw + lead,
      paused: !props.active || props.paused,
      // Follow the visitor through doorways even when the chase camera
      // stays outside. Scroll and Coffee's wide shot travel with the lens.
      waterfront: waterfrontListener(
        place,
        props.explore ? mode : "scroll",
        nearestStop ??
          listenerPosition(
            place,
            !props.explore || (mode === "desk" && coffeeWide) ? eye : p,
          ),
        eye,
        target,
      ),
    });
    return { elapsed, place, body: p };
  }
  return {
    frame,
    dispose() {
      ctl.hasTarget = null;
      ctl.cancelWalk = ctl.look = ctl.tap = ctl.zoom = ctl.center = null;
      resetGuide();
      traffic?.dispose();
      mixer.stopAllAction();
      mixer.uncacheRoot(avatar);
      motor.free();
    },
  };
}
