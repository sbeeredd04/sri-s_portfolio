"use client";
import { advanceArrival } from "../../lib/tide-arrival.mjs";
import {
  use,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as T from "three";
import { TideLoader } from "../../lib/tide-images.mjs";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import R from "@dimforge/rapier3d-compat";
import { haloMap } from "../../lib/line-street.mjs";
import { weatherLight, bay } from "../../lib/line-bay.mjs";
import { foilMotion } from "../../lib/tide-foil.mjs";
import { entryDoors } from "../../lib/tide-entry.mjs";
import { waterfrontEvents } from "../../lib/tide-events.mjs";
import { neighborhood } from "../../lib/tide-neighborhood.mjs";
import {
  aimShadow,
  marineLayer,
  filterSurface,
  coastalLeaves,
  travellerLight,
  wingDistance,
} from "../../lib/tide-lighting.mjs";
import { groundFloor, isFloor } from "../../lib/tide-floor.mjs";
import { soleShadows } from "../../lib/tide-contact.mjs";
import { compactStudy, createStudy, studyURLs } from "../../lib/bay-study.mjs";
import { lightRig, limitBloom } from "../../lib/bay-light.mjs";
import { glaze } from "../../lib/tide-glass.mjs";
import { walkingRise } from "../../lib/tide-grade.mjs";
import { wayfinding } from "../../lib/tide-trail.mjs";
import {
  displays,
  printReviewAtlas,
  readerPrinter,
  studioPrinter,
} from "../../lib/tide-displays.mjs";
import {
  renderClock,
  renderMeter,
  renderPasses,
} from "../../lib/tide-render.mjs";
import { cullScenery } from "../../lib/tide-culling.mjs";
import { tideDriver } from "../../lib/tide-driver.mjs";
import { quarterLights } from "../../lib/tide-quarters.mjs";
import { islands, globalPoint } from "../../lib/tide-survey.mjs";
import { paths } from "../../lib/tide-paths.mjs";
import { moorings } from "../../lib/tide-moorings.mjs";

import { harborMotion } from "../../lib/line-harbor.mjs";

import {
  EffectComposer,
  N8AO,
  Bloom,
  ToneMapping,
  Vignette,
  BrightnessContrast,
  HueSaturation,
} from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { sunshafts } from "../../lib/bay-sunshafts.mjs";
const physics = R.init();

const models = [
  "/tide/traveller.glb",
  "/tide/bay.glb",
  ...islands.map((i) => "/tide/" + i.id + ".glb"),
  ...islands.map((i) => "/tide/" + i.id + "-quarter.glb"),
  "/tide/gardens.glb",
  "/tide/foil.glb",
];
const wildlife = ["/tide/study/gull.glb", "/tide/study/city.glb"];
const textures = ["color", "normal", "arm"].map(
  (k) => "/station-materials/wood-floor/" + k + ".webp",
);
textures.push("/tide/interiors.webp");
const decode = (loader) => loader.setMeshoptDecoder(MeshoptDecoder);
const directionFor = (sky, sun) => {
  if (sky === "night") return new T.Vector3(-0.83, 0.28, -0.58).normalize();
  if (sun)
    return new T.Vector3(...sun).setY(Math.max(0.17, sun[1])).normalize();
  return new T.Vector3(-0.95, sky === "day" ? 0.87 : 0.155, -0.54).normalize();
};
useLoader.preload(TideLoader, models, decode);
useLoader.preload(T.TextureLoader, textures);
useLoader.preload(HDRLoader, "/hdri/sunset-sky.hdr");

// Start the branch-only payload alongside the main GLBs on direct visits.
if (typeof window !== "undefined" && window.location.pathname === "/explore") {
  useLoader.preload(TideLoader, wildlife, decode);
  useLoader.preload(T.TextureLoader, studyURLs(compactStudy(window)));
}

function build(loaded, maps, small, anisotropy, camera, gull, city) {
  const deck = paths(maps.slice(0, 3), small, gull ? walkingRise : undefined);
  const water = bay(small, loaded[1].scene, true);
  // The wet timber's virtual camera clips everything below deck level.
  // Omit the submerged wave grid before vertex shading on that pass.
  water.sea.layers.set(1);
  // Let the opaque rooms and boardwalk reject hidden wave fragments
  // before shading the water. The sky dome follows at order 50.
  water.sea.renderOrder = 49;
  const root = new T.Group();
  let journal, selectBench, selectNote;
  const mats = new Map(),
    panes = new Set();
  const [avatar, coast, ...buildings] = loaded.map(({ scene }, index) => {
    const tree = index ? scene.clone() : clone(scene);
    const architecture = index >= 2 && index < 2 + islands.length * 2;
    tree.traverse((o) => {
      if (!o.isMesh) return;
      if (!architecture) coastalLeaves(o.material, water.u);
      if (index === 0) {
        travellerLight(o.material);
        filterSurface(o.material, small, anisotropy);
        // The eyebrow and lash cards are flat, feathered cutouts. A second
        // transparent pass would double the cost of these two surfaces.
        if (o.name === "Brows" || o.name === "Lashes") {
          o.material.forceSinglePass = true;
        }
      }
      if (index === 1) marineLayer(o.material, water.u);
      if (architecture) {
        if (isFloor(o.material.name)) groundFloor(o, index - 2, maps[3]);
        filterSurface(o.material, small, anisotropy);
        if (
          index < 2 + islands.length &&
          islands[index - 2].id === "fieldnotes" &&
          o.material.name === "Letterpress"
        )
          selectNote = readerPrinter(o.material.map);
        if (
          index >= 2 + islands.length &&
          islands[index - 2 - islands.length].id === "fieldnotes" &&
          o.material.name === "Instrument scales"
        ) {
          journal = o.material;
          // Keep the warm paper below the bloom threshold under the pendant.
          journal.color.setScalar(0.38);
        }
        if (
          islands[(index - 2) % islands.length].id === "foundry" &&
          o.material.name === "Instrument scales"
        ) {
          const quarter = index >= 2 + islands.length;
          const select = printReviewAtlas(o.material.map, quarter);
          if (!quarter) selectBench = select;
        }
      }
      if (
        ["Optical glass", "Insulated glass"].includes(o.material.name) &&
        !panes.has(o.material)
      ) {
        panes.add(o.material);
        glaze(o.material, water.u);
      }
      o.castShadow =
        !o.material.transparent &&
        !/glass|opal|signal/i.test(o.material.name) &&
        (index !== 1 || /gale|sedge|granite/i.test(o.material.name));
      o.receiveShadow = true;
      if (o.isSkinnedMesh) o.frustumCulled = false;
      if (o.material.emissive?.getHex() && !mats.has(o.material))
        mats.set(o.material, o.material.emissiveIntensity);
    });
    return tree;
  });
  const foil = foilMotion(buildings.pop(), water);
  const gardens = buildings.pop();
  deck.gardenFloor = gardens.getObjectByName("Decomposed_granite");
  root.add(gardens);
  const studioDisplay = buildings[0].getObjectByName("Night_console");
  const exhibits = displays(
      selectBench,
      selectNote,
      studioPrinter(studioDisplay?.material.map),
    ),
    events = waterfrontEvents(small, deck.grade),
    trail = wayfinding(deck.grade);
  root.add(trail.group, events.group);
  root.add(foil.group, exhibits.group);
  islands.forEach((i, j) => {
    for (const model of [buildings[j], buildings[j + islands.length]]) {
      model.position.set(i.x, 0, i.z);
      model.rotation.y = i.yaw;
    }
  });
  const entrance = entryDoors(buildings[0]);
  const platter = buildings[2].getObjectByName("Platter");
  const harbor = harborMotion(coast, water, moorings);
  const disposeScenery = cullScenery(camera, coast, gardens, {
    buildings,
    moving: [...entrance.leaves, platter, studioDisplay],
  });
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.25, 1.38),
    new T.MeshBasicMaterial({
      map: haloMap(),
      color: 0x070611,
      transparent: true,
      opacity: 0.73,
      depthWrite: false,
    }),
  );
  const contact = soleShadows(avatar, deck.grade);
  shadow.renderOrder = 3;
  const sun = new T.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.autoUpdate = false;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, {
    left: -15,
    right: 15,
    top: 15,
    bottom: -15,
    near: 0.5,
    far: 92,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.021;
  const hemi = new T.HemisphereLight();

  shadow.rotation.x = -Math.PI / 2;
  const spots = Array.from({ length: 4 }, () => new T.PointLight());
  root.add(
    avatar,
    coast,
    ...buildings,
    water.sea,
    water.dome,
    water.effects,
    deck.group,
    shadow,
    contact.mesh,
    hemi,
    sun,
    sun.target,
    ...spots,
  );
  let focused,
    front,
    galleryMix = 0,
    lightMix = 1,
    lamplight = 1;
  const dir = new T.Vector3();
  let study,
    studio = false;
  return {
    study(enable, extra) {
      if (enable && !study)
        study = createStudy(
          {
            root,
            gull,
            city,
            buildings,
            coast,
            gardens,
            headland: loaded[1].scene,
            water,
            deck,
            foil,
            small,
            anisotropy,
          },
          extra,
        );
      study?.select(enable);
      studio = enable;
    },
    updateStudy() {
      study?.update();
    },
    avatar,
    studioDisplay,
    exhibits,
    events,
    trail,
    foil,
    coast,
    root,
    shadow,
    contact,
    sun,
    deck,
    water,
    harbor,
    entrance,
    assets: loaded[0],
    focus(i, time, view, body, page) {
      if (journal && journal.map.offset.y !== page / 3) {
        // The three prints share one texture with a gutter between rows.
        journal.map.offset.y = page / 3;
        journal.emissiveMap.offset.y = page / 3;
      }
      if (platter) platter.rotation.y = -time * 3.49;
      aimShadow(sun, dir, i, view, body, focused !== i);
      const home = i.id === "home";
      // Reuse the same lights on both sides of the threshold. Fade the lights
      // at the gap, keeping each emitter fixed to the actual architecture.
      const x = wingDistance(i, view, body);
      const wing = x > 11.5;
      const intensity = T.MathUtils.smoothstep(Math.abs(x - 11.5), 0, 3.5);
      const indoor =
        home && wing
          ? T.MathUtils.smoothstep(x, 28, 32.5) *
            (1 - T.MathUtils.smoothstep(body.z, 3.3, 7.5))
          : 0;
      if (
        focused === i &&
        front === wing &&
        lightMix === intensity &&
        galleryMix === indoor
      )
        return;
      galleryMix = indoor;
      focused = i;
      front = wing;
      lightMix = intensity;
      const light = (j, pos, color, intensity, distance) => {
        const bulb = spots[j];
        bulb.position.set(...globalPoint(i, pos));
        bulb.color.setHex(color);
        bulb.distance = distance;
        bulb.intensity = intensity * lightMix;
      };
      if (front && !home) {
        const gain = 0.62 + 0.38 * lamplight;
        quarterLights[i.id].forEach(([[x, y, z], color, power, range], j) =>
          light(j, [x, y - 0.16, z], color, power * gain, range),
        );
        return;
      }
      if (front) {
        const gallery = galleryMix > 0.5;
        const gain = gallery ? (galleryMix - 0.5) * 2 : 1 - galleryMix * 2;
        neighborhood.lights.forEach(([pos, color, power, range], j) => {
          if (gallery && j < 3) {
            const [x, y, z] = neighborhood.stops[j + 1].target;
            light(
              j,
              [x + (j === 2 ? 0 : 0.83), y + 0.83, z + (j === 2 ? 0.83 : 0)],
              0xffd1a0,
              1.45 * gain,
              3.05,
            );
          } else
            light(
              j,
              pos,
              color,
              power * lamplight * (j === 3 ? 1 : gain),
              range,
            );
        });
        return;
      }
      const studio = i.id === "fieldnotes";
      light(
        0,
        home ? [-10.658, 1.342, -1.455] : [0, 2.3, -1.45],
        studio ? 0xd9eaff : 0xffc778,
        home ? 2.1 : 10,
        home ? 3 : 6,
      );
      light(
        1,
        home ? [-2.3, 3.7, 0.2] : [-2, 3.2, 5.65],
        studio ? 0xc1caff : i.id === "after-hours" ? 0xff977b : 0xffbc78,
        24,
        10,
      );
      for (const s of [-1, 1])
        light(
          s === 1 ? 2 : 3,
          [s * 5.48, 0.56, 7.61],
          studio ? 0x96caff : 0xffa458,
          4.8,
          5.2,
        );
    },
    relight(scene, sky, solar, weather, view) {
      const l = weatherLight(sky, weather);
      lamplight = 0.3 + 0.7 * l.lamp;
      dir.copy(directionFor(sky, solar));
      water.set(sky, dir, weather);
      hemi.color.setHex(l.hemi);
      // Keep cool skylight in the shade. On overcast days it supplies
      // more of the fill as the direct key fades behind the cloud layer.
      const diffuseSky = water.u.cover.value;
      hemi.groundColor.setHex(
        sky === "night" ? 0x655873 : sky === "dusk" ? 0xbf886c : 0xa09891,
      );
      hemi.intensity =
        l.fill *
        (sky === "day"
          ? 0.64 + 0.16 * diffuseSky
          : sky === "dusk"
            ? 0.49
            : 0.82);
      if (sky === "dusk") {
        water.u.cover.value = Math.max(0.29, water.u.cover.value);
        water.u.upper.value.setHex(0x615f89);
        water.u.horizon.value.lerp(new T.Color(0xffab75), 0.35);
        water.u.cloud.value.lerp(new T.Color(0xff9c77), 0.32);
      }
      sun.color.setHex(l.beam);
      sun.intensity = l.power * (sky === "dusk" ? 0.82 : 1);
      for (const [m, power] of mats)
        // Reflections in the eyes follow daylight, unlike the building lights.
        m.emissiveIntensity =
          power *
          (m.name === "Eyes" ? 1 - 0.76 * l.lamp : 0.55 + 0.45 * l.lamp);
      scene.environmentIntensity =
        l.ibl * (sky === "day" ? 1.02 : sky === "dusk" ? 0.88 : 1.32);
      scene.fog = new T.FogExp2(
        l.fog,
        view === "world"
          ? 0.00058
          : l.fogDensity * 0.74 - 0.00065 * (1 - (weather.fog ?? 0)),
      );
      // Keep the trail visible into low sun. A dry plank scatters the
      // highlight, while a rain film narrows it and reflects the lamps.
      deck.timber.roughness = T.MathUtils.lerp(
        sky === "day" ? 0.89 : 0.75,
        0.64,
        water.u.rain.value,
      );
      deck.pool.opacity = l.lamp * 0.68;
      deck.film.material.uniforms.amount.value =
        0.16 + 0.21 * l.lamp + 0.22 * weather.rain;
      if (studio) lightRig(scene, sky, hemi, sun, water, deck);
      deck.film.userData.dirty = true;
      focused = null;
    },
    dispose() {
      study?.dispose();
      disposeScenery();
      exhibits.dispose();
      events.dispose();
      trail.dispose();
      foil.dispose();
      entrance.dispose();
      sun.shadow.dispose();
      deck.dispose();
      contact.dispose();
      shadow.material.map.dispose();
      shadow.material.dispose();
      shadow.geometry.dispose();
      avatar.traverse((o) => o.skeleton?.dispose());
      water.dispose();
      harbor.dispose();
    },
  };
}
// The renderer already writes opaque depth. The glass, ground contact,
// eye highlights and mist are thin overlays. Using the shared scene depth
// avoids N8AO rendering two full-resolution transparency masks every frame.
// Set both flags before the first render, even when the scene is still empty.
function configureOcclusion(pass) {
  if (!pass) return;
  pass.autoDetectTransparency = false;
  pass.configuration.transparencyAware = false;
}

function Harbor(props) {
  const { ctl, stick } = props;
  const loaded = useLoader(TideLoader, models, decode);
  const [gull, city] = useLoader(
    TideLoader,
    props.explore ? wildlife : [],
    decode,
  );
  // Lock the tier at entry so rotating a phone never rebuilds this world.
  const small = useMemo(
    () => (props.explore ? compactStudy(window) : window.innerWidth < 570),
    [props.explore],
  );
  const extra = useLoader(
    T.TextureLoader,
    props.explore ? studyURLs(small) : [],
  );
  const maps = useLoader(T.TextureLoader, textures);
  const env = useLoader(HDRLoader, "/hdri/sunset-sky.hdr");
  use(physics);
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const pointer = useMemo(() => window.matchMedia("(pointer: fine)"), []);
  const driver = useRef(null);
  const composer = useRef(null);
  const clock = useMemo(() => renderClock(invalidate), [invalidate]);
  const shutter = useRef(null);
  useLayoutEffect(() => {
    if (!props.explore) return;
    ctl.capturePostcard = (capture) => {
      shutter.current = capture;
      invalidate();
      return () => {
        if (shutter.current === capture) shutter.current = null;
      };
    };
    return () => {
      shutter.current = null;
      delete ctl.capturePostcard;
    };
  }, [props.explore, ctl, invalidate]);
  const measure = useMemo(renderMeter, []);
  const refresh = useMemo(renderPasses, []);
  const idle = useRef(null);
  const travelling = useRef(false);
  const suspended = useRef(true);
  const setDpr = useThree((state) => state.setDpr);
  const world = useMemo(
    () =>
      build(
        loaded,
        maps,
        small,
        Math.max(
          1,
          Math.min(pointer.matches ? 8 : 4, gl.capabilities.getMaxAnisotropy()),
        ),
        camera,
        gull?.scene,
        city?.scene,
      ),
    [loaded, maps, gl, pointer, camera, small, gull, city],
  );
  // An immediate React effect replay reuses the same memoized world.
  // Release its GL resources only when that world actually leaves the tree.
  useLayoutEffect(() => {
    world.attached = true;
    return () => {
      world.attached = false;
      queueMicrotask(() => {
        if (!world.attached) world.dispose();
      });
    };
  }, [world]);
  useLayoutEffect(() => {
    const primaryLayers = camera.layers.mask;
    camera.layers.enable(1);
    scene.environment = env;
    env.mapping = T.EquirectangularReflectionMapping;
    gl.toneMappingExposure = 1.05;
    gl.info.autoReset = false;
    gl.shadowMap.type = T.PCFSoftShadowMap;
    driver.current = tideDriver({
      ...world,
      R,
      camera,
      gl,
      ctl,
      stick,
    });
    const el = gl.domElement;
    const failed = (e) => {
      e.preventDefault();
      ctl.fail();
    };
    el.addEventListener("webglcontextlost", failed);
    gl.debug.onShaderError = (_gl, _program, vert, frag) => {
      console.error(_gl.getShaderInfoLog(vert), _gl.getShaderInfoLog(frag));
      ctl.fail();
    };
    return () => {
      el.removeEventListener("webglcontextlost", failed);
      ctl.studyWind = null;
      driver.current.dispose();
      driver.current = null;
      camera.layers.mask = primaryLayers;
      scene.environment = null;
    };
  }, [world, env, camera, gl, scene, ctl, stick]);
  useLayoutEffect(() => {
    world.study(props.studio, extra);
  }, [world, extra, props.studio]);
  useLayoutEffect(() => {
    world.relight(scene, props.sky, props.solar, props.weather, props.view);
    invalidate();
  }, [
    scene,
    world,
    props.studio,
    props.sky,
    props.solar,
    props.weather,
    props.view,
    invalidate,
  ]);
  const active = props.active && !props.paused;
  useLayoutEffect(() => {
    if (!active) suspended.current = true;
  }, [active]);
  useEffect(() => {
    if (!active) {
      clock.stop();
      invalidate();
      return;
    }
    const wake = (event) => {
      if (
        event.type === "pointermove" &&
        !event.buttons &&
        event.pointerType !== "touch"
      )
        return;
      clock.wake();
    };
    const events = [
      "keydown",
      "keyup",
      "pointerdown",
      "pointermove",
      "pointerup",
      "wheel",
      "scroll",
      "resize",
    ];
    for (const type of events)
      window.addEventListener(type, wake, { passive: true });
    return () => {
      for (const type of events) window.removeEventListener(type, wake);
      clock.stop();
    };
  }, [active, clock, invalidate]);
  useLayoutEffect(() => {
    if (active) clock.wake();
  }, [
    active,
    clock,
    props.view,
    props.still,
    props.economy,
    ctl.sequence,
    ctl.item,
    ctl.firstPerson,
    ctl.hidden,
    props.cameraDetail,
    props.arrival,
  ]);
  useFrame(({ size }, delta) => {
    if (!driver.current) return;
    // The demand clock includes time spent choosing sound, reading or
    // backgrounded. Never hand that gap to the walk, lens or quality meter.
    if (suspended.current) delta = 0;
    suspended.current = !active;
    const dpr = gl.getPixelRatio();
    const next = measure({
      delta,
      active,
      dpr,
      idleFps: idle.current,
      moving: travelling.current,
      studio: props.studio,
      view: props.view,
      economy: Boolean(props.economy),
      width: size.width,
      height: size.height,
      desktop: size.width >= 1024 && pointer.matches,
      native: window.devicePixelRatio || 1,
      render: gl.info.render,
      sample: props.sample,
    });
    if (next !== dpr) {
      props.resolution.current = next;
      setDpr(next);
    }
    // R3F also resizes the backing canvas on browser zoom or monitor
    // changes. The composer takes CSS dimensions and reads the actual DPR.
    const input = composer.current?.inputBuffer;
    if (
      input &&
      (input.width !== gl.domElement.width ||
        input.height !== gl.domElement.height)
    )
      composer.current.setSize(size.width, size.height);
    gl.info.reset();
    const entering = props.arrival === "entering" && active;
    if (entering && ctl.arrivalProgress < 1) {
      ctl.arrivalProgress = advanceArrival(
        ctl.arrivalProgress,
        delta,
        props.explore,
        props.still,
      );
      ctl.paintArrival?.(ctl.arrivalProgress);
      if (ctl.arrivalProgress === 1) ctl.finishArrival();
    }
    ctl.studyWind = props.studio ? world.water.u : null;
    const { elapsed, place, body } = driver.current.frame(delta, props);
    world.events.update(elapsed, props.sky, props.still, Date.now(), camera);
    world.entrance.update(body, props.view, props.still);
    world.contact.update();
    ctl.walker.x = body.x;
    ctl.walker.z = body.z;
    world.trail.update(
      body,
      props.view === "walk" ? ctl.trail : null,
      elapsed,
      props.still,
    );
    world.exhibits.sync(props.view, place.id, ctl);
    world.focus(
      place,
      elapsed,
      props.view,
      body,
      props.view === "desk" && ctl.stop === "bindery" ? ctl.item || 0 : 0,
    );

    const moving = refresh(world, camera, place, props, delta);
    travelling.current = Boolean(
      entering || moving || body.speed > 0.01 || ctl.guide || ctl.trail,
    );
    idle.current = clock.schedule(
      active,
      travelling.current,
      props.still,
      props.economy,
    );
    world.water.update(elapsed, camera, props.view, props.still);
    world.updateStudy();
    world.harbor.update(elapsed, 0, props.still);
    world.foil.update(elapsed);
  });
  // The composer draws at priority 1. Loaders, physics and the driver must
  // all be mounted and the renderer must have submitted a frame this tick.
  useFrame(({ invalidate }) => {
    // Copy the composited pixels synchronously before WebGL discards them.
    // No second render, persistent back buffer or readback on ordinary frames.
    if (shutter.current && gl.info.render.calls > 0) {
      const capture = shutter.current;
      shutter.current = null;
      capture(gl.domElement);
    }
    if (ctl.ready) return;
    if (driver.current && composer.current && gl.info.render.calls > 0)
      ctl.done();
    else invalidate();
  }, 2);
  const night = props.sky === "night";
  const lightThroughWindows =
    props.studio &&
    !small &&
    !props.economy &&
    !night &&
    props.view !== "world";
  const shafts = useMemo(
    () =>
      lightThroughWindows ? sunshafts(camera, world.sun, world.water.u) : null,
    [camera, world, lightThroughWindows],
  );
  useEffect(() => () => shafts?.dispose(), [shafts]);
  const bloom = useRef(null);
  useLayoutEffect(() => {
    if (props.studio && bloom.current) return limitBloom(bloom.current);
  }, [props.studio, night]);
  return (
    <>
      <primitive object={world.root} dispose={null} />

      <EffectComposer ref={composer} multisampling={2} enableNormalPass={false}>
        <N8AO
          ref={configureOcclusion}
          halfRes
          quality="medium"
          aoRadius={props.view === "walk" ? 0.84 : 0.36}
          distanceFalloff={0.63}
          intensity={2.45}
          color="#110d1a"
        />
        <Bloom
          ref={bloom}
          mipmapBlur
          luminanceThreshold={night ? 0.63 : 1.29}
          luminanceSmoothing={0.32}
          intensity={night ? 0.56 : 0.32}
          radius={0.69}
        />
        {shafts && <primitive object={shafts} dispose={null} />}
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <BrightnessContrast contrast={0.056} />
        <HueSaturation saturation={0.014} />
        <Vignette offset={0.32} darkness={0.28} eskil={false} />
      </EffectComposer>
    </>
  );
}
export default function TideScene(props) {
  // Canvas reconfigures on parent renders. Preserve the measured scale when
  // toggling interface panels instead of resetting it to the initial cap.
  const resolution = useRef([1, 1.5]);
  return (
    <Canvas
      gl={{
        // The composer already multisamples the geometry pass.
        antialias: false,
        alpha: false,
        powerPreference: "high-performance",
      }}
      shadows
      dpr={resolution.current}
      camera={{ near: 0.045, far: 550 }}
      frameloop="demand"
    >
      <Suspense fallback={null}>
        <Harbor {...props} resolution={resolution} />
      </Suspense>
    </Canvas>
  );
}
