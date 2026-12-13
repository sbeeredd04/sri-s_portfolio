import schema from './home-circulation.json' with { type: 'json' };
export const homeCirculation = schema;
export const homeInteriorPoint = ([x,y,z]) => [x+schema.origin[0],y+schema.origin[1]+.007,z+schema.origin[2]];
export function homeInteriorRoutes() {
  const routes=schema.routes.map(route=>({...route,points:route.points.map(([x,z])=>[x,route.level,z])}));
  const s=schema.stair;
  for (const level of s.levels) routes.push({id:`stairs-${level}`,level,stair:true,points:[
    [s.x,level,s.bottomZ],
    ...Array.from({length:s.count},(_,i)=>[s.x,level+(i+1)*s.rise,s.firstZ+i*s.run]),
    [s.x,level+s.count*s.rise,s.topZ],
  ]});
  return routes;
}
// Foot contact follows each real tread, independently of the sloped path used
// for horizontal steering. Floors stacked above one another are never a lift.
export function homeStairHeight(z,level) {
  const s=schema.stair;
  const step=Math.max(0,Math.min(s.count,Math.floor((z-(s.firstZ-s.depth/2))/s.run)+1));
  return level+step*s.rise;
}
