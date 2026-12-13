import layout from "./foundry-improvements-layout.json" with {type:"json"};
export const instrumentCrossing=layout.crossing;
export const instrumentFloorWells=layout.floorWells;
export const instrumentLineOrigin=layout.origin;
export function linePoint([x,y,z]){
  const [cx,cy,cz]=instrumentLineOrigin;
  return [cx-x,cy+y,cz-z];
}
export const foundryStudies=layout.places.map(([number,id,label,mesh,subject,eye,fov])=>{
  const target=linePoint(subject),position=linePoint(eye);
  const portraitEye=eye.map((v,i)=>i===2 ? v+.36 : v);
  return {number,id,label,mesh:"Line_"+mesh,view:{position,target,fov,portrait:{position:linePoint(portraitEye),target,fov:fov+13}}};
});
export const foundryImprovementStops=Object.fromEntries(foundryStudies.map(s=>[s.number,s.id]));
export const foundryStudyByStop=Object.fromEntries(foundryStudies.map(s=>[s.id,s]));
export const foundryOperations={
  9:["Turn the gate","Return the gate"],
  11:["Send the carrier","Recall the carrier"],
  12:["Extend the focus","Retract the focus"],
  15:["Open the drawer","Close the drawer"],
  30:["Open the landing doors","Close the landing doors"]
};
