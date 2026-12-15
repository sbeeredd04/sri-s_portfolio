import {
  AnimationMixer,
  AnimationClip,
  MathUtils,
  Vector2,
  Vector3,
  Raycaster,
  Box3,
} from "three";
import { loft } from "./line-loft.mjs";
import { bellPivot, islandViews } from "./line-islands.mjs";
import {
  ground,
  road,
  track,
  spawn,
  nearby,
  portals,
  inLoft,
  lampX,
  lampZ,
  walkVector,
  boom,
  clamp,
  carriage,
  makeWalk,
} from "./night-walk.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
const { damp, lerp } = MathUtils;
const stop = (p) => Object.assign(p, { vx: 0, vz: 0, speed: 0, target: null });
const character = () =>
  stop({ ...spawn, angle: Math.PI, yaw: 0, pitch: 0.16, range: 4.3 });
const desk = () =>
  stop({
    x: loft.studioCamera[0],
    z: loft.studioCamera[2],
    yaw: Math.PI / 2,
    pitch: 0.24,
    seated: true,
  });
export function walkingInput(ctl, stick) {
  const pressed = (k) => Number(ctl.held.has(k) || (ctl.taps.get(k) || 0) > 0);
  const x =
    pressed("d") +
    pressed("arrowright") -
    pressed("a") -
    pressed("arrowleft") +
    stick.x;
  const f =
    pressed("w") +
    pressed("arrowup") -
    pressed("s") -
    pressed("arrowdown") +
    stick.d;
  return { x, f };
}
// Integrate the same exponential response for displacement and end velocity.
// Using the end speed for the entire step makes low frame rates start too
// fast and brake too early. The capsule still sweeps each section in Rapier.
function integrate(p, motor, vx, vz, dt, response) {
  const blend = -Math.expm1(-response * dt);
  const dvx = (vx - p.vx) * blend;
  const dvz = (vz - p.vz) * blend;
  p.vx += dvx;
  p.vz += dvz;
  const dx = vx * dt - dvx / response;
  const dz = vz * dt - dvz / response;
  if (Math.abs(dx) + Math.abs(dz) <= 0.001 * dt) return 0;
  const x = p.x,
    z = p.z;
  const distance = motor.move(p, dx, dz);
  // Keep the component along a wall, discarding pressure into a blocked
  // direction so reversing at a railing doesn't fight stored momentum.
  const nx = dx - (p.x - x);
  const nz = dz - (p.z - z);
  const sq = nx * nx + nz * nz;
  if (sq > 1e-10) {
    const inward = Math.max(0, (p.vx * nx + p.vz * nz) / sq);
    p.vx -= nx * inward;
    p.vz -= nz * inward;
    // A stationary capsule can alternate sub-millimetre corrections at
    // a seam. Don't feed that jitter to the chase camera or footfalls.
    if (distance < 0.0005) {
      p.x = x;
      p.z = z;
      return 0;
    }
  }
  return distance;
}
export const maxTurnRate = 13; // radians per second
export function move(
  p,
  ctl,
  stick,
  dt,
  motor,
  routeSpeed,
  axes = walkingInput(ctl, stick),
) {
  let remaining = dt,
    distance = 0;
  // A buffered key tap may expire partway through a long frame. Cover
  // only its actual duration before continuing with the remaining input.
  while (remaining > 0) {
    let step = remaining;
    for (const [key, t] of ctl.taps)
      if (t > 0 && key !== "shift" && !ctl.held.has(key))
        step = Math.min(step, t);
    distance += advance(p, ctl, axes, step, motor, routeSpeed);
    for (const [key, t] of ctl.taps)
      if (t <= step) ctl.taps.delete(key);
      else ctl.taps.set(key, t - step);
    remaining -= step;
    if (remaining > 0) axes = walkingInput(ctl, stick);
  }
  p.speed = dt > 0 ? distance / dt : 0;
  if (dt > 0 && p.speed < 0.025) p.target = null;
}

function advance(p, ctl, { x, f }, dt, motor, routeSpeed) {
  if (x || f) p.target = null;
  if (p.seated && (x || f || p.target)) {
    // Stand behind the chair before moving into the aisle.
    p.seated = false;
    p.x = Math.max(p.x, 7.84);
  }
  let [dx, dz] = walkVector(x, f, p.yaw);
  if (p.target) {
    const a = p.target.x - p.x,
      b = p.target.z - p.z,
      length = Math.hypot(a, b);
    if (length < 0.125) p.target = null;
    else {
      const scale = 1 / Math.max(length, 0.56);
      dx = a * scale;
      dz = b * scale;
    }
  }
  const rate =
    routeSpeed ?? (ctl.held.has("shift") ? 4.85 : ctl.trail ? 3.62 : 2.32);
  let time = dt,
    travel = 0;
  if ((x || f) && !ctl.firstPerson) {
    // A walking foot can push off after 60° of a reversal. Wait for 90°
    // at sprint pace to avoid skating backward. Use requested pace so the
    // pivot point stays fixed as the old velocity decays.
    const sprint = MathUtils.smoothstep(rate, 2.32, 4.35);
    const pushOffAngle = ((4 - sprint) * Math.PI) / 6;
    const delta = Math.atan2(dx, dz) - p.angle;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    if (Math.abs(turn) > pushOffAngle) {
      const pivot = Math.min(
        time,
        (Math.abs(turn) - pushOffAngle) / maxTurnRate,
      );
      p.angle += Math.sign(turn) * pivot * maxTurnRate;
      travel += integrate(p, motor, 0, 0, pivot, 32);
      time -= pivot;
    }
  }
  if (time > 0) {
    const x0 = p.x,
      z0 = p.z;
    const step = integrate(p, motor, dx * rate, dz * rate, time, 14);
    travel += step;
    if (step > 0.06 * time) {
      // Stay committed to the pivot while the last bit of momentum carries
      // the visitor forward. Otherwise face the actual slide along a rail.
      const sx = p.x - x0,
        sz = p.z - z0;
      const heading =
        sx * dx + sz * dz < 0 ? Math.atan2(dx, dz) : Math.atan2(sx, sz);
      const turn = heading - p.angle;
      p.angle +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-time * 18));
    }
  }
  return travel;
}
export function makeDriver({
  R,
  assets,
  street,
  camera,
  ctl,
  stick,
  anchors,
  avatar,
  shadow,
  tram,
  gl,
  lights,
}) {
  const streetMotor = makeWalk(R),
    roomMotor = makeWalk(R, true);
  const mixer = new AnimationMixer(avatar);
  const play = (name) =>
    mixer.clipAction(AnimationClip.findByName(assets.animations, name)).play();
  const walk = play("Walk").setEffectiveWeight(0),
    idle = play("Idle");
  const stride = avatar.getObjectByName("NightWalker").userData.metresPerSecond;
  const ray = new Raycaster(),
    pointer = new Vector2(),
    point = v();
  const bounds = new Box3(),
    hit = v();
  let p = character(),
    room = desk(),
    last = "",
    place = null,
    view,
    elapsed = 0;
  let lookout = null,
    tramZ = track.start,
    ride = null,
    pan = 0,
    tilt = 0,
    orbit = 0;
  const spots = [];
  const project = (id, xyz, shift = 0) => {
    const el = anchors.current[id];
    if (!el) return;
    point.set(...xyz).project(camera);
    const x = (point.x + 1) * 0.5,
      y = (1 - point.y) * 0.5;
    if (view === "world") {
      const w = gl.domElement.clientWidth,
        h = gl.domElement.clientHeight;
      const edge = el.offsetWidth / 2 + 9;
      let sx = clamp(x * w, edge, w - edge);
      let sy = clamp(y * h + shift, h * 0.21, h * 0.725);
      const ideal = sy;
      for (
        let j = 1;
        j < 10 &&
        spots.some(
          ([a, b]) => Math.abs(sx - a) < 2 * edge && Math.abs(sy - b) < 46,
        );
        j++
      ) {
        const delta = Math.ceil(j / 2) * 46;
        sy = clamp(ideal + (j % 2 ? delta : -delta), h * 0.19, h * 0.73);
      }
      spots.push([sx, sy]);
      el.style.left = sx + "px";
      el.style.top = sy + "px";
      el.style.visibility = "visible";
      return;
    }
    el.style.visibility =
      point.z > 1 || point.z < 0 || x < 0 || x > 1 || y < 0.1 || y > 0.86
        ? "hidden"
        : "visible";
    el.style.left = x * 100 + "%";
    el.style.top = "calc(" + y * 100 + "% + " + shift + "px)";
  };
  const rideStop = () => {
    ride = null;
    ctl.ride(false);
    p = character();
    p.x = 1.4;
    p.z = tramZ;
    p.yaw = tramZ < -50 ? 0.84 : 0.53;
    if (tramZ < -50) p.pitch = 0.02;
  };
  const act = (id) => {
    if (id === "ride") {
      if (ride) {
        rideStop();
        return;
      }
      ctl.clear();
      ctl.ride(true);
      const to =
        tramZ < (track.start + track.end) / 2 ? track.start : track.end;
      ride = {
        from: tramZ,
        to,
        duration: Math.max(4, Math.abs(tramZ - to) / 3.8),
        t: 0,
        look: 0,
      };
      if (view !== "walk") ctl.visit("walk");
    } else if (id === "studio") ctl.visit(id);
    else if (id === "street") ctl.visit("walk");
    else if (id === "desk") {
      room = desk();
      ctl.desk(true);
    } else if (id) ctl.open(id);
  };
  ctl.action = act;
  ctl.cancelTravel = () => {
    stop(p);
    stop(room);
  };
  ctl.turn = (x, y) => {
    if (ride) ride.look += x;
    else if (view === "walk" || view === "studio") {
      const target = view === "walk" ? p : room;
      target.yaw += x;
      target.pitch = clamp(target.pitch - y, -0.92, 1);
    } else if (view === "world") orbit += x;
    else if (lookout) {
      orbit = clamp(orbit + x, -0.63, 0.63);
      tilt = clamp(tilt - y, -0.15, 0.31);
    } else {
      pan += x;
      tilt = clamp(tilt - y, -0.76, 0.55);
    }
  };
  ctl.click = (x, y) => {
    pointer.set(x * 2 - 1, 1 - y * 2);
    ray.setFromCamera(pointer, camera);
    if (ride) return;
    if (view === "studio") {
      const {
        centre: [fx, fy, fz],
        width,
        height,
      } = loft.print;
      bounds.min.set(fx - width / 2, fy - height / 2, fz);
      bounds.max.set(fx + width / 2, fy + height / 2, fz + 0.085);
      if (
        ray.ray.intersectBox(bounds, hit) &&
        hit.distanceTo(camera.position) < 7
      ) {
        ctl.open("fieldnotes");
        return;
      }
      bounds.min.set(5.49, 5.55, -10.2);
      bounds.max.set(6.05, 5.76, -9.68);
      if (
        ray.ray.intersectBox(bounds, hit) &&
        hit.distanceTo(camera.position) < 3
      ) {
        ctl.open("after-hours");
        return;
      }
      for (const [i, [a, b, c]] of loft.screens.entries()) {
        bounds.min.set(a - 0.14, b - 0.25, c - 0.36);
        bounds.max.set(a + 0.14, b + 0.25, c + 0.36);
        if (ray.ray.intersectBox(bounds, hit)) {
          ctl.open("foundry", ["projects", "skills", "repos"][i]);
          return;
        }
      }
      if (ray.ray.direction.y < -0.03) {
        const t = (loft.floor - camera.position.y) / ray.ray.direction.y;
        ray.ray.at(t, hit);
        room.target = { x: clamp(hit.x, 5.8, 14), z: clamp(hit.z, -14, -3.9) };
      }
      return;
    }
    if (
      view === "bell" &&
      ray.ray.distanceToPoint(
        point.set(...bellPivot).setY(bellPivot[1] - 0.55),
      ) < 1.1
    )
      ctl.ring();
    if (view === "world" || lookout) return;
    const floor = ray.intersectObjects(street.floors, false)[0];
    const max = floor?.distance || Infinity;
    bounds.min.set(road.track - 1.22, ground(tramZ), tramZ - 4.1);
    bounds.max.set(road.track + 1.22, ground(tramZ) + 3.32, tramZ + 4.1);
    if (
      ray.ray.intersectBox(bounds, hit) &&
      hit.distanceTo(camera.position) < max
    ) {
      act("ride");
      return;
    }
    for (const door of portals.slice(0, 3)) {
      bounds.min.set(4.65, ground(door.z), door.z - 1.1);
      bounds.max.set(5.5, ground(door.z) + 3.4, door.z + 1.1);
      if (
        ray.ray.intersectBox(bounds, hit) &&
        hit.distanceTo(camera.position) < max
      ) {
        if (view === "home" || nearby(p, tramZ)?.id === door.id) act(door.id);
        else p.target = { x: 3.97, z: door.z };
        return;
      }
    }
    if (floor) {
      p.target = {
        x: clamp(floor.point.x, 0.77, 3.99),
        z: clamp(floor.point.z, road.min + 1, road.max - 1),
      };
      if (view === "home") ctl.visit("walk");
    }
  };
  const look = (x, y, z, yaw, pitch) => {
    camera.position.set(x, y, z);
    camera.rotation.set(-pitch, yaw, 0, "YXZ");
  };
  function frame(dt, props) {
    view = props.view;
    const aspect = camera.aspect,
      portrait = clamp((1.3 - aspect) / 0.85, 0, 1);
    if (view !== last) {
      lookout = islandViews.find((place) => view === place.id);
      if (lookout) orbit = tilt = 0;
      if (view !== "walk" && ride) rideStop();
      if (view === "studio") stop(p);
      if (view === "home" || view === "world") {
        p = character();
        pan = tilt = orbit = 0;
        if (view === "home") tramZ = track.start;
      }
      if (view === "studio") {
        room = desk();
        ctl.desk(true);
      }
      if (view === "walk" && last === "home") p.yaw = pan;
      last = view;
    }
    if (props.paused || !props.active) dt = 0;
    dt = Math.min(dt, 0.075);
    if (!props.still) elapsed += dt;
    avatar.visible = shadow.visible = false;
    let prompt = null;
    if (ride) {
      ride.t += dt;
      const frac = Math.min(1, ride.t / ride.duration);
      tramZ = lerp(ride.from, ride.to, frac * frac * (3 - 2 * frac));
      if (frac >= 1) rideStop();
    }
    const rail = carriage(tramZ, tram);
    let fov = 56;
    if (view === "home") {
      const sway = Math.sin(elapsed * 0.16);
      fov = lerp(60, 80, portrait);
      look(
        lerp(1.04, 0.48, portrait) + sway * 0.22,
        lerp(1.72, 2.17, portrait),
        lerp(6.6, 11.5, portrait),
        pan + 0.025 + sway * 0.012,
        tilt - 0.043,
      );
    } else if (lookout) {
      // Move on a short arc around the actual model, keeping the hull above water.
      const [x, y, z] = lookout.target;
      const [ex, ey, ez] = lookout.eye;
      const dx = ex - x,
        dz = ez - z;
      const a = orbit + 0.021 * Math.sin(elapsed * 0.16);
      const tide = 0.06 * Math.sin(elapsed * 0.85);
      camera.position.set(
        x + dx * Math.cos(a) - dz * Math.sin(a),
        Math.max(-3.25, ey + tide + tilt * 14),
        z + dz * Math.cos(a) + dx * Math.sin(a),
      );
      camera.lookAt(x, y, z);
      fov = lerp(lookout.fov, Math.min(90, lookout.fov * 1.89), portrait);
    } else if (view === "world") {
      const distance = lerp(103, 89, portrait);
      const angle = orbit + lerp(0.34, 1.35, portrait);
      camera.position.set(
        3 - Math.cos(angle) * distance * 0.77,
        distance * 0.75,
        -20 + Math.sin(angle) * distance * 0.77,
      );
      camera.lookAt(3, 0, -20);
      fov = lerp(46, 65, portrait);
    } else if (view === "studio") {
      const was = room.seated;
      if (was) room.x = loft.studioCamera[0] + portrait * 1.05;
      move(room, ctl, stick.current, dt, roomMotor);
      const atDesk =
        room.seated &&
        Math.abs(Math.cos(room.yaw)) < 0.14 &&
        Math.sin(room.yaw) > 0 &&
        Math.abs(room.pitch - 0.24) < 0.24;
      if (!atDesk) prompt = inLoft(room);
      if (atDesk !== ctl.atDesk || room.seated !== was) ctl.desk(atDesk);
      fov = lerp(55, 87, portrait);
      look(
        room.x,
        room.seated ? loft.studioCamera[1] : loft.floor + 1.59,
        room.z,
        room.yaw,
        room.pitch - (room.seated ? portrait * 0.085 : 0),
      );
    } else if (ride) {
      // Track the open front platform from the passing side of the car.
      const sign = ride.to < ride.from ? 1 : -1;
      fov = lerp(61, 84, portrait);
      look(
        road.track + 5.35,
        rail.y + 3.12,
        tramZ + sign * 6.5,
        (sign > 0 ? 0.77 : Math.PI - 0.77) + ride.look,
        0.155 - sign * rail.pitch * 0.28,
      );
    } else {
      move(p, ctl, stick.current, dt, streetMotor);
      prompt = nearby(p, tramZ);
      const pos = ground(p.z);
      avatar.position.set(p.x, pos, p.z);
      avatar.rotation.y = p.angle;
      const blend = damp(walk.weight, p.speed > 0.035 ? 1 : 0, 19, dt);
      idle.setEffectiveWeight(1 - blend);
      walk.setEffectiveWeight(blend).setEffectiveTimeScale(p.speed / stride);
      if (!props.still || p.speed > 0 || blend > 0.001) mixer.update(dt);
      shadow.position.set(p.x, pos + 0.011, p.z);
      shadow.rotation.x =
        -Math.PI / 2 + (p.z < road.brow ? Math.atan(road.grade) : 0);
      const dx = Math.sin(p.yaw),
        dz = Math.cos(p.yaw);
      const range = boom(p.x, p.z, dx, dz, lerp(4.14, 4.6, portrait), tramZ);
      p.range = Math.min(range, damp(p.range, range, 7, dt));
      const first = p.range < 1.1;
      const radius = first ? 0 : p.range * Math.cos(p.pitch);
      const zz = p.z + dz * radius;
      avatar.visible = shadow.visible = !first;
      fov = lerp(61, 85, portrait);
      const grade = ground(zz) - pos;
      const y = first
        ? pos + 1.61
        : Math.max(
            ground(zz) + 0.5,
            pos + 1.48 + p.range * Math.sin(p.pitch) + grade * 0.64,
          );
      look(
        p.x + dx * radius,
        y,
        zz,
        p.yaw + portrait * 0.105,
        first ? p.pitch : Math.atan2(y - pos - 1.4, radius),
      );
    }
    if (prompt?.id !== place?.id) ctl.prompt(prompt);
    place = prompt;
    ctl.near = place?.id;
    camera.near = view === "world" ? 2 : 0.065;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (view === "bell") project("bell", lookout.anchor);
    if (view === "studio")
      loft.screens.forEach((pt, i) => project("screen" + i, pt));
    if (view === "world") {
      spots.length = 0;
      project("studio", [6, 8, -6]);
      project("foundry", [10, 7, -12], -38);
      project("after-hours", [6, 4, 5], 30);
      project("fieldnotes", [6, ground(-22) + 5, -22], 26);
      project("out-there", [-3, ground(-57) + 2, -57]);
    }
    if (view === "home") {
      project("studio", loft.door);
      project("ride", [road.track, rail.y + 1.64, tramZ + 4.1]);
    }
    // Only the near section is flat. Do not render its reflection camera
    // when the entire wet apron is behind us or below the studio.
    street.film.visible =
      (view === "home" || view === "walk") && camera.position.z > -22;
    const idx = view === "studio" ? 0 : 1;
    const nearLamp = lampZ.find((z) => z < 0);
    lights.head.position.set(
      road.track,
      rail.y + 1.36 - 4.48 * Math.sin(rail.pitch),
      tramZ + 4.56,
    );
    lights.sun.target.position.set(
      2,
      ground(camera.position.z) + 2,
      clamp(camera.position.z - 5, -60, 14),
    );
    lights.sun.position
      .copy(lights.sun.target.position)
      .addScaledVector(lights.direction, 40);
    lights.bulb.position.set(
      ...(idx
        ? [lampX, ground(nearLamp) + 2.74, nearLamp]
        : [6.28, 6.38, -9.67]),
    );
    lights.bulb.intensity = idx ? 24 * lights.lamp : 2.8;
    if (lookout) {
      lights.sun.target.position.set(...lookout.target);
      lights.sun.position
        .copy(lights.sun.target.position)
        .addScaledVector(lights.direction, 40);
    }
    if (props.drive) {
      const speed = ride
        ? 0
        : view === "walk"
          ? p.speed
          : view === "studio"
            ? room.speed
            : 0;
      props.drive({
        dt,
        view,
        speed,
        distance: speed * dt,
        phase:
          view === "walk" ? walk.time / walk.getClip().duration : undefined,
        ride: Boolean(ride),
        tramZ,
        x: camera.position.x,
        z: camera.position.z,
        yaw: camera.rotation.y,
        paused: !props.active || props.paused,
      });
    }
    return elapsed;
  }
  return {
    frame,
    dispose() {
      streetMotor.free();
      roomMotor.free();
      mixer.stopAllAction();
      mixer.uncacheRoot(avatar);
      ctl.click = ctl.turn = ctl.action = ctl.cancelTravel = null;
    },
  };
}
