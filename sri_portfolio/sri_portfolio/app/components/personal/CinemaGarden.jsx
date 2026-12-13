"use client";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import PierTicketCarriage from "./PierTicketCarriage";
import SoftHuman from "./SoftHuman";
import { buildProjectionistPortrait } from "../../lib/bridge-resident-detail.mjs";
import { projectorSource } from "../../lib/cinema-projector-source.mjs";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Box, Boxes, Rods } from "./ScenePrimitives";
import {
  cinemaGarden as g,
  cinemaScreen, projectorLens, projectorYaw,
  cinemaStrandBulbs, projectionistStation, setProjectionistPose,
} from "../../lib/entertainment-layout.mjs";

const BULB = "#ffd9a0";

// The two aisle lighting runs share one instanced draw.
function Bulbs({ points, night }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    points.forEach((p, i) => {
      o.position.set(...p);
      o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [points]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, points.length]}>
      <sphereGeometry args={[0.031, 8, 6]} />
      <meshBasicMaterial
        color={night ? "#f5d7a8" : BULB}
        toneMapped={!night}
      />
    </instancedMesh>
  );
}

function Marquee({ night }) {
  const { position, size, housing } = g.marquee;
  const map = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = Math.round(c.width*size[1]/size[0]);
    const x = c.getContext("2d");
    x.fillStyle = "#172537";
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = "#75e6eb";
    x.fillRect(32, c.height*.25, 5, c.height*.50);
    x.fillStyle = "#eff5f5";
    x.textAlign = "center";
    x.font = "600 68px Helvetica Neue, Arial, sans-serif";
    x.textBaseline = "middle";
    x.fillText("Comfort Cinema", c.width / 2, c.height*.52, 854);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [size]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={position}>
      <Box
        position={[0, 0, -.059]}
        size={housing}
        color="#51657d"
        radius={0.1}
      />
      <Rods color="#526174" segments={[-1.48, 1.48].map((x) => ({
        from: [x, .20, -.064], to: [x, .32, -.064], radius: .023,
      }))} />
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={size} />
        <meshStandardMaterial map={map} emissiveMap={map} emissive="white"
          emissiveIntensity={night ? 0.18 : 0.06} roughness={0.7} />
      </mesh>
    </group>
  );
}

// A small projector booth off the aisle; at night its beam reaches the screen.
function Booth({ night, animate }) {
  const { scene } = useGLTF(projectorSource);
  const model = useMemo(() => scene.clone(true), [scene]);
  const reels = useMemo(() => ["Supply", "Takeup"].map(id =>
    model.getObjectByName("Cinema_Reel_" + id)), [model]);
  const crank = useMemo(() => model.getObjectByName("Cinema_FeedCrank"), [model]);
  const angle = useRef(0);
  const pose = useRef({ left: [0,0,0], right: [0,0,0] });
  useFrame((_, delta) => {
    if (animate) angle.current += Math.min(delta, .08) * 1.8;
    crank.rotation.x = angle.current;
    for (const reel of reels) reel.rotation.x = angle.current;
    setProjectionistPose(pose.current, angle.current);
  }, -1);
  const beam = useMemo(() => {
    const from = new THREE.Vector3(...projectorLens);
    const to = new THREE.Vector3(cinemaScreen[0], from.y, cinemaScreen[2]);
    const length = from.distanceTo(to) * .82;
    const geometry = new THREE.ConeGeometry(.89, length, 16, 1, true);
    geometry.translate(0, -length / 2, 0);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, -1, 0), to.sub(from).normalize());
    return { geometry, quaternion };
  }, []);
  useEffect(() => () => beam.geometry.dispose(), [beam]);
  return <>
    <group position={g.booth.position} rotation={[0, projectorYaw, 0]}>
      <primitive object={model} dispose={null} />
      <group name="Cinema_Projectionist" position={[projectionistStation.x,0,projectionistStation.z]}
        rotation={[0,projectionistStation.yaw,0]}>
        <SoftHuman animate={animate} pose={pose} variation={3} color="#743e4c" closeDetail={buildProjectionistPortrait} />
      </group>
    </group>
    {night && <mesh position={projectorLens} {...beam}>
      <meshBasicMaterial color="#bacbe8" transparent opacity={.018} depthWrite={false}
        blending={THREE.AdditiveBlending} />
    </mesh>}
  </>;
}

// Transform the moulded cushions with their seat, whose local +Z faces the film.
function cushionAt({position:[x,y,z],yaw}, offset, height, pitch, size, radius) {
  return {position:[x+Math.sin(yaw)*offset,y+height,z+Math.cos(yaw)*offset],
    rotation:[pitch,yaw,0,"YXZ"], size, radius};
}
const loungeBases = g.beanbags.map(seat=>cushionAt(seat,0,.065,0,[.83,.13,.76],.06));
const loungePads = g.beanbags.flatMap(seat=>[
  cushionAt(seat,.035,.195,0,[.98,.16,.82],.076),
  cushionAt(seat,-.30,.32,-.17,[.96,.45,.15],.069),
]);

export default function CinemaGarden({ night, animate, detailed, ticket,atTicket,onTicketVisit,title }) {
  const bulbs = useMemo(() => g.strands.flatMap(cinemaStrandBulbs), []);
  const polesAndWires = useMemo(() => [
    ...g.posts.map(([x,z]) => ({from:[x,.12,z],to:[x,2.8,z],radius:.03})),
    ...g.strands.flatMap(strand => {
      const path = [strand[0], ...cinemaStrandBulbs(strand), strand[1]];
      return path.slice(1).map((point,i) => ({from:path[i],to:point,radius:.009}));
    }),
  ], []);
  return (
    <group>
      <Marquee night={night} />
      <Boxes items={loungeBases} color="#374754" />
      <Boxes items={loungePads} color="#657689" roughness={.91} />
      <Rods color="#475465" segments={polesAndWires} />
      <Bulbs points={bulbs} night={night} />
      {detailed && <Suspense fallback={null}><Booth night={night} animate={animate} /></Suspense>}
      <Suspense fallback={null}><PierTicketCarriage {...{ticket,atTicket,onTicketVisit,animate,title}}/></Suspense>
    </group>
  );
}
