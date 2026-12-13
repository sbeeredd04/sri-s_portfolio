"use client";
import {
  BadmintonCourt,
  VolleyballCourt,
  BasketballCourt,
} from "./SportsCourts";
import { PavedWalks, Bench, Sign } from "./StreetFurniture";
import { Suspense, useMemo } from "react";
import { Grove } from "./Landscape";
import ModelInstances from "./ModelInstances";
import { Box, Boxes, Rods } from "./ScenePrimitives";
import {
  courtPaths,
  courtBenches,
  courtPicnicTables,
  courtBins,
  courts,
  courtLamps,
} from "../../lib/court-layout.mjs";
import Crowd from "./Crowd";
import { useQuality } from "./Quality";
import { courtCrowd } from "../../lib/court-crowd.mjs";
import { surfaceHeight } from "../../lib/world-layout.mjs";

const courtGround = (x, z) => surfaceHeight("court", x, z);
const lampOffsets = [-0.32, 0.32];
const lampFaces = [
  { position: [0, 0, 0], size: [0.52, 0.18, 0.28], radius: 0.025, color: "#3c4a56" },
  { position: [0, -0.09, 0.035], size: [0.45, 0.012, 0.2], radius: 0.01, color: "#d9e3e8" },
];
const distantLampFaces = lampFaces.map(({ position, size, radius, color }) => ({
  color, items: lampOffsets.map(x => ({ position: [x, position[1], position[2]], size, radius })),
}));

function CourtLampHeads({ height, detailed }) {
  if (detailed) return lampOffsets.map(x => (
    <group key={x} position={[x, height, 0]} rotation={[-0.35, 0, 0]}>
      {lampFaces.map(face => <Box key={face.color} {...face} />)}
    </group>
  ));
  return (
    <group position={[0, height, 0]} rotation={[-0.35, 0, 0]}>
      {distantLampFaces.map(face => <Boxes key={face.color} {...face} />)}
    </group>
  );
}
function CourtCrowd({ animate }) {
  const { tier } = useQuality();
  const agents = useMemo(() => courtCrowd(tier), [tier]);
  return (
    <Suspense fallback={null}>
      <Crowd district="court"
        agents={agents}
        ground={courtGround}
        animate={animate}
      />
    </Suspense>
  );
}

export default function Playground({
  animate,
  detailed = true,
  ballRequests = {},
  onCourtActivity,
  onCourtPlay,
  onHover,
  onCue,
  activeCourt,
  authoredCoast = false,
}) {
  return (
    <group>
      <PavedWalks biome="court" paths={courtPaths} />
      <VolleyballCourt
        animate={animate}
        detailed={detailed}
        request={ballRequests.volleyball}
        onActivity={onCourtActivity}
        onPlay={onCourtPlay}
        onHover={onHover}
        onCue={onCue}
        audible={activeCourt === "volleyball"}
      />
      <BadmintonCourt animate={animate} detailed={detailed} />
      <BasketballCourt
        animate={animate}
        detailed={detailed}
        request={ballRequests.basketball}
        onActivity={onCourtActivity}
        onPlay={onCourtPlay}
        onHover={onHover}
        onCue={onCue}
        audible={activeCourt === "basketball"}
      />
      {!authoredCoast && <Grove park detailed={detailed} />}
      {detailed && <CourtCrowd animate={animate} />}
      <Suspense fallback={null}>
        <ModelInstances
          src="/models/picnic-table.glb"
          items={courtPicnicTables}
        />
        <ModelInstances src="/models/trash-can.glb" items={courtBins} />
      </Suspense>
      {courtBenches.map((bench, i) => (
        <Bench key={i} {...bench} />
      ))}
      {Object.entries(courts).map(([id, c]) => {
        const z = c.depth / 2 + c.apron + 0.45;
        return (
          <group key={id} position={[c.center[0] - 1.6, 0, z]}>
            <Box
              position={[0, 0.48, 0]}
              size={[0.045, 0.95, 0.045]}
              color="#71818b"
              radius={0.01}
            />
            <Sign
              title={id[0].toUpperCase() + id.slice(1)}
              subtitle={
                id === "badminton"
                  ? "ONE MORE RALLY"
                  : id === "volleyball"
                    ? "A GAME I PICKED UP"
                    : "A FEW SHOTS AFTER WORK"
              }
              position={[0, 0.9, 0.03]}
              size={[1.15, 0.34]}
              background="#263747"
              accent="#adc4d4"
            />
          </group>
        );
      })}
      {courtLamps.map(([x, height, z]) => (
        <group key={x} position={[x, 0, z]}>
          <Rods
            color="#627689"
            segments={[
              { from: [0, 0.06, 0], to: [0, 6, 0], radius: 0.075 },
              { from: [-0.45, 6, 0], to: [0.45, 6, 0], radius: 0.04 },
            ]}
          />
          <CourtLampHeads height={height} detailed={detailed} />
        </group>
      ))}
    </group>
  );
}
