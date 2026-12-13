import {aetherSite, madeSitePoint} from "./made-stage.mjs";
import {madeCampus} from "./made-campus-data.mjs";

const profiles = [
  ["aether","Aether","Branching light fins",[-8.8,2.2,19],[-3.28,7.20,6.41],[-5.3,6.10,13.21]],
  ["agentex","Agentex","Folded entrance portal",[-13.62,1.95,20.41],[-3.33,5.06,5.72],[-4.68,3.85,9.62]],
  ["gitcue","GitCue","Sawtooth northlights",[14.84,1.95,12.99],[.81,11.83,4.58],[4.59,13.54,9.77]],
  ["mesa","Mesa","Museum skylights",[-15.37,1.95,14.18],[.1,9.13,-.13],[-4.29,11.75,6.65]],
  ["csdna","csDNA","Optical lantern",[10.54,1.95,15.41],[.2,7.92,-1.48],[4.36,10.74,4.44]],
  ["soda","SoDA","Sliding teaching bench",[12.39,1.95,13.86],[3.85,1.07,2.45],[2.74,2.01,4.8]],
];
const sites = [aetherSite,...madeCampus.studios];
export const studioFronts = {};
export const studioPlateStops = {};
for(const [i,[id,name,detail,eye,feature,closeEye]] of profiles.entries()){
  const site=sites.find(s=>s.id===id), point=p=>madeSitePoint(site,p);
  const plate=i+2, prefix="FS"+String(plate).padStart(2,"0")+"_"+name;
  const outside=id+"-facade", close=id+"-construction";
  const aim=point([0,site.size[1]*.43,.7]);
  const common={studio:id,name,outside,close,detail,plate,promoted:false,compact:true,mesh:prefix+"ArchitecturalProfile"};
  studioFronts[outside]={...common,id:outside,label:name+" studio",position:point(eye),target:aim,fov:51,
    portrait:{position:point(eye),target:aim,fov:82}};
  studioFronts[close]={...common,id:close,label:detail,mesh:id==="soda"?"FS07_SlidingTeachingBench":common.mesh,position:point(closeEye),target:point(feature),fov:42,
    portrait:{position:point(id==="soda"?[1.36,1.82,4.48]:[closeEye[0],closeEye[1]-.2,closeEye[2]+2]),target:point(feature),fov:59}};
  studioPlateStops[plate]=outside;
}
