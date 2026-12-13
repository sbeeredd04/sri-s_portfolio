import {Vector3} from "three";
import {worldPoint} from "./world-layout.mjs";
import {madeStop} from "./made-campus-views.mjs";

const view=madeStop("foundry-overlook");
const lenses=[view,view.portrait].map(v=>{
  const eye=worldPoint("projects",v.position);
  return {eye,look:worldPoint("projects",v.target).sub(eye).normalize(),fov:v.fov};
});
const both=["MadeWorkbenchContents","GalleryExhibit_mesa","GalleryExhibit_csdna","GalleryExhibit_soda"];
const sets=[both,[...both,"GalleryExhibit_agentex"]];
// These exhibit shelves sit behind opaque floors and walls from the two fixed
// overlook eyes. Furniture, lit signs, outside controls and every roof stay live.
export function overviewInteriorVisibility(root){
  const direction=new Vector3(),refs=new Map(),concealed=new Set();
  let previous=-1;
  function restore(){
    for(const node of concealed)node.visible=true;
    concealed.clear();previous=-1;
  }
  function update(camera){
    camera.getWorldDirection(direction);
    let lens=lenses.findIndex(v=>camera.position.distanceToSquared(v.eye)<.003 &&
      direction.dot(v.look)>.999999 && Math.abs(camera.fov-v.fov)<.08);
    if(camera.aspect>(lens===0?1.60:.47))lens=-1;
    if(previous!==lens){restore();previous=lens;}
    if(lens<0||concealed.size===sets[lens].length)return;
    for(const name of sets[lens]){
      let node=refs.get(name);
      if(!node){node=root.getObjectByName(name);if(node)refs.set(name,node);}
      if(node?.visible){node.visible=false;concealed.add(node);}
    }
  }
  return {update,restore};
}
