"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { skyFragment, skyUniforms } from "./AtmosphereSky";
import { environmentLightIntensity } from "../../lib/world-lighting.mjs";
import { environmentProbeKey, environmentProbeState } from "../../lib/environment-probe.mjs";

// Image-based lighting from the live sky: a small probe scene renders the same
// scattering sky (with a soft dark ground below the horizon) into a PMREM, so
// metal, glass, water and every rough surface pick up the true time of day.
// It refreshes only when the sky has visibly changed, never every frame.
export default function MaterialLighting({ solar, world, animate }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const probe = useMemo(() => {
    const probeScene = new THREE.Scene();
    const material = new THREE.ShaderMaterial({
      defines: { CAPTURE_GROUND_LIGHT: 1 },
      uniforms: {
        ...THREE.UniformsUtils.clone(skyUniforms),
        uOpacity: { value: 1 }, uOverview: { value: 0 },
        uGroundLight: {value: new THREE.Color()}, uHasGround: {value: 0},
      },
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: skyFragment,
    });
    probeScene.add(
      new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), material),
    );
    return {
      scene: probeScene,
      material,
      generator: new THREE.PMREMGenerator(gl),
    };
  }, [gl]);
  const current = useRef(null);
  const last = useRef({ key: "", at: -Infinity });
  useEffect(() => {
    const previous = scene.environment;
    const previousIntensity = scene.environmentIntensity;
    return () => {
      scene.environment = previous;
      scene.environmentIntensity = previousIntensity;
      current.current?.dispose();
      current.current = null;
      last.current = {key:"", at:-Infinity};
      probe.generator.dispose();
      probe.material.dispose();
      probe.scene.children[0].geometry.dispose();
    };
  }, [scene, probe]);
  useFrame(({ clock }) => {
    const {daylight, weather} = solar;
    scene.environmentIntensity = environmentLightIntensity(daylight, weather?.cloud ?? 0);
    const key = environmentProbeKey(world, solar);
    const now = clock.elapsedTime;
    if (key === last.current.key) return;
    // Solar drift is infrequent. Explicit scene/time changes and paused
    // frames update immediately rather than waiting for frames that may not run.
    const regime = `${world},${daylight < .05},${Math.round(daylight * 4)}`;
    if (animate && current.current && regime === last.current.regime && now - last.current.at < 5) return;
    const state = environmentProbeState(world, solar);
    const u = probe.material.uniforms;
    u.uUp.value.copy(state.up); u.uSun.value.copy(state.sun);
    u.uZenith.value.copy(state.zenith); u.uHorizon.value.copy(state.horizon); u.uGlow.value.copy(state.glow);
    u.uHasGround.value = state.groundLight ? 1 : 0;
    if (state.groundLight) u.uGroundLight.value.copy(state.groundLight);
    u.uDay.value = state.day; u.uCloud.value = weather?.cloud ?? 0; u.uRain.value = weather?.rain ?? 0;
    last.current = { key, at: now, regime };
    const target = probe.generator.fromScene(probe.scene, 0, 0.1, 50, {
      size: 128,
    });
    current.current?.dispose();
    current.current = target;
    scene.environment = target.texture;
    invalidate();
  });
  return null;
}
