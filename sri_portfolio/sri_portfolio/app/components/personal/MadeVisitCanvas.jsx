"use client";
import useDistrictPigment from "./useDistrictPigment";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  Lightformer,
  useGLTF,
} from "@react-three/drei";
import * as THREE from "three";
import { aetherAsset } from "../../lib/made-aether-asset.mjs";
import { drawExhibit } from "../../lib/exhibit-art.mjs";
import { exhibitCanvas } from "../../lib/project-exhibits.mjs";
import ProjectWebsiteMonitor from "./ProjectWebsiteMonitor";
import GraphicsHealth from "./GraphicsHealth";
import {
  aetherSite,
  aetherViews,
  aetherView,
  madeStage,
} from "../../lib/made-stage.mjs";
const ease = (t) => t * t * (3 - 2 * t);
function Journey({ inside, reduced, hover, door, onBusy }) {
  const { camera, size, invalidate } = useThree(),
    controls = useRef(),
    journey = useRef(null),
    current = useRef("outside");
  const sample = useRef({
    eye: new THREE.Vector3(),
    target: new THREE.Vector3(),
  });
  useEffect(() => {
    const sequence = inside
      ? [
          ["entry", 1.6, 0],
          ["entry", 1.1, 1],
          ["inside", 1.2, 1],
        ]
      : [
          ["entry", 1.2, 1],
          ["entry", 0.8, 0],
          ["outside", 1.6, 0],
        ];
    if (!inside && current.current === "outside" && !journey.current) {
      const v = aetherView("outside", size.width < 700);
      camera.position.set(...v.position);
      controls.current?.target.set(...v.target);
      camera.lookAt(...v.target);
      invalidate();
      return;
    }
    if (reduced) {
      const v = aetherView(inside ? "inside" : "outside", size.width < 700);
      camera.position.set(...v.position);
      controls.current?.target.set(...v.target);
      camera.lookAt(...v.target);
      door.current = inside ? 1 : 0;
      current.current = inside ? "inside" : "outside";
      journey.current = null;
      onBusy(false);
      invalidate();
      return;
    }
    journey.current = {
      sequence,
      index: 0,
      elapsed: 0,
      eye: camera.position.clone(),
      target: controls.current.target.clone(),
      door: door.current,
    };
    onBusy(true);
    invalidate();
  }, [inside, reduced, camera, door, onBusy, invalidate]);
  useEffect(() => invalidate(), [hover, inside, invalidate]);
  useEffect(() => {
    camera.fov = aetherView(
      inside ? "inside" : "outside",
      size.width < 700,
    ).fov;
    camera.updateProjectionMatrix();
    if (!journey.current) {
      const v = aetherView(inside ? "inside" : "outside", size.width < 700),
        target = new THREE.Vector3(...v.target);
      camera.position.set(...v.position);
      controls.current?.target.copy(target);
      camera.lookAt(target);
    }
    invalidate();
  }, [camera, size.width, inside, invalidate]);
  useFrame((_, dt) => {
    const j = journey.current;
    if (!j) {
      if (!inside)
        door.current = THREE.MathUtils.damp(
          door.current,
          hover ? 0.08 : 0,
          12,
          Math.min(dt, 0.05),
        );
      if (!inside && Math.abs(door.current - (hover ? 0.08 : 0)) > 0.001)
        invalidate();
      return;
    }
    const [name, seconds, opening] = j.sequence[j.index],
      v = aetherView(name, size.width < 700);
    j.elapsed += Math.min(dt, 0.05);
    const t = Math.min(1, j.elapsed / seconds),
      k = ease(t);
    sample.current.eye.set(...v.position);
    sample.current.target.set(...v.target);
    camera.position.lerpVectors(j.eye, sample.current.eye, k);
    controls.current.target.lerpVectors(j.target, sample.current.target, k);
    camera.lookAt(controls.current.target);
    door.current = THREE.MathUtils.lerp(j.door, opening, k);
    invalidate();
    if (t === 1) {
      j.index++;
      j.elapsed = 0;
      j.eye.copy(camera.position);
      j.target.copy(controls.current.target);
      j.door = door.current;
      if (j.index === j.sequence.length) {
        journey.current = null;
        current.current = inside ? "inside" : "outside";
        onBusy(false);
      }
    }
  });
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={!inside && !journey.current}
      enablePan={false}
      minDistance={inside ? .2 : 10}
      maxDistance={inside ? 8 : 75}
      minPolarAngle={0}
      maxPolarAngle={inside ? 1.65 : 1.54}
      minAzimuthAngle={-Infinity}
      maxAzimuthAngle={Infinity}
    />
  );
}
function applyAetherExterior(shader) {
  shader.vertexShader = `varying vec2 vAetherWall;
varying float vAetherExterior;
` + shader.vertexShader.replace("#include <begin_vertex>", `
    #include <begin_vertex>
    vAetherWall = position.xy;
    vAetherExterior = step(.9, -normal.z) * step(-position.z, 5.54)
      * (step(5.48, -position.z) + step(4.23, -position.z) * step(-position.z, 4.27));
  `);
  shader.fragmentShader = `varying vec2 vAetherWall;
varying float vAetherExterior;
` + shader.fragmentShader.replace("#include <color_fragment>", `
    #include <color_fragment>
    vec2 brick = vAetherWall / vec2(.42, .135);
    vec2 pixel = fwidth(brick);
    float course = floor(brick.y);
    brick.x += mod(course, 2.0) * .5;
    vec2 distanceToJoint = abs(fract(brick + .5) - .5);
    vec2 joint = 1.0 - smoothstep(vec2(.027), vec2(.027) + pixel, distanceToJoint);
    float detail = 1.0 - smoothstep(.10, .35, max(pixel.x, pixel.y));
    float tint = .92 + .11 * sin(floor(brick.x) * 4.439 + course * 8.13);
    vec3 firedClay = diffuseColor.rgb * vec3(1.04, .81, .67);
    vec3 face = mix(firedClay, firedClay * (tint + .12 * max(joint.x, joint.y)), detail);
    diffuseColor.rgb = mix(diffuseColor.rgb, face, vAetherExterior);
  `);
}

const routeMeshes = { Aether_RoutePhoto: "explore", Aether_RouteRain: "belong" };

export function AetherShowroom({
  door,
  onEnter,
  onReady,
  value,
  onValue,
  fill = true,
  showExhibit = true,
  websiteActive = false,
}) {
  const invalidate = useThree((s) => s.invalidate);
  const { scene, animations } = useGLTF(
    aetherAsset,
  );
  const screen = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = exhibitCanvas.width;
    canvas.height = exhibitCanvas.height;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    return texture;
  }, []);
  useEffect(() => {
    drawExhibit(
      screen.image.getContext("2d"),
      "aether",
      value,
      getComputedStyle(document.body).fontFamily,
    );
    screen.needsUpdate = true;
    invalidate();
  }, [screen, value, invalidate]);
  useEffect(() => () => screen.dispose(), [screen]);
  const model = useMemo(() => {
    const copy = scene.clone(true);
    const materials = new Map();
    const routeMaterials = new Map();
    copy.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = !/glass|glow|display/i.test(node.name);
      node.receiveShadow = true;
      const prepare = (m) => {
        if (materials.has(m)) return materials.get(m);
        const c = m.clone();
        c.envMapIntensity = 0.3;
        if (/glass/i.test(c.name)) {
          c.transmission = 0;
          c.transparent = true;
          c.opacity = 0.25;
          c.depthWrite = false;
          c.roughness = 0.1;
        }
        materials.set(m, c);
        return c;
      };
      node.material = Array.isArray(node.material)
        ? node.material.map(prepare)
        : prepare(node.material);
      if (Object.hasOwn(routeMeshes, node.name)) {
        const routeMaterial = node.material.clone();
        materials.set(node, routeMaterial);
        routeMaterials.set(routeMeshes[node.name], routeMaterial);
        node.material = routeMaterial;
      }
      if (node.name === "Aether_Architecture") {
        const exterior = node.material.clone();
        exterior.onBeforeCompile = applyAetherExterior;
        materials.set(node, exterior);
        node.material = exterior;
      }
    });
    const display = copy.getObjectByName("Aether_DisplayScreen");
    const screenMaterial = new THREE.MeshBasicMaterial({
      map: screen,
      toneMapped: false,
    });
    if (display?.isMesh) display.material = screenMaterial;
    return { scene: copy, routeMaterials, materials: [...materials.values(), screenMaterial] };
  }, [scene, screen]);
  useDistrictPigment(model.scene, "foundry", true);
  useEffect(() => {
    for (const [branch, material] of model.routeMaterials) {
      material.emissive.set(branch === value ? "#efb14b" : "#000000");
      material.emissiveIntensity = branch === value ? .65 : 0;
    }
    invalidate();
  }, [model, value, invalidate]);
  const animation = useMemo(() => {
    const mixer = new THREE.AnimationMixer(model.scene);
    const clip = animations.find((c) => c.name === "OpenFacade");
    if (!clip) throw Error("Aether facade animation is missing");
    return { mixer, clip };
  }, [model, animations]);
  const activeAction = useRef(null);
  const appliedDoorTime = useRef(null);
  useEffect(() => {
    const action = animation.mixer.clipAction(animation.clip);
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    action.paused = true;
    activeAction.current = action;
    appliedDoorTime.current = null;
    onReady?.();
    return () => {
      animation.mixer.stopAllAction();
      animation.mixer.uncacheRoot(model.scene);
      activeAction.current = null;
      model.materials.forEach((m) => m.dispose());
    };
  }, [model, animation, onReady]);
  useFrame(() => {
    if (!activeAction.current) return;
    const time = door.current * animation.clip.duration;
    if (time === appliedDoorTime.current) return;
    activeAction.current.time = time;
    animation.mixer.update(0);
    appliedDoorTime.current = time;
  });
  return (
    <group position={aetherSite.center} rotation={[0, aetherSite.yaw, 0]}>
      {fill && (
        <pointLight
          position={[0, 3.65, -1]}
          color="#ffe1b2"
          intensity={16}
          distance={12}
          decay={2}
        />
      )}
      <primitive
        object={model.scene}
        onClick={(e) => {
          const branch = routeMeshes[e.object.name];
          if (branch && showExhibit && door.current > .95) {
            e.stopPropagation();
            onValue(branch);
          } else if (/facade|door|panel/i.test(e.object.name)) {
            e.stopPropagation();
            onEnter();
          }
        }}
      />
      <ProjectWebsiteMonitor id="aether" websiteActive={websiteActive} />
    </group>
  );
}
function Site() {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    madeStage.outline.forEach(([x, z], i) =>
      i ? shape.lineTo(x, -z) : shape.moveTo(x, -z),
    );
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: madeStage.level,
      bevelEnabled: false,
      steps: 1,
    });
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <>
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial color="#c6b496" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, 0]}>
        <planeGeometry args={[1600, 1600]} />
        <meshStandardMaterial
          color="#70a7aa"
          roughness={0.3}
          metalness={0.06}
        />
      </mesh>
    </>
  );
}
export default function MadeVisitCanvas(props) {
  const door = useRef(0);
  return (
    <Canvas
      frameloop="demand"
      shadows
      dpr={[1, 1.5]}
      camera={{
        position: aetherViews.outside.position,
        near: 0.1,
        far: 1500,
        fov: 45,
      }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
    >
      <GraphicsHealth onUnavailable={props.onUnavailable} />
      <color attach="background" args={["#d7c8ad"]} />
      <fog attach="fog" args={["#d7c8ad", 120, 600]} />
      <hemisphereLight args={["#ffe2c4", "#6b5a3e", 0.9]} />
      <ambientLight color="#c5ad91" intensity={0.25} />
      <directionalLight
        position={[-70, 100, 60]}
        color="#ffd6a0"
        intensity={3.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-65}
        shadow-camera-right={65}
        shadow-camera-top={65}
        shadow-camera-bottom={-65}
        shadow-camera-far={400}
        shadow-normalBias={0.03}
      />
      <directionalLight
        position={[70, 50, -80]}
        color="#9fb8c8"
        intensity={0.35}
      />
      <Environment resolution={64} frames={1}>
        <Lightformer
          form="rect"
          position={[0, 20, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[80, 80, 1]}
          color="#ffe2c4"
          intensity={1}
        />
      </Environment>
      <Site />
      <Suspense fallback={null}>
        <AetherShowroom {...props} door={door} />
      </Suspense>
      <Journey {...props} door={door} />
    </Canvas>
  );
}
