import { homeSite } from "./home-site.mjs";
// Workspace furniture and practical lights share this lift above the apartment origin.
export const workspaceLift = .15;
export const studioFloorLamp = {
  position: [1.98, 0, -2.2], shade: [0, 2.8, 0], bulbOffset: [0, -.095, 0],
};
export const studioFloorLampBulb = studioFloorLamp.position.map((v,i) => v + studioFloorLamp.shade[i] + studioFloorLamp.bulbOffset[i]);
// Shared mount and resting bulb centre: moving the pendant must also move
// its pooled practical light, rather than leaving a light in the old aisle.
export const summitPendantMount = [-5.8, 2.92, -1.35];
export const summitPendantBulb = summitPendantMount.map((v, i) => v - (i === 1 ? .93 : 0));
// Shared by the rendered furniture, collision world, and integration tests.
export const studioSurfaces = {
  floor: { position: [0, -0.2, 0.5], size: [13, 0.38, 9] },
  rug: { position: [-0.25, 0.0175, 0.35], size: [4.7, 0.035, 3.7] },
  desk: { position: [-0.4, 0.745, -1], size: [3, 0.07, 1.15] },
  // The shaped polygon sofa retains a 0.46 m seat and 0.8 m back envelope.
  sofa: { position: [2.62, 0.2, 1.14], size: [0.915, 0.4, 2.02] },
  sofaBack: { position: [2.95, 0.6, 1.14], size: [0.26, 0.4, 2.02] },
  sofaSeat: { position: [2.52, 0.41, 1.14], size: [0.7, 0.1, 1.85] },
  coffeeTable: { position: [1.15, 0.55, 1.35], size: [0.68, 0.075, 1.1] },
  keyboard: { position: [-0.5, 0.795, -0.57], size: [0.4725, 0.02475, 0.1665] },
  chairSeat: { position: [-0.5, 0.425, -0.07], size: [0.72, 0.15, 0.65] },
  chairBack: { position: [-0.5, 0.96, 0.24], size: [0.72, 0.78, 0.12] },
};
export const studioMonitors = [
  { position: [-1.22, 1.19, -1.23], rotation: 0.16 },
  { position: [-0.48, 1.2, -1.32], rotation: 0 },
  { position: [0.26, 1.19, -1.23], rotation: -0.16 },
];
export const studioMonitorScale = 0.46;
export const studioKeyboardScale = 0.45;
export const studioKeycaps = { centerY: 0.014625, height: 0.0045 };
export const studioProps = {
  mug: {
    position: [0.77, 0.853, -0.68],
    mass: 0.32,
    halfHeight: 0.0696,
    radius: 0.0696,
    scale: 0.48,
  },
  book: {
    position: [-1.61, 0.807, -0.67],
    mass: 0.7,
    halfSize: [0.10764, 0.0234, 0.1638],
    scale: 0.52,
  },
  cushion: {
    position: [2.5, 0.72, 0.5],
    rotation: [0, 0.2, 0.1],
    mass: 0.25,
    halfSize: [0.23, 0.23, 0.095],
  },
};

// The rigged character's typing clip (public/models/characters/README.md):
// root on the floor under the hips of a 0.50 m seat, keyboard 0.30 m ahead.
export const studioSri = {
  position: [-0.5, 0, -0.28],
  rotation: Math.PI,
  // Seated torso and head volumes for the physics props to collide with.
  torso: { offset: 0.7, half: [0.2, 0.17, 0.15] },
  head: { offset: 1.1, radius: 0.2 },
};
export const studioCharacter = {
  position: [-0.5, 0.14, -0.18],
  rotation: Math.PI,
};

// The shell and its joinery share a single architectural section.
export const houseSection = {
  halfWidth: 6.42,
  eave: 3.5,
  ridge: 4.8,
  front: 5,
  back: -4,
};

export const studioArrival = {
  // Close enough to look down into the room once the roof lifts away.
  position: [12.4, 9.4, 18.8],
  target: [0, -0.5, 0.5],
  portrait: { position: [16.1, 14.8, 31.9], target: [0, -2, -1], fov: 63 },
};

// Desk joinery and its collision shapes share these metre-scale dimensions.
export const studioDeskFrame = [
  ...[-1.68, 0.88].flatMap((x) => [
    { position: [x, 0.055, -1], size: [0.115, 0.04, 0.92], radius: 0.015 },
    { position: [x, 0.365, -1.06], size: [0.085, 0.58, 0.105], radius: 0.012 },
    { position: [x, 0.61, -1.06], size: [0.065, 0.16, 0.08], radius: 0.008 },
    { position: [x, 0.6925, -1], size: [0.1, 0.035, 0.84], radius: 0.008 },
  ]),
  { position: [-0.4, 0.669, -1.32], size: [2.58, 0.07, 0.065], radius: 0.009 },
];
export const studioDeskLight = {
  position: [-0.48, 1.45, -1.275],
  target: [-0.48, 0.78, -0.64],
  width: 0.42,
  emitter: [0, -.011, .004],
};
export const studioDeskBulb = studioDeskLight.position.map((v,i) => v + studioDeskLight.emitter[i]);

// The same apartment level is used by the model, lights, cameras and physics.
export const APARTMENT_LEVEL = homeSite.anchors.Summit_EntryAnchor[1] + 3.45;
// The desk looks south through the summit glazing toward Made and Fieldnotes.
// Keep the complete furnished room, its physics and all close cameras in this
// frame; rotating screens alone would put the keyboard behind their displays.
export const APARTMENT_YAW = Math.PI;
export const apartmentOrigin = [-4.3, APARTMENT_LEVEL, -23.4];
// Desk/book inspection stays between the occupied floor and the next slab.
// Vertical orbit must not enter the timber floor (which deliberately remains
// opaque). Horizontal rotation remains unrestricted for the wall cutaway.
export const studioInteriorOrbit = { minHeight: 1.7, maxHeight: 2.85 };
export function studioInteriorPolarLimits(distance, targetHeight) {
  const radius = Math.max(distance, .001);
  const angle = height => Math.acos(Math.max(-1, Math.min(1, (height-targetHeight)/radius)));
  return {
    min: angle(studioInteriorOrbit.maxHeight),
    max: angle(studioInteriorOrbit.minHeight),
  };
}
export const apartmentPoint = ([x, y, z]) => [
  apartmentOrigin[0] + Math.cos(APARTMENT_YAW) * x + Math.sin(APARTMENT_YAW) * z,
  apartmentOrigin[1] + y,
  apartmentOrigin[2] - Math.sin(APARTMENT_YAW) * x + Math.cos(APARTMENT_YAW) * z,
];
export const workspacePoint = ([x,y,z]) => apartmentPoint([x,y+workspaceLift,z]);
export const studioDeskView = {
  position: [-0.65, 2.5, 2.5],
  target: [-0.4, 1.45, -1.1],
  fov: 56,
  portrait: {
    position: [-0.47, 2.83, 3.1],
    target: [-0.45, 1.45, -1.1],
    fov: 60,
  },
};
export const studioBookView = {
  position: [-2.2, 1.8, 0.25],
  target: [-1.45, 1, -0.65],
  portrait: {
    position: [-2.05, 2.1, 0.65],
    target: [-1.43, 1, -0.65],
    fov: 53,
  },
};
