"use client";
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
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import R from "@dimforge/rapier3d-compat";
import { streetSet, haloMap } from "../../lib/line-street.mjs";
import { weatherLight, bay } from "../../lib/line-bay.mjs";
import { loft } from "../../lib/line-loft.mjs";
import { road } from "../../lib/night-walk.mjs";
import { makeDriver } from "../../lib/line-driver.mjs";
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
const physics = R.init();
const models = ["walker", "tram", "loft", "row", "headland"].map(
  (n) => "/night-line/" + n + ".glb",
);
const textures = ["cobblestone", "home-paving"].flatMap((d) =>
  ["color", "normal", "arm"].map(
    (k) => "/station-materials/" + d + "/" + k + ".webp",
  ),
);
textures.push("/prints/field-camera-woodcut.webp");
const decode = (loader) => loader.setMeshoptDecoder(MeshoptDecoder);
const directionFor = (sky, sun) => {
  if (sky === "night") return new T.Vector3(-0.5, 0.326, -1).normalize();
  if (sun)
    return new T.Vector3(...sun).setY(Math.max(0.17, sun[1])).normalize();
  return new T.Vector3(-0.68, sky === "day" ? 0.87 : 0.18, -0.78).normalize();
};
useLoader.preload(GLTFLoader, models, decode);
useLoader.preload(T.TextureLoader, textures);
useLoader.preload(HDRLoader, "/hdri/sunset-sky.hdr");
// Anchor each planted sole to the drawn ramp after skinning. The correction
// fades through the legs and leaves the spine upright, even across the seam.
function fitBoots(avatar) {
  const sole = { value: new T.Vector3() };
  const materials = new Set();
  avatar.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const m = (mesh.material = mesh.material.clone());
    materials.add(m);
    m.onBeforeCompile = (shader) => {
      shader.uniforms.footing = sole;
      shader.vertexShader =
        "uniform vec3 footing;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `
        vec3 wp=(modelMatrix*vec4(transformed,1.)).xyz;
        float dy=max(0., ${road.brow.toFixed(1)}-wp.z)*${road.grade}-footing.y;
        vec3 lift=vec3(0.,dy*(1.-smoothstep(.13,.85,wp.y-footing.y)),0.);
        transformed+=inverse(mat3(modelMatrix))*lift;
        #include <project_vertex>
      `,
        );
    };
  });
  return { sole, materials };
}
function build(loaded, maps, small) {
  const street = streetSet(maps, small);
  const water = bay(small, loaded[4].scene);
  const root = new T.Group();
  const mats = new Map();
  const objects = loaded.map(({ scene }, i) => {
    const tree = i === 0 ? clone(scene) : scene.clone();
    tree.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow =
        (i !== 4 || /Wind.trained|Gale.shaped|Hill.town/i.test(o.name)) &&
        !o.material.transparent &&
        !/Filament|Signal/.test(o.material.name);
      o.receiveShadow = i !== 4;
      if (o.isSkinnedMesh) o.frustumCulled = false;
      if (o.material.emissive?.getHex() && !mats.has(o.material)) {
        mats.set(o.material, o.material.emissiveIntensity);
      }
    });
    return tree;
  });
  const [avatar, tram] = objects;
  const harbor = harborMotion(objects[4], water);
  const boots = fitBoots(avatar);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.25, 1.38),
    new T.MeshBasicMaterial({
      map: haloMap(),
      color: 0x070611,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
    }),
  );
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
  const point = (pos, power, range) => {
    const lamp = new T.PointLight(0xff983d, power, range, 2);
    lamp.position.set(...pos);
    root.add(lamp);
    return lamp;
  };
  const door = point([4.65, 2.84, -6], 16, 8);
  const spill = point([4.43, 2.27, 2.9], 16, 6);
  point([8.46, 7.55, -8.5], 24, 7);
  const lamps = {
    sun,
    direction: new T.Vector3(),
    bulb: point([0, 0, 0], 15, 8),
    head: point([0, 0, 0], 13, 8),
    lamp: 1,
  };
  root.add(
    water.dome,
    water.sea,
    water.effects,
    ...objects,
    hemi,
    sun,
    sun.target,
    street.group,
    shadow,
  );
  return {
    avatar,
    boots,
    tram,
    root,
    shadow,
    street,
    lights: lamps,
    assets: loaded[0],
    water,
    harbor,
    relight(scene, sky, solar, weather, view) {
      const l = weatherLight(sky, weather);
      lamps.direction.copy(directionFor(sky, solar));
      water.set(sky, lamps.direction, weather);
      hemi.color.setHex(l.hemi);
      hemi.groundColor.setHex(sky === "night" ? 0x605273 : 0xbb897a);
      hemi.intensity = l.fill;
      sun.color.setHex(l.beam);
      sun.intensity = l.power;
      lamps.lamp = l.lamp;
      lamps.head.intensity = 2.3 * l.lamp;
      door.intensity = 11 + 9 * l.lamp;
      spill.intensity = 11 * l.lamp;
      for (const [m, power] of mats)
        m.emissiveIntensity = power * (0.28 + 0.72 * l.lamp);
      street.pool.value = street.glow.opacity = l.lamp;
      street.film.material.uniforms.amount.value =
        0.21 + 0.3 * l.lamp + 0.21 * weather.rain;
      scene.environmentIntensity = l.ibl;
      // Keep the aerial map legible above the marine layer.
      const density =
        view === "world"
          ? 0.0042 + Math.max(0, l.fogDensity - 0.0078) * 0.1
          : l.fogDensity;
      scene.fog = new T.FogExp2(l.fog, density);
    },
    dispose() {
      sun.shadow.dispose();
      street.dispose();
      shadow.material.map.dispose();
      water.dispose();
      harbor.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
      avatar.traverse((o) => o.skeleton?.dispose());
      boots.materials.forEach((m) => m.dispose());
    },
  };
}
// The camera print is an object on the north wall between the shelf and
// the listening seat. The mat and moulding stay behind the walking envelope.
function FieldPrint({ texture }) {
  const { width: w, height: h, centre } = loft.print;
  texture.colorSpace = T.SRGBColorSpace;
  return (
    <group position={centre}>
      <mesh position={[0, 0, 0.034]}>
        <boxGeometry args={[w + 0.32, h + 0.32, 0.068]} />
        <meshStandardMaterial color="#75421f" roughness={0.38} />
      </mesh>
      <mesh position={[0, 0, 0.07]}>
        <planeGeometry args={[w + 0.254, h + 0.254]} />
        <meshStandardMaterial color="#f4dec4" emissive="#7c674f" />
      </mesh>
      <mesh position={[0, 0, 0.073]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#d1b899"
          roughness={0.86}
        />
      </mesh>
    </group>
  );
}
function Harbor(props) {
  const { ctl, stick, anchors } = props;
  const loaded = useLoader(GLTFLoader, models, decode);
  const maps = useLoader(T.TextureLoader, textures);
  const env = useLoader(HDRLoader, "/hdri/sunset-sky.hdr");
  use(physics);
  const { gl, camera, scene, invalidate } = useThree();
  const driver = useRef(null);
  const meter = useRef({ seconds: 0, frames: 0, draws: 0, triangles: 0 });
  const pass = useRef({
    shadowAge: 0,
    reflectionAge: 0,
    rotation: new T.Quaternion(),
    eye: new T.Vector3(),
    actor: new T.Vector3(),
  });
  const setDpr = useThree((state) => state.setDpr);
  const world = useMemo(
    () => build(loaded, maps, gl.domElement.clientWidth < 700),
    [loaded, maps, gl],
  );
  useLayoutEffect(() => {
    scene.environment = env;
    env.mapping = T.EquirectangularReflectionMapping;
    gl.toneMappingExposure = 1.05;
    gl.info.autoReset = false;
    gl.shadowMap.type = T.PCFSoftShadowMap;
    driver.current = makeDriver({
      ...world,
      R,
      camera,
      gl,
      ctl,
      stick,
      anchors,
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
      driver.current.dispose();
      driver.current = null;
      scene.environment = null;
      world.dispose();
    };
  }, [world, env, camera, gl, scene, ctl, stick, anchors]);
  useLayoutEffect(() => {
    world.relight(scene, props.sky, props.solar, props.weather, props.view);
    invalidate();
  }, [
    scene,
    world,
    props.sky,
    props.solar,
    props.weather,
    props.view,
    invalidate,
  ]);
  useEffect(() => {
    invalidate();
  }, [props.view, props.paused, props.active, invalidate]);
  useFrame((_, delta) => {
    if (!driver.current) return;
    const m = meter.current;
    if (props.view !== m.view || !props.active || props.paused || delta > 0.2) {
      m.frames = m.seconds = m.draws = m.triangles = 0;
      m.view = props.view;
    } else if (delta > 0) {
      m.seconds += delta;
      m.frames++;
      m.draws += gl.info.render.calls;
      m.triangles += gl.info.render.triangles;
      if (m.seconds >= 2) {
        const fps = Math.round(m.frames / m.seconds);
        const dpr = gl.getPixelRatio();
        const max = Math.min(
          1.5,
          Math.max(1, window.devicePixelRatio || 1),
          Math.sqrt(
            2600000 / (gl.domElement.clientWidth * gl.domElement.clientHeight),
          ),
        );
        props.sample.current = {
          fps,
          draws: Math.round(m.draws / m.frames),
          triangles: Math.round(m.triangles / m.frames),
          dpr,
          view: props.view,
        };
        const target = fps < 27 ? dpr - 0.16 : fps > 51 ? dpr + 0.09 : dpr;
        const next = Math.max(0.8, Math.min(max, target));
        if (Math.abs(next - dpr) > 0.03) setDpr(next);
        m.frames = m.seconds = m.draws = m.triangles = 0;
      }
    }
    gl.info.reset();
    const time = driver.current.frame(delta, props);
    // Buildings do not cast new shadows when the viewer merely looks around.
    // Re-render on motion, changing time of day and when switching cameras.
    const cache = pass.current;
    const changed =
      cache.view !== props.view ||
      cache.sky !== props.sky ||
      cache.weather !== props.weather ||
      cache.solar !== props.solar ||
      cache.aspect !== camera.aspect;
    const moving =
      cache.actor.distanceToSquared(world.avatar.position) > 0.000001 ||
      cache.rail !== world.tram.position.z;
    cache.shadowAge += delta;
    cache.reflectionAge += delta;
    const shadow = world.lights.sun.shadow;
    if (changed || moving || (world.avatar.visible && cache.shadowAge > 0.2)) {
      shadow.needsUpdate = true;
      cache.shadowAge = 0;
    }
    if (
      changed ||
      moving ||
      cache.rotation.angleTo(camera.quaternion) > 0.003 ||
      cache.eye.distanceToSquared(camera.position) > 0.0004 ||
      cache.reflectionAge > 0.16
    ) {
      world.street.film.userData.dirty = true;
      cache.rotation.copy(camera.quaternion);
      cache.eye.copy(camera.position);
      cache.reflectionAge = 0;
    }
    cache.view = props.view;
    cache.sky = props.sky;
    cache.weather = props.weather;
    cache.solar = props.solar;
    cache.aspect = camera.aspect;
    cache.actor.copy(world.avatar.position);
    cache.rail = world.tram.position.z;
    world.boots.sole.value.copy(world.avatar.position);
    world.water.update(time, camera, props.view, props.still, world.tram);
    world.harbor.update(time, ctl.strikes, props.still);
    if (!ctl.ready) ctl.done();
  });
  const night = props.sky === "night";
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {props.view === "studio" && <FieldPrint texture={maps[6]} />}
      <EffectComposer multisampling={2} enableNormalPass={false}>
        <N8AO
          halfRes
          quality="medium"
          aoRadius={props.view === "studio" ? 0.38 : 1.14}
          distanceFalloff={0.63}
          intensity={2.45}
          color="#110d1a"
        />
        <Bloom
          mipmapBlur
          luminanceThreshold={night ? 0.63 : 1.12}
          luminanceSmoothing={0.32}
          intensity={night ? 0.62 : 0.39}
          radius={0.69}
        />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <BrightnessContrast contrast={0.085} />
        <HueSaturation saturation={0.08} />
        <Vignette offset={0.32} darkness={0.28} eskil={false} />
      </EffectComposer>
    </>
  );
}
export default function LineScene(props) {
  return (
    <Canvas
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      }}
      shadows
      dpr={[1, 1.5]}
      camera={{ near: 0.045, far: 550 }}
      frameloop={!props.active || props.paused ? "demand" : "always"}
    >
      <Suspense fallback={null}>
        <Harbor {...props} />
      </Suspense>
    </Canvas>
  );
}
