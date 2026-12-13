import { Vector3 } from "three";
import silhouettes from "./island-silhouettes.json" with {type:"json"};

const views={
  studio:["overview",[.54,.49,1]],
  // Across the east quay the hall gable sits in front of the studio court.
  projects:["foundry-overlook",[1.14,.73,1],[1.25,1.07,.86]],
  // Look inland over the print shop and cinema, with the courts behind the pier.
  court:["pier-overlook",[-.55,.52,1],[-.50,.78,1]],
  // Across the southern shore in landscape. In portrait, look down from
  // the northern inlet so the Home waterfront cannot occupy the foreground.
  trail:["island-overview",[.92,.55,-.32],[-.174,1.376,-.985]],
  // From the wet-room shore the print court sits in front of the bell and the long pier.
  future:["garden-overview",[-.42,.77,-1],[-.38,.98,-1]],
};

export function isIslandOverview(world,stop) {
  return views[world]?.[0] === stop;
}

// Find the nearest camera whose perspective frustum contains the entire surveyed
// coastline, canopy and roofline. Centre that frustum in the unobstructed UI area.
export function islandOverviewFrame(world, stop, width, height) {
  const view=views[world];
  if(!view || stop!==view[0] || !width || !height) return null;
  const phone=width<600 || height>width, short=height<530;
  const left=phone ? 12 : Math.min(304,width*.23);
  const right=width-(phone ? 12 : 24);
  const top=phone ? Math.min(152,height*.19) : short ? 56 : 78;
  const bottom=height-(phone ? Math.min(215,height*.27) : short ? 80 : Math.min(156,height*.21));
  const back=new Vector3(...(phone && view[2] ? view[2] : view[1])).normalize();
  const across=new Vector3(0,1,0).cross(back).normalize();
  const up=back.clone().cross(across);
  const fov=44, slope=Math.tan(fov*Math.PI/360);
  const hx=slope*(right-left)/height, hy=slope*(bottom-top)/height;
  let xmax=-Infinity,xmin=Infinity,ymax=-Infinity,ymin=Infinity,zlo=Infinity,zhi=-Infinity;
  const v=new Vector3();
  for(const p of silhouettes[world]) {
    v.fromArray(p);
    const x=v.dot(across), y=v.dot(up), z=v.dot(back);
    xmax=Math.max(xmax,x+hx*z); xmin=Math.min(xmin,x-hx*z);
    ymax=Math.max(ymax,y+hy*z); ymin=Math.min(ymin,y-hy*z);
    zlo=Math.min(zlo,z); zhi=Math.max(zhi,z);
  }
  const distance=Math.max((xmax-xmin)/(2*hx),(ymax-ymin)/(2*hy));
  const axis=across.multiplyScalar((xmax+xmin)/2).addScaledVector(up,(ymax+ymin)/2);
  return {fov,position:axis.clone().addScaledVector(back,distance+2).toArray(),
    target:axis.addScaledVector(back,(zlo+zhi)/2).toArray(),
    offsetX:(width-left-right)/2,offsetY:(height-top-bottom)/2};
}
