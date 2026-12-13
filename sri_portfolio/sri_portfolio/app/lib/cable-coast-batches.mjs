import { batchHomeOaks, batchStaticMeshes } from "./home-oak-batches.mjs";

// Only static, opaque meshes with the shared vertex palette enter these batches.
// Leave the independently styled pavement, lamp lenses, occlusion and plant LODs alone.
// The ferry pier carries its own transit-deck shader. Mixing it into an
// access batch prevents every plain-material mesh in its quadrant from merging.
const homeAccess = /^(?:Rowhouse_\d+_WalkToStoop|Home_(?:BackAlley|Summit(?:Trail|DoorWalk)|PhotoCounterApron|WestAlleyRamp(?:_RetainingEdge)?|DockApproach(?:_RetainingEdge)?|East(?:LandingWalk|AlleyRamp)(?:_RetainingEdge)?|HarborPromenade_RetainingEdge|Harbor(?:SeawallCopingAndRail|DressedStone|ShelterAndMoorings)|WaterfrontBenches))$/;
export function batchCableHomeCoast(root) {
  return [...batchHomeOaks(root), ...batchStaticMeshes(root, homeAccess, "Home_PanoramaAccess")];
}

const courtCoast = /^AfterHours_(?:WestLandingLamps|WestBridgeLandingDeck|Spectator(?:Seats|Approach)|KayakJetty|TwoKayaksOnRack|Cove(?:Approach|StairRails|StairTreads)|CourtHedge_.*|Palm_FoldedCrowns|Garden_(?:FoldedLeaves|Flowers|Stems|Grasses|LanternFrames)|AgaveBeds|Pavilion_(?:MullionsAndEave|DeckAndSkirt)|CourtsToLawn|PromenadePullout|LawnReturn|TailRidgePath|TipDeck(?:_BenchSlats)?)$/;
export function batchCableCourtCoast(root) {
  return batchStaticMeshes(root, courtCoast, "AfterHours_PanoramaCoast");
}
