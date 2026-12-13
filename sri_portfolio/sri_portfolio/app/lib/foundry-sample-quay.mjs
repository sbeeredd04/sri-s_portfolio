import {studioFronts,studioPlateStops} from "./foundry-studio-fronts.mjs";
import layout from "./foundry-sample-quay-layout.json" with { type: "json" };

import {foundryStudies} from "./foundry-improvements.mjs";
export const sampleQuay = layout;
// Quay-local metres, matching the editable Blender scene (x, up, seaward).
// Eye and sight point are independent so near tools keep their physical size.
const quayPoint = point => point.map((v,i) => v + layout.center[i]);
const views = [
  [9,"receiving-warehouse","Receiving warehouse","FS09_RidgeAndSheaveHouse",[-17.2,1.95,5.45],[-3.25,3.31,-2.22],53,[-20.6,1.97,5.6],65],
  [19,"diffraction-box","Diffraction lightbox","FS19_HingedDiffractionLightbox",[.38,1.65,.34],[.09,1.11,-1.08],43,[.61,1.75,.86],65],
  [20,"portable-signal-gate","Portable signal gate","FS20_PortableSignalGate",[7.17,1.41,1.01],[6.69,.94,-1.50],47,[7.32,1.48,2.27],69],
  [21,"branching-table","Branching drawing table","FS21_LaminatedBranchingTable",[-6.19,1.64,.51],[-6.78,.86,-1.64],45,[-6.1,1.76,2.25],68],
  [22,"split-light-desk","Split-light proof desk","FS22_SplitLightDocumentTable",[2.91,1.62,.32],[2.65,1.06,-.86],46,[3.13,1.72,.90],64],
  [23,"berth-hoist","Specimen hoist","FS23_LiftingSampleCarrier",[8.40,1.66,-4.88],[0,1.74,-6.92],41,[9.28,1.69,-4.69],61],
  [29,"ceramic-promenade","Ceramic promenade","FS29_InlaidEntryCourse",[-8.58,1.25,3.08],[-9,.015,2.14],48,[-8.46,1.49,3.23],58],
  [30,"basalt-service-strip","Basalt service strip","FS30_BasaltServiceStrip",[-9.49,1.18,-3.10],[-9.23,.009,-4.12],45,[-9.54,1.38,-2.94],59],
  [31,"fired-ceramic-sill","Fired ceramic sill","FS31_FiredCeramicWindowSill",[-.47,.43,-.06],[-.32,.34,-.69],42,[-.52,.46,.15],52],
  [32,"anodized-louvers","Brushed cobalt louvers","FS26_BlueLouverBreakBay",[-7.64,2.25,1.23],[-7.52,3.54,-.08],48,[-7.69,2.15,1.59],61],
  [33,"ripple-glass","Rippled optical glass","FS33_DiffractionPlateFacets",[.24,1.48,-.18],[.08,1.23,-1.28],39,[.32,1.59,.05],54],
  [34,"rubber-runner","Rubber instrument mat","FS34_RubberBenchMats",[-.90,.69,-2.59],[-.67,.038,-1.90],45,[-.96,.83,-2.69],59],
  [35,"specimen-cradle","Specimen cradle","FS35_AdjustableSpecimenCradle",[.97,1.33,.23],[1.43,1.09,-.59],51,[.81,1.47,1.25],66],
  [36,"pivot-shade","Pivoting task light","FS36_PivotingCobaltTaskLight",[-.52,1.56,.19],[-.13,1.49,-1.11],40,[-.55,1.59,.56],55],
  [37,"sample-trolley","Courier’s sample trolley","FS37_CoveredSampleTrolleyAndCasters",[-3.32,1.26,.94],[-3.89,.65,-.87],50,[-3.16,1.41,2.12],69],
  [38,"porcelain-latch","Porcelain lever and latch","FS38_PorcelainLeverAndKeep",[3.83,1.22,-.05],[3.60,1.04,-.61],40,[3.90,1.27,.44],58],
  [39,"alignment-ring","Indexed alignment ring","FS39_IndexedBrassAlignmentRing",[1.68,1.57,.11],[1.45,1.40,-.63],40,[1.78,1.62,.77],58],
  [40,"inspection-window","Public inspection window","FS40_CeramicWitnessPort",[5.15,1.41,1.54],[4.20,1.17,-.91],49,[4.97,1.49,2.19],65],
];
const settings=[
  [26,"louver-break-bay","Under the break-bay louvers","FS26_BlueLouverBreakBay",[-1.70,1.48,1.23],[-6.22,2.05,-1.54],56,[-.55,1.52,1.74],73],
  [27,"occupied-window-row","The occupied studio windows","FS27_QuayPendantDiffusers",[-9.83,1.59,2.55],[-2.61,2.12,-1.46],53,[-10.03,1.60,2.79],71],
  [28,"service-apron","Rear service apron","FS09_ReceivingWarehouseAndNorthApron",[8.70,1.70,-4.87],[1.09,1.75,-4.95],57,[8.90,1.74,-4.89],73],
  [17,"shift-handover","Sample handover","FS37_CoveredSampleTrolleyAndCasters",[-2.20,1.44,.23],[-4.10,1.08,-1.60],50,[-1.68,1.48,.53],65],
  [20,"proof-comparison","At the proof table","FS22_SplitLightDocumentTable",[3.70,1.53,-.17],[2.52,1.30,-1.85],54,[4.01,1.60,.22],69],
];
const finishes=[
  [21,"lapped-jamb","Lapped ceramic jamb","FS09_LappedCeramicJamb",[-10.88,1.35,-.04],[-10.43,1.26,-.68],41,[-10.98,1.43,.15],54],
  [22,"brushed-jaws","Brushed aluminum jaws","FS35_AdjustableSpecimenCradle",[1.80,1.39,-.02],[1.75,1.15,-.62],39,[1.89,1.46,.16],52],
  [23,"graphite-plinth","Recessed plinth fasteners","FS35_AdjustableSpecimenCradle",[2.28,1.33,-.02],[2.06,.924,-.40],37,[2.35,1.41,.09],51],
  [24,"laboratory-floor","Laboratory floor finish","Optics_CleanFloor",[.82,1.11,-3.38],[1.06,.017,-2.94],44,[.75,1.32,-3.46],58],
  [25,"speckled-worktop","Anti-static worktop","FS40_SeatedHeightInspectionCounter",[2.22,1.43,.18],[2.42,.835,-.56],42,[2.14,1.56,.37],56],
  [26,"tactile-approach","Tactile approach bars","Quay_TactileApproach",[-8.54,1.08,3.62],[-9,.027,2.88],44,[-8.40,1.34,3.83],57],
];
export const quayFinishStops=Object.fromEntries(finishes.map(([plate,id])=>[plate,id]));
export const quaySubjects = Object.fromEntries([...views,...finishes,...settings].map(([plate,id,label,mesh,eye,aim,fov,phoneEye,phoneFov]) => {
  const target=quayPoint(aim);
  return [id,{id,plate,label,mesh,finish:quayFinishStops[plate]===id,setting:settings.some(row=>row[1]===id),position:quayPoint(eye),target,fov,
    portrait:{position:quayPoint(phoneEye || eye),target,fov:phoneFov || fov+16}}];
}));
export const foundryQuayStops = {
  ...quaySubjects,
  ...Object.fromEntries(foundryStudies.map(s=>[s.id,s.view])),
  "sample-quay": layout.street,
  "optics-counter": layout.counter,
  "sample-launch": layout.berth,
  "optics-seated": layout.seated,
};

const frontageStops = new Set([
  "aether", "aether-monitor", "quay-aether-door", "agentex", "agentex-entrance",
  "gitcue", "mesa", "csdna", "soda", "signal-yard",
]);
export function visitsSampleQuay(stop) {
  return Object.hasOwn(foundryQuayStops,stop) || Boolean(stop?.startsWith("roam"));
}
export function seesDetailedQuay(stop) {
  return visitsSampleQuay(stop) || frontageStops.has(stop) || Object.hasOwn(studioFronts,stop);
}

// Positions in Foundry coordinates, with the front of each resident facing +Z.
// Clear routes use the measured soles, shoulders, and carried implements.
export const foundryResidents = [
  [11,[11.18,2.219,-45.25],.28],   // courier behind the hooded sample trolley
  [12,[17.12,2.219,-45.30],-.22],   // optical technician at the inspection bench
  [13,[19.62,2.219,-45.62],-.57],  // public calibration lesson in the next bay
  [14,[10.03,2.219,-45.43],.97],   // preparator assisting at the trolley
  [15,[8.60,2.219,-45.93],.13],    // comparing profiles behind the branching table
  [16,[18.18,2.219,-45.62],-.63],  // witness at the second workstation
  [17,[21.87,2.219,-45.72],-.20],  // apprentice beside the mechanical gate
];

export const quayCrewNames = [
  ["sample-courier","sample courier"],["optical-technician","optical technician"],
  ["teaching-assistant","teaching assistant"],["museum-preparator","museum preparator"],
  ["interface-engineer","interface engineer"],["materials-engineer","materials engineer"],
  ["quay-apprentice","quay apprentice"],
];
export const quayCrewPlacements=foundryResidents.map(([number,feet,facing],i)=>({
  number,feet,facing,id:"meet-"+quayCrewNames[i][0],label:"Meet the "+quayCrewNames[i][1],
}));
export const foundryPlateStops = {
  1:"calibration-hall", 8:"calibration-hall", 10:"meet-calibrator", 18:"sample-launch",
  24:"foundry-overlook", 25:"calibration-bench",
  ...Object.fromEntries(quayCrewPlacements.map(worker=>[worker.number,worker.id])),
  ...Object.fromEntries(Object.values(quaySubjects).filter(s=>!s.finish && (!s.setting || s.plate>=24)).map(s=>[s.plate,s.id])), ...studioPlateStops,
};
