import {
  AnimationClip,
  AnimationMixer,
  FrontSide,
  Frustum,
  MathUtils,
  Matrix4,
  Sphere,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { bridges, islands } from "./tide-survey.mjs";
import { terraces, width } from "./tide-plan.mjs";

const { clamp, damp, smoothstep } = MathUtils;
const midway = ([a, b], [c, d]) => [(a + c) / 2, (b + d) / 2];

// Closed routes entirely inside the paving, including the round trips at
// each end. Leave bridge landings, the public thresholds and gardens clear.
function lane([x, z], [u, v], halfWidth, setback, start, pace, scale, style) {
  const length = Math.hypot(u - x, v - z);
  const dx = (u - x) / length,
    dz = (v - z) / length;
  const straight = length - 2 * setback;
  const radius = Math.min(1.15, halfWidth - 1.04);
  const half = straight + Math.PI * radius;
  return {
    x: x + dx * setback,
    z: z + dz * setback,
    dx,
    dz,
    straight,
    radius,
    half,
    halfWidth,
    start: start * half,
    pace,
    scale,
    style,
  };
}

export const walks = islands.map(({ id, wing }, index) => {
  const [a, b, c, d] = terraces[id];
  const near = midway(b, c),
    far = midway(a, d);
  const size = Math.hypot(a[0] - d[0], a[1] - d[1]);
  return lane(
    wing > 0 ? near : far,
    wing > 0 ? far : near,
    size / 2,
    3.45,
    ...[
      [0.062, 1.22, 0.952, "Courier"],
      [1.65, 1.39, 1.028, "Coast"],
      [0.04, 1.04, 0.98, "Courier"],
      [0.071, 1.28, 1.01, "Coast"],
    ][index],
  );
});
for (const { path } of bridges) {
  if (path.length !== 2) continue;
  walks.push(
    lane(path[0], path[1], width / 2, 6.5, 0.49, 1.34, 0.973, "Courier"),
  );
}

// A second local on the wide terraces only. Their opposite starting lanes
// leave the entrance clear and reuse the two skinned outfits and clips.
export const residents = walks.concat(
  walks.slice(0, islands.length).map((route, i) => ({
    ...route,
    start: [1.51, 0.31, 1.62, 1.78][i] * route.half,
    pace: [1.43, 1.16, 1.3, 1.11][i],
    scale: [1.024, 0.975, 1.015, 0.947][i],
    style: route.style === "Courier" ? "Coast" : "Courier",
    neighbor: true,
  })),
);

// Local coordinates along the pavement (u) and across it (v). A change of
// direction follows a semicircle. If someone is standing at the far end,
// start the arc earlier and rejoin the return lane at the same station.
export function stroll(route) {
  const { x, z, dx, dz, straight, radius, half, pace, halfWidth } = route;
  const edge = halfWidth - 0.8;
  let s = route.start % half,
    sign = route.start < half ? 1 : -1,
    end = straight;
  let speed = pace,
    offset = 0,
    side = 0,
    passing = null,
    lateralSpeed = 0;
  const pose = {
    x: 0,
    z: 0,
    yaw: 0,
    travel: 0,
    vx: 0,
    vz: 0,
    glance: 0,
    speed: pace,
  };
  function place() {
    const turn = Math.max(0, (s - end) / radius);
    const station = Math.min(s, end) + radius * Math.sin(turn);
    const u = sign > 0 ? station : straight - station;
    const v = clamp(-sign * radius * Math.cos(turn) + offset, -edge, edge);
    pose.station = (sign > 0 ? 0 : half) + s;
    pose.x = x + dx * u - dz * v;
    pose.z = z + dz * u + dx * v;
  }
  place();
  pose.yaw = Math.atan2(dx, dz) + (sign < 0 ? Math.PI : 0);
  pose.vx = sign * dx * pace;
  pose.vz = sign * dz * pace;

  function step(dt, player, peer) {
    const px = pose.x,
      pz = pose.z;
    const phase = route.start + pose.travel;
    // Brief glances toward the water break up long stretches. Residents
    // look into the next turn before the shoulders follow.
    const atEnd = end - s;
    const bend = 1 - smoothstep(Math.min(atEnd, s), 0, 2);
    let gaze =
      -0.41 * smoothstep(s, 0, 1) * (1 - smoothstep(atEnd, -2, 1.5)) +
      0.31 * Math.max(0, Math.sin(phase * 0.33) - 0.58) * 2.4;
    let paceFactor = 1 - 0.18 * bend + 0.038 * Math.sin(0.73 * phase);
    let goal = 0,
      willPass = null;
    // Estimate time to conflict from relative velocity, including an
    // approaching runner behind us. Never change sides halfway through.
    const v0 = -sign * radius;
    for (let i = 0; i < 2; i++) {
      const other = i ? peer : player;
      if (!other) continue;
      const a = other.x - px,
        b = other.z - pz;
      if (a * a + b * b > 144) continue;
      const vx = other.vx || 0,
        vz = other.vz || 0;
      const ahead = sign * (a * dx + b * dz);
      const across = (other.z - z) * dx - (other.x - x) * dz;
      const drift = vz * dx - vx * dz;
      const forward = sign * (vx * dx + vz * dz);
      const closing = pace - forward;
      const comingFromBehind = closing < -0.12;
      const gap = comingFromBehind ? -ahead : ahead;
      const lead = clamp(Math.abs(closing) * 1.85, 4.6, 11.5);
      if (ahead > 0 && ahead < 4.5) {
        const aim = Math.atan2(a, b) - pose.yaw;
        gaze =
          clamp(Math.atan2(Math.sin(aim), Math.cos(aim)), -0.6, 0.6) *
          smoothstep(ahead, 0, 0.7) *
          (1 - smoothstep(ahead, 2.3, 4.5));
      }
      if (atEnd < 0) continue;
      if (
        atEnd < 5 &&
        ahead >= radius + 1.38 &&
        ahead <= radius + 1.7 &&
        ahead - atEnd > -1.6 &&
        Math.abs(across) < radius + 1.2 &&
        Math.hypot(vx, vz) < 0.48
      ) {
        end = s;
        break;
      }
      if (gap > lead || gap < -2.05) continue;
      const t = clamp(gap / Math.max(0.15, Math.abs(closing)), 0, 1.8);
      const crossing = across + drift * t;
      // On crossing paths, yield in time for the visitor to pass in front.
      // Sidestepping toward their destination would extend the encounter.
      if (Math.abs(drift) > 0.68 && ahead > 0 && !comingFromBehind) {
        const lateral = across - v0;
        const closest = clamp(
          (ahead * closing - lateral * drift) /
            (closing * closing + drift * drift),
          0,
          2.35,
        );
        if (
          Math.hypot(ahead - closing * closest, lateral + drift * closest) <
          1.65
        ) {
          paceFactor *= smoothstep(ahead, 1.35, 3.82);
        }
        continue;
      }
      if (Math.abs(crossing - v0) > 1.38 || (gap < 0 && other !== passing))
        continue;
      if (peer && i && forward > 0 && !comingFromBehind && ahead > 0) {
        paceFactor *= 0.4 + 0.6 * smoothstep(ahead, 1.45, 3.35);
        continue;
      }
      if (i) {
        // When an oncoming resident steps around the visitor, move toward
        // our own outer rail. Cutting across the aisle to pass on the
        // inside could put both walkers into the same occupied space.
        side = -sign;
      } else if (other !== passing) {
        side = crossing < v0 ? 1 : -1;
        if (Math.abs(crossing + side * 1.08) > edge) side = -side;
      }
      willPass = other;
      const aim = clamp(crossing + side * 1.26, -edge, edge);
      const approach = 1 - smoothstep(gap, lead * 0.43, lead);
      goal = (aim - v0) * approach * smoothstep(gap, -2, -0.46);
      if (
        ahead > 0 &&
        !comingFromBehind &&
        Math.abs(v0 + offset - across) < 1.02
      )
        paceFactor *= 0.52 + 0.48 * smoothstep(ahead, 1, 3.2);
      break;
    }
    // Keep a following distance around bends even when the walker
    // ahead has stopped to give way to the same visitor.
    if (peer?.station !== undefined) {
      const gap = (peer.station - pose.station + 2 * half) % (2 * half);
      if (gap < 3) paceFactor *= smoothstep(gap, 1.28, 3);
    }
    passing = willPass;
    const desired = clamp((goal - offset) * 5.7, -1.65, 1.65);
    lateralSpeed = damp(lateralSpeed, desired, 14, dt);
    offset = clamp(offset + lateralSpeed * dt, -edge - v0, edge - v0);
    speed = damp(speed, pace * paceFactor, 7, dt);
    s += dt * speed;
    if (s >= end + Math.PI * radius) {
      s += straight - 2 * end - Math.PI * radius;
      sign = -sign;
      end = straight;
    }
    place();
    const vx = (pose.x - px) / dt,
      vz = (pose.z - pz) / dt;
    pose.vx = vx;
    pose.vz = vz;
    pose.speed = Math.hypot(vx, vz);
    const turn = pose.speed > 0.018 ? Math.atan2(vx, vz) - pose.yaw : 0;
    const delta = Math.atan2(Math.sin(turn), Math.cos(turn));
    pose.yaw += clamp(delta * (1 - Math.exp(-14 * dt)), -4.5 * dt, 4.5 * dt);
    pose.travel += pose.speed * dt;
    pose.glance = damp(
      pose.glance,
      clamp(gaze + 0.34 * delta, -0.64, 0.64),
      6.5,
      dt,
    );
  }
  return (dt, player, peer) => {
    // Integrate long frames in short slices. A paused scene changes no
    // steering state, even if the camera or a nearby object moved.
    const count = Math.ceil(dt * 60);
    for (let n = 0; n < count; n++) step(dt / count, player, peer);
    return pose;
  };
}

function freeSource(source) {
  source.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
    o.skeleton?.dispose();
  });
}

export function footTraffic(root, source, shadow, walk, stride, idle, grade) {
  const frustum = new Frustum(),
    projection = new Matrix4(),
    bounds = new Sphere();
  bounds.radius = 1.15;
  let fade = 0;
  const up = new Vector3(0, 1, 0),
    normal = up.clone();
  const walkers = residents.map((route) => {
    const body = clone(source);
    const person = body.getObjectByName(route.style);
    for (const name of ["Coast", "Courier"]) {
      const other = body.getObjectByName(name);
      if (other !== person) other.removeFromParent();
    }
    person.material = person.material.clone();
    person.material.side = FrontSide;
    person.material.transparent = true;
    person.receiveShadow = true;
    person.frustumCulled = false;
    // Keep moving figures out of the cached pavement reflector. A shared
    // soft contact shadow is part of their primary pass instead.
    person.layers.set(1);
    const contact = shadow.clone();
    contact.visible = true;
    // The player may be on an incline when the asynchronous crowd loads.
    contact.rotation.set(-Math.PI / 2, 0, 0);
    contact.layers.set(1);
    contact.material = shadow.material.clone();
    contact.position.set(0, 0.011, 0);
    body.add(contact);
    body.scale.setScalar(route.scale);
    body.visible = false;
    root.add(body);
    const mixer = new AnimationMixer(body);
    const action = mixer.clipAction(walk).play().setEffectiveTimeScale(0);
    const rest = idle && mixer.clipAction(idle).play().setEffectiveTimeScale(0);
    const head = person.skeleton.getBoneByName("Head");
    const headPose = head.quaternion.clone();
    const advance = stroll(route);
    const pose = advance(0);
    return {
      body,
      person,
      contact,
      mixer,
      action,
      rest,
      head,
      headPose,
      route,
      advance,
      pose,
      previous: { ...pose },
    };
  });
  return {
    update(camera, player, dt, economy, still) {
      fade = Math.min(1, fade + dt * 1.8);
      // Both directions plan against last frame's state. The drawing
      // order and frustum must never give one pedestrian priority.
      for (const { previous, pose } of walkers) Object.assign(previous, pose);
      const eye = camera.position;
      frustum.setFromProjectionMatrix(
        projection.multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      );
      for (let i = 0; i < walkers.length; i++) {
        const {
          body,
          person,
          contact,
          mixer,
          action,
          rest,
          head,
          headPose,
          route,
          advance,
        } = walkers[i];
        const peer = route.neighbor
          ? walkers[i - walks.length]
          : walkers[i + walks.length];
        const pose = advance(still ? 0 : dt, player, peer?.previous);
        const far = route.neighbor ? (economy ? 13 : 25) : economy ? 20 : 39;
        const { x, z, yaw, travel } = pose;
        const height = grade?.(x, z, normal) ?? 0;
        const distance = bounds.center.set(x, height + 0.9, z).distanceTo(eye);
        body.visible =
          !still && distance < far && frustum.intersectsSphere(bounds);
        if (!body.visible) continue;
        let visibility =
          fade *
          (1 - smoothstep(distance, far - 7, far)) *
          smoothstep(distance, 1.15, 1.64);
        if (player) {
          // Sudden strafes, teleports and a camera backed against a railing
          // can outrun the sidestep. Keep the avatar and its sightline clear.
          const dx = eye.x - player.x,
            dz = eye.z - player.z;
          const px = x - player.x,
            pz = z - player.z;
          const t = clamp(
            (px * dx + pz * dz) / (dx * dx + dz * dz + 0.0001),
            0,
            1,
          );
          visibility *= smoothstep(
            Math.hypot(px - t * dx, pz - t * dz),
            0.61,
            0.84,
          );
        }
        body.visible = visibility > 0.002;
        if (!body.visible) continue;
        person.material.opacity = visibility;
        contact.material.opacity = visibility * 0.78;
        body.position.set(x, height, z);
        body.quaternion.setFromUnitVectors(up, normal);
        body.rotateY(yaw);
        action.time =
          (((travel + route.start) / (stride * route.scale)) % 1) *
          walk.duration;
        if (rest) {
          const weight = smoothstep(pose.speed, 0.16, 0.73);
          rest.setEffectiveWeight(1 - weight);
          action.setEffectiveWeight(weight);
          rest.time = (rest.time + dt) % idle.duration;
        }
        // A paused AnimationMixer can skip an unchanged quaternion. Always
        // restore the sampled clip before layering the next glance.
        head.quaternion.copy(headPose);
        mixer.update(0);
        headPose.copy(head.quaternion);
        head.rotateY(pose.glance);
      }
    },
    dispose() {
      for (const { body, person, contact, mixer } of walkers) {
        mixer.stopAllAction();
        mixer.uncacheRoot(body);
        person.skeleton.dispose();
        person.material.dispose();
        contact.material.dispose();
        body.removeFromParent();
      }
      freeSource(source);
    },
  };
}

// Load only once the visitor is exploring. The opening, reading route and
// reduced-motion view never depend on a second character file.
export function passers(root, assets, shadow, stride, grade) {
  let crowd,
    requested = false,
    disposed = false;
  return {
    update(camera, player, dt, economy, still) {
      if (!requested && !still && dt && player) {
        requested = true;
        new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(
          "/tide/passers.glb",
          ({ scene }) => {
            if (disposed) freeSource(scene);
            else
              crowd = footTraffic(
                root,
                scene,
                shadow,
                AnimationClip.findByName(assets.animations, "Walk"),
                stride,
                AnimationClip.findByName(assets.animations, "Idle"),
                grade,
              );
          },
          undefined,
          () => {
            /* The walking route remains available offline. */
          },
        );
      }
      crowd?.update(camera, player, dt, economy, still);
    },
    dispose() {
      disposed = true;
      crowd?.dispose();
    },
  };
}
