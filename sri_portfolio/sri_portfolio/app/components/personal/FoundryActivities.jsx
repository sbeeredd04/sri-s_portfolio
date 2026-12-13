"use client";
import { Suspense, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import FoundryTechnician from "./FoundryTechnician";
import SoftHuman from "./SoftHuman";
import {
  foundryActivities,
  foundryActivityAt,
  foundryActivityFloor,
  foundryActivityProps,
  advanceFoundryClock,
} from "../../lib/foundry-activities.mjs";

function Handset({ role, night }) {
  const spec = foundryActivityProps[role];
  if (!spec) return null;
  return (
    <group position={spec.position}>
      <RoundedBox
        args={spec.size}
        radius={spec.radius}
        smoothness={2}
        castShadow
      >
        <meshStandardMaterial
          color={role === "review" ? "#795c49" : "#33434b"}
          roughness={0.65}
        />
      </RoundedBox>
      <mesh
        position={[0, spec.size[1] / 2 + 0.002, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[spec.size[0] - 0.045, spec.size[2] - 0.045]} />
        <meshStandardMaterial
          color="#9bc1bc"
          emissive="#63a69e"
          emissiveIntensity={night ? 0.3 : 0.07}
          roughness={0.38}
        />
      </mesh>
      {role === "operate" &&
        [-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.12, 0.045, 0.02]}>
            <cylinderGeometry args={[0.018, 0.023, 0.025, 8]} />
            <meshStandardMaterial color="#202c31" roughness={0.48} />
          </mesh>
        ))}
    </group>
  );
}

function Activity({ actor, animate, clock, night, inspectOperator, daylight }) {
  const group = useRef();
  const first = foundryActivityAt(actor, clock.current);
  const pose = useRef(first.pose);
  const motion = useRef({ speed: first.speed, paused: !animate });
  useFrame(() => {
    const next = foundryActivityAt(actor, clock.current);
    group.current.position.set(
      next.position[0],
      foundryActivityFloor,
      next.position[1],
    );
    group.current.rotation.y = next.yaw;
    pose.current = next.pose;
    motion.current.speed = next.speed;
    motion.current.paused = !animate;
  }, -1);
  const standardWorker = <>
      <SoftHuman
        animate={animate}
        variation={actor.variation}
        phase={actor.phase}
        pose={pose}
        motion={motion}
      />
      <Handset role={actor.role} night={night} />
    </>;
  return (
    <group
      ref={group}
      name={`FoundryActivity_${actor.id}`}
      position={[first.position[0], foundryActivityFloor, first.position[1]]}
      rotation={[0, first.yaw, 0]}
    >
      {actor.role === "operate" && inspectOperator ? (
        <Suspense fallback={standardWorker}><FoundryTechnician daylight={daylight} clock={clock} /></Suspense>
      ) : standardWorker}
    </group>
  );
}

// Parent hides the baked Made_StaticCrew_* meshes so this is a replacement cast.
// Keep actors mounted at every quality tier; detailed controls fidelity elsewhere,
// never whether this campus has inhabitants. Global pause/reduced motion arrive as animate.
export default function FoundryActivities({ animate = false, night = false, inspectOperator = false, daylight = 1 }) {
  const clock = useRef(0);
  useFrame((_, delta) => {
    clock.current = advanceFoundryClock(clock.current, delta, animate);
  }, -2);
  return (
    <group name="FoundryActivities">
      {foundryActivities.map((actor) => (
        <Activity
          key={actor.id}
          actor={actor}
          daylight={daylight} inspectOperator={inspectOperator}
          animate={animate}
          clock={clock}
          night={night}
        />
      ))}
    </group>
  );
}
