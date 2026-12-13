import { shopPoint, waterfronts, waterfrontNumber } from "./waterfront-workshops.mjs";
import { projectExchange } from "./foundry-project-exchange.mjs";
import { surveyLodge } from "./out-there-survey-lodge.mjs";
import { quayCrewPlacements } from "./foundry-sample-quay.mjs";
import fittingAnchors from "./foundry-fitting-anchors.json" with {type:"json"};
import papermaker from "./fieldnotes-papermaker.json" with {type:"json"};
import { paperMill } from "./paper-maker-site.mjs";

function point(origin, yaw, [x,y,z]) {
  const c=Math.cos(yaw), s=Math.sin(yaw);
  return [origin[0]+c*x+s*z,origin[1]+y,origin[2]-s*x+c*z];
}

// Feet are the actual origins of the dressed workers, in the coordinates of
// their workshop. Cameras and mesh placements share these measured transforms.
export const residentVisits = {
  "meet-calibrator": {
    id:"meet-calibrator", world:"projects", district:"foundry", number:10, label:"Meet the calibrator",
    workshop:"signal-yard", back:"Back to the exchange", site:projectExchange.center, siteYaw:projectExchange.yaw,
    feet:[.63,3.14,-.44], facing:-1.18, eye:[.22,1.64,1.72], target:[0,1.38,.07],
  },
  "meet-ranger": {
    id:"meet-ranger", world:"trail", district:"out-there", number:11, label:"Meet the ranger",
    workshop:"survey-lodge", back:"Back to the lodge", site:surveyLodge.position, siteYaw:surveyLodge.yaw,
    feet:[-1.42,0,.03], facing:1.13, eye:[-.74,1.72,1.45], target:[0,1.35,.06],
  },
  "meet-papermaker": {
    id:"meet-papermaker", world:"future", district:"fieldnotes", number:10, label:"Meet the papermaker",
    workshop:"paper-mill", back:"Back to the paper studio", site:paperMill.position, siteYaw:paperMill.yaw,
    feet:papermaker.feet, facing:papermaker.facing, eye:[.21,1.52,1.48], target:[0,1.34,.112],
  },
};
// These positions were sampled over the full standing footprint. The three
// waterfront casts use the same shop transforms as their doors and tools.
const bayCrew=[
  ["home",2,6,"noodle-cook","noodle cook"],["home",3,2,"film-photographer","film photographer"],
  ["home",4,1,"bike-mechanic","bike mechanic"],["after-hours",2,0,"skate-instructor","skate instructor"],
  ["after-hours",3,4,"sound-engineer","sound engineer"],["after-hours",4,7,"weekend-rower","weekend rower"],
  ["fieldnotes",2,3,"editorial-photographer","editorial photographer"],["fieldnotes",3,4,"illustrator","illustrator"],
  ["fieldnotes",4,6,"book-designer","book designer"],
];
const additions=bayCrew.map(([district,number,bay,slug,title])=>{
  const site=waterfronts.find(row=>row.district===district);
  const x=district==="home" && number===3 ? 2.10 : -2.10;
  const y={home:.0283,"after-hours":.0126,fieldnotes:.0163}[district];
  return {id:"meet-"+slug,label:"Meet the "+title,district,world:site.region,number,back:"Back to "+site.shops[bay],
    workshop:waterfrontNumber(site,bay+2),site:site.origin,siteYaw:site.yaw,
    feet:shopPoint(bay,x,y,district==="fieldnotes"&&number===4?.93:.73),facing:bay%2?Math.PI:0};
});
const localCrew=[
  ["foundry","projects",2,"fabricator","fabricator","gitcue","GitCue", [4.943,2.394,-18.726],1.65],
  ["foundry","projects",3,"systems-engineer","systems engineer","csdna","csDNA",[28,2.394,7.6],.82],
  ["foundry","projects",4,"finisher","finishing technician","mesa","Mesa",[21.343,2.394,-10.566],1.30],
  ["out-there","trail",2,"birdwatcher","birdwatcher","camera-blind","the bird blind",[-21.44,3.94,34.37],.78],
  ["out-there","trail",3,"botanist","botanist","creek-survey","the creek gauge",[-3.95,4.15,34.00],2.56],
  ["out-there","trail",4,"paddler","paddler","field-jetty","the jetty",[-28.83,4.39,24.43],1.87],
];
for (const [district,world,number,slug,title,workshop,host,feet,facing] of localCrew)
  additions.push({id:"meet-"+slug,label:"Meet the "+title,district,world,number,back:"Back to "+host,
    workshop,site:[0,0,0],siteYaw:0,feet,facing});
// The ferry hull and landing use independent local coordinates. The officer
// follows the working vessel. The passenger waits on the shore-side planks.
export const deckOfficer={
  id:"meet-deck-officer",world:"studio",district:"shared",number:1,label:"Meet the deck officer",workshop:"ferry-deck",
  back:"Back to the ferry deck",site:[0,0,0],siteYaw:0,feet:[.56,.836,-4.255],facing:-2.84,
  eye:[.18,1.65,1.66],target:[0,1.25,.08],moving:true,
};
additions.push({id:"meet-ferry-passenger",world:"studio",district:"shared",number:2,label:"Meet the ferry passenger",
  workshop:"radar",back:"Back to pier radar",site:[0,0,0],siteYaw:0,feet:[7.60,1.364,69.60],facing:.15});
residentVisits[deckOfficer.id]=deckOfficer;
export const additionalCrew=additions.map(visit=>({...visit,eye:[.26,1.60,1.77],target:[0,1.22,.07]}));
for(const visit of additionalCrew)residentVisits[visit.id]=visit;
const quayWorkers=quayCrewPlacements.map(worker=>({...worker,world:"projects",district:"foundry",
  workshop:"sample-quay",back:"Back to the sample quay",renderAt:"sample-quay",site:[0,0,0],siteYaw:0,
  eye:worker.number===14 ? [-.93,1.48,1.18] : [0,1.48,worker.number===17?.89:1.50],
  fov:worker.number===17?61:49,target:[0,1.32,.09]}));
const fittings=[
  [5,"pleated-smock","Split-back pleat",[.16,.10,-.92]],
  [6,"folding-glasses","Folding lab glasses",[-.10,-.035,.45]],
  [7,"woven-wristband","Woven wristband",[.35,.16,.34]],
  [8,"reinforced-cuff","Reinforced cuff",[-.35,.13,.33]],
];
export const foundryFittingStops=Object.fromEntries(fittings.map(([n,id])=>[n,id]));
export const foundryWardrobe=[residentVisits["meet-calibrator"],...quayWorkers,...fittings.map(([number,id,label,offset])=>{
  const wearer=number===5 ? quayWorkers.find(worker=>worker.number===15) : residentVisits["meet-calibrator"];
  const target=fittingAnchors[number];
  return {...wearer,id,label,renderAt:wearer.workshop,target,eye:target.map((v,i)=>v+offset[i]),fov:number===5?42:32,
    paintedPart:number>=7?"Forearms":"Costume"};
})];
for(const worker of foundryWardrobe)residentVisits[worker.id]=worker;
export function crewAtWorkshop(world,stop) {return [deckOfficer,...additionalCrew].find(person=>person.world===world && person.workshop===stop);}
export function crewHost(world,stop) {
  const person=residentVisits[stop];
  if(person?.world===world && person.renderAt)return person.renderAt;
  return person?.district!=="shared" && person?.number<=4 && person.world===world ? person.workshop : stop;
}
// Street and studio portraits look back into a single building. Keep enough
// depth for the rear wall and workbench; the outdoor trail needs its horizon.
export function residentInteriorDepth(world,stop) {
  const visit=residentVisits[stop];
  if (visit?.world===world && world!=="trail" && visit.district!=="shared") return 16;
  if (world==="studio" && stop==="lantern-row-13" || world==="entertainment" && stop==="b-side-pier-11") return 16;
  return null;
}
export function residentCamera(world, stop, portrait) {
  const visit=residentVisits[stop];
  if (!visit || visit.world!==world) return null;
  const at=offset=>point(visit.site,visit.siteYaw,point(visit.feet,visit.facing,offset));
  return {position:at(visit.eye),target:at(visit.target),fov:(visit.fov ?? 44)+(portrait?12:0)};
}
export function residentStop(id) {
  const visit=residentVisits[id];
  return { id, label:visit.label, ...residentCamera(visit.world,id,false), portrait:residentCamera(visit.world,id,true), compact:true, promoted:false };
}
