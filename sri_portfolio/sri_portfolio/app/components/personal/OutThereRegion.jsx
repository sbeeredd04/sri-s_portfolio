"use client";
import { Suspense, useState } from "react";
import WoodlandFieldworks from "./WoodlandFieldworks";
import FieldworkCanopy, { DistantGrove } from "./FieldworkCanopy";
import SharedIslandAsset from "./SharedIslandAsset";
import {source as graniteShore} from "../../lib/out-there-granite-shore-source.mjs";
import SurveyLodge from "./SurveyLodge";
import ShoreFieldCamera from "./ShoreFieldCamera";
import OrbitCoast from "./OrbitCoast";
import AuthoredOutThere from "./AuthoredOutThere";
import { useQuality } from "./Quality";
import TrailCamp from "./TrailCamp";
import CampClearing from "./CampClearing";
import { outThereCamp, outThereStop } from "../../lib/out-there-site.mjs";
import { campsite } from "../../lib/valley-layout.mjs";
const level = () => 0;
export default function OutThereRegion({
  animate,
  detailed,
  cableForest = false,
  overview = false,
  foundryBackdrop = false,
  pierBackdrop = false,
  galleryBackdrop = false,
  night,
  stop,
  onJournalOpen, onFieldCamera, plateExposed, lodgeProof = false, onLodgePrint,
  wind,
}) {
  const { tier } = useQuality();
  const camp = outThereCamp;
  const [groveReady, setGroveReady] = useState(false);
  const wideGrove = stop === "island-overview";
  const pressBackdrop = stop === "fern-press";
  const visitGrove = detailed && Boolean(stop) && !cableForest && !pierBackdrop && stop !== "island-overview";
  return (
    <group name="OutThereDistrict">
      {overview ? <OrbitCoast district="trail" night={night}/> : <AuthoredOutThere
        showWindfall={detailed && !cableForest && !pierBackdrop && stop !== "island-overview"}
        onVisitWindfall={onFieldCamera}
        cableForest={cableForest}
        foundryBackdrop={foundryBackdrop}
        pierBackdrop={pierBackdrop}
        showResidents={!overview && !galleryBackdrop}
        groveReplacesTrees={(visitGrove || wideGrove) && groveReady}
        embedded
        forestOverview={pierBackdrop}
        paintCliff={Boolean(stop)}
        animate={animate}
        night={night}
        focus={stop === "arrival" || stop === "island-overview" ? null : outThereStop(stop)?.target || null}
        onJournalOpen={onJournalOpen}
        wind={wind}
        reflectLake={stop==="lake"}
      />}
      {!overview && <Suspense fallback={null}><SharedIslandAsset source={graniteShore} night={night}/></Suspense>}
      {wideGrove && <Suspense fallback={null}><DistantGrove onReady={setGroveReady} castShadows/></Suspense>}
      {visitGrove && <Suspense fallback={null}><WoodlandFieldworks stop={stop} onVisit={onFieldCamera}/></Suspense>}
      {visitGrove && <Suspense fallback={null}>{pressBackdrop
        ? <DistantGrove onReady={setGroveReady} castShadows showUnderstory onVisit={onFieldCamera}/>
        : <FieldworkCanopy onReady={setGroveReady} onVisit={onFieldCamera}/>}</Suspense>}
      {detailed && !cableForest && <Suspense fallback={null}>
        <SurveyLodge stop={stop} proof={lodgeProof} animate={animate} onVisit={onFieldCamera} onPrint={onLodgePrint}/>
      </Suspense>}
      {detailed && !cableForest && <Suspense fallback={null}><ShoreFieldCamera stop={stop} exposed={plateExposed} onVisit={onFieldCamera} /></Suspense>}
      <group visible={!galleryBackdrop}>
        <CampClearing />
        <group position={[camp.x - campsite.x, camp.y, camp.z - campsite.z]}>
          <Suspense fallback={null}>
            <TrailCamp
              campOnly
              ground={level}
              {...{ animate, night, detailed }}
            />
          </Suspense>
        </group>
      </group>
    </group>
  );
}
