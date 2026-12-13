import { overlookViews } from "./out-there-overlook.mjs";
import { hasFieldProofs } from "./out-there-fieldworks-source.mjs";
import jettyPath from "./out-there-jetty-path.json" with {type:"json"};
import { outThereWalks } from "./out-there-walk-runtime.mjs";

// Each camera stands on the measured public tread, including its portrait counterpart.
const publicTread=outThereWalks.flatMap(route=>route.points);
function walkView(near, target, fov, portraitFov) {
  const point=publicTread.reduce((best,p)=>Math.hypot(p[0]-near[0],p[2]-near[1])<Math.hypot(best[0]-near[0],best[2]-near[1])?p:best);
  const position=[point[0],point[1]+1.68,point[2]];
  return {position,target,fov,portrait:{position,target,fov:portraitFov}};
}
export const woodlandProofPages={"field-proof-fern":33,"field-proof-nest":34,"field-proof-leaf":35,"field-proof-creek":36};
const proofCamera=walkView([-19.97,36.79],[-17.851,5.056,35.874],25,36);
export const woodlandViews = {
  ...overlookViews,
  ...(hasFieldProofs ? {
  "field-proof-fern":{label:"Fern cyanotype",marker:"BirdersFolioLegs",...proofCamera},
  "field-proof-nest":{label:"Nesting platform study",marker:"BirdersFolioLegs",...proofCamera},
  "field-proof-leaf":{label:"Branch and leaf study",marker:"BirdersFolioLegs",...proofCamera},
  "field-proof-creek":{label:"Creek topography",marker:"BirdersFolioLegs",...proofCamera},
  } : {}),
  "trail-botanist":{label:"The fern botanist",marker:"Costume_out-there-13",...walkView([12.01,36.74],[10.79,5.39,35.07],46,57)},
  "trail-worker":{label:"The trail worker",marker:"Costume_out-there-14",...walkView([14.87,30.08],[17.15,5.53,29.83],45,57)},
  "trail-kayaker":{label:"The survey kayaker",marker:"Costume_out-there-15",...walkView([-29.98,19.9],[-29.29,5.57,22.89],34,45)},
  "trail-observer":{label:"The bird observer",marker:"Costume_out-there-16",...walkView([-5.25,37.05],[-6.7,5.71,39.60],37,46)},
  "trail-reader":{label:"The map reader",marker:"Costume_out-there-17",...walkView([24.93,25.84],[22.96,5.61,25.83],48,57)},
  "bark-shelter": {label:"Under the curled bark",marker:"BananaSlugAndFeelers",...walkView([10.9,39.35],[14.20,3.66,40.46],18,22)},
  "forestry-carrier": {label:"The specimen carrier",marker:"Fieldwork_20_CableCarrier",...walkView([-29.25,4.7],[-26.67,6.85,6.03],30,42)},
  "sample-case": {label:"Watershed specimens",marker:"Fieldwork_22_WatershedCase",...walkView([-6.6,37.1],[-6.45,5.03,33.80],24,34)},
  "sketch-kit": {label:"The field sketch kit",marker:"Fieldwork_23_HandLensAndStool",...walkView([26.6,27.3],[23.82,5.00,27.67],31,43)},
  "storm-shelter": {label:"The survey level", marker:"Fieldwork_21_LevelAndStaff",...walkView([15.3,30.1],[16.8,5.45,33.1],49,64)},
  "shake-lodge": {label:"The split-shake lodge", marker:"Fieldwork_02_ShakeLodge",...walkView([-1.8,36.0],[-.23,5.96,40.47],55,69)},
  "camera-blind": {label:"The field camera blind", marker:"Fieldwork_03_CameraBlind",...walkView([-20.3,37.38],[-18.17,5.08,34.38],54,68)},
  "creek-survey": {label:"The creek gauge", marker:"Fieldwork_06_InletGauge",...walkView([-6.6,37.1],[-6.9,5.12,32.75],53,68)},
  "wetland-seep": {label:"At the seep", marker:"Fieldwork_40_GroundwaterSeep",...walkView([1.0,34.8],[-2.20,4.00,32.20],27,45)},
  "alder-fork": {label:"At the alder fork", marker:"Fieldwork_39_AlderFork",...walkView([-6,37.0],[-7.18,5.61,39.1],47,65)},
  "field-jetty": {label:"On the research jetty", marker:"Fieldwork_18_FrameCanoe",...walkView([jettyPath.points[0][0],jettyPath.points[0][2]],[-23.55,4.37,16.25],52,70)},
  "forestry-station": {label:"The forestry cable station", marker:"Fieldwork_07_CableHouse",...walkView([-29.2,4.48],[-25.18,6.40,5.24],57,72)},
  "ridge-shelter": {label:"The warming hut", marker:"Fieldwork_09_WarmingHut",...walkView([26.6,27.3],[23.0,5.94,29.3],57,76)},
  "redwood-grove": {label:"Redwood grove",...walkView([13.29,33.71],[7.55,5.12,40.55],58,72)},
  "redwood-roots": {label:"At the roots",...walkView([11.52,37.89],[15.35,4.20,40.75],58,66)},
  "redwood-bough": {label:"Under the boughs",...walkView([11.0,39.30],[17.20,15.06,41.78],58,64)},
};
export const woodlandPeopleStops=["trail-botanist","trail-worker","trail-kayaker","trail-observer","trail-reader"];
export const woodlandTrailStops = ["redwood-grove","storm-shelter","ridge-shelter","shake-lodge","creek-survey",
  "wetland-seep","alder-fork","camera-blind","field-jetty","stone-overlook","forestry-station"];
export const woodlandDetail = {
  "stone-overlook":{stop:"stone-overlook-rail",label:"Inspect the rail bracket"},
  "stone-overlook-rail":{stop:"stone-overlook",label:"See the whole overlook"},
  ...(hasFieldProofs ? {
  "camera-blind":{stop:"field-proof-fern",label:"Open the field folio"},
  "field-proof-fern":{stop:"field-proof-nest",label:"Turn to the nesting study"},
  "field-proof-nest":{stop:"field-proof-leaf",label:"Turn to the leaf study"},
  "field-proof-leaf":{stop:"field-proof-creek",label:"Turn to the creek map"},
  "field-proof-creek":{stop:"camera-blind",label:"Close the field folio"},
  } : {}),
  "redwood-grove":{stop:"redwood-bough",label:"Look into the crown"},
  "redwood-bough":{stop:"redwood-roots",label:"Inspect the roots"},
  "redwood-roots":{stop:"bark-shelter",label:"Look under the bark"},
  "bark-shelter":{stop:"redwood-grove",label:"See the whole redwood"},
  "forestry-station":{stop:"forestry-carrier",label:"Inspect the carrier"},
  "forestry-carrier":{stop:"forestry-station",label:"See the cable station"},
  "creek-survey":{stop:"sample-case",label:"Inspect the sample case"},
  "sample-case":{stop:"creek-survey",label:"See the gauge house"},
  "ridge-shelter":{stop:"sketch-kit",label:"Inspect the sketch kit"},
  "sketch-kit":{stop:"ridge-shelter",label:"See the warming hut"},
};
export const woodlandParent = {
  "stone-overlook-rail":"stone-overlook",
  ...Object.fromEntries(Object.keys(woodlandProofPages).map(stop=>[stop,"camera-blind"])),
  "redwood-bough":"redwood-grove","redwood-roots":"redwood-grove","bark-shelter":"redwood-grove",
  "forestry-carrier":"forestry-station","sample-case":"creek-survey","sketch-kit":"ridge-shelter",
};
export const woodlandPlateStops = {
  1:"survey-lodge", 2:"shake-lodge", 3:"camera-blind", 4:"field-jetty", 5:"storm-shelter", 6:"creek-survey",
  7:"forestry-station", 8:"field-jetty", 9:"ridge-shelter", 10:"survey-lodge", 11:"survey-lodge", 12:"field-camera",
  13:"trail-botanist", 14:"trail-worker", 15:"trail-kayaker", 16:"trail-observer", 17:"trail-reader", 18:"field-jetty",
  19:"field-camera", 20:"forestry-carrier", 21:"storm-shelter", 22:"sample-case", 23:"sketch-kit",
  24:"redwood-grove",25:"wetland-seep",26:"nurse-log",27:"photo-wide",28:"alder-fork",29:"redwood-roots",
  30:"redwood-grove",31:"redwood-roots",32:"redwood-grove",33:"wetland-seep",34:"wetland-seep",
  35:"redwood-bough",36:"redwood-roots",37:"redwood-roots",38:"nurse-log",39:"alder-fork",40:"wetland-seep",
};
export const woodlandWorkers = [
  {number:13,position:[10.79,4.11,35.07],yaw:.55},
  {number:14,position:[17.15,4.21,29.83],yaw:-1.12},
  {number:15,position:[-29.29,4.36,22.89],yaw:2.71},
  {number:16,position:[-6.70,4.31,39.60],yaw:2.48},
  {number:17,position:[22.96,4.37,25.83],yaw:1.6},
];
