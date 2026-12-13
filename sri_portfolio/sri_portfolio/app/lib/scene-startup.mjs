import {studioFronts} from "./foundry-studio-fronts.mjs";
import {quaySubjects} from "./foundry-sample-quay.mjs";
import {transitMarker} from "./shared-improvement-visits.mjs";
import {foundryStudyByStop} from "./foundry-improvements.mjs";
import { residentVisits } from "./resident-visits.mjs";
import {waterfrontSelection,waterfrontFor} from "./waterfront-workshops.mjs";
import { woodlandViews } from "./out-there-fieldworks.mjs";
import { exposureFrameReady } from "./out-there-photo.mjs";
import { streetStop } from "./street-view.mjs";

// The last timber tread faces the receiving shore while the URL still
// belongs to Out There. Mount both shores before waiting on that view.
export function entranceDistricts(world, stop) {
  if (world === "entertainment" || (world === "court" && ["arrival","pier-overlook","scenery-loft","roam:cinema-quay"].includes(stop))) return ["court", "entertainment"];
  if (world === "trail") {
    const step = streetStop(world, stop);
    if (step?.boardwalkDestination) return [world, step.boardwalkDestination];
  }
  return [world];
}

// Three initial frames are not readiness: nested Suspense assets and the first
// environment map can arrive later and invalidate already-compiled materials.
// Wait for a short quiet run after those dependencies are present. The bounded
// settling window also lets a slow GPU enter instead of waiting forever for 60fps.
export function sampleSceneStartup(
  previous,
  { now, pending, surface, lighting },
) {
  if (pending || !surface || !lighting)
    return { started: now, quiet: now, previous: now, frames: 0, ready: false };
  const state = previous || {
    started: now,
    quiet: now,
    previous: now,
    frames: 0,
  };
  const quiet = now - state.previous > 120 ? now : state.quiet;
  const frames = state.frames + 1;
  return {
    started: state.started,
    quiet,
    previous: now,
    frames,
    ready: frames >= 3 && (now - quiet >= 500 || now - state.started >= 3000),
  };
}

// Inspect the main camera's preceding Three render list. A mounted GLB can
// still be waiting for its first render; scenery from a neighbor cannot pass.
export function destinationFramePainted(world, stop, renderList, districts) {
  const lists = [renderList.opaque, renderList.transmissive, renderList.transparent];
  const submitted = (predicate) => lists.some(list => list.some(({object}) => {
    for (let node=object; node; node=node.parent) if (predicate(node)) return true;
    return false;
  }));
  if (world === "planet") return lists.some(list => list.length);
  if (transitMarker[stop]) return submitted(node=>node.name===transitMarker[stop]);
  const worker = residentVisits[stop];
  if (worker?.world===world) return submitted(node=>node.name===(worker.paintedPart || "Costume")+"_"+worker.district+"-"+String(worker.number).padStart(2,"0"));
  const quay = waterfrontSelection(world,stop)?.site || (stop==="roam:waterfront" && waterfrontFor(world));
  if (quay) return submitted(node=>node.name==="Workshops_"+quay.district);
  const step = streetStop(world, stop);
  if (step?.boardwalkDestination && (step.atLanding || stop === "boardwalk-landing")) {
    const receiving = districts[step.boardwalkDestination];
    const rootName = step.boardwalkDestination === "projects" ? "Made_CampusRoot" : "FieldnotesCoast_Root";
    const shore = receiving?.getObjectByName(rootName);
    return Boolean(shore && submitted(node => node === shore));
  }
  // Walkways submits the continuous walking surface for all four crossings
  // as one mesh. Midspan cameras can face entirely away from the source island.
  if (step?.crossing) return submitted(node => {
    const attributes = node.geometry?.attributes;
    return Boolean(attributes?.deckLane && attributes.deckFinish);
  });
  const district = districts[world];
  if (!district) return false;
  if (world === "studio" && stop === "ferry-deck") {
    return Boolean(district.getObjectByName("Home_LandformRoot")) && submitted(node => node.name === "Ferry_Root");
  }
  if (world === "studio" && stop === "pilot-launch") {
    // Depending on the vessel's heading, either side of the bay can be behind the pilot.
    return Boolean(district.getObjectByName("Home_LandformRoot"))
      && submitted(node => node.name === "HarborLaunch_Root");
  }
  if (world === "studio") {
    const ground=district.getObjectByName("Home_LandformRoot");
    const buildings=district.getObjectByName("HomeArchitecture_Root");
    if (stop === "winding-house") return Boolean(ground && buildings)
      && submitted(node => node.name === "Ridge_Headwheel") && submitted(node => node.name === "Ridge_Inspection_Cage");
    if (!ground || !buildings || !submitted(node => node === ground || node === buildings)) return false;
    if (stop === "quay-studio") return submitted(node => node.name === "Rowhouse_07_Root");
    if (stop === "print-window") return submitted(node => node.name === "Home_Printmaker_WorkingProof")
      && submitted(node => node.name === "Home_ReadyPickupPrint");
    if (stop === "dispatch") return submitted(node => node.name === "Dispatch_DockAgent") && submitted(node => node.name === "Dispatch_PrintBag");
    if (stop === "summit-door") return submitted(node => node.name === "Summit_Structure") && submitted(node => node.name === "House_CopperPrintPorch");
    return stop !== "cable-car" || submitted(node => node.name === "Gondola_Root");
  }
  if (world === "trail") {
    if (["photo-wide", "photo-detail", "plate-wide", "plate-detail"].includes(stop)) return exposureFrameReady(renderList);
    if (stop === "island-overview") return submitted(node=>node.name==="Intertidal_FracturedGranite")
      && submitted(node=>node.name==="OutThere_ShoreGrove");
    if (stop === "granite-ridge") return submitted(node=>node.name==="Upland_GraniteLedges");
    if (stop === "granite-shore") return submitted(node=>node.name==="Intertidal_FracturedGranite");
    if (stop === "fern-press") return submitted(node => node.name === "Lodge_PressHandle")
      && submitted(node => node.name === "Lodge_PressAndDryingRack");
    if (stop === "survey-lodge") return submitted(node => node.name === "Lodge_Shelter")
      && submitted(node => node.name === "Lodge_PressAndDryingRack");
    if (stop === "redwood-grove" || stop === "redwood-bough" || stop === "redwood-roots") return submitted(node => node.name === "Woodland_Grove");
    if (Object.hasOwn(woodlandViews,stop)) return submitted(node => node.name === woodlandViews[stop].marker);
    if (stop === "nurse-log") return submitted(node => node.name === "Trail_NurseLog");
    return submitted(node => Boolean(node.userData?.islandFeature));
  }
  if (world === "future" && ["arrival","garden-overview","wet-room"].includes(stop))
    return submitted(node => node.name === "PaperMill_House") && submitted(node => node.name === "PaperMill_NorthGlazing");
  if (world === "future" && stop === "paper-mill")
    return submitted(node => node.name === "PaperMill_House") && submitted(node => node.name === "PaperMill_MouldAndHands");
  if (world === "entertainment" && stop === "scenery-shop")
    return submitted(node => node.name === "Scenery_House");
  if (world === "entertainment" && stop === "record-archive")
    return submitted(node => node.name === "Listening_ArchiveStairAndCabinetry");
  if (world === "entertainment" && stop === "scenery-press")
    return submitted(node => node.name === "Scenery_House") && submitted(node => node.name === "Scenery_SqueegeeAndHands");
  if (world === "future" && stop === "field-album")
    return submitted(n => n.name === "FieldAlbum_MountedLeaf") && submitted(n => n.name === "FieldAlbum_WoodcutLeaf");
  if (world === "projects" && studioFronts[stop]) return submitted(node=>node.name===studioFronts[stop].mesh);
  if (world === "projects" && quaySubjects[stop]) return submitted(node => node.name === quaySubjects[stop].mesh);
  if (world === "projects" && foundryStudyByStop[stop]) return submitted(node=>node.name===foundryStudyByStop[stop].mesh);
  if (world === "projects" && stop === "sample-quay")
    return submitted(node => node.name === "FS09_ReceivingWarehouseAndNorthApron");
  if (world === "projects" && (stop === "optics-counter" || stop === "optics-seated"))
    return submitted(node => node.name === "FS39_IndexedBrassAlignmentRing");
  if (world === "projects" && stop === "sample-launch")
    return submitted(node => node.name === "FS18_SpecimenLaunchHull");
  if (world === "projects" && stop === "bridge-bearing") return submitted(node=>node.name==="Landing_BridgePlateGirders");
  if (world === "projects" && stop === "water-landing")
    return submitted(node=>node.name==="Landing_CastBittsAndSteelwork") && submitted(node=>node.name==="EastHallBuilding");
  if (world === "projects" && (stop === "calibration-hall" || stop === "calibration-bench" || stop === "gauge-room" || stop === "calibration-glaze"))
    return submitted(node=>node.name==="EastHallBuilding");
  if (world === "projects" && stop === "signal-yard")
    return submitted(n => n.name === "ProjectExchange_Structure");
  if (world === "entertainment" && stop === "ticket-cart")
    return submitted(n => n.name === "Ticket_Seller") && submitted(n => n.name === "Ticket_CarriageAndApron");
  if (world === "future" && stop === "broadside")
    return submitted(node => node.name === "Fieldnotes_PrintedBroadside" && node.material?.map?.userData?.printReady) && submitted(node => node.name === "Fieldnotes_ProofCrank");
  if (world === "court" && ["tidal-cove","cove-kayak"].includes(stop))
    return submitted(node => node.name === "AfterHours_MooredTouringKayak") && submitted(node => node.name === "AfterHours_ContinuousCoast");
  if (world === "court" && stop === "scenery-loft") return submitted(node=>node.name==="SceneDock_PaintedDrop");
  if (world === "court" && stop === "quay-edge") return submitted(node=>node.name==="Quay_RailsAndDrain");
  if (world === "court" && stop === "pier-overlook")
    return submitted(node => node.name === "AfterHours_ContinuousCoast")
      && submitted(node => node.name === "Cinema_Proscenium")
      && submitted(node => node.name === "Scenery_StreetRoof" || node.name === "Scenery_House");
  if (world === "court" && stop === "arrival")
    return Boolean(district.getObjectByName("AfterHours_CoastRoot") &&
      submitted(node => node.name === "Cinema_Proscenium"));
  if (world === "entertainment" && stop === "winding-room")
    return submitted(node=>node.name==="Cinema_WindingTakeup") && submitted(node=>node.name==="Cinema_RewindFurniture");
  if (world === "entertainment" && stop === "cinema")
    return submitted(node => node.name === "Cinema_Proscenium");
  if (world === "entertainment" && stop === "projector")
    return submitted(node => node.name === "Cinema_Projectionist") &&
      submitted(node => node.name === "Cinema_FeedCrank");
  if (world === "entertainment" && stop === "rowing-gallery")
    return submitted(node => node.name === "BoatClub_QuayAndBoatHouse");
  if (world === "entertainment" && stop === "rowing-float")
    return submitted(node => node.name === "BoatClub_Rower") &&
      submitted(node => node.name === "BoatClub_SweepBlade");
  if (world === "projects" && stop === "workbench-folio")
    return Boolean(district.getObjectByName("Made_CampusRoot")) &&
      submitted(node=>node.name==="Workbench_PrintedLeaf_left") &&
      submitted(node=>node.name==="Workbench_PrintedLeaf_right");
  if (world === "projects" && (stop === "arrival" || stop === "run-floor")) {
    const campus=district.getObjectByName("Made_CampusRoot");
    return Boolean(campus && submitted(node=>node===campus)
      && submitted(node=>node.name==="GaugeHall_Structure")
      && submitted(node=>node.name==="GaugeHall_Specimen" || node.name==="GaugeHall_Bogie"));
  }
  if (world === "projects" && ["hackathons","hall-shore","prototype-bench"].includes(stop)) {
    const shell=submitted(node=>node.name==="Made_Hall_Architecture");
    return shell && (stop!=="prototype-bench" || submitted(node=>node.name==="Made_Hall_TerrainModel"));
  }
  if (world === "projects" && step?.group === "workshop-lane")
    return submitted(node=>node.name==="Made_WorkshopArcade") && submitted(node=>node.name==="Workshop_Instructor");
  if (world === "projects" && stop === "foundry-overlook") {
    const full = district.getObjectByName("Made_CampusRoot");
    const panorama = district.getObjectByName("Made_CampusPanorama");
    return submitted(node => node === full || node === panorama) &&
      submitted(node=>node.name==="GaugeHall_CanopyAndGauge" || node.name==="GaugeHall_Structure");
  }
  const required = {
    projects: "Made_CampusRoot", court: "AfterHours_CoastRoot", future: "FieldnotesCoast_Root",
  }[world];
  if (required && !district.getObjectByName(required)) return false;
  if (world === "entertainment" && !districts.court?.getObjectByName("AfterHours_CoastRoot")) return false;
  return submitted(node => node === district);
}
