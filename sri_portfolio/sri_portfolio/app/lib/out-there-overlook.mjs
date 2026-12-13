import plan from "./out-there-overlook.json" with {type:"json"};

// Coordinates in metres, with v measured from the junction toward the water.
export function overlookPoint(u,v,h=0) {
  const [x,y,z]=plan.join,[fx,fz]=plan.outward;
  return [x-fz*u+fx*v, y+.018+Math.min(1,Math.max(0,1-v/2))*.028*u+.004*v+h, z+fx*u+fz*v];
}
function view(label,marker,eye,look,fov,phoneFov) {
  const position=overlookPoint(...eye),target=overlookPoint(...look);
  return {label,marker,position,target,fov,portrait:{position,target,fov:phoneFov}};
}
export const overlookViews={
  "stone-overlook":view("The stone overlook","Overlook_StormwoodRails",[3.45,.055,1.68],[.1,2.98,.42],48,65),
  "stone-overlook-rail":view("How the rail holds","Overlook_ForgedSockets",[.82,3.08,1.68],[-.755,4.50,.86],29,41),
};
export const overlookPaths=plan.paths.map(line=>line.map(([u,v])=>overlookPoint(u,v)));
export const overlookWalkWidth=plan.walkWidth;
