// Carriage coordinates are in the cinema frame. All camera coordinates are
// entertainment-local metres, like the cinema and projection booth stops.
export const ticketCarriage = {
  position: [6.9, 0, 5.3],
  yaw: -Math.PI / 2,
  halfSize: [1.38, 0.9],
};
export const ticketView = {
  position: [12.16, 1.62, 5.76],
  target: [15.86, 1.34, 3.78],
  fov: 57,
  portrait: {
    position: [12.8, 1.62, 6.06],
    target: [15.86, 1.33, 3.78],
    fov: 69,
  },
};
