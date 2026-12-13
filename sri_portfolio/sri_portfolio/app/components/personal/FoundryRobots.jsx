"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshStandardMaterial } from "three";
import {
  foundryRobots,
  foundryRobotFloor,
  foundryRobotAt,
  advanceRobotClock,
  buildFoundryRobot,
  buildPanoramicRobot,
  robotSurfaces,
} from "../../lib/foundry-robots.mjs";

function Robot({ robot, animate, panorama }) {
  const root = useRef(),
    head = useRef(),
    arm = useRef(),
    equipmentCase = useRef(),
    rail = useRef(),
    time = useRef(0);
  const built = useMemo(() => buildFoundryRobot(robot.kind), [robot.kind]);
  const remote = useMemo(() => panorama && !animate
    ? buildPanoramicRobot(built, foundryRobotAt(robot, time.current)) : null,
  [built, panorama, animate, robot]);
  useEffect(() => () => remote?.dispose(), [remote]);
  const materials = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(robotSurfaces).map(([tone, props]) => [
          tone,
          new MeshStandardMaterial({ ...props, flatShading: true }),
        ]),
      ),
    [],
  );
  useEffect(
    () => () => {
      built.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    },
    [built, materials],
  );
  const pose = foundryRobotAt(robot, 0);
  const floor = robot.floor ?? foundryRobotFloor;
  useFrame((_, delta) => {
    if (!animate) return;
    time.current = advanceRobotClock(time.current, delta, animate);
    const p = foundryRobotAt(robot, time.current);
    root.current.position.set(p.position[0], floor, p.position[1]);
    root.current.rotation.y = p.yaw;
    head.current.rotation.y = p.headYaw;
    if (equipmentCase.current) {
      equipmentCase.current.position.z = p.caseOffset;
      rail.current.scale.z = p.railLength;
    }
    if (arm.current) arm.current.rotation.z = p.armAngle;
  });
  const meshes = (part) =>
    built.parts
      .filter((p) => p.part === part)
      .map((p) => (
        <mesh
          key={p.tone}
          geometry={p.geometry}
          material={materials[p.tone]}
          castShadow
          receiveShadow
        />
      ));
  return (
    <group
      ref={root}
      name={`FoundryRobot_${robot.id}`}
      position={[pose.position[0], floor, pose.position[1]]}
      rotation={[0, pose.yaw, 0]}
    >
      {remote ? <>
        <mesh geometry={remote.body} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={.59} metalness={.23} flatShading />
        </mesh>
        <mesh geometry={remote.optics} material={materials.lens} castShadow receiveShadow />
      </> : <>
      {meshes("body")}
      {robot.kind === "service" && <>
        <group ref={equipmentCase} position={[0, 0, pose.caseOffset]}>{meshes("case")}</group>
        <group ref={rail} scale={[1, 1, pose.railLength]}>{meshes("rail")}</group>
      </>}
      <group ref={head} position={built.pivots.head}>
        {meshes("head")}
      </group>
      {robot.kind === "protocol" && (
        <group ref={arm} position={built.pivots.arm}>
          {meshes("arm")}
        </group>
      )}
      </>}
    </group>
  );
}
export default function FoundryRobots({ animate = false, panorama = false }) {
  return (
    <group name="FoundryRobots">
      {foundryRobots.map((robot) => (
        <Robot key={robot.id} robot={robot} animate={animate} panorama={panorama} />
      ))}
    </group>
  );
}
