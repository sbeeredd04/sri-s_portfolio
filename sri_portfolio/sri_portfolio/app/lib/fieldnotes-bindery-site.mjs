export const binderyHalls = [
  { left: -5.27, right: .32, front: -.55, back: 4.48, eave: 3.26, ridge: 6.22, stepped: true },
  { left: .36, right: 2.28, front: -.34, back: 1.95, eave: 2.43, ridge: 4.14, stepped: false },
];
export const pressView = {
  position: [.80,1.59,-1.66], target: [1.15,1.17,.69], fov: 47,
  portrait: {position:[.82,1.62,-1.87],target:[1.16,1.12,.65],fov:58},
};
export const bookPress = { x: 1.13, z: .58, floor: .044, handle: 1.30,
  operator: [1.19, .044, 1.095], bar: .275 };

// A half-turn bites, pauses and releases. The travelling shoe advances by the
// thread pitch. The operator's wrist follows the actual near end of the lever.
export function binderyPressPose(seconds) {
  const travel = .5 - .5*Math.cos(seconds*Math.PI/3.8);
  const angle = -.92 + 1.65*travel, drop = .024*travel;
  const {x,z,handle,bar,operator} = bookPress;
  const grasp = [x+bar*Math.sin(angle),handle+.019-drop,z+bar*Math.cos(angle)];
  const local = ([px,py,pz]) => [operator[0]-px,py-operator[1],operator[2]-pz];
  return {angle, drop, grasp, pose:{right:local(grasp),left:local([x+.29,1.12,z+.16])}};
}

export const binderyArcades = [
  {posts:[-5.05,-3.68,.055],z:-.54,eave:3.26,base:.029},
  {posts:[.43,2.10],z:-.31,eave:2.43,base:.037},
  {posts:[.43,2.10],z:1.82,eave:2.43,base:.037},
];
export const fieldnotesBellSite = {x:-18.4,z:2.6};
