// Court-local coast coordinates. The entertainment frame starts 43 metres south.
export const rowingSite = { x: 28.25, z: 60.2, yaw: 2.0943951, upperDeck: 5.87, float: .47 };
export function rowingPoint(x, y, z) {
  const c = Math.cos(rowingSite.yaw), s = Math.sin(rowingSite.yaw);
  return [rowingSite.x + x*c + z*s, y, rowingSite.z - x*s + z*c];
}
const roomPoint = (x,y,z) => {
  const p = rowingPoint(x,y,z);
  return [p[0],p[1]-2.8,p[2]-43];
};
export const rowingGalleryView = {
  position: roomPoint(-4.34,7.42,8.31), target: roomPoint(.05,7.54,.14), fov: 60,
  portrait: { position: roomPoint(-4.34,7.42,8.31), target: roomPoint(.15,7.42,.20), fov: 72 },
};
export const rowingFloatView = {
  position: roomPoint(3.15,2.15,-9.48), target: roomPoint(.37,1.08,-7.82), fov: 49,
  portrait: { position: roomPoint(3.43,2.15,-9.58), target: roomPoint(.05,1.06,-8.03), fov: 63 },
};

// Centre of the 1.39 m clear treads and both switchback landings. Progress
// follows the actual stair pitch, including when the visitor reverses early.
export const rowingStairs = [
  [-4.34,5.74,8.31], [-1.66,5.83,6.04], [.80,5.87,4.16], [.80,5.87,2.14], [.80,5.87,-2.33], [2.91,5.87,-2.33], [2.91,5.87,-4.35], [2.26,5.87,-4.35],
  [-1.52,3.17,-4.35], [-2.19,3.17,-4.35], [-2.19,3.17,-5.98], [-1.52,3.17,-5.98],
  [2.26,.47,-5.98], [3.15,.47,-5.98], [3.15,.47,-9.48],
];
