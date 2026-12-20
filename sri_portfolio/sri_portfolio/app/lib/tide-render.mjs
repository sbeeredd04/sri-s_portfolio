import { Box3, Frustum, Matrix4, Quaternion, Vector3 } from "three";
import { paving } from "./tide-plan.mjs";
import { nextDpr } from "./tide-lighting.mjs";

// R3F demand mode. There is no animation loop behind an open panel. During
// idle periods a single timer wakes the next display frame. Input always
// cancels the timer and requests the very next refresh.
export function renderClock(invalidate, clock = globalThis) {
  let timer,
    deadline = 0,
    activeUntil = 0;
  function clear() {
    if (timer !== undefined) clock.clearTimeout(timer);
    timer = undefined;
  }
  function stop() {
    clear();
    deadline = activeUntil = 0;
  }
  function wake() {
    clear();
    deadline = 0;
    activeUntil = clock.performance.now() + 640;
    invalidate();
  }
  function schedule(active, moving, still, economy) {
    if (!active) {
      stop();
      return null;
    }
    clear();
    const now = clock.performance.now();
    if (moving) activeUntil = now + 640;
    if (now < activeUntil) {
      deadline = 0;
      invalidate();
      return null;
    }
    // Retain the audio mixing clock and proximity cues under reduced motion.
    const fps = still ? 8 : economy ? 20 : 30;
    const step = 1000 / fps;
    // Account for the browser's upcoming vsync, without accumulating drift.
    deadline =
      deadline && Math.abs(now - deadline) < step
        ? deadline + step
        : now + step;
    timer = clock.setTimeout(
      () => {
        timer = undefined;
        invalidate();
      },
      Math.max(0, deadline - now - 7),
    );
    return fps;
  }
  return { wake, schedule, stop };
}

// Once the camera settles, use spare GPU time for finer edges and small type.
// A 1x panel can resolve a supersampled canvas too. Bound total render target
// size (including multisampled depth, bloom and AO), even on a 4K display.
export function detailScale(width, height, native, economy) {
  const pixels = economy ? 1600000 : width < 570 ? 2100000 : 3600000;
  const scale = economy ? 1 : Math.max(2, Math.min(native, 2.5));
  return Math.min(scale, Math.sqrt(pixels / Math.max(1, width * height)));
}

// Rolling frame intervals for up to a minute of actual motion. Never measure
// sleeping frames, time behind a panel, or the first interval after waking.
// The ring and millisecond histogram avoid per-frame objects and sorting.
function motionWindow() {
  const ring = new Float32Array(60 * 240);
  const counts = new Uint16Array(1002);
  const bucket = (ms) => Math.min(counts.length - 1, Math.round(ms));
  let first = 0,
    total = 0,
    length = 0;
  return {
    reset() {
      first = total = length = 0;
      counts.fill(0);
    },
    add(delta) {
      const ms = Math.fround(delta * 1000);
      while (length && (total + ms > 60000 || length === ring.length)) {
        const prev = ring[first];
        total -= prev;
        counts[bucket(prev)]--;
        first = (first + 1) % ring.length;
        length--;
      }
      ring[(first + length) % ring.length] = ms;
      length++;
      total += ms;
      counts[bucket(ms)]++;
    },
    read() {
      if (total < 2000) return;
      const percentile = (fraction) => {
        let rank = Math.ceil(fraction * length),
          time = 0;
        while (rank > counts[time]) rank -= counts[time++];
        return time;
      };
      return {
        seconds: Math.round(total / 1000),
        fps: Math.round((1000 * length) / total),
        p95: percentile(0.95),
        p99: percentile(0.99),
      };
    },
  };
}

export function renderMeter() {
  const motion = motionWindow();
  let previousMoving = false,
    lastStudio;
  let elapsed = 0,
    frames = 0,
    late = 0,
    draws = 0,
    triangles = 0,
    normalRatio;
  let lastView, lastIdle, lastEconomy, lastWidth, lastHeight, lastNative;
  let movingRatio,
    recovery = 0,
    detailLimit = Infinity,
    settled = false,
    idleTime = 0;
  const quality = { fast: 0 };
  function reset() {
    frames = elapsed = draws = triangles = late = 0;
  }
  return function read({
    delta,
    active,
    idleFps,
    moving = !idleFps,
    studio = false,
    view,
    economy,
    dpr,
    width,
    height,
    native,
    desktop,
    render,
    sample,
  }) {
    const resized =
      lastWidth !== width || lastHeight !== height || lastNative !== native;
    const switched = lastEconomy !== economy;
    const changed =
      resized || switched || lastView !== view || lastStudio !== studio;
    if (resized || switched || lastStudio !== studio) {
      motion.reset();
      sample.current = null;
    }
    lastStudio = studio;
    const inMotion = active && moving && !idleFps;
    if (inMotion && previousMoving && !changed && delta > 0 && delta < 60)
      motion.add(delta);
    previousMoving = inMotion;
    let next = dpr;
    // Keep motion and reading resolution independent. Opening a menu does
    // not discard the high-resolution frame or allocate new GPU targets.
    if (!active || (settled && !changed && !idleFps && !moving)) {
      reset();
      return dpr;
    }
    if (changed || !idleFps) {
      if (settled) next = movingRatio;
      settled = false;
      idleTime = 0;
    }
    if (changed) {
      detailLimit = Infinity;
      recovery = 0;
      lastWidth = width;
      lastHeight = height;
      lastNative = native;
      if (resized) quality.fast = 0;
    }
    if (switched) {
      if (economy) normalRatio = next;
      else if (normalRatio) next = normalRatio;
      quality.fast = 0;
    }
    // Do not include scheduled sleeps in the active render rate, or a
    // background-tab pause in either sample.
    if (changed || delta > 0.55 || lastIdle !== idleFps) {
      reset();
      lastView = view;
      lastIdle = idleFps;
      lastEconomy = economy;
      if (quality.fast < 2) quality.fast = 0;
    } else if (delta > 0) {
      elapsed += delta;
      frames++;
      if (delta > 1 / 44) late++;
      draws += render.calls;
      triangles += render.triangles;
      const rate = frames / elapsed;
      // Idle is entered after the input grace period. Wait a little longer
      // to avoid reallocating targets between short scroll bursts. If the
      // GPU misses its paced frames, back off and remember that limit.
      if (idleFps) {
        idleTime += delta;
        if (!settled && idleTime >= 0.32) {
          movingRatio = dpr;
          settled = true;
          next = Math.min(
            detailLimit,
            detailScale(width, height, native, economy),
          );
        } else if (
          settled &&
          elapsed >= 1.25 &&
          frames >= 6 &&
          rate < idleFps * 0.72
        ) {
          const floor = Math.min(1, dpr);
          next = Math.max(floor, dpr * Math.sqrt(rate / (idleFps * 0.92)));
          detailLimit = next;
        }
      }
      // Respond before the first two-second reading in a demanding shot.
      // Ignore a one-off shader compile, fetch or OS interruption.
      const strained = late >= 2 && late >= frames * 0.15;
      if (!idleFps && strained && elapsed >= 0.7 && dpr > 0.8 && rate < 34) {
        quality.fast = 0;
        next = Math.max(0.8, dpr * Math.sqrt(rate / 43));
      }
      if (elapsed >= 2) {
        const fps = Math.round(rate);
        sample.current = {
          fps,
          dpr,
          view,
          idleFps,
          draws: Math.round(draws / frames),
          triangles: Math.round(triangles / frames),
        };
        const timing = motion.read();
        if (timing) sample.current.motion = timing;
        if (!idleFps) {
          // Sustained judder on a midrange GPU can sit above the emergency
          // threshold indefinitely. Give back excess samples first, then
          // hold the new budget for three good windows to avoid bouncing.
          if (strained && rate < 47 && dpr > 1) {
            next = Math.min(next, Math.max(1, dpr * Math.sqrt(rate / 52)));
            quality.fast = 0;
            recovery = 3;
          } else if (recovery && dpr >= 1) {
            if (fps > 51 && !strained) recovery--;
          } else if (!strained && fps > 51) {
            next = nextDpr(quality, fps, dpr, width, height, desktop, native);
          } else if (quality.fast < 2) quality.fast = 0;
        }
        reset();
      }
    }
    const boost = desktop && quality.fast === 2;
    const pixels = economy ? 1600000 : boost ? 4200000 : 2600000;
    const cap = Math.min(
      native,
      economy ? 1 : boost ? 1.85 : 1.5,
      Math.sqrt(pixels / Math.max(1, width * height)),
    );
    if (!settled) next = Math.min(next, cap);
    if ((settled || dpr <= cap) && Math.abs(next - dpr) <= 0.03) return dpr;
    reset();
    return next;
  };
}

// A single reflector spans every island. Its world-sized bounding sphere
// passes nearly every frustum test even indoors. Check the visible slabs.
const decks = paving.map((poly) =>
  new Box3().setFromPoints(poly.map(([x, z]) => new Vector3(x, 0.003, z))),
);
export function renderPasses() {
  const frustum = new Frustum(),
    projection = new Matrix4();
  const previous = new Vector3(),
    actor = new Vector3(),
    rotation = new Quaternion();
  let shadowAge = 0,
    mirrorAge = 0,
    pressure = 0,
    recovery = 0,
    lastView,
    lastPlace,
    lastVisible,
    lastDoor,
    lastAspect,
    lastFov;
  let pendingShadow = false,
    pendingMirror = false;
  return function refresh(world, camera, place, props, delta) {
    const { view, economy, still } = props;
    const visible = world.avatar.visible;
    const door = world.entrance.leaves[0].position.x;
    const cut =
      lastView !== view ||
      lastPlace !== place ||
      lastAspect !== camera.aspect ||
      visible !== lastVisible;
    const changed =
      previous.distanceToSquared(camera.position) > 0.000001 ||
      Math.abs(rotation.dot(camera.quaternion)) < 0.99999999 ||
      Math.abs(lastFov - camera.fov) > 0.005;
    const step =
      visible && actor.distanceToSquared(world.avatar.position) > 0.000001;
    const moving = cut || changed || step || door !== lastDoor;
    shadowAge += delta;
    mirrorAge += delta;
    const film = world.deck.film;
    const wasVisible = film.visible;
    let reflect =
      view !== "world" &&
      view !== "desk" &&
      (props.explore || camera.position.y > 2);
    if (reflect) {
      frustum.setFromProjectionMatrix(
        projection.multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      );
      reflect = decks.some((box) => frustum.intersectsBox(box));
    }
    film.visible = reflect;
    // Changes are latched through the final frame of movement. Stagger the
    // expensive offscreen passes so they seldom share one animation frame.
    pendingShadow ||= door !== lastDoor || step;
    pendingMirror ||= moving;
    // Protect input latency before reducing pixel density. Ignore isolated
    // stalls and intentional sleeps, and allow time for a slow GPU to recover.
    recovery = Math.max(0, recovery - delta);
    if (moving && !cut && delta < 0.15) {
      pressure = Math.max(0, pressure + (delta > 1 / 36 ? delta : -delta));
      if (pressure >= 0.3) {
        recovery = 2;
        pressure = 0;
      }
    } else pressure = 0;
    const conserve = economy || recovery > 0;
    const shadowPeriod = conserve ? 1 / 15 : 1 / 30;
    const mirrorPeriod = conserve ? 1 / 10 : 1 / 20;
    const shadowDue =
      cut ||
      world.sun.shadow.needsUpdate ||
      (pendingShadow
        ? shadowAge >= shadowPeriod - 0.001
        : visible && !still && shadowAge > 0.4);
    if (shadowDue) {
      world.sun.shadow.needsUpdate = true;
      shadowAge = 0;
      pendingShadow = false;
    }
    if (
      reflect &&
      (!wasVisible ||
        cut ||
        (pendingMirror
          ? mirrorAge >= mirrorPeriod - 0.001 &&
            (!shadowDue || mirrorAge >= mirrorPeriod * 1.45)
          : !still && mirrorAge > (economy ? 0.9 : 0.5)))
    ) {
      film.userData.dirty = true;
      mirrorAge = 0;
      pendingMirror = false;
    }
    previous.copy(camera.position);
    actor.copy(world.avatar.position);
    rotation.copy(camera.quaternion);
    lastView = view;
    lastPlace = place;
    lastAspect = camera.aspect;
    lastFov = camera.fov;
    lastDoor = door;
    lastVisible = visible;
    return moving;
  };
}
