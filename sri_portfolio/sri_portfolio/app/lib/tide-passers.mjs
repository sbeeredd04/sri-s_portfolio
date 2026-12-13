import {
  AnimationClip,
  AnimationMixer,
  FrontSide,
  Frustum,
  MathUtils,
  Matrix4,
  Sphere,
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

// u is distance along the pier, v is distance across it. The side step is
// chosen once on approach. Re-evaluating the sign halfway through passing
// makes both walkers dodge back into each other's path.
export function stroll(route) {
  const { x, z, dx, dz, straight, radius, half, pace, halfWidth } = route;
  let distance = route.start,
    speed = pace;
  let offset = 0,
    side = 0;
  const pose = { x: 0, z: 0, yaw: 0, travel: 0 };
  function advance(dt, player) {
    distance = (distance + dt * speed) % (2 * half);
    const s = distance % half;
    const sign = distance < half ? 1 : -1;
    const angle = Math.max(0, (s - straight) / radius);
    const t = Math.min(s, straight) + radius * Math.sin(angle);
    const u = sign > 0 ? t : straight - t;
    const v = -sign * radius * Math.cos(angle);
    let goal = 0;
    speed = pace * (0.87 + 0.13 * smoothstep(Math.min(s, straight - s), 0, 2));
    if (player) {
      const a = player.x - x,
        b = player.z - z;
      const across = b * dx - a * dz;
      const ahead = (a * dx + b * dz - u) * sign;
      if (ahead > 4.6 || ahead < -2 || Math.abs(v - across) > 2.1 || angle > 0)
        side = 0;
      if (
        !side &&
        ahead >= 0 &&
        ahead < 4.6 &&
        Math.abs(v - across) < 1.23 &&
        angle === 0
      ) {
        side = across < v ? 1 : -1;
        if (Math.abs(across + side * 1.23) > halfWidth - 0.8) side = -side;
      }
      if (side) {
        const target = clamp(
          across + side * 1.23,
          0.8 - halfWidth,
          halfWidth - 0.8,
        );
        goal =
          (target - v) *
          (1 - smoothstep(ahead, 1, 4.6)) *
          smoothstep(ahead, -2, -0.4);
        if (ahead > 0 && Math.abs(v + offset - across) < 0.96)
          speed *= 0.55 + 0.45 * smoothstep(ahead, 1, 3);
      }
    }
    offset += clamp(damp(offset, goal, 5, dt) - offset, -dt * 1.55, dt * 1.55);
    const lateral = clamp(v + offset, 0.8 - halfWidth, halfWidth - 0.8);
    const px = x + dx * u - dz * lateral,
      pz = z + dz * u + dx * lateral;
    const vx = px - pose.x,
      vz = pz - pose.z;
    const step = Math.hypot(vx, vz);
    if (step > 0.00001) {
      const heading = Math.atan2(vx, vz);
      const turn = heading - pose.yaw;
      pose.yaw +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-14 * dt));
      pose.travel += step;
    }
    pose.x = px;
    pose.z = pz;
    return pose;
  }
  advance(0);
  pose.travel = 0;
  pose.yaw = Math.atan2(dx, dz) + (distance >= half ? Math.PI : 0);
  return advance;
}

function freeSource(source) {
  source.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
    o.skeleton?.dispose();
  });
}

export function footTraffic(root, source, shadow, walk, stride) {
  const frustum = new Frustum(),
    projection = new Matrix4(),
    bounds = new Sphere();
  bounds.radius = 1.15;
  let fade = 0;
  const residents = walks.map((route) => {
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
    contact.layers.set(1);
    contact.material = shadow.material.clone();
    contact.position.set(0, 0.011, 0);
    body.add(contact);
    body.scale.setScalar(route.scale);
    body.visible = false;
    root.add(body);
    const mixer = new AnimationMixer(body);
    const action = mixer.clipAction(walk).play().setEffectiveTimeScale(0);
    const advance = stroll(route);
    return { body, person, contact, mixer, action, route, advance };
  });
  return {
    update(camera, player, dt, economy, still) {
      fade = Math.min(1, fade + dt * 1.8);
      const far = economy ? 20 : 39;
      const eye = camera.position;
      frustum.setFromProjectionMatrix(
        projection.multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      );
      for (const {
        body,
        person,
        contact,
        mixer,
        action,
        route,
        advance,
      } of residents) {
        const pose = advance(still ? 0 : dt, player);
        const { x, z, yaw, travel } = pose;
        const distance = bounds.center.set(x, 0.9, z).distanceTo(eye);
        body.visible =
          !still && distance < far && frustum.intersectsSphere(bounds);
        if (!body.visible) continue;
        let visibility =
          fade *
          (1 - smoothstep(distance, far - 7, far)) *
          smoothstep(distance, 1.2, 2.5);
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
            0.8,
            1.13,
          );
        }
        body.visible = visibility > 0.002;
        if (!body.visible) continue;
        person.material.opacity = visibility;
        contact.material.opacity = visibility * 0.78;
        body.position.set(x, 0, z);
        body.rotation.y = yaw;
        action.time = ((travel / (stride * route.scale)) % 1) * walk.duration;
        mixer.update(0);
      }
    },
    dispose() {
      for (const { body, person, contact, mixer } of residents) {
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
export function passers(root, assets, shadow, stride) {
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
