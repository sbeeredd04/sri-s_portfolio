"use client";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  makeWalkNetwork,
  walkStart,
  advanceWalker,
  nearestWalk,
  isWalkingInputTarget,
  WALK_SPEED,
  RUN_SPEED,
} from "../../lib/walk-network.mjs";
import { freeWalkSurface, moveOnGround } from "../../lib/free-walk-surface.mjs";
import SoftHuman from "./SoftHuman";
import { useQuality } from "./Quality";
import { agentexDoorFollow } from "../../lib/made-campus-views.mjs";
import { worldPoint } from "../../lib/world-layout.mjs";

const foundryCenter = worldPoint("projects", [0, 0, 0]);

function trackAgentexDoor(camera, position) {
  const { eye, focus } = agentexDoorFollow([
    position.x - foundryCenter.x,
    position.y - foundryCenter.y,
    position.z - foundryCenter.z,
  ]);
  const target = worldPoint("projects", focus);
  camera.position.copy(worldPoint("projects", eye));
  camera.lookAt(target);
  camera.userData.sriWalkFocus?.copy(target);
}

const contactVertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const contactFragment = `
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float shade = 1.0 - smoothstep(0.05, 1.0, dot(p, p));
  gl_FragColor = vec4(0.05, 0.04, 0.03, 0.25 * shade);
  #include <colorspace_fragment>
}
`;

const movementKeys = new Set([
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "shift",
  "q",
  "e",
]);
export default function VisitorWalker({
  world,
  roof,
  entry,
  enabled,
  color,
  onStatus,
  onExit,
}) {
  const { camera, gl, invalidate, scene, size } = useThree();
  const { shadows } = useQuality();
  const network = useMemo(() => makeWalkNetwork(roof, entry), [roof, entry]);
  const surface = useMemo(freeWalkSurface, []);
  const survey = useRef({age:Infinity, at:new THREE.Vector3()});
  const state = useRef(null),
    avatar = useRef(),
    motion = useRef({ gait: 0, stride: 0, speed: 0 });
  const controls = useRef({
    keys: new Set(),
    cruise: false,
    run: false,
    stick: { x: 0, y: 0 },
    pitch: 0.46,
    heading: new THREE.Vector3(),
    pointer: null,
  });
  const lastRegion = useRef(world),
    reported = useRef(0),
    lastCollision = useRef(0),
    blocked = useRef(0),
    cameraDistance = useRef(4);
  const frame = useMemo(() => new THREE.Matrix4(), []);
  useEffect(() => {
    state.current = walkStart(world, roof, entry);
    onStatus?.({ world, distance: 0, cruise: false, run: false, connection: null });
    if(entry==="cinema-quay")controls.current.pitch=.25;
    survey.current.age=Infinity;
    controls.current.heading.copy(state.current.forward);
    controls.current.keys.clear();
    controls.current.cruise = false;
    controls.current.run = false;
    camera.fov = size.width < 560 ? 65 : 56;
    camera.near = 0.12;
    camera.clearViewOffset();
    if (size.width < 900)
      camera.setViewOffset(
        size.width,
        size.height,
        0,
        entry==="cinema-quay" ? -size.height*.085 : size.height*.16,
        size.width,
        size.height,
      );
    camera.updateProjectionMatrix();
    const s = state.current;
    camera.position
      .copy(s.position)
      .addScaledVector(s.up, roof ? 2.3 : 3.5)
      .addScaledVector(s.forward, roof ? -3 : -4.6);
    camera.up.copy(s.up);
    camera.lookAt(s.position.clone().addScaledVector(s.up, 1.2));
    camera.userData.sriWalkFocus = s.position.clone().addScaledVector(s.up, 1.05);
    if (entry === "agentex-entrance") trackAgentexDoor(camera, s.position);
    invalidate();
    return () => { delete camera.userData.sriWalkFocus; };
    // Region updates while walking do not restart the visitor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roof]);
  useEffect(() => {
    camera.fov = size.width < 560 ? 65 : 56;
    camera.clearViewOffset();
    if (size.width < 900)
      camera.setViewOffset(
        size.width,
        size.height,
        0,
        entry==="cinema-quay" ? -size.height*.085 : size.height*.16,
        size.width,
        size.height,
      );
    camera.updateProjectionMatrix();
    invalidate();
  }, [size.width, size.height, camera, invalidate, entry]);
  useEffect(() => {
    if (!enabled) {
      controls.current.keys.clear();
      controls.current.cruise = false;
      controls.current.stick = { x: 0, y: 0 };
      state.current?.velocity.set(0, 0, 0);
      motion.current.stride = 0;
      onStatus?.({ cruise: false });
    }
  }, [enabled, onStatus]);
  useEffect(() => {
    const c = controls.current,
      canvas = gl.domElement;
    const clear = () => {
      c.keys.clear();
      c.cruise = false;
      c.pointer = null;
      c.stick = { x: 0, y: 0 };
      onStatus?.({ cruise: false });
    };
    const down = (e) => {
      if (
        isWalkingInputTarget(e.target) ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      const key = e.key.toLowerCase();
      if (e.target?.closest?.("nav,.journey-footer,.experience-header")) return;
      if (key === "escape") {
        e.preventDefault();
        onExit?.();
        return;
      }
      if (!enabled) return;
      if (movementKeys.has(key)) {
        e.preventDefault();
        c.keys.add(key);
        if (key !== "shift") c.cruise = false;
        invalidate();
      }
      if (key === "r" && !e.repeat) {
        e.preventDefault();
        c.cruise = !c.cruise;
        onStatus?.({ cruise: c.cruise, run: c.run || c.keys.has("shift") });
        invalidate();
      }
    };
    const up = (e) => c.keys.delete(e.key.toLowerCase());
    const interacting = (e) => {
      if (
        e.target?.closest?.("button,a,input,select,textarea") &&
        !e.target.closest(".walking-controls")
      )
        clear();
    };
    const command = (e) => {
      const { key, down, toggle, turn, stick, toggleRun } = e.detail || {};
      if (!enabled) return;
      if (toggle) c.cruise = !c.cruise;
      if (toggleRun) c.run = !c.run;
      if (stick) { c.stick = stick; c.cruise = false; }
      if (key) {
        if (down) {
          c.keys.add(key);
          c.cruise = false;
        } else c.keys.delete(key);
      }
      if (turn) c.heading.applyAxisAngle(state.current.up, turn);
      onStatus?.({ cruise: c.cruise, run: c.run || c.keys.has("shift") });
      invalidate();
    };
    const pointerDown = (e) => {
      if (e.button !== 0 || !enabled) return;
      c.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    };
    const pointerMove = (e) => {
      if (!c.pointer || c.pointer.id !== e.pointerId) return;
      c.heading.applyAxisAngle(
        state.current.up,
        -(e.clientX - c.pointer.x) * 0.005,
      );
      c.pitch = THREE.MathUtils.clamp(
        c.pitch + (e.clientY - c.pointer.y) * 0.003,
        0.22,
        0.85,
      );
      c.pointer.x = e.clientX;
      c.pointer.y = e.clientY;
      invalidate();
    };
    const pointerUp = () => {
      c.pointer = null;
    };
    window.addEventListener("pointerdown", interacting);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    window.addEventListener("sri:walk", command);
    document.addEventListener("visibilitychange", clear);
    canvas.addEventListener("pointerdown", pointerDown);
    canvas.addEventListener("pointermove", pointerMove);
    canvas.addEventListener("pointerup", pointerUp);
    canvas.addEventListener("pointercancel", pointerUp);
    return () => {
      clear();
      window.removeEventListener("pointerdown", interacting);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      window.removeEventListener("sri:walk", command);
      document.removeEventListener("visibilitychange", clear);
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointermove", pointerMove);
      canvas.removeEventListener("pointerup", pointerUp);
      canvas.removeEventListener("pointercancel", pointerUp);
    };
  }, [gl, enabled, invalidate, onStatus, onExit]);
  useFrame((_, delta) => {
    const s = state.current;
    if (!s || !avatar.current) return;
    const c = controls.current,
      dt = Math.min(delta, 0.05),
      keys = c.keys;
    motion.current.paused = !enabled;
    let location;
    if (enabled) {
      const turn =
        Number(keys.has("q")) - Number(keys.has("e"));
      c.heading
        .addScaledVector(s.up, -c.heading.dot(s.up))
        .normalize()
        .applyAxisAngle(s.up, turn * dt * 2);
      const strafe = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft")) + c.stick.x;
      const drive = c.stick.y +
        (keys.has("w") || keys.has("arrowup") || c.cruise ? 1 : 0) -
        (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
      const guided = entry === "agentex-entrance" && c.cruise && !turn;
      if (guided) {
        const current = nearestWalk(s.position, network);
        const index = network.indexOf(current.segment);
        const target = network[Math.min(index + (current.t > 0.9 ? 1 : 0), network.length - 1)].b;
        c.heading.copy(target).sub(s.position);
        c.heading.addScaledVector(s.up, -c.heading.dot(s.up)).normalize();
      }
      const direction = c.heading.clone().multiplyScalar(drive);
      direction.addScaledVector(new THREE.Vector3().crossVectors(c.heading, s.up), strafe);
      if (direction.lengthSq() > 1) direction.normalize();
      const running = keys.has("shift") || c.run;
      const before = s.position.clone();
      const pace = roof ? (running ? 2.8 : 1.55) : running ? RUN_SPEED : WALK_SPEED;
      const measured = survey.current;
      measured.age += dt;
      if (measured.age > .6 || measured.at.distanceToSquared(s.position)>1.4**2) {
        surface.refresh(scene,s.position);
        measured.at.copy(s.position);
        measured.age=0;
      }
      // Guided travel keeps its audited stair and bridge profiles. Manual
      // movement uses the actual ground, independent of the route centrelines.
      const route = c.cruise ? nearestWalk(s.position,network) : null;
      if (route && route.distance < route.segment.half**2) {
        location=advanceWalker(s,direction,dt,network,pace);
      } else {
        const region=moveOnGround(s,direction,dt,pace,surface);
        if(region) location={segment:{world:region}};
        else if (s.position.distanceToSquared(before)>.000001) {
          location=nearestWalk(s.position,network);
        }
      }
      const speed = before.distanceTo(s.position) / Math.max(dt, 0.001);
      blocked.current = drive && speed < 0.06 ? blocked.current + dt : 0;
      if (c.cruise && (blocked.current > 0.5 || (guided && s.position.distanceTo(network.at(-1).b) < 0.15))) {
        c.cruise = false;
        onStatus?.({ cruise: false });
      }

      motion.current.gait = s.distance * 5.6;
      motion.current.speed = THREE.MathUtils.lerp(
        motion.current.speed,
        speed,
        1 - Math.exp(-dt * 10),
      );
      motion.current.stride = THREE.MathUtils.lerp(
        motion.current.stride,
        Math.min(1, speed / 2.6),
        1 - Math.exp(-dt * 16),
      );
    } else {
      motion.current.stride = 0;
      motion.current.speed = 0;
    }
    const forward = s.forward
        .clone()
        .addScaledVector(s.up, -s.forward.dot(s.up))
        .normalize(),
      right = new THREE.Vector3().crossVectors(s.up, forward).normalize();
    frame.makeBasis(right, s.up, forward);
    avatar.current.position.copy(s.position);
    avatar.current.quaternion.setFromRotationMatrix(frame);
    if (entry === "agentex-entrance" && c.cruise) {
      camera.up.copy(s.up);
      trackAgentexDoor(camera, s.position);
    } else {
      const target = s.position.clone().addScaledVector(s.up, 1.05),
        back = roof ? 3 : 4.1;
      camera.userData.sriWalkFocus?.copy(target);
      const desired = target
        .clone()
        .addScaledVector(c.heading, -back)
        .addScaledVector(s.up, back * c.pitch);
      // The boom uses the same solid geometry as the visitor. Needle cutouts
      // have transparent holes and are never a reason to push the camera forward.
      lastCollision.current += dt;
      if (lastCollision.current > .1) {
        lastCollision.current = 0;
        cameraDistance.current=surface.cameraClearance(target,desired);
      }
      const boom = desired.sub(target);
      boom.setLength(Math.min(boom.length(), cameraDistance.current));
      const safe = target.clone().add(boom);
      camera.position.lerp(safe, 1 - Math.exp(-dt * 12));
      camera.up.copy(s.up);
      if(entry==="cinema-quay")target.addScaledVector(c.heading,1.2).addScaledVector(s.up,.35);
      camera.lookAt(target);
    }
    reported.current += dt;
    if (reported.current > 0.25) {
      reported.current = 0;
      const next = location?.segment.world || lastRegion.current;
      lastRegion.current = next;
      onStatus?.({
        world: next,
        distance: Math.floor(s.distance),
        cruise: c.cruise,
        run: c.run || keys.has("shift"),
        connection: location?.segment.connection || null,
      });
    }
    if (enabled) invalidate();
  });
  return (
    <group name="Station_LocalVisitor" ref={avatar} userData={{ walker: true }}>
      {!shadows && (
        <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.79, 1.08]} />
          <shaderMaterial
            vertexShader={contactVertex}
            fragmentShader={contactFragment}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}
      <Suspense fallback={null}>
        <SoftHuman
          animate={enabled}
          motion={motion}
          color={["#7f9ec9", "#8f86b6", "#93aaa1", "#ca927b"][color % 4]}
        />
      </Suspense>
    </group>
  );
}
