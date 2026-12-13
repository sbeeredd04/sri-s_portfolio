import {Vector3} from "three";
import {apartmentPoint,studioDeskView} from "./studio-layout.mjs";
import {summitEntranceView} from "./home-summit-entrance.mjs";
import {worldPoint} from "./world-layout.mjs";

const toWorld=p=>worldPoint("studio",p);
const deskPoint=p=>toWorld(apartmentPoint(p));
const direction=new Vector3();
function angle(shot,world,maxAspect){
  const eye=world(shot.position);
  return {eye,bearing:world(shot.target).sub(eye).normalize(),fov:shot.fov,maxAspect};
}
const views=[
  ["porch",angle(summitEntranceView,toWorld,1.6)],["porch",angle(summitEntranceView.portrait,toWorld,390/844)],
  ["desk",angle(studioDeskView,deskPoint,1.6)],["desk",angle(studioDeskView.portrait,deskPoint,390/844)]
];
// Occlusion was checked against the submitted frame with both lenses.
// A turn, walk, resize beyond those frusta, or zoom-out restores the coast.
export function homeHouseSightline(camera){
  camera.getWorldDirection(direction);
  for(const [name,view] of views){
    if(camera.aspect<=view.maxAspect+.00001 && Math.abs(camera.fov-view.fov)<.012 &&
       camera.position.distanceToSquared(view.eye)<.0001 && direction.dot(view.bearing)>.999998)return name;
  }
  return null;
}
