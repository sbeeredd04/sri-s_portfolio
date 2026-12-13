import loft from "./scenery-loft.json" with {type:"json"};
import site from "./cinema-quay-site.json" with {type:"json"};

export const cinemaQuay=site;

function sectionAt(x){
  const row=site.sections.findIndex(s=>s[0]>=x);
  const i=row<0?site.sections.length-1:Math.max(1,row);
  const [xa,ia,ea]=site.sections[i-1], [xb,ib,eb]=site.sections[i];
  const t=(x-xa)/(xb-xa);
  return [ia+(ib-ia)*t,ea+(eb-ea)*t-site.edgeWidth];
}

export function quayFloor(x,z){
  const [inside,outside]=sectionAt(x);
  const crossfall=Math.max(0,Math.min(1,(z-inside)/(outside-inside)));
  return [x,site.innerTop+crossfall*(site.outerTop-site.innerTop),z];
}

const centerAt=x=>{const [a,b]=sectionAt(x);return quayFloor(x,(a+b)/2);};
const accesses=site.connections.map(([a,b,z])=>{
  const x=(a+b)/2;
  return [[x,2.828,z],quayFloor(x,sectionAt(x)[0]),centerAt(x)];
});
const along=[-12.8,...site.sections.slice(1,-1).map(section=>section[0]),18.76,
  loft.doorX,...accesses.map(points=>points[0][0])].sort((a,b)=>a-b);
const terraceZ=(loft.plan[3]+loft.terrace.forecourtEnd)/2;
const loftLevel=z=>loft.floor+(site.innerTop-loft.floor)*(z-loft.plan[3])/(loft.quayJoin-loft.plan[3]);
const toTerrace=[loft.doorX,loftLevel(terraceZ),terraceZ];
export const quayWalks=[
  along.map(centerAt),...accesses,
  [centerAt(loft.doorX),[loft.doorX,site.innerTop,loft.quayJoin],toTerrace,[loft.doorX,loft.floor,loft.plan[3]]],
  [toTerrace,[loft.terrace.turnX,loftLevel(terraceZ),terraceZ],
    [loft.terrace.turnX,loftLevel(loft.terrace.end-.5),loft.terrace.end-.5]],
  // Carry the new route across the small joins onto each existing promenade.
  [accesses[0][0],[accesses[0][0][0],2.825,49.0]],
  [accesses[1][0],[accesses[1][0][0],2.826,49.78]],
];
export const quayWalkStart=[centerAt(14.6),centerAt(11.8)];
const eye=(x,z)=>{const p=quayFloor(x,z);p[1]+=1.68-2.8;return p;};
export const quayArrival={
  position:eye(18.0,56.87), target:[4.5,3.25,44.8], fov:65,
  portrait:{position:eye(15.65,57.70),target:[1.25,5.35,41.01],fov:94},
};

export const quayRailLights=site.railLenses.map(x=>[
  x,site.outerTop+.8135,sectionAt(x)[1]+site.edgeWidth-.373
]);

const bittX=cinemaQuay.railLenses.at(-1);
const bittFace=sectionAt(bittX)[1]+site.edgeWidth;
const bittAt=[bittX,site.outerTop+.32-2.8,bittFace-.08];
export const quayEdgeView={
  position:eye(bittX-1.95,bittFace-2.615),target:bittAt,fov:49,
  portrait:{position:eye(bittX-1.45,bittFace-2.865),target:bittAt,fov:62},
};
