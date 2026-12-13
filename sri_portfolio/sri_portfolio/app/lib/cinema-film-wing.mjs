import site from "./cinema-film-wing.json" with {type:"json"};
import {sceneryApron} from "./scenery-paint-site.mjs";

export const filmWing=site;
const [x,y,z]=site.inspectionTable;
export const cinemaOrigin=[9,0,-1.5];
const local=p=>p.map((v,i)=>v+cinemaOrigin[i]);
export const filmRoomView={
  position:local([x+.46,y+1.70,z+2.54]),target:local([x-.20,y+1.35,z-.05]),fov:55,
  portrait:{position:local([x+.13,y+1.75,z+3.01]),target:local([x,y+1.32,z-.03]),fov:84},
};
// The east sill meets the existing print-shop apron along its full width.
export const filmEntryApron=site.entryApron.map(([sx,sz])=>{
  if(sx!==null)return [sx,site.grounds[0],sz];
  const [a,b]=[sceneryApron[0][0],sceneryApron[1][0]];
  const t=(sz+cinemaOrigin[2]-a[2])/(b[2]-a[2]);
  return [a[0]+t*(b[0]-a[0])-cinemaOrigin[0],a[1]+t*(b[1]-a[1]),sz];
});
// Cut into the landward edge of the print-shop apron. Matching the two end
// heights avoids a seam across the flush entrance to the colour suites.
export const editEntryApron=(()=>{
  const [west,east]=site.editRooms.entrance;
  const [a,b]=[sceneryApron[2][0],sceneryApron[3][0]];
  const edge=x=>{
    const t=(x+cinemaOrigin[0]-a[0])/(b[0]-a[0]);
    return [x,a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])-cinemaOrigin[2]];
  };
  return [[west,site.grounds[0],site.editRooms.colour[3]],[east,site.grounds[0],site.editRooms.colour[3]],
    edge(east),edge(west)];
})();
